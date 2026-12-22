import mongoose from "mongoose";

export const SUBMISSION_LIMITS = Object.freeze({ projectName: 120, summary: 5000, codeExcerpt: 10_000 });

const schema = new mongoose.Schema(
  {
    rubricId: { type: mongoose.Schema.Types.ObjectId, ref: "Rubric", required: true },
    projectName: { type: String, required: true, trim: true, maxlength: SUBMISSION_LIMITS.projectName },
    summary: { type: String, required: true, trim: true, maxlength: SUBMISSION_LIMITS.summary },
    codeExcerpt: { type: String, default: "", maxlength: SUBMISSION_LIMITS.codeExcerpt },
    status: { type: String, enum: ["pending", "reviewed"], default: "pending" },
  },
  { timestamps: true },
);

export default mongoose.models.Submission ?? mongoose.model("Submission", schema);
