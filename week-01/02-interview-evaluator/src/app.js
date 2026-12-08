import express from "express";
import { createErrorHandler, notFoundHandler } from "./http.js";
import { evaluationRequestSchema } from "./schemas.js";
import { parseRequest } from "./validation.js";

export function createApp({ evaluationService, logger = console }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.post("/interview/evaluate", async (req, res) => {
    const input = parseRequest(evaluationRequestSchema, req.body);
    const response = await evaluationService.evaluate(input);
    res.json({ response });
  });

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
