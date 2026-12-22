import { config as loadEnv } from "dotenv";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import StudyGoal from "../src/models/StudyGoal.js";

/**
 * Synthetic starter data from the assignment: React goal, deadline four UTC
 * calendar days after today, 1.5 h/day, Beginner. Safe to re-run: the
 * deadline is refreshed instead of creating duplicates.
 */
loadEnv({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });
if (!process.env.MONGO_URI) {
  console.error("Set MONGO_URI in server/.env first.");
  process.exit(1);
}
await mongoose.connect(process.env.MONGO_URI);

const today = new Date();
const deadline = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 4));
const goal = await StudyGoal.findOneAndUpdate(
  { subject: "React" },
  { subject: "React", topics: ["Hooks", "Routing", "Redux"], deadline, hoursPerDay: 1.5, proficiency: "Beginner", status: "active" },
  { upsert: true, returnDocument: "after", runValidators: true },
);
console.log(`Seeded goal ${goal._id}: React, deadline ${deadline.toISOString().slice(0, 10)}, 1.5 h/day, Beginner`);
await mongoose.disconnect();
