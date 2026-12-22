import { ChatGoogle } from "@langchain/google";
import { ChatOpenAI } from "@langchain/openai";

/**
 * Create the LangChain chat model ONCE at startup and reuse it per request.
 *
 * This is where LangChain pays off: ChatOpenAI and ChatGoogle expose the
 * same chat-model interface (invoke, bindTools, ...), so agents, tools and
 * services are identical for both providers. Only this factory knows which
 * provider is in use.
 *
 * Provider notes:
 * - OpenAI (default): no temperature is sent, because GPT-5-family reasoning
 *   models reject custom temperatures. Determinism comes from tools and
 *   prompts, not sampling settings.
 * - Gemini: the key is passed explicitly (ChatGoogle would otherwise read
 *   GOOGLE_API_KEY); temperature is honoured.
 */
export function createChatModel({ provider = "openai", apiKey, model, temperature = 0 }) {
  if (provider === "openai") {
    return new ChatOpenAI({ model, apiKey, maxRetries: 2 });
  }
  if (provider === "gemini") {
    return new ChatGoogle({ model, apiKey, temperature, maxRetries: 2, maxOutputTokens: 4096 });
  }
  throw new Error(`Unsupported LLM provider: ${provider}`);
}
