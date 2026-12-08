import { runAgent } from "./agent-runner.js";
import { enforceUrlGrounding, summarizeSearches } from "./grounding.js";
import { buildUserMessage } from "./prompt.js";

export const NO_EVIDENCE_DISCLOSURE =
  "Note: Live job-market search was unavailable or returned no results for this request, " +
  "so the market requirements above are general guidance and are not backed by retrieved sources.";

/**
 * Runs the research agent, then applies deterministic grounding checks
 * to its final text before anything reaches the client.
 */
export function createCareerService({ agent, logger = console, timeoutMs, now = () => new Date() }) {
  return {
    async analyze(profile) {
      const prompt = buildUserMessage(profile, now());
      const { text, messages } = await runAgent(agent, prompt, { logger, timeoutMs, recursionLimit: 20 });

      const searches = summarizeSearches(messages);
      const { text: grounded, removed } = enforceUrlGrounding(text, searches.retrievedUrls);

      if (removed.length) {
        logger.warn(`[grounding] removed ${removed.length} URL(s) not present in search results: ${removed.join(", ")}`);
      }
      if (searches.succeeded === 0) {
        logger.warn(`[grounding] no successful search (${searches.attempted} attempted); appending disclosure`);
        return `${grounded}\n\n${NO_EVIDENCE_DISCLOSURE}`;
      }
      return grounded;
    },
  };
}
