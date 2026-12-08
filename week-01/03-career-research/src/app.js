import express from "express";
import { createErrorHandler, notFoundHandler } from "./http.js";
import { careerRequestSchema } from "./schemas.js";
import { parseRequest } from "./validation.js";

export function createApp({ careerService, logger = console }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb" }));

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.post("/career/analyze", async (req, res) => {
    const profile = parseRequest(careerRequestSchema, req.body);
    const response = await careerService.analyze(profile);
    res.json({ response });
  });

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
