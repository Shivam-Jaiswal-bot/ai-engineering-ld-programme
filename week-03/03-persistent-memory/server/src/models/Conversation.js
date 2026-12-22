import mongoose from "mongoose";

export const TITLE_MAX = 100;

/**
 * One document per conversation. `_id` IS the client-generated conversation ID
 * (e.g. a crypto.randomUUID() from the Week 3 · 02 UI), so no lookup table is needed.
 * `updatedAt` is bumped on every turn → "most recent first" ordering.
 */
const conversationSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: TITLE_MAX },
  },
  { timestamps: true, versionKey: false },
);

conversationSchema.index({ updatedAt: -1 });

export default mongoose.models.Conversation || mongoose.model("Conversation", conversationSchema);
