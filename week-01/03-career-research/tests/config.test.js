import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadConfig } from "../src/config.js";

// Extra variables some assignments require (e.g. TAVILY_API_KEY); empty here.
const EXTRA = { TAVILY_API_KEY: "tvly-test" };
const OPENAI = { OPENAI_API_KEY: "sk-test", OPENAI_MODEL: "gpt-test", ...EXTRA };
const GEMINI = { LLM_PROVIDER: "gemini", GEMINI_API_KEY: "g-test", GEMINI_MODEL: "gemini-test", ...EXTRA };

describe("loadConfig", () => {
  it("defaults to the OpenAI provider", () => {
    const config = loadConfig(OPENAI);
    assert.equal(config.provider, "openai");
    assert.equal(config.apiKey, "sk-test");
    assert.equal(config.model, "gpt-test");
  });

  it("selects Gemini when LLM_PROVIDER=gemini (case-insensitive)", () => {
    const config = loadConfig({ ...GEMINI, LLM_PROVIDER: " Gemini " });
    assert.deepEqual([config.provider, config.apiKey, config.model], ["gemini", "g-test", "gemini-test"]);
  });

  it("requires only the selected provider's variables", () => {
    assert.doesNotThrow(() => loadConfig(OPENAI)); // no Gemini vars needed
    assert.doesNotThrow(() => loadConfig(GEMINI)); // no OpenAI vars needed
  });

  it("lists every missing variable for the selected provider without echoing values", () => {
    assert.throws(() => loadConfig({ ...EXTRA }), /OPENAI_API_KEY, OPENAI_MODEL/);
    assert.throws(() => loadConfig({ ...EXTRA, LLM_PROVIDER: "gemini" }), /GEMINI_API_KEY, GEMINI_MODEL/);
  });

  it("treats whitespace-only values as missing", () => {
    assert.throws(() => loadConfig({ ...OPENAI, OPENAI_API_KEY: "  " }), /OPENAI_API_KEY/);
  });

  it("rejects placeholder values copied from .env.example", () => {
    assert.throws(
      () => loadConfig({ ...OPENAI, OPENAI_API_KEY: "your-openai-api-key-here" }),
      /Replace the placeholder value\(s\) in .env for: OPENAI_API_KEY/,
    );
  });

  it("rejects an unknown provider", () => {
    assert.throws(() => loadConfig({ ...OPENAI, LLM_PROVIDER: "claude" }), /LLM_PROVIDER must be one of: openai, gemini/);
  });

  it("applies defaults and parses optional numbers", () => {
    const config = loadConfig({ ...OPENAI, PORT: "4000" });
    assert.equal(config.port, 4000);
    assert.ok(Number.isInteger(config.timeoutMs) && config.timeoutMs > 0);
  });

  it("rejects an invalid PORT", () => {
    assert.throws(() => loadConfig({ ...OPENAI, PORT: "abc" }), /PORT/);
  });
});

describe("loadConfig (Tavily)", () => {
  it("requires TAVILY_API_KEY for either provider and exposes it trimmed", () => {
    assert.throws(() => loadConfig({ ...OPENAI, TAVILY_API_KEY: undefined }), /TAVILY_API_KEY/);
    assert.equal(loadConfig({ ...GEMINI, TAVILY_API_KEY: " t " }).tavilyApiKey, "t");
  });
});
