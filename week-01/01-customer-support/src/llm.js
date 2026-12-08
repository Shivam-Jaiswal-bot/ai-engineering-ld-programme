import { GoogleGenAI } from "@google/genai";

/**
 * Adapter around the native Gemini SDK. The client is created ONCE (here,
 * at startup) and reused for every request: it holds the key and HTTP
 * configuration, so rebuilding it per request is wasted work.
 *
 * The returned function has a tiny, provider-neutral signature
 * ({ systemInstruction, userContent }) => Promise<string>, which is what the
 * service depends on. Tests substitute a fake with the same shape.
 */
export function createGeminiGenerator({ apiKey, model, timeoutMs }) {
  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: timeoutMs } });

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
    // `.text` concatenates the text parts of the first candidate; it is
    // undefined when the model returns no text (e.g. blocked by safety).
    return result.text ?? "";
  };
}
