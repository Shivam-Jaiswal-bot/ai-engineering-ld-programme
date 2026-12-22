import { UpstreamError } from "../errors.js";

/** LangChain returns an AIMessage; `.text` flattens content parts. Fakes may return `{ text }`. */
export function extractText(result) {
  if (typeof result?.text === "string") return result.text;
  if (typeof result?.content === "string") return result.content;
  if (Array.isArray(result?.content)) {
    return result.content.map((part) => (typeof part === "string" ? part : (part?.text ?? ""))).join("");
  }
  return "";
}

/**
 * The one place that talks to the chat model. Every caller gets the same
 * guarantees: a timeout, provider errors mapped to UpstreamError (HTTP 502),
 * and empty output treated as a failure, so nothing empty is ever saved.
 * Only the final text is returned, never raw provider metadata.
 */
export function createLlmService({ model, timeoutMs = 60_000 }) {
  if (typeof model?.invoke !== "function") throw new TypeError("createLlmService requires a chat model with invoke()");
  return {
    async complete(messages) {
      let result;
      try {
        result = await model.invoke(messages, { signal: AbortSignal.timeout(timeoutMs) });
      } catch (error) {
        throw new UpstreamError("AI provider request failed", { cause: error });
      }
      const text = extractText(result).trim();
      if (!text) throw new UpstreamError("AI returned an empty response");
      return text;
    },
  };
}
