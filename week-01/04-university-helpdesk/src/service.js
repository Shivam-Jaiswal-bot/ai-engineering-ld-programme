import { runAgent } from "./agent-runner.js";

/** Thin domain service: one prompt in, the agent's final answer text out. */
export function createChatService({ agent, logger = console, timeoutMs }) {
  return {
    async chat(prompt) {
      const { text } = await runAgent(agent, prompt, { logger, timeoutMs });
      return text;
    },
  };
}
