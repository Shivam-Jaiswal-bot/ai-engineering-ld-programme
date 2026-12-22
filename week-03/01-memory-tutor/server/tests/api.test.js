import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createApp } from "../src/app.js";
import { createMemory } from "../src/memory/index.js";
import { createLlmService } from "../src/services/llm.service.js";
import { TUTOR_SYSTEM_PROMPT } from "../src/prompts/tutor.prompt.js";
import { captureLogger, fakeModel, request, withServer } from "./helpers.js";

function setup({ mode = "map", replies, memory = createMemory(mode) } = {}) {
  const model = fakeModel(replies);
  const logger = captureLogger();
  const traces = [];
  const app = createApp({ llm: createLlmService({ model, timeoutMs: 2000 }), memory, logger, trace: (l) => traces.push(l) });
  return { app, model, memory, logger, traces };
}
const chat = (url, conversationId, prompt) => request(url, "POST", "/api/tutor/chat", { conversationId, prompt });
const userTexts = (messages) => messages.filter((m) => m.role === "user").map((m) => m.content);

describe("W3-01 tutor API", () => {
  test("stateless stage: the model sees system + current prompt only", async () => {
    const { app, model } = setup({ mode: "stateless", replies: ["Noted", "I don't know"] });
    await withServer(app, async (url) => {
      await chat(url, "chat-1", "My preferred language is JavaScript.");
      await chat(url, "chat-1", "Which language do I prefer?");
    });
    assert.deepEqual(model.calls[1].map((m) => m.role), ["system", "user"]);
  });

  test("Map: A recalls JavaScript, B recalls Python, neither sees the other", async () => {
    const { app, model } = setup({ replies: ["ok-A", "ok-B", "JavaScript", "Python"] });
    await withServer(app, async (url) => {
      await chat(url, "chat-A", "My preferred language is JavaScript.");
      await chat(url, "chat-B", "My preferred language is Python.");
      const a = await chat(url, "chat-A", "Which language do I prefer?");
      assert.deepEqual(a.body, { conversationId: "chat-A", response: "JavaScript" });
      await chat(url, "chat-B", "Which language do I prefer?");
    });
    const [, , aInput, bInput] = model.calls;
    assert.deepEqual(userTexts(aInput), ["My preferred language is JavaScript.", "Which language do I prefer?"]);
    assert.deepEqual(userTexts(bInput), ["My preferred language is Python.", "Which language do I prefer?"]);
  });

  test("message order: system, history in chronological order, current prompt exactly once", async () => {
    const { app, model } = setup({ replies: ["Example: function outer(){…}", "Simpler: …"] });
    await withServer(app, async (url) => {
      await chat(url, "c", "Explain closures with a small example.");
      await chat(url, "c", "Simplify the previous example.");
    });
    const input = model.calls[1];
    assert.deepEqual(input.map((m) => m.role), ["system", "user", "assistant", "user"]);
    assert.equal(input[0].content, TUTOR_SYSTEM_PROMPT);
    assert.equal(input[2].content, "Example: function outer(){…}", "previous assistant message is supplied");
    assert.equal(input.filter((m) => m.content === "Simplify the previous example.").length, 1);
  });

  test("array stage: B's request contains A's history (unsafe, demonstrated)", async () => {
    const { app, model } = setup({ mode: "array", replies: ["ok", "ok"] });
    await withServer(app, async (url) => {
      await chat(url, "chat-A", "My preferred language is JavaScript.");
      await chat(url, "chat-B", "Which language do I prefer?");
    });
    assert.ok(userTexts(model.calls[1]).includes("My preferred language is JavaScript."));
  });

  test("DELETE clears A only (204); reusing A starts empty; B unaffected", async () => {
    const { app, model } = setup({ replies: ["r1", "r2", "r3", "r4"] });
    await withServer(app, async (url) => {
      await chat(url, "chat-A", "fact A");
      await chat(url, "chat-B", "fact B");
      const del = await request(url, "DELETE", "/api/tutor/conversations/chat-A");
      assert.equal(del.status, 204);
      assert.equal((await request(url, "DELETE", "/api/tutor/conversations/never-used")).status, 204);
      await chat(url, "chat-A", "after clear");
      await chat(url, "chat-B", "still there?");
    });
    assert.deepEqual(model.calls[2].map((m) => m.role), ["system", "user"]);
    assert.deepEqual(userTexts(model.calls[3]), ["fact B", "still there?"]);
  });

  test("restart (new app + new Map) → previous histories are gone", async () => {
    const first = setup({ replies: ["ok"] });
    await withServer(first.app, (url) => chat(url, "chat-A", "remember me"));
    const restarted = setup({ replies: ["?"] });
    await withServer(restarted.app, (url) => chat(url, "chat-A", "what did I say?"));
    assert.deepEqual(restarted.model.calls[0].map((m) => m.role), ["system", "user"]);
  });

  test("missing/invalid ID or empty prompt → 400 and no model call", async () => {
    const { app, model } = setup();
    await withServer(app, async (url) => {
      for (const body of [
        { prompt: "hi" },
        { conversationId: "", prompt: "hi" },
        { conversationId: "has space", prompt: "hi" },
        { conversationId: "x".repeat(101), prompt: "hi" },
        { conversationId: "../etc", prompt: "hi" },
        { conversationId: "ok", prompt: "   " },
        { conversationId: "ok" },
        { conversationId: "ok", prompt: "x".repeat(4001) },
      ]) {
        assert.equal((await request(url, "POST", "/api/tutor/chat", body)).status, 400, JSON.stringify(body).slice(0, 60));
      }
      assert.equal((await request(url, "DELETE", "/api/tutor/conversations/bad%20id")).status, 400);
    });
    assert.equal(model.calls.length, 0);
  });

  test("model failure → 502 and the successful-turn history is unchanged", async () => {
    const { app, memory, model } = setup({ replies: ["first answer", new Error("provider down"), "   ", "third"] });
    await withServer(app, async (url) => {
      await chat(url, "c", "turn 1");
      assert.equal((await chat(url, "c", "turn 2 (fails)")).status, 502);
      assert.equal((await chat(url, "c", "turn 3 (empty)")).status, 502);
      await chat(url, "c", "turn 4");
    });
    assert.deepEqual(userTexts(model.calls[3]), ["turn 1", "turn 4"], "failed prompts never enter history");
    assert.equal(memory.getHistory("c").length, 4);
  });

  test("trace logs the input SHAPE only, never the conversation text", async () => {
    const { app, traces } = setup({ replies: ["secret-ish reply"] });
    await withServer(app, (url) => chat(url, "c", "my synthetic private note"));
    assert.match(traces[0], /map c: system\(\d+\) → user\(25\)/);
    assert.ok(traces.every((t) => !t.includes("synthetic private note")));
  });
});
