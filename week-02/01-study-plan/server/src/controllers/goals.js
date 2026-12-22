import { ConflictError, NotFoundError } from "../errors.js";
import StudyGoal from "../models/StudyGoal.js";
import StudyPlan from "../models/StudyPlan.js";

// StudyPilot starter CRUD (Express 5 forwards async errors to the error handler).
function fields(body = {}) {
  const { subject, topics, deadline, hoursPerDay, proficiency, status } = body;
  return Object.fromEntries(
    Object.entries({ subject, topics, deadline, hoursPerDay, proficiency, status }).filter(([, v]) => v !== undefined),
  );
}

export async function listGoals(_req, res) {
  res.json(await StudyGoal.find().sort({ createdAt: -1 }));
}

export async function createGoal(req, res) {
  res.status(201).json(await StudyGoal.create(fields(req.body)));
}

export async function updateGoal(req, res) {
  const goal = await StudyGoal.findByIdAndUpdate(req.params.id, fields(req.body), {
    returnDocument: "after",
    runValidators: true,
  });
  if (!goal) throw new NotFoundError("Goal not found");
  res.json(goal);
}

export async function deleteGoal(req, res) {
  if (await StudyPlan.exists({ goalId: req.params.id })) throw new ConflictError("Delete associated plans first");
  const goal = await StudyGoal.findByIdAndDelete(req.params.id);
  if (!goal) throw new NotFoundError("Goal not found");
  res.status(204).end();
}
