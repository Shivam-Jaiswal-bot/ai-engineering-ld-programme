const DEFAULT_PORT = 3001;
const DEFAULT_TIMEOUT_MS = 30_000;
const REQUIRES_TAVILY = false;

/** OpenAI is the default provider; Gemini is the alternative. */
export const DEFAULT_PROVIDER = "openai";

/** Environment variables each provider needs. Only the SELECTED provider's are required. */
export const PROVIDER_ENV = Object.freeze({
  openai: { apiKey: "OPENAI_API_KEY", model: "OPENAI_MODEL" },
  gemini: { apiKey: "GEMINI_API_KEY", model: "GEMINI_MODEL" },
});

export const SUPPORTED_PROVIDERS = Object.freeze(Object.keys(PROVIDER_ENV));

/** Matches the dummy values shipped in .env.example, e.g. "your-openai-api-key-here". */
const PLACEHOLDER_PATTERN = /^your-.*-here$/i;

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
 * a missing key on the first request. Secret values are never logged.
 */
export function loadConfig(env = process.env) {
  const provider = (env.LLM_PROVIDER?.trim() || DEFAULT_PROVIDER).toLowerCase();
  if (!SUPPORTED_PROVIDERS.includes(provider)) {
    throw new Error(`LLM_PROVIDER must be one of: ${SUPPORTED_PROVIDERS.join(", ")} (got "${provider}")`);
  }

  const vars = PROVIDER_ENV[provider];
  const required = [vars.apiKey, vars.model, ...(REQUIRES_TAVILY ? ["TAVILY_API_KEY"] : [])];
  const missing = required.filter((name) => !env[name]?.trim());
  if (missing.length) {
    throw new Error(
      `Missing required environment variable(s) for LLM_PROVIDER=${provider}: ${missing.join(", ")}. ` +
        "Copy .env.example to .env and fill in your values.",
    );
  }

  const placeholders = required.filter((name) => PLACEHOLDER_PATTERN.test(env[name].trim()));
  if (placeholders.length) {
    throw new Error(`Replace the placeholder value(s) in .env for: ${placeholders.join(", ")}`);
  }

  const config = {
    provider,
    apiKey: env[vars.apiKey].trim(),
    model: env[vars.model].trim(),
    port: parsePositiveInt(env.PORT, DEFAULT_PORT, "PORT"),
    timeoutMs: parsePositiveInt(env.AI_TIMEOUT_MS, DEFAULT_TIMEOUT_MS, "AI_TIMEOUT_MS"),
  };
  if (REQUIRES_TAVILY) config.tavilyApiKey = env.TAVILY_API_KEY.trim();
  return config;
}
