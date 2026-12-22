import { buildReviewPrompt, evaluatorSystemPrompt } from "../prompts/evaluator.prompt.js";
import { buildQuestionPrompt, INTERVIEWER_SYSTEM_PROMPT } from "../prompts/interviewer.prompt.js";

/**
 * Two AI services sharing one LLM layer. The model is stateless: every call
 * receives the saved profile (and question) explicitly — saving a review in
 * MongoDB is history for the student, not memory for the model.
 */
export function createInterviewServices({ llm }) {
  return {
    generateQuestions(profile, questionCount) {
      return llm.complete([
        { role: "system", content: INTERVIEWER_SYSTEM_PROMPT },
        { role: "user", content: buildQuestionPrompt(profile, questionCount) },
      ]);
    },
    evaluateAnswer(profile, question, answer, rubric) {
      return llm.complete([
        { role: "system", content: evaluatorSystemPrompt(rubric) },
        { role: "user", content: buildReviewPrompt(profile, question, answer) },
      ]);
    },
  };
}
