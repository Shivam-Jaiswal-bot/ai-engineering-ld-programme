const REQUIRED_VARS = ["GEMINI_API_KEY", "GEMINI_MODEL", "TAVILY_API_KEY"];
const DEFAULT_PORT = 3006;
const DEFAULT_TIMEOUT_MS = 60_000;

function parsePositiveInt(raw, fallback, name) {
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return value;
}

/**
 * Validate configuration once at startup (fail fast) rather than discovering
 * a missing key on the first customer request. Values are never logged.
 */
export function loadConfig(env = process.env) {
  const missing = REQUIRED_VARS.filter((name) => !env[name]?.trim());
  if (missing.length) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(", ")}. ` +
        "Copy .env.example to .env and fill in your values.",
    );
  }

  return {
    geminiApiKey: env.GEMINI_API_KEY.trim(),
    geminiModel: env.GEMINI_MODEL.trim(),
    tavilyApiKey: env.TAVILY_API_KEY.trim(),
    port: parsePositiveInt(env.PORT, DEFAULT_PORT, "PORT"),
    timeoutMs: parsePositiveInt(env.AI_TIMEOUT_MS, DEFAULT_TIMEOUT_MS, "AI_TIMEOUT_MS"),
  };
}
