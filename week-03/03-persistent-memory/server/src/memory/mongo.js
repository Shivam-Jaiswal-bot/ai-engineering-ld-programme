import Conversation, { TITLE_MAX } from "../models/Conversation.js";
import Message from "../models/Message.js";

export const titleFrom = (prompt) => prompt.trim().replace(/\s+/g, " ").slice(0, TITLE_MAX);

/**
 * Same interface as the Week 3 · 01 Map memory (getHistory / saveTurn / clear),
 * so the tutor service is unchanged: only the storage moved from RAM to MongoDB.
 */
export function createMongoMemory() {
  return {
    mode: "mongo",

    async getHistory(conversationId) {
      const docs = await Message.find({ conversationId }, { role: 1, content: 1, _id: 0 })
        .sort({ createdAt: 1, _id: 1 })
        .lean();
      return docs.map(({ role, content }) => ({ role, content })); // exactly what the model needs
    },

    /** Called only after a successful, non-empty model reply. Both writes are awaited. */
    async saveTurn(conversationId, userText, assistantText) {
      await Conversation.updateOne(
        { _id: conversationId },
        { $setOnInsert: { title: titleFrom(userText) } }, // title fixed at creation; timestamps bump updatedAt
        { upsert: true },
      );
      await Message.insertMany([
        { conversationId, role: "user", content: userText },
        { conversationId, role: "assistant", content: assistantText },
      ]);
    },

    async clear(conversationId) {
      await Message.deleteMany({ conversationId });
      await Conversation.deleteOne({ _id: conversationId });
    },
  };
}
