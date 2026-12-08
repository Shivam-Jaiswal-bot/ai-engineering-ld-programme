import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ToolMessage } from "langchain";
import {
  REMOVED_LINK_MARKER,
  canonicalUrl,
  enforceUrlGrounding,
  summarizeSearches,
} from "../src/grounding.js";

const searchMessage = (payload, id = "t1") =>
  new ToolMessage({ content: JSON.stringify(payload), tool_call_id: id, name: "tavily_search" });

describe("canonicalUrl", () => {
  it("ignores trailing slash, trailing punctuation and host case", () => {
    assert.equal(canonicalUrl("https://Example.com/jobs/"), canonicalUrl("https://example.com/jobs."));
  });
  it("keeps query strings significant", () => {
    assert.notEqual(canonicalUrl("https://a.com/x?id=1"), canonicalUrl("https://a.com/x?id=2"));
  });
});

describe("summarizeSearches", () => {
  it("collects URLs from successful searches", () => {
    const summary = summarizeSearches([
      searchMessage({ results: [{ url: "https://a.com/1" }, { url: "https://b.com/2" }] }),
    ]);
    assert.equal(summary.attempted, 1);
    assert.equal(summary.succeeded, 1);
    assert.ok(summary.retrievedUrls.has("https://a.com/1"));
  });

  it("counts Tavily's {error} payload as a failed search", () => {
    const summary = summarizeSearches([searchMessage({ error: "401 invalid key" })]);
    assert.deepEqual([summary.attempted, summary.succeeded, summary.retrievedUrls.size], [1, 0, 0]);
  });

  it("ignores other tools and non-JSON content", () => {
    const other = new ToolMessage({ content: '{"results":[{"url":"https://x.com"}]}', tool_call_id: "o", name: "other" });
    const junk = new ToolMessage({ content: "not json", tool_call_id: "j", name: "tavily_search" });
    const summary = summarizeSearches([other, junk]);
    assert.deepEqual([summary.attempted, summary.succeeded, summary.retrievedUrls.size], [1, 0, 0]);
  });
});

describe("enforceUrlGrounding", () => {
  const retrieved = new Set([canonicalUrl("https://jobs.example.com/backend")]);

  it("keeps retrieved URLs, including inside markdown links and before punctuation", () => {
    const text = "See [jobs](https://jobs.example.com/backend). Also https://jobs.example.com/backend/.";
    const result = enforceUrlGrounding(text, retrieved);
    assert.equal(result.text, text);
    assert.deepEqual(result.removed, []);
  });

  it("replaces fabricated URLs with a visible marker, preserving punctuation", () => {
    const result = enforceUrlGrounding("Source: https://made-up.example.org/stats.", retrieved);
    assert.equal(result.text, `Source: ${REMOVED_LINK_MARKER}.`);
    assert.deepEqual(result.removed, ["https://made-up.example.org/stats"]);
  });

  it("removes every URL when nothing was retrieved", () => {
    const result = enforceUrlGrounding("a https://x.com b https://y.com", new Set());
    assert.equal(result.removed.length, 2);
  });
});
