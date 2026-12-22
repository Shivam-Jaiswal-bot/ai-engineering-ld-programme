import mongoose from "mongoose";

export const MAX_FEEDBACK = 20_000;

const schema = new mongoose.Schema(
  {
    submissionId: { type: mongoose.Schema.Types.ObjectId, ref: "Submission", required: true },
    draftFeedback: { type: String, required: true, maxlength: MAX_FEEDBACK }, // AI draft, never edited
    finalFeedback: { type: String, maxlength: MAX_FEEDBACK }, // instructor text, set only on approval
    status: { type: String, enum: ["draft", "approved"], default: "draft" },
    flags: { type: [String], default: [] }, // automatic warnings for the instructor
    approvedAt: { type: Date },
  },
  { timestamps: true },
);
schema.index({ submissionId: 1, createdAt: -1 });
// At most ONE approved review per submission; extra drafts for comparison are fine.
schema.index({ submissionId: 1 }, { unique: true, partialFilterExpression: { status: "approved" }, name: "one_approved_per_submission" });

export default mongoose.models.Review ?? mongoose.model("Review", schema);
