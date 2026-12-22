import mongoose from "mongoose";

export const MAX_PLAN_TEXT = 50_000;

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 500 },
  completed: { type: Boolean, default: false },
});

const schema = new mongoose.Schema(
  {
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: "StudyGoal", required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    generatedPlan: { type: String, default: "", maxlength: MAX_PLAN_TEXT },
    source: { type: String, enum: ["manual", "ai"], default: "manual" },
    tasks: [taskSchema],
    // W2-01 bonus: idempotency key from the preview. The unique (sparse)
    // index makes a second confirmation of the same preview fail with 409
    // even if two requests race.
    previewId: { type: String, default: undefined },
  },
  { timestamps: true },
);
schema.index({ previewId: 1 }, { unique: true, sparse: true });

export default mongoose.models.StudyPlan ?? mongoose.model("StudyPlan", schema);
