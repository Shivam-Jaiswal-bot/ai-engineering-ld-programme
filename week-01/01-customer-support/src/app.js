import express from "express";
import { createErrorHandler, notFoundHandler } from "./http.js";
import { supportRequestSchema } from "./schemas.js";
import { parseRequest } from "./validation.js";

/**
 * App factory: builds the Express app from injected dependencies and does
 * NOT call listen(). Tests create an app with a fake service; server.js
 * creates one with the real LLM-backed service (OpenAI or Gemini).
 */
export function createApp({ supportService, logger = console }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb" }));

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.post("/support/reply", async (req, res) => {
    // Validation happens first: an invalid request never reaches the paid model.
    const input = parseRequest(supportRequestSchema, req.body);
    const response = await supportService.reply(input);
    res.json({ response });
  });

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
