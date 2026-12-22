import express from "express";
import { NotFoundError } from "./errors.js";
import { createErrorHandler, notFoundHandler } from "./http.js";
import { requireConversationId, requirePrompt } from "./lib/validate.js";
import { createMongoMemory } from "./memory/mongo.js";
import Conversation from "./models/Conversation.js";
import { createTutorService } from "./services/tutor.service.js";

export function createApp({ llm, memory = createMongoMemory(), logger = console, trace }) {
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

  app.get("/api/conversations", async (_req, res) => {
    const docs = await Conversation.find({}, { title: 1, updatedAt: 1 }).sort({ updatedAt: -1, _id: 1 }).limit(200).lean();
    res.json(docs.map((d) => ({ id: d._id, title: d.title, updatedAt: d.updatedAt })));
  });

  app.get("/api/conversations/:id/messages", async (req, res) => {
    const conversationId = requireConversationId(req.params.id);
    if (!(await Conversation.exists({ _id: conversationId }))) throw new NotFoundError("Conversation not found");
    res.json({ conversationId, messages: await memory.getHistory(conversationId) });
  });

  app.delete("/api/tutor/conversations/:id", async (req, res) => {
    await tutor.clear(requireConversationId(req.params.id));
    res.status(204).end();
  });

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));
  return app;
}
