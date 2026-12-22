import assert from "node:assert/strict";
import { test } from "node:test";
import { loadConfig } from "../src/config.js";

const base = { OPENAI_API_KEY: "sk-test", OPENAI_MODEL: "gpt-x", MONGO_URI: "mongodb://127.0.0.1/x" };

test("defaults to OpenAI and requires MONGO_URI", () => {
  assert.equal(loadConfig(base).provider, "openai");
  assert.throws(() => loadConfig({ ...base, MONGO_URI: "" }), /MONGO_URI/);
});

test("Gemini needs only Gemini keys; placeholders are rejected", () => {
  const cfg = loadConfig({ LLM_PROVIDER: "gemini", GEMINI_API_KEY: "g", GEMINI_MODEL: "m", MONGO_URI: "mongodb://x" });
  assert.equal(cfg.provider, "gemini");
  assert.throws(() => loadConfig({ ...base, OPENAI_API_KEY: "your-openai-api-key-here" }), /placeholder/);
});
