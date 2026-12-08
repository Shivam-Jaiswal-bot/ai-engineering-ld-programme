import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it("lists every missing variable without echoing values", () => {
    assert.throws(() => loadConfig({}), /GEMINI_API_KEY, GEMINI_MODEL, TAVILY_API_KEY/);
  });

  it("treats whitespace-only values as missing", () => {
    assert.throws(() => loadConfig({ GEMINI_API_KEY: "  ", GEMINI_MODEL: "m" }), /GEMINI_API_KEY/);
  });

  it("applies defaults and parses optional numbers", () => {
    const config = loadConfig({ GEMINI_API_KEY: "k", GEMINI_MODEL: "m", TAVILY_API_KEY: "t", PORT: "4000" });
    assert.equal(config.port, 4000);
    assert.equal(config.timeoutMs, 60_000);
  });

  it("rejects an invalid PORT", () => {
    assert.throws(() => loadConfig({ GEMINI_API_KEY: "k", GEMINI_MODEL: "m", TAVILY_API_KEY: "t", PORT: "abc" }), /PORT/);
  });
});

describe("loadConfig (Tavily)", () => {
  it("requires TAVILY_API_KEY and exposes it", () => {
    assert.throws(() => loadConfig({ GEMINI_API_KEY: "k", GEMINI_MODEL: "m" }), /TAVILY_API_KEY/);
    assert.equal(loadConfig({ GEMINI_API_KEY: "k", GEMINI_MODEL: "m", TAVILY_API_KEY: " t " }).tavilyApiKey, "t");
  });
});
