import { buildStudyPlannerPrompt, STUDY_PLANNER_SYSTEM_PROMPT } from "../prompts/planner.prompt.js";

/**
 * Planner = prompt assembly + one model call. It never touches the database:
 * persistence is the confirm endpoint's job, which is what makes preview safe.
 */
export function createPlannerService({ llm }) {
  return {
    async generate(goal, window) {
      return llm.complete([
        { role: "system", content: STUDY_PLANNER_SYSTEM_PROMPT },
        { role: "user", content: buildStudyPlannerPrompt(goal, window) },
      ]);
    },
  };
}
