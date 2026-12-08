import express from "express";
import { createErrorHandler, notFoundHandler } from "./http.js";
import { chatRequestSchema } from "./schemas.js";
import { parseRequest } from "./validation.js";

export const ROUTE = "/expenses/chat";

export function createApp({ chatService, logger = console }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb" }));

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.post(ROUTE, async (req, res) => {
    const { prompt, authorizeWrites } = parseRequest(chatRequestSchema, req.body);
    const response = await chatService.chat(prompt, { authorizeWrites });
    res.json({ response });
  });

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
