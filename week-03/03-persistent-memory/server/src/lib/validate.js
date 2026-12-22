import { ValidationError } from "../errors.js";

export const ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/;
export const MAX_PROMPT = 4000;

export function requireConversationId(value) {
  if (typeof value !== "string" || !ID_PATTERN.test(value)) {
    throw new ValidationError("conversationId must be 1–100 letters, digits, hyphens or underscores", ["conversationId"]);
  }
  return value;
}

export function requirePrompt(value) {
  if (typeof value !== "string" || !value.trim()) throw new ValidationError("prompt is required", ["prompt"]);
  if (value.length > MAX_PROMPT) throw new ValidationError(`prompt must be at most ${MAX_PROMPT} characters`, ["prompt"]);
  return value.trim();
}
