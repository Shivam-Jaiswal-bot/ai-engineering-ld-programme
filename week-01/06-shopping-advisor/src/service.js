import { runAgent } from "./agent-runner.js";
import { enforceUrlGrounding, summarizeSearches } from "./grounding.js";

export const SEARCH_FAILED_DISCLOSURE =
  "Note: The external price search did not return usable results, so no online prices could be verified for this answer.";

/**
 * Runs the shopping agent, then applies deterministic grounding:
 * - URLs not returned by web search are removed;
 * - if the agent attempted a web search and every attempt failed, a
 *   disclosure is appended. Internal-only answers (no search attempted)
 *   are left untouched, because skipping the web is correct for them.
 */
export function createChatService({ agent, logger = console, timeoutMs }) {
  return {
    async chat(prompt) {
      const { text, messages } = await runAgent(agent, prompt, { logger, timeoutMs, recursionLimit: 20 });
      const searches = summarizeSearches(messages);
      const { text: grounded, removed } = enforceUrlGrounding(text, searches.retrievedUrls);

      if (removed.length) {
        logger.warn(`[grounding] removed ${removed.length} URL(s) not present in search results: ${removed.join(", ")}`);
      }
      if (searches.attempted > 0 && searches.succeeded === 0) {
        logger.warn(`[grounding] all ${searches.attempted} web search(es) failed; appending disclosure`);
        return `${grounded}\n\n${SEARCH_FAILED_DISCLOSURE}`;
      }
      return grounded;
    },
  };
}
