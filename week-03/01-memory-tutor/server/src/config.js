const DEFAULT_PORT = 3301;
const DEFAULT_TIMEOUT_MS = 60_000;

/** OpenAI is the default provider; Gemini (used in class) is the alternative. */
export const DEFAULT_PROVIDER = "openai";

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
  if (!Number.isInteger(value) || value <= 0) throw new Error(`${name} must be a positive integer`);
  return value;
}

export const MEMORY_MODES = Object.freeze(["stateless", "array", "map"]);

function parseMemoryMode(raw) {
  const mode = (raw?.trim() || "map").toLowerCase();
  if (!MEMORY_MODES.includes(mode)) throw new Error(`MEMORY_MODE must be one of: ${MEMORY_MODES.join(", ")}`);
  return mode;
}

/** Validate configuration once at startup (fail fast). Secret values are never logged. */
export function loadConfig(env = process.env) {
  const provider = (env.LLM_PROVIDER?.trim() || DEFAULT_PROVIDER).toLowerCase();
  if (!SUPPORTED_PROVIDERS.includes(provider)) {
    throw new Error(`LLM_PROVIDER must be one of: ${SUPPORTED_PROVIDERS.join(", ")} (got "${provider}")`);
  }
  const vars = PROVIDER_ENV[provider];
  const required = [vars.apiKey, vars.model];
  const missing = required.filter((name) => !env[name]?.trim());
  if (missing.length) {
    throw new Error(
      `Missing required environment variable(s) for LLM_PROVIDER=${provider}: ${missing.join(", ")}. ` +
        "Copy .env.example to .env and fill in your values.",
    );
  }
  const placeholders = required.filter((name) => PLACEHOLDER_PATTERN.test(env[name].trim()));
  if (placeholders.length) throw new Error(`Replace the placeholder value(s) in .env for: ${placeholders.join(", ")}`);

  return {
    provider,
    apiKey: env[vars.apiKey].trim(),
    model: env[vars.model].trim(),
    memoryMode: parseMemoryMode(env.MEMORY_MODE),
    port: parsePositiveInt(env.PORT, DEFAULT_PORT, "PORT"),
    timeoutMs: parsePositiveInt(env.AI_TIMEOUT_MS, DEFAULT_TIMEOUT_MS, "AI_TIMEOUT_MS"),
  };
}
