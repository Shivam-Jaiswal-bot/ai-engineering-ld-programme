import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { addChat, appendMessage, initialState, markLastUserFailed, removeChat, selectChat, titleFrom } from "../src/lib/chats.js";

describe("chat state", () => {
  test("initial state has one empty active chat with the given UUID", () => {
    const s = initialState("uuid-a");
    assert.equal(s.activeId, "uuid-a");
    assert.deepEqual(s.chats["uuid-a"].messages, []);
  });

  test("New Chat: new ID, blank transcript, becomes active and first in the list", () => {
    const s = addChat(appendMessage(initialState("a"), "a", { role: "user", content: "hi" }), "b");
    assert.equal(s.activeId, "b");
    assert.deepEqual(s.order, ["b", "a"]);
    assert.deepEqual(s.chats.b.messages, []);
    assert.equal(s.chats.a.messages.length, 1, "A untouched");
  });

  test("a reply is appended to the ORIGINATING chat even if another chat is active", () => {
    let s = initialState("a");
    s = appendMessage(s, "a", { role: "user", content: "question for A" });
    s = addChat(s, "b"); // user switched away while A was pending
    s = appendMessage(s, "a", { role: "assistant", content: "answer for A" });
    assert.deepEqual(s.chats.a.messages.map((m) => m.role), ["user", "assistant"]);
    assert.deepEqual(s.chats.b.messages, []);
    assert.equal(s.activeId, "b");
  });

  test("switching back restores the transcript (derived from activeId)", () => {
    let s = appendMessage(initialState("a"), "a", { role: "user", content: "A1" });
    s = selectChat(addChat(s, "b"), "a");
    assert.equal(s.chats[s.activeId].messages[0].content, "A1");
    assert.equal(selectChat(s, "missing"), s);
  });

  test("title comes from the first user message only, truncated", () => {
    let s = appendMessage(initialState("a"), "a", { role: "user", content: "  Explain   closures please " });
    s = appendMessage(s, "a", { role: "user", content: "second" });
    assert.equal(s.chats.a.title, "Explain closures please");
    assert.equal(titleFrom("x".repeat(60)).length, 40);
  });

  test("failure marks the user message; no assistant message is fabricated", () => {
    let s = appendMessage(initialState("a"), "a", { role: "user", content: "q" });
    s = markLastUserFailed(s, "a", "AI service failed");
    assert.deepEqual(s.chats.a.messages, [{ role: "user", content: "q", failed: true, error: "AI service failed" }]);
  });

  test("state updates are immutable", () => {
    const before = initialState("a");
    const snapshot = JSON.stringify(before);
    appendMessage(before, "a", { role: "user", content: "x" });
    addChat(before, "b");
    assert.equal(JSON.stringify(before), snapshot);
  });

  test("late reply for a deleted chat is dropped; deleting the last chat creates a fresh one", () => {
    let s = addChat(initialState("a"), "b");
    s = removeChat(s, "a", "unused");
    assert.equal(appendMessage(s, "a", { role: "assistant", content: "late" }), s);
    s = removeChat(s, "b", "c");
    assert.deepEqual(s.order, ["c"]);
    assert.equal(s.activeId, "c");
  });
});

describe("persistence bonus helpers", async () => {
  const { hydrate, setMessages } = await import("../src/lib/chats.js");

  test("hydrate builds the sidebar newest-first with unloaded transcripts", () => {
    const s = hydrate([{ id: "n", title: "newest" }, { id: "o", title: "older" }], "unused");
    assert.deepEqual(s.order, ["n", "o"]);
    assert.equal(s.activeId, "n");
    assert.equal(s.chats.o.messages, null);
  });

  test("hydrate with no saved conversations starts a fresh chat", () => {
    assert.deepEqual(hydrate([], "fresh").order, ["fresh"]);
  });

  test("setMessages fills one transcript and ignores unknown chats", () => {
    let s = hydrate([{ id: "a", title: "A" }], "x");
    s = setMessages(s, "a", [{ role: "user", content: "hi" }]);
    assert.equal(s.chats.a.messages.length, 1);
    assert.equal(setMessages(s, "zzz", []), s);
  });
});
