import { config as loadEnv } from "dotenv";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import InterviewProfile from "../src/models/InterviewProfile.js";

// Synthetic profiles only. Re-running does not create duplicates.
loadEnv({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });
if (!process.env.MONGO_URI) {
  console.error("Set MONGO_URI in server/.env first.");
  process.exit(1);
}
await mongoose.connect(process.env.MONGO_URI);
const profiles = [
  { role: "Frontend Developer", experienceLevel: "Intermediate", topics: ["JavaScript", "React", "browser APIs"] },
  { role: "Frontend Developer", experienceLevel: "Beginner", topics: ["JavaScript", "React", "browser APIs"] },
  { role: "Frontend Developer", experienceLevel: "Advanced", topics: ["JavaScript", "React", "browser APIs"] },
];
for (const p of profiles) {
  const doc = await InterviewProfile.findOneAndUpdate({ role: p.role, experienceLevel: p.experienceLevel }, p, {
    upsert: true,
    returnDocument: "after",
    runValidators: true,
  });
  console.log(`Profile ${doc._id}: ${doc.role} (${doc.experienceLevel})`);
}
await mongoose.disconnect();
