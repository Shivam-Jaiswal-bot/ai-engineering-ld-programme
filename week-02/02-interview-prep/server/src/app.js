import express from "express";
import { createInterviewController } from "./controllers/interview.js";
import { createErrorHandler, notFoundHandler } from "./http.js";
import { createInterviewServices } from "./services/interview.service.js";

/** App factory: the LLM service is injected so tests use a fake model and a real MongoDB. */
export function createApp({ llm, logger = console }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));

  const c = createInterviewController({ services: createInterviewServices({ llm }) });

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.route("/api/profiles").get(c.listProfiles).post(c.createProfile);
  app.get("/api/profiles/:id/reviews", c.listReviews);
  app.get("/api/profiles/:id/practice-sets", c.listPracticeSets);
  app.post("/api/practice/generate", c.generatePractice);
  app.post("/api/practice/review", c.reviewAnswer);

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
