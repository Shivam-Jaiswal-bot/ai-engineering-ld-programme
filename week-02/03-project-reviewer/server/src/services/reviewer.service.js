import { flagUnsupportedClaims } from "../lib/claim-flags.js";
import { buildReviewPrompt, REVIEWER_SYSTEM_PROMPT } from "../prompts/reviewer.prompt.js";

export function createReviewerService({ llm }) {
  return {
    async draft(rubric, submission) {
      const draftFeedback = await llm.complete([
        { role: "system", content: REVIEWER_SYSTEM_PROMPT },
        { role: "user", content: buildReviewPrompt(rubric, submission) },
      ]);
      return { draftFeedback, flags: flagUnsupportedClaims(draftFeedback) };
    },
  };
}
