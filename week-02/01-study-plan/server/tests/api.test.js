import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import { createApp } from "../src/app.js";
import StudyGoal from "../src/models/StudyGoal.js";
import StudyPlan from "../src/models/StudyPlan.js";
import { createLlmService } from "../src/services/llm.service.js";
import { captureLogger, connectTestDb, fakeModel, request, skipWithoutMongo, withServer } from "./helpers.js";

const NOW = new Date("2026-12-22T09:00:00Z");
const day = (n) => new Date(Date.UTC(2026, 11, 22 + n));
const PLAN = "Day 1: Hooks (1.5 h)\nDay 2: ...\nDay 5: Revision";

function setup(replies = [PLAN]) {
  const model = fakeModel(replies);
  const logger = captureLogger();
  const app = createApp({ llm: createLlmService({ model, timeoutMs: 2000 }), now: () => NOW, logger });
  return { model, logger, app };
}

const seedGoal = (overrides = {}) =>
  StudyGoal.create({ subject: "React", topics: ["Hooks", "Routing", "Redux"], deadline: day(4), hoursPerDay: 1.5, proficiency: "Beginner", ...overrides });

describe("W2-01 preview → confirm (real MongoDB, fake model)", { skip: skipWithoutMongo }, () => {
  let cleanup;
  before(async () => {
    cleanup = await connectTestDb("w2_01");
    await StudyPlan.syncIndexes();
  });
  after(async () => cleanup?.());
  beforeEach(async () => {
    await StudyGoal.deleteMany({});
    await StudyPlan.deleteMany({});
  });

  test("preview: 5 inclusive days, 7.5 h, goalVersion, and NO plan saved", async () => {
    const goal = await seedGoal();
    const { app, model } = setup();
    await withServer(app, async (url) => {
      const res = await request(url, "POST", "/api/plans/preview", { goalId: String(goal._id) });
      assert.equal(res.status, 200);
      assert.equal(res.body.days, 5);
      assert.equal(res.body.availableHours, 7.5);
      assert.equal(res.body.goalVersion, goal.updatedAt.toISOString());
      assert.equal(res.body.generatedPlan, PLAN);
      assert.match(res.body.previewId, /^[0-9a-f-]{36}$/);
    });
    assert.equal(await StudyPlan.countDocuments(), 0);
    const userPrompt = model.calls[0][1].content;
    assert.match(userPrompt, /Available days: 5/);
    assert.match(userPrompt, /Total hours: 7.5/);
  });

  test("client-supplied hours/deadline are ignored (database is the source of truth)", async () => {
    const goal = await seedGoal();
    const { app, model } = setup();
    await withServer(app, (url) =>
      request(url, "POST", "/api/plans/preview", { goalId: String(goal._id), hoursPerDay: 12, deadline: "2027-06-01" }),
    );
    assert.match(model.calls[0][1].content, /Hours per day: 1.5/);
  });

  test("deadline today → one-day plan", async () => {
    const goal = await seedGoal({ deadline: day(0) });
    const { app } = setup();
    const res = await withServer(app, (url) => request(url, "POST", "/api/plans/preview", { goalId: String(goal._id) }));
    assert.equal(res.body.days, 1);
    assert.equal(res.body.availableHours, 1.5);
  });

  test("past deadline and > 30 days → 400 with no model invocation", async () => {
    const past = await seedGoal({ deadline: day(-1) });
    const far = await seedGoal({ subject: "Far", deadline: day(31) });
    const { app, model } = setup();
    await withServer(app, async (url) => {
      assert.equal((await request(url, "POST", "/api/plans/preview", { goalId: String(past._id) })).status, 400);
      assert.equal((await request(url, "POST", "/api/plans/preview", { goalId: String(far._id) })).status, 400);
    });
    assert.equal(model.calls.length, 0);
  });

  test("preview + regenerate create no StudyPlan documents", async () => {
    const goal = await seedGoal();
    const { app, model } = setup([PLAN, `${PLAN} (v2)`]);
    await withServer(app, async (url) => {
      const a = await request(url, "POST", "/api/plans/preview", { goalId: String(goal._id) });
      const b = await request(url, "POST", "/api/plans/preview", { goalId: String(goal._id) });
      assert.notEqual(a.body.generatedPlan, b.body.generatedPlan);
    });
    assert.equal(model.calls.length, 2);
    assert.equal(await StudyPlan.countDocuments(), 0);
  });

  test("confirm saves exactly one AI plan with the right goalId, without calling the model again", async () => {
    const goal = await seedGoal();
    const { app, model } = setup();
    await withServer(app, async (url) => {
      const preview = (await request(url, "POST", "/api/plans/preview", { goalId: String(goal._id) })).body;
      const edited = `${preview.generatedPlan}\n(Student note: move Redux to day 4)`;
      const res = await request(url, "POST", "/api/plans/confirm", { ...preview, generatedPlan: edited });
      assert.equal(res.status, 201);
      assert.equal(res.body.goalId, String(goal._id));
      assert.equal(res.body.source, "ai");
      assert.equal(res.body.generatedPlan, edited);
    });
    assert.equal(model.calls.length, 1);
    assert.equal(await StudyPlan.countDocuments({ goalId: goal._id, source: "ai" }), 1);
  });

  test("bonus: confirming the same preview twice → 409, still one plan", async () => {
    const goal = await seedGoal();
    const { app } = setup();
    await withServer(app, async (url) => {
      const preview = (await request(url, "POST", "/api/plans/preview", { goalId: String(goal._id) })).body;
      const [first, second] = await Promise.all([
        request(url, "POST", "/api/plans/confirm", preview),
        request(url, "POST", "/api/plans/confirm", preview),
      ]);
      assert.deepEqual([first.status, second.status].sort(), [201, 409]);
    });
    assert.equal(await StudyPlan.countDocuments(), 1);
  });

  test("goal edited after preview → 409 and nothing saved", async () => {
    const goal = await seedGoal();
    const { app } = setup();
    await withServer(app, async (url) => {
      const preview = (await request(url, "POST", "/api/plans/preview", { goalId: String(goal._id) })).body;
      await new Promise((r) => setTimeout(r, 5)); // ensure a different updatedAt
      const patch = await request(url, "PATCH", `/api/goals/${goal._id}`, { hoursPerDay: 3 });
      assert.equal(patch.status, 200);
      const res = await request(url, "POST", "/api/plans/confirm", preview);
      assert.equal(res.status, 409);
      assert.match(res.body.error, /new preview/);
    });
    assert.equal(await StudyPlan.countDocuments(), 0);
  });

  test("invalid ID → 400, unknown ID → 404, no model call", async () => {
    const { app, model } = setup();
    await withServer(app, async (url) => {
      assert.equal((await request(url, "POST", "/api/plans/preview", { goalId: "abc" })).status, 400);
      assert.equal((await request(url, "POST", "/api/plans/preview", { goalId: 42 })).status, 400);
      assert.equal((await request(url, "POST", "/api/plans/preview", {})).status, 400);
      assert.equal((await request(url, "POST", "/api/plans/preview", "{bad json")).status, 400);
      const missing = await request(url, "POST", "/api/plans/preview", { goalId: "64b000000000000000000000" });
      assert.equal(missing.status, 404);
    });
    assert.equal(model.calls.length, 0);
  });

  test("empty model answer and provider error → 502, no plan; key never logged", async () => {
    const goal = await seedGoal();
    const { app, logger } = setup(["   ", new Error("401 Incorrect API key provided: sk-proj-abcdef123456")]);
    await withServer(app, async (url) => {
      assert.equal((await request(url, "POST", "/api/plans/preview", { goalId: String(goal._id) })).status, 502);
      const failed = await request(url, "POST", "/api/plans/preview", { goalId: String(goal._id) });
      assert.equal(failed.status, 502);
      assert.doesNotMatch(JSON.stringify(failed.body), /Incorrect API key/);
    });
    assert.equal(await StudyPlan.countDocuments(), 0);
    assert.ok(logger.lines.some((l) => l.includes("[upstream]")));
    assert.ok(logger.lines.every((l) => !l.includes("abcdef123456")));
  });

  test("confirm rejects blank, oversized and version-less drafts (400) and unknown goals (404)", async () => {
    const goal = await seedGoal();
    const { app } = setup();
    const base = { goalId: String(goal._id), goalVersion: goal.updatedAt.toISOString() };
    await withServer(app, async (url) => {
      assert.equal((await request(url, "POST", "/api/plans/confirm", { ...base, generatedPlan: "  " })).status, 400);
      assert.equal((await request(url, "POST", "/api/plans/confirm", { ...base, generatedPlan: "x".repeat(50_001) })).status, 400);
      assert.equal((await request(url, "POST", "/api/plans/confirm", { goalId: base.goalId, generatedPlan: PLAN })).status, 400);
      assert.equal((await request(url, "POST", "/api/plans/confirm", { ...base, generatedPlan: PLAN, previewId: "nope" })).status, 400);
      const unknown = { ...base, goalId: "64b000000000000000000000", generatedPlan: PLAN };
      assert.equal((await request(url, "POST", "/api/plans/confirm", unknown)).status, 404);
      assert.equal((await request(url, "POST", "/api/plans/confirm", { ...base, generatedPlan: "x".repeat(50_000) })).status, 201);
    });
  });

  test("database error → controlled 500", async (t) => {
    const goal = await seedGoal();
    const { app } = setup();
    t.mock.method(StudyGoal, "findById", () => {
      throw Object.assign(new Error("connection lost"), { name: "MongoNetworkError" });
    });
    const res = await withServer(app, (url) => request(url, "POST", "/api/plans/preview", { goalId: String(goal._id) }));
    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "Internal server error" });
  });

  test("starter CRUD still works: malformed :id is 400, referenced goal delete is 409", async () => {
    const goal = await seedGoal();
    const { app } = setup();
    await withServer(app, async (url) => {
      assert.equal((await request(url, "PATCH", "/api/goals/not-an-id", { subject: "x" })).status, 400);
      const plan = await request(url, "POST", "/api/plans", { goalId: String(goal._id), title: "Manual", tasks: [{ title: "Read docs" }] });
      assert.equal(plan.status, 201);
      assert.equal((await request(url, "DELETE", `/api/goals/${goal._id}`)).status, 409);
      assert.equal((await request(url, "GET", "/api/plans")).body[0].goalId.subject, "React");
    });
  });
});
