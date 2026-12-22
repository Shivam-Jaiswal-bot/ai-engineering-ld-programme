import mongoose from "mongoose";
import { RUBRIC_TYPES } from "../prompts/evaluator.prompt.js";

export const MAX_QUESTION = 1000;
export const MAX_ANSWER = 5000;

const schema = new mongoose.Schema(
  {
    profileId: { type: mongoose.Schema.Types.ObjectId, ref: "InterviewProfile", required: true },
    question: { type: String, required: true, trim: true, maxlength: MAX_QUESTION },
    answer: { type: String, required: true, trim: true, maxlength: MAX_ANSWER },
    rubric: { type: String, enum: RUBRIC_TYPES, default: "conceptual" },
    feedback: { type: String, required: true, maxlength: 20_000 },
  },
  { timestamps: true }, // createdAt
);
schema.index({ profileId: 1, createdAt: -1 });

export default mongoose.models.AnswerReview ?? mongoose.model("AnswerReview", schema);
