import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createGeminiGenerator, createGenerator, createOpenAIGenerator } from "../src/llm.js";

const PROMPT = { systemInstruction: "SYSTEM RULES", userContent: "<customer_complaint>hi</customer_complaint>" };

/** Fake SDK client that records the request and returns a canned response. */
function recorder(response) {
  const calls = [];
  return { calls, respond: async (args) => (calls.push(args), response) };
}

describe("OpenAI adapter (default provider)", () => {
  it("maps system instruction → instructions and user content → input", async () => {
    const { calls, respond } = recorder({ output_text: "Dear Rahul, ..." });
    const generate = createOpenAIGenerator({ model: "gpt-test", client: { responses: { create: respond } } });

    assert.equal(await generate(PROMPT), "Dear Rahul, ...");
    assert.deepEqual(calls[0], { model: "gpt-test", instructions: "SYSTEM RULES", input: PROMPT.userContent });
  });

  it("does not send a temperature (reasoning models reject it)", async () => {
    const { calls, respond } = recorder({ output_text: "ok" });
    await createOpenAIGenerator({ model: "m", client: { responses: { create: respond } } })(PROMPT);
    assert.equal("temperature" in calls[0], false);
  });

  it("returns an empty string when there is no text output", async () => {
    const { respond } = recorder({});
    assert.equal(await createOpenAIGenerator({ model: "m", client: { responses: { create: respond } } })(PROMPT), "");
  });
});

describe("Gemini adapter (alternative provider)", () => {
  it("passes the system instruction in config and user content as contents", async () => {
    const { calls, respond } = recorder({ text: "Dear Rahul" });
    const generate = createGeminiGenerator({ model: "gemini-test", client: { models: { generateContent: respond } } });

    assert.equal(await generate(PROMPT), "Dear Rahul");
    assert.equal(calls[0].model, "gemini-test");
    assert.equal(calls[0].contents, PROMPT.userContent);
    assert.equal(calls[0].config.systemInstruction, "SYSTEM RULES");
  });
});

describe("createGenerator", () => {
  it("defaults to OpenAI and builds real clients without network access", () => {
    assert.equal(typeof createGenerator({ apiKey: "sk-test", model: "m", timeoutMs: 1000 }), "function");
    assert.equal(typeof createGenerator({ provider: "gemini", apiKey: "g", model: "m", timeoutMs: 1000 }), "function");
  });

  it("rejects an unsupported provider", () => {
    assert.throws(() => createGenerator({ provider: "other", apiKey: "k", model: "m" }), /Unsupported LLM provider/);
  });
});
