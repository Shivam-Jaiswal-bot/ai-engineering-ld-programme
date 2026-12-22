import express from "express";
import { createErrorHandler, notFoundHandler } from "./http.js";
import { requireConversationId, requirePrompt } from "./lib/validate.js";
import { createTutorService } from "./services/tutor.service.js";

export function createApp({ llm, memory, logger = console, trace }) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb" }));
  const tutor = createTutorService({ llm, memory, trace });

  app.get("/api/health", (_req, res) => res.json({ status: "ok", memory: memory.mode }));

  app.post("/api/tutor/chat", async (req, res) => {
    const conversationId = requireConversationId(req.body?.conversationId);
    const prompt = requirePrompt(req.body?.prompt);
    const response = await tutor.chat(conversationId, prompt);
    res.json({ conversationId, response });
  });

  app.delete("/api/tutor/conversations/:id", async (req, res) => {
    await tutor.clear(requireConversationId(req.params.id));
    res.status(204).end(); // idempotent: clearing an unknown ID is also 204
  });

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
