import { z } from "zod";

const nonEmptyText = (field, max) =>
  z
    .string({ error: (issue) => (issue.input === undefined ? `${field} is required` : `${field} must be a string`) })
    .trim()
    .min(1, `${field} must not be empty`)
    .max(max, `${field} must be at most ${max} characters`);

/** Remove case-insensitive duplicates while keeping the first spelling ("node.js", "Node.js" → "node.js"). */
const dedupe = (skills) => {
  const seen = new Set();
  return skills.filter((skill) => {
    const key = skill.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export const careerRequestSchema = z.object({
  targetRole: nonEmptyText("targetRole", 100),
  experienceLevel: nonEmptyText("experienceLevel", 50),
  location: nonEmptyText("location", 100),
  // An empty array is valid and means "beginner, no skills yet".
  currentSkills: z
    .array(z.string({ error: "each skill must be a string" }).trim().min(1, "skills must not be empty").max(50), {
      error: (issue) => (issue.input === undefined ? "currentSkills is required (use [] for none)" : "currentSkills must be an array of strings"),
    })
    .max(50, "currentSkills may contain at most 50 skills")
    .transform(dedupe),
  // Bonus: adapt the roadmap length. Defaults to the four weeks the brief asks for.
  weeksAvailable: z
    .number({ error: "weeksAvailable must be a number" })
    .int("weeksAvailable must be a whole number")
    .min(1, "weeksAvailable must be at least 1")
    .max(52, "weeksAvailable must be at most 52")
    .optional(),
});
