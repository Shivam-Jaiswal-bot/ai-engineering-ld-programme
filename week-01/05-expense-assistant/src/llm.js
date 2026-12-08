import { ChatGoogle } from "@langchain/google";

/**
 * Create the LangChain Gemini chat model once and reuse it for every request.
 * The key is passed explicitly (ChatGoogle would otherwise read GOOGLE_API_KEY).
 * Temperature 0 suits tool-grounded factual answers.
 */
export function createChatModel({ apiKey, model, temperature = 0 }) {
  return new ChatGoogle({ model, apiKey, temperature, maxRetries: 2, maxOutputTokens: 4096 });
}
