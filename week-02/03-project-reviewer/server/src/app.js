import express from "express";
import { createReviewController } from "./controllers/reviews.js";
import { createErrorHandler, notFoundHandler } from "./http.js";
import { createReviewerService } from "./services/reviewer.service.js";

export function createApp({ llm, logger = console }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "64kb" }));

  const c = createReviewController({ reviewer: createReviewerService({ llm }) });

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.route("/api/rubrics").get(c.listRubrics).post(c.createRubric);
  app.route("/api/submissions").get(c.listSubmissions).post(c.createSubmission);
  app.route("/api/submissions/:id/reviews").get(c.listReviews).post(c.generateDraft);
  app.patch("/api/reviews/:id/approve", c.approve);

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
