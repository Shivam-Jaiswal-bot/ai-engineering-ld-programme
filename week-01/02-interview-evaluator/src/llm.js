import { ChatGoogle } from "@langchain/google";

/**
 * Create the LangChain chat model ONCE at startup and reuse it.
 *
 * Unlike the native SDK (Assignment 01), LangChain gives every provider the
 * same chat-model interface (`invoke`, `bindTools`, ...), so swapping Gemini
 * for another provider would only change this file.
 *
 * The API key is passed explicitly: ChatGoogle would otherwise look for
 * GOOGLE_API_KEY, while this project standardises on GEMINI_API_KEY.
 */
export function createChatModel({ apiKey, model }) {
  return new ChatGoogle({
    model,
    apiKey,
    // Low temperature narrows score variation between runs (no guarantee).
    temperature: 0.2,
    maxRetries: 2,
    maxOutputTokens: 2048,
  });
}
