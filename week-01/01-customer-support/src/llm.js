import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";

/**
 * Provider adapters around the NATIVE SDKs (no LangChain in this assignment).
 *
 * Each adapter returns a function with the same provider-neutral signature:
 *   ({ systemInstruction, userContent }) => Promise<string>
 * The service only depends on that signature, so switching provider is a
 * configuration change, not a code change (Strategy / Adapter pattern).
 *
 * Clients are created ONCE at startup and reused for every request. Tests
 * inject a fake `client` to verify exactly what is sent, without network.
 */

/** OpenAI Responses API: `instructions` = system prompt, `input` = user content. */
export function createOpenAIGenerator({ apiKey, model, timeoutMs, client }) {
  const openai = client ?? new OpenAI({ apiKey, timeout: timeoutMs, maxRetries: 2 });

  return async function generate({ systemInstruction, userContent }) {
    // No temperature is sent: GPT-5-family reasoning models reject custom
    // temperatures. Consistency comes from the policy-grounded prompt instead.
    const response = await openai.responses.create({
      model,
      instructions: systemInstruction,
      input: userContent,
    });
    // `output_text` concatenates all text output items ("" if there are none).
    return response.output_text ?? "";
  };
}

/** Gemini generateContent API: `systemInstruction` in config, user content in `contents`. */
export function createGeminiGenerator({ apiKey, model, timeoutMs, client }) {
  const ai = client ?? new GoogleGenAI({ apiKey, httpOptions: { timeout: timeoutMs } });

  return async function generate({ systemInstruction, userContent }) {
    const result = await ai.models.generateContent({
      model,
      contents: userContent,
      config: {
        systemInstruction,
        // Low temperature: support replies should be consistent and factual.
        // (Temperature reduces variation; it does NOT guarantee correctness.)
        temperature: 0.3,
        maxOutputTokens: 2048,
      },
    });
    // `.text` is undefined when the model returns no text (e.g. blocked by safety).
    return result.text ?? "";
  };
}

const ADAPTERS = Object.freeze({ openai: createOpenAIGenerator, gemini: createGeminiGenerator });

/** Pick the adapter for the configured provider (OpenAI by default). */
export function createGenerator({ provider = "openai", ...options }) {
  const create = ADAPTERS[provider];
  if (!create) throw new Error(`Unsupported LLM provider: ${provider}`);
  return create(options);
}
