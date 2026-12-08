import { z } from "zod";

const nonEmptyText = (field, max) =>
  z
    .string({ error: (issue) => (issue.input === undefined ? `${field} is required` : `${field} must be a string`) })
    .trim()
    .min(1, `${field} must not be empty`)
    .max(max, `${field} must be at most ${max} characters`);

export const evaluationRequestSchema = z.object({
  topic: nonEmptyText("topic", 100),
  difficulty: nonEmptyText("difficulty", 50),
  question: nonEmptyText("question", 1000),
  // Whitespace-only answers are rejected: there is nothing to evaluate.
  candidateAnswer: nonEmptyText("candidateAnswer", 4000),
  // Bonus: optional reference answer. If sent, it must be meaningful.
  referenceAnswer: nonEmptyText("referenceAnswer", 4000).optional(),
});
