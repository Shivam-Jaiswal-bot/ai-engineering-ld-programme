import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createArrayMemory } from "../src/memory/array.js";
import { createMemory } from "../src/memory/index.js";
import { createMapMemory } from "../src/memory/map.js";
import { createStatelessMemory } from "../src/memory/stateless.js";

describe("Map memory (bonus: dependency-free unit tests)", () => {
  test("unseen ID → empty history, and reading does not create an entry", () => {
    const m = createMapMemory();
    assert.deepEqual(m.getHistory("new"), []);
    assert.equal(m.size(), 0);
  });

  test("saveTurn appends the user/assistant pair in order", () => {
    const m = createMapMemory();
    m.saveTurn("a", "q1", "r1");
    m.saveTurn("a", "q2", "r2");
    assert.deepEqual(m.getHistory("a").map((x) => `${x.role}:${x.content}`), ["user:q1", "assistant:r1", "user:q2", "assistant:r2"]);
  });

  test("conversations are isolated and clear(id) removes only that one", () => {
    const m = createMapMemory();
    m.saveTurn("a", "JavaScript", "ok");
    m.saveTurn("b", "Python", "ok");
    assert.equal(m.clear("a"), true);
    assert.deepEqual(m.getHistory("a"), []);
    assert.equal(m.getHistory("b")[0].content, "Python");
  });

  test("returned history is a copy: callers cannot corrupt memory", () => {
    const m = createMapMemory();
    m.saveTurn("a", "q", "r");
    const h = m.getHistory("a");
    h.push({ role: "user", content: "injected" });
    h[0].content = "changed";
    assert.deepEqual(m.getHistory("a").map((x) => x.content), ["q", "r"]);
  });
});

describe("teaching stages", () => {
  test("stateless never remembers", () => {
    const m = createStatelessMemory();
    m.saveTurn("a", "q", "r");
    assert.deepEqual(m.getHistory("a"), []);
  });

  test("single array leaks history across conversation IDs (the demonstrated risk)", () => {
    const m = createArrayMemory();
    m.saveTurn("chat-A", "My preferred language is JavaScript.", "Noted.");
    assert.equal(m.getHistory("chat-B")[0].content, "My preferred language is JavaScript.");
  });

  test("createMemory selects by mode and rejects unknown modes", () => {
    assert.equal(createMemory("array").mode, "array");
    assert.equal(createMemory().mode, "map");
    assert.throws(() => createMemory("redis"), /Unknown memory mode/);
  });
});
