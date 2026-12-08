import { tool } from "langchain";
import { z } from "zod";

export const UNIVERSITY_TOOL_NAME = "get_university_information";

/**
 * Wrap the lookup as a LangChain tool.
 *
 * - name/description/schema are what the LLM sees when deciding to call it.
 * - the callback runs on OUR server; the model only *requests* the call.
 * - Zod validates the arguments the model sends. It guarantees a well-formed
 *   topic string, not that a policy for that topic exists.
 */
export function createUniversityTool({ lookup, availableTopics }) {
  return tool(async ({ topic }) => JSON.stringify(lookup(topic)), {
    name: UNIVERSITY_TOOL_NAME,
    description:
      "Retrieve the official university policy or information for ONE topic. " +
      `Known topics: ${availableTopics.join(", ")}. ` +
      "Call it once per topic; for questions about several topics, call it several times. " +
      'Returns JSON: {"found": true, "information": ...} or {"found": false, ...}.',
    schema: z.object({
      topic: z
        .string()
        .trim()
        .min(1)
        .max(100)
        .describe("A single university topic, for example 'attendance', 'fees' or 'library'."),
    }),
  });
}
