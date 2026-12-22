import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import { createApp } from "../src/app.js";
import Conversation from "../src/models/Conversation.js";
import Message from "../src/models/Message.js";
import { createLlmService } from "../src/services/llm.service.js";
import { captureLogger, connectTestDb, fakeModel, request, skipWithoutMongo, withServer } from "./helpers.js";

function setup(replies) {
  const model = fakeModel(replies);
  const logger = captureLogger();
  return { model, logger, app: createApp({ llm: createLlmService({ model, timeoutMs: 2000 }), logger }) };
}
const chat = (url, conversationId, prompt) => request(url, "POST", "/api/tutor/chat", { conversationId, prompt });
const userTexts = (messages) => messages.filter((m) => m.role === "user").map((m) => m.content);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

describe("W3-03 persistent memory (real MongoDB, fake model)", { skip: skipWithoutMongo }, () => {
  let cleanup;
  before(async () => {
    cleanup = await connectTestDb("w3_03");
    await Promise.all([Conversation.syncIndexes(), Message.syncIndexes()]);
  });
  after(async () => cleanup?.());
  beforeEach(async () => {
    await Promise.all([Conversation.deleteMany({}), Message.deleteMany({})]);
  });

  test("first turn: conversation upserted with title from the first prompt; user/assistant pair stored", async () => {
    const { app } = setup(["Closures capture variables."]);
    const res = await withServer(app, (url) => chat(url, "chat-A", "Explain closures with a small example."));
    assert.deepEqual(res.body, { conversationId: "chat-A", response: "Closures capture variables." });
    const conv = await Conversation.findById("chat-A").lean();
    assert.equal(conv.title, "Explain closures with a small example.");
    const msgs = await Message.find({ conversationId: "chat-A" }).sort({ createdAt: 1, _id: 1 }).lean();
    assert.deepEqual(msgs.map((m) => [m.role, m.content]), [
      ["user", "Explain closures with a small example."],
      ["assistant", "Closures capture variables."],
    ]);
  });

  test("title is truncated to 100 chars and never changes on later turns; updatedAt advances", async () => {
    const { app } = setup(["r1", "r2"]);
    await withServer(app, async (url) => {
      await chat(url, "c", `T${"x".repeat(150)}`);
      const first = await Conversation.findById("c").lean();
      assert.equal(first.title.length, 100);
      await sleep(15);
      await chat(url, "c", "a different second prompt");
      const second = await Conversation.findById("c").lean();
      assert.equal(second.title, first.title);
      assert.ok(second.updatedAt > first.updatedAt);
    });
  });

  test("history loaded from MongoDB is sent in order: system, earlier pairs, current prompt once", async () => {
    const { app, model } = setup(["Example: function outer(){}", "Simpler version"]);
    await withServer(app, async (url) => {
      await chat(url, "c", "Explain closures.");
      await chat(url, "c", "Simplify the previous example.");
    });
    assert.deepEqual(model.calls[1].map((m) => m.role), ["system", "user", "assistant", "user"]);
    assert.equal(model.calls[1][2].content, "Example: function outer(){}");
    assert.equal(model.calls[1].filter((m) => m.content === "Simplify the previous example.").length, 1);
  });

  test("RESTART: a brand-new app instance continues the conversation from the database", async () => {
    await withServer(setup(["Noted: JavaScript"]).app, (url) => chat(url, "chat-A", "My preferred language is JavaScript."));
    const restarted = setup(["You prefer JavaScript"]);
    await withServer(restarted.app, (url) => chat(url, "chat-A", "Which language do I prefer?"));
    assert.deepEqual(userTexts(restarted.model.calls[0]), ["My preferred language is JavaScript.", "Which language do I prefer?"]);
  });

  test("conversations stay isolated", async () => {
    const { app, model } = setup(["a", "b", "a2", "b2"]);
    await withServer(app, async (url) => {
      await chat(url, "chat-A", "JavaScript");
      await chat(url, "chat-B", "Python");
      await chat(url, "chat-A", "which?");
      await chat(url, "chat-B", "which?");
    });
    assert.deepEqual(userTexts(model.calls[2]), ["JavaScript", "which?"]);
    assert.deepEqual(userTexts(model.calls[3]), ["Python", "which?"]);
  });

  test("GET /api/conversations → [{ id, title, updatedAt }] most recently updated first", async () => {
    const { app } = setup(["1", "2", "3"]);
    await withServer(app, async (url) => {
      await chat(url, "older", "first conversation");
      await sleep(15);
      await chat(url, "newer", "second conversation");
      await sleep(15);
      await chat(url, "older", "continue the first"); // bumps "older" to the top
      const list = await request(url, "GET", "/api/conversations");
      assert.equal(list.status, 200);
      assert.deepEqual(list.body.map((c) => c.id), ["older", "newer"]);
      assert.deepEqual(Object.keys(list.body[0]).sort(), ["id", "title", "updatedAt"]);
      assert.equal(list.body[0].title, "first conversation");
    });
  });

  test("GET messages → { conversationId, messages: [{ role, content }] }; unknown 404; invalid 400", async () => {
    const { app } = setup(["answer"]);
    await withServer(app, async (url) => {
      await chat(url, "c1", "question");
      const res = await request(url, "GET", "/api/conversations/c1/messages");
      assert.deepEqual(res.body, { conversationId: "c1", messages: [{ role: "user", content: "question" }, { role: "assistant", content: "answer" }] });
      assert.equal((await request(url, "GET", "/api/conversations/missing/messages")).status, 404);
      assert.equal((await request(url, "GET", "/api/conversations/bad%20id/messages")).status, 400);
    });
  });

  test("same createdAt is ordered by _id (tie-breaker in the sort and the index)", async () => {
    const t = new Date("2026-12-22T10:00:00Z");
    await Conversation.create({ _id: "tie", title: "tie" });
    await Message.collection.insertMany([
      { conversationId: "tie", role: "user", content: "first", createdAt: t, updatedAt: t },
      { conversationId: "tie", role: "assistant", content: "second", createdAt: t, updatedAt: t },
    ]);
    const res = await withServer(setup().app, (url) => request(url, "GET", "/api/conversations/tie/messages"));
    assert.deepEqual(res.body.messages.map((m) => m.content), ["first", "second"]);
  });

  test("compound index { conversationId, createdAt, _id } exists and serves the history query", async () => {
    const indexes = await Message.collection.indexes();
    assert.ok(indexes.some((i) => JSON.stringify(i.key) === JSON.stringify({ conversationId: 1, createdAt: 1, _id: 1 })));
    const plan = await Message.find({ conversationId: "x" }).sort({ createdAt: 1, _id: 1 }).explain("queryPlanner");
    assert.match(JSON.stringify(plan), /conversationId_1_createdAt_1__id_1/);
  });

  test("validation → 400 with no model call and no writes", async () => {
    const { app, model } = setup();
    await withServer(app, async (url) => {
      for (const body of [{ prompt: "hi" }, { conversationId: "a b", prompt: "hi" }, { conversationId: "x".repeat(101), prompt: "hi" }, { conversationId: "ok", prompt: " " }]) {
        assert.equal((await request(url, "POST", "/api/tutor/chat", body)).status, 400);
      }
    });
    assert.equal(model.calls.length, 0);
    assert.equal(await Conversation.countDocuments(), 0);
  });

  test("provider failure / empty reply → 502 and nothing persisted for that turn", async () => {
    const { app } = setup(["ok", new Error("provider down"), "  "]);
    await withServer(app, async (url) => {
      await chat(url, "c", "good turn");
      assert.equal((await chat(url, "c", "fails")).status, 502);
      assert.equal((await chat(url, "new-chat", "empty reply")).status, 502);
    });
    assert.equal(await Message.countDocuments({ conversationId: "c" }), 2);
    assert.equal(await Conversation.exists({ _id: "new-chat" }), null, "no empty conversation created on failure");
  });

  test("database failure → 500 with a generic message (details only in the redacted log)", async (t) => {
    const { app, logger } = setup(["reply"]);
    t.mock.method(Message, "insertMany", async () => {
      throw Object.assign(new Error("write concern failed"), { name: "MongoServerError" });
    });
    const res = await withServer(app, (url) => chat(url, "c", "hi"));
    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "Internal server error" });
    assert.match(logger.lines.join("\n"), /write concern failed/);
  });

  test("DELETE removes one conversation and its messages only (204)", async () => {
    const { app } = setup(["a", "b"]);
    await withServer(app, async (url) => {
      await chat(url, "chat-A", "A");
      await chat(url, "chat-B", "B");
      assert.equal((await request(url, "DELETE", "/api/tutor/conversations/chat-A")).status, 204);
      assert.equal((await request(url, "GET", "/api/conversations/chat-A/messages")).status, 404);
      assert.equal((await request(url, "GET", "/api/conversations/chat-B/messages")).body.messages.length, 2);
    });
  });
});
