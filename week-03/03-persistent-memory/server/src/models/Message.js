import mongoose from "mongoose";

export const ROLES = Object.freeze(["user", "assistant"]);

/**
 * One document per message (not an ever-growing array inside Conversation):
 * avoids the 16 MB document limit and lets history be read in index order.
 */
const messageSchema = new mongoose.Schema(
  {
    conversationId: { type: String, required: true, ref: "Conversation" },
    role: { type: String, required: true, enum: ROLES },
    content: { type: String, required: true },
  },
  { timestamps: true, versionKey: false },
);

// Serves "all messages of one conversation in chronological order" straight from the index.
// _id breaks ties: insertMany gives the user/assistant pair the same createdAt, and
// ObjectIds generated in order keep user before assistant.
messageSchema.index({ conversationId: 1, createdAt: 1, _id: 1 });

export default mongoose.models.Message || mongoose.model("Message", messageSchema);
