import { TUTOR_SYSTEM_PROMPT } from "../prompts/tutor.prompt.js";

/** Messages in chronological order: system, matching history, current prompt exactly once. */
export function assembleMessages(history, prompt) {
  return [{ role: "system", content: TUTOR_SYSTEM_PROMPT }, ...history, { role: "user", content: prompt }];
}

/** Shape-only trace: roles and lengths, never message content. */
export const describeInput = (messages) => messages.map((m) => `${m.role}(${m.content.length})`).join(" → ");

export function createTutorService({ llm, memory, trace }) {
  return {
    async chat(conversationId, prompt) {
      const history = await memory.getHistory(conversationId);
      const messages = assembleMessages(history, prompt);
      trace?.(`[model input] ${memory.mode} ${conversationId}: ${describeInput(messages)}`);
      const response = await llm.complete(messages); // throws → nothing below runs → history unchanged
      await memory.saveTurn(conversationId, prompt, response); // only after a successful, non-empty reply
      return response;
    },
    clear: (conversationId) => memory.clear(conversationId),
  };
}
