/**
 * Extract plain text from a LangChain message.
 *
 * An AIMessage is an object, not a string. Its `content` is either a string
 * or an array of content blocks. Models (Gemini, OpenAI) can return several kinds of
 * blocks (text, thinking/reasoning, tool calls), so we keep only `text`
 * blocks — never internal reasoning or tool payloads.
 */
export function extractText(message) {
  const content = message?.content;
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";

  return content
    .map((part) => (typeof part === "string" ? part : part?.type === "text" ? part.text : ""))
    .filter((text) => typeof text === "string")
    .join("")
    .trim();
}
