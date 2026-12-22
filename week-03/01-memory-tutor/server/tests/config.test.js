import assert from "node:assert/strict";
import { test } from "node:test";
import { loadConfig } from "../src/config.js";

const base = { OPENAI_API_KEY: "sk-test", OPENAI_MODEL: "gpt-x" };

test("defaults to OpenAI with Map memory; MEMORY_MODE is validated", () => {
  const cfg = loadConfig(base);
  assert.equal(cfg.provider, "openai");
  assert.equal(cfg.memoryMode, "map");
  assert.equal(loadConfig({ ...base, MEMORY_MODE: "array" }).memoryMode, "array");
  assert.throws(() => loadConfig({ ...base, MEMORY_MODE: "redis" }), /MEMORY_MODE/);
});

test("Gemini needs only Gemini keys; placeholders are rejected", () => {
  const cfg = loadConfig({ LLM_PROVIDER: "gemini", GEMINI_API_KEY: "g", GEMINI_MODEL: "m" });
  assert.equal(cfg.provider, "gemini");
  assert.throws(() => loadConfig({ ...base, OPENAI_API_KEY: "your-openai-api-key-here" }), /placeholder/);
});
