/**
 * Remove credentials from text before it is logged.
 *
 * Why this exists: some providers echo the key back in error messages.
 * OpenAI's 401, for example, says "Incorrect API key provided: sk-…".
 * Logs are often shipped to third-party tools and read by many people,
 * so secrets must never reach them, even partially masked.
 */
const SECRET_PATTERNS = [
  [/\bsk-[A-Za-z0-9_\-*.]{4,}/g, "sk-[REDACTED]"], // OpenAI keys (sk-, sk-proj-, …)
  [/\bAIza[0-9A-Za-z_-]{20,}/g, "AIza[REDACTED]"], // Google API keys
  [/\btvly-[A-Za-z0-9_-]{4,}/g, "tvly-[REDACTED]"], // Tavily keys
  [/(api key provided:\s*)\S+/gi, "$1[REDACTED]"], // "Incorrect API key provided: <anything>"
  [/([?&](?:key|api_key|apikey)=)[^&\s"']+/gi, "$1[REDACTED]"], // keys in URLs
  [/(Bearer\s+)[A-Za-z0-9._\-~+/]+=*/g, "$1[REDACTED]"], // Authorization headers
];

export function redactSecrets(text) {
  return SECRET_PATTERNS.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), String(text));
}
