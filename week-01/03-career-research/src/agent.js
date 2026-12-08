import { createAgent } from "langchain";
import { TavilySearch } from "@langchain/tavily";
import { SYSTEM_PROMPT } from "./prompt.js";

/**
 * Tavily retrieves web pages; the LLM interprets them. These options shape
 * the search (how many results, how deep). They do not make any individual
 * result true, which is why grounding checks still run afterwards.
 */
export function createSearchTool({ apiKey }) {
  return new TavilySearch({ tavilyApiKey: apiKey, maxResults: 5, topic: "general", searchDepth: "basic" });
}

export function createCareerAgent({ model, tools }) {
  return createAgent({ model, tools, systemPrompt: SYSTEM_PROMPT });
}
