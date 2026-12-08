import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ChatGoogle } from "@langchain/google";
import { ChatOpenAI } from "@langchain/openai";
import { createChatModel } from "../src/llm.js";

describe("createChatModel", () => {
  it("defaults to OpenAI (ChatOpenAI) and sends no temperature", () => {
    const llm = createChatModel({ apiKey: "sk-test", model: "gpt-test" });
    assert.ok(llm instanceof ChatOpenAI);
    assert.equal(llm.model, "gpt-test");
    assert.equal(llm.invocationParams({}).temperature, undefined);
  });

  it("builds ChatGoogle for provider=gemini", () => {
    assert.ok(createChatModel({ provider: "gemini", apiKey: "g-test", model: "gemini-test" }) instanceof ChatGoogle);
  });

  it("supports tool calling for both providers (required by createAgent)", () => {
    for (const provider of ["openai", "gemini"]) {
      assert.equal(typeof createChatModel({ provider, apiKey: "k", model: "m" }).bindTools, "function");
    }
  });

  it("rejects an unsupported provider", () => {
    assert.throws(() => createChatModel({ provider: "other", apiKey: "k", model: "m" }), /Unsupported LLM provider/);
  });
});
