import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    profileId: { type: mongoose.Schema.Types.ObjectId, ref: "InterviewProfile", required: true, index: true },
    questionCount: { type: Number, required: true, min: 1, max: 10 },
    questionsText: { type: String, required: true, maxlength: 20_000 },
  },
  { timestamps: true }, // createdAt
);

export default mongoose.models.PracticeSet ?? mongoose.model("PracticeSet", schema);
