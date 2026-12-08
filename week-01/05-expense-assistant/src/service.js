import { runAgent } from "./agent-runner.js";

/**
 * One prompt in, the agent's final answer out. The write permission travels
 * as per-request *context* (read by the add_expense tool), never through the
 * prompt text, so the model cannot grant itself permission.
 */
export function createChatService({ agent, logger = console, timeoutMs }) {
  return {
    async chat(prompt, { authorizeWrites = false } = {}) {
      const { text } = await runAgent(agent, prompt, {
        logger,
        timeoutMs,
        context: { allowWrites: authorizeWrites === true },
      });
      return text;
    },
  };
}
