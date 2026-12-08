import { z } from "zod";
import { SUPPORTED_TONES } from "./policies.js";

const nonEmptyText = (field, max) =>
  z
    .string({ error: (issue) => (issue.input === undefined ? `${field} is required` : `${field} must be a string`) })
    .trim()
    .min(1, `${field} must not be empty`)
    .max(max, `${field} must be at most ${max} characters`);

export const supportRequestSchema = z.object({
  customerName: nonEmptyText("customerName", 100),
  complaint: nonEmptyText("complaint", 2000),
  // Tones are matched case-insensitively ("Friendly" → "friendly").
  tone: z.preprocess(
    (value) => (typeof value === "string" ? value.trim().toLowerCase() : value),
    z.enum(SUPPORTED_TONES, { error: `tone must be one of: ${SUPPORTED_TONES.join(", ")}` }),
  ),
});
