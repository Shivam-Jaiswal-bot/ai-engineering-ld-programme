import { NotFoundError } from "../errors.js";
import { requireObjectId } from "../lib/validate.js";
import StudyGoal from "../models/StudyGoal.js";
import StudyPlan from "../models/StudyPlan.js";

// StudyPilot starter CRUD for manual plans.
export async function listPlans(_req, res) {
  res.json(await StudyPlan.find().populate("goalId", "subject").sort({ createdAt: -1 }));
}

export async function getPlan(req, res) {
  const plan = await StudyPlan.findById(req.params.id).populate("goalId", "subject");
  if (!plan) throw new NotFoundError("Plan not found");
  res.json(plan);
}

export async function createPlan(req, res) {
  const { goalId, title, generatedPlan, tasks = [] } = req.body ?? {};
  requireObjectId(goalId, "goalId");
  if (!(await StudyGoal.exists({ _id: goalId }))) throw new NotFoundError("Goal not found");
  res.status(201).json(await StudyPlan.create({ goalId, title, generatedPlan, tasks, source: "manual" }));
}

export async function updatePlan(req, res) {
  const { title, generatedPlan, tasks } = req.body ?? {};
  const updates = Object.fromEntries(Object.entries({ title, generatedPlan, tasks }).filter(([, v]) => v !== undefined));
  const plan = await StudyPlan.findByIdAndUpdate(req.params.id, updates, { returnDocument: "after", runValidators: true });
  if (!plan) throw new NotFoundError("Plan not found");
  res.json(plan);
}

export async function deletePlan(req, res) {
  if (!(await StudyPlan.findByIdAndDelete(req.params.id))) throw new NotFoundError("Plan not found");
  res.status(204).end();
}
