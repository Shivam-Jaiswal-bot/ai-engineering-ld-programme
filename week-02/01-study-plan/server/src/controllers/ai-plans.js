import { randomUUID } from "node:crypto";
import { ConflictError, NotFoundError, ValidationError } from "../errors.js";
import { planWindow } from "../lib/plan-window.js";
import { optionalUuid, requireObjectId } from "../lib/validate.js";
import StudyGoal from "../models/StudyGoal.js";
import StudyPlan, { MAX_PLAN_TEXT } from "../models/StudyPlan.js";

const versionOf = (goal) => new Date(goal.updatedAt).toISOString();

/**
 * W2-01: generation and persistence are decoupled.
 *  - preview: load goal → validate window → generate → return (NO database write)
 *  - confirm: re-load goal → reject stale previews (409) → save the approved text (NO model call)
 */
export function createAiPlanController({ planner, now = () => new Date() }) {
  return {
    async preview(req, res) {
      const goalId = requireObjectId(req.body?.goalId, "goalId");
      // Hours, deadline and topics come from MongoDB, never from the client.
      const goal = await StudyGoal.findById(goalId).lean();
      if (!goal) throw new NotFoundError("Study goal not found");
      const window = planWindow(goal, now()); // 400 before any model call
      const generatedPlan = await planner.generate(goal, window); // 502 on failure/empty
      res.json({
        goalId,
        days: window.days,
        availableHours: window.availableHours,
        goalVersion: versionOf(goal),
        previewId: randomUUID(),
        generatedPlan,
      });
    },

    async confirm(req, res) {
      const body = req.body ?? {};
      const goalId = requireObjectId(body.goalId, "goalId");
      const previewId = optionalUuid(body.previewId, "previewId");
      if (typeof body.goalVersion !== "string" || Number.isNaN(Date.parse(body.goalVersion))) {
        throw new ValidationError("goalVersion from the preview is required", ["goalVersion"]);
      }
      if (typeof body.generatedPlan !== "string" || !body.generatedPlan.trim()) {
        throw new ValidationError("generatedPlan must be non-empty text", ["generatedPlan"]);
      }
      const generatedPlan = body.generatedPlan.trim();
      if (generatedPlan.length > MAX_PLAN_TEXT) {
        throw new ValidationError(`generatedPlan must be at most ${MAX_PLAN_TEXT} characters`, ["generatedPlan"]);
      }

      const goal = await StudyGoal.findById(goalId).lean();
      if (!goal) throw new NotFoundError("Study goal not found");
      if (versionOf(goal) !== new Date(body.goalVersion).toISOString()) {
        throw new ConflictError("The goal changed after this preview. Generate a new preview before saving.");
      }
      planWindow(goal, now()); // the deadline may have passed since the preview

      try {
        const plan = await StudyPlan.create({
          goalId: goal._id,
          title: `AI Study Plan: ${goal.subject}`.slice(0, 120),
          // A student-approved, editable draft — not independently verified model output.
          generatedPlan,
          source: "ai",
          tasks: [],
          previewId,
        });
        res.status(201).json(plan);
      } catch (error) {
        if (error?.code === 11000) throw new ConflictError("This preview has already been saved.");
        throw error;
      }
    },
  };
}
