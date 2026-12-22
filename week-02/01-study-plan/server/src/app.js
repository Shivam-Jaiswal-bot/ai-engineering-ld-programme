import express from "express";
import { createAiPlanController } from "./controllers/ai-plans.js";
import { createGoal, deleteGoal, listGoals, updateGoal } from "./controllers/goals.js";
import { createPlan, deletePlan, getPlan, listPlans, updatePlan } from "./controllers/plans.js";
import { ValidationError } from "./errors.js";
import { createErrorHandler, notFoundHandler } from "./http.js";
import { validateIdParam } from "./lib/validate.js";
import { STUDY_ASSISTANT_SYSTEM_PROMPT } from "./prompts/chat.prompt.js";
import { createPlannerService } from "./services/planner.service.js";

/**
 * App factory: the LLM service is injected, so tests run against a real
 * MongoDB with a scripted fake model and no API key.
 */
export function createApp({ llm, now = () => new Date(), logger = console }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "100kb" }));

  const aiPlans = createAiPlanController({ planner: createPlannerService({ llm }), now });

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

  const goals = express.Router();
  goals.param("id", validateIdParam);
  goals.route("/").get(listGoals).post(createGoal);
  goals.route("/:id").patch(updateGoal).delete(deleteGoal);
  app.use("/api/goals", goals);

  const plans = express.Router();
  plans.param("id", validateIdParam);
  plans.post("/preview", aiPlans.preview); // before /:id
  plans.post("/confirm", aiPlans.confirm);
  plans.route("/").get(listPlans).post(createPlan);
  plans.route("/:id").get(getPlan).patch(updatePlan).delete(deletePlan);
  app.use("/api/plans", plans);

  // Stateless assistant (Class 3) so the starter's Assistant page keeps working.
  app.post("/api/ai/chat", async (req, res) => {
    const prompt = req.body?.prompt;
    if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 4000) {
      throw new ValidationError("prompt must be 1–4000 characters", ["prompt"]);
    }
    const response = await llm.complete([
      { role: "system", content: STUDY_ASSISTANT_SYSTEM_PROMPT },
      { role: "user", content: prompt.trim() },
    ]);
    res.json({ response });
  });

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
