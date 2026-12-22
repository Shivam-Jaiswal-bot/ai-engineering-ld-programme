import mongoose from "mongoose";

export const EXPERIENCE_LEVELS = ["Beginner", "Intermediate", "Advanced"];

const schema = new mongoose.Schema(
  {
    role: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    experienceLevel: { type: String, required: true, enum: EXPERIENCE_LEVELS },
    topics: {
      type: [{ type: String, trim: true, maxlength: 60 }],
      validate: {
        validator: (v) => Array.isArray(v) && v.length >= 1 && v.length <= 10 && v.every((t) => t.length > 0),
        message: "topics must contain 1–10 non-empty entries",
      },
    },
  },
  { timestamps: true },
);

export default mongoose.models.InterviewProfile ?? mongoose.model("InterviewProfile", schema);
