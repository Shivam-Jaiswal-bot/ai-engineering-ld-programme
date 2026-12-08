/**
 * Full agent loop offline: scripted Gemini (fakeModel) + a fake search tool
 * named exactly like Tavily's ("tavily_search") that returns the same JSON
 * shapes Tavily does — {results:[...]} on success, {error} on failure.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AIMessage, fakeModel, tool } from "langchain";
import { z } from "zod";
import { createCareerAgent } from "../src/agent.js";
import { createApp } from "../src/app.js";
import { REMOVED_LINK_MARKER } from "../src/grounding.js";
import { NO_EVIDENCE_DISCLOSURE, createCareerService } from "../src/service.js";
import { captureLogger, postJson, withServer } from "./helpers.js";

const PROFILE = {
  targetRole: "Backend Developer",
  currentSkills: ["JavaScript", "Node.js", "Express", "MongoDB"],
  experienceLevel: "Fresher",
  location: "India",
};
const REAL_URL = "https://jobs.example.com/backend-developer-india";

function fakeSearch(payload) {
  const queries = [];
  const search = tool(
    async ({ query }) => {
      queries.push(query);
      return JSON.stringify(payload);
    },
    { name: "tavily_search", description: "Search the web.", schema: z.object({ query: z.string() }) },
  );
  return { search, queries };
}

function setup(model, searchPayload = { results: [{ url: REAL_URL, title: "Backend jobs", content: "Node.js, SQL, Docker" }] }) {
  const { search, queries } = fakeSearch(searchPayload);
  const agent = createCareerAgent({ model, tools: [search] });
  const logger = captureLogger();
  const now = () => new Date("2026-12-08T10:00:00Z");
  const app = createApp({ careerService: createCareerService({ agent, logger, timeoutMs: 5_000, now }), logger });
  return { app, queries, logger };
}

const searchThenAnswer = (answer) =>
  fakeModel()
    .respondWithTools([{ name: "tavily_search", args: { query: "backend developer fresher requirements India 2026" }, id: "s1" }])
    .respond(new AIMessage(answer));

describe("career agent (scripted model, fake search tool)", () => {
  it("runs the search tool and returns the final text with retrieved sources", async () => {
    const model = searchThenAnswer(`1. Current market requirements: SQL and Docker are common.\n6. Sources\n- ${REAL_URL}`);
    const { app, queries, logger } = setup(model);

    await withServer(app, async (url) => {
      const { status, body } = await postJson(url, "/career/analyze", PROFILE);
      assert.equal(status, 200);
      assert.ok(body.response.includes(REAL_URL));
      assert.ok(!body.response.includes(NO_EVIDENCE_DISCLOSURE));
    });
    assert.deepEqual(queries, ["backend developer fresher requirements India 2026"]);
    assert.ok(logger.lines.some((l) => l.includes("tavily_search(") && l.includes("[success]")));
  });

  it("sends the profile as delimited data with date and default 4-week roadmap", async () => {
    const model = searchThenAnswer(`ok ${REAL_URL}`);
    const { app } = setup(model);
    await withServer(app, (url) => postJson(url, "/career/analyze", PROFILE));

    const human = model.calls[0].messages.find((m) => m.type === "human").content;
    assert.match(human, /Today's date: 2026-12-08/);
    assert.match(human, /Roadmap length: 4 weeks/);
    assert.match(human, /<student_profile>[\s\S]*Location: India[\s\S]*<\/student_profile>/);
  });

  it("adapts roadmap length to weeksAvailable (bonus) and treats empty skills as beginner", async () => {
    const model = searchThenAnswer(`ok ${REAL_URL}`);
    const { app } = setup(model);
    await withServer(app, (url) =>
      postJson(url, "/career/analyze", { ...PROFILE, targetRole: "AI Engineer", currentSkills: [], weeksAvailable: 8 }),
    );
    const human = model.calls[0].messages.find((m) => m.type === "human").content;
    assert.match(human, /Roadmap length: 8 weeks/);
    assert.match(human, /Current skills: \(none yet - beginner\)/);
  });

  it("removes URLs the search never returned", async () => {
    const model = searchThenAnswer(`Sources: ${REAL_URL} and https://fabricated.example.net/salary-report`);
    const { app, logger } = setup(model);
    await withServer(app, async (url) => {
      const { body } = await postJson(url, "/career/analyze", PROFILE);
      assert.ok(body.response.includes(REAL_URL));
      assert.ok(!body.response.includes("fabricated.example.net"));
      assert.ok(body.response.includes(REMOVED_LINK_MARKER));
    });
    assert.ok(logger.lines.some((l) => l.includes("[grounding] removed 1 URL")));
  });

  it("discloses when the search fails instead of inventing evidence", async () => {
    const model = searchThenAnswer("Search failed, so this is general guidance.");
    const { app } = setup(model, { error: "Tavily 432: usage limit exceeded" });
    await withServer(app, async (url) => {
      const { status, body } = await postJson(url, "/career/analyze", PROFILE);
      assert.equal(status, 200);
      assert.ok(body.response.endsWith(NO_EVIDENCE_DISCLOSURE));
    });
  });

  it("discloses when the model skipped searching entirely", async () => {
    const model = fakeModel().respond(new AIMessage("You should learn Docker. https://example.com/guess"));
    const { app } = setup(model);
    await withServer(app, async (url) => {
      const { body } = await postJson(url, "/career/analyze", PROFILE);
      assert.ok(body.response.endsWith(NO_EVIDENCE_DISCLOSURE));
      assert.ok(!body.response.includes("example.com/guess"));
    });
  });

  it("returns 502 when the model fails", async () => {
    const { app } = setup(fakeModel().alwaysThrow(new Error("boom")));
    await withServer(app, async (url) => {
      assert.equal((await postJson(url, "/career/analyze", PROFILE)).status, 502);
    });
  });
});

describe("POST /career/analyze validation", () => {
  const cases = [
    ["missing targetRole", { ...PROFILE, targetRole: undefined }, /targetRole/],
    ["blank location", { ...PROFILE, location: "  " }, /location/],
    ["currentSkills not an array", { ...PROFILE, currentSkills: "JavaScript" }, /currentSkills/],
    ["non-string skill", { ...PROFILE, currentSkills: ["JS", 5] }, /currentSkills\.1/],
    ["weeksAvailable = 0", { ...PROFILE, weeksAvailable: 0 }, /weeksAvailable/],
    ["fractional weeksAvailable", { ...PROFILE, weeksAvailable: 2.5 }, /weeksAvailable/],
  ];
  for (const [name, payload, pattern] of cases) {
    it(`rejects ${name} with 400`, async () => {
      const model = fakeModel();
      const { app } = setup(model);
      await withServer(app, async (url) => {
        const { status, body } = await postJson(url, "/career/analyze", payload);
        assert.equal(status, 400);
        assert.ok(body.details.some((d) => pattern.test(d)), JSON.stringify(body.details));
      });
      assert.equal(model.callCount, 0);
    });
  }

  it("accepts an empty skills array and de-duplicates skills case-insensitively", async () => {
    const model = searchThenAnswer(`ok ${REAL_URL}`);
    const { app } = setup(model);
    await withServer(app, async (url) => {
      const { status } = await postJson(url, "/career/analyze", { ...PROFILE, currentSkills: ["Node.js", "node.js", "SQL"] });
      assert.equal(status, 200);
    });
    assert.match(model.calls[0].messages.find((m) => m.type === "human").content, /Current skills: Node\.js, SQL\n/);
  });
});
