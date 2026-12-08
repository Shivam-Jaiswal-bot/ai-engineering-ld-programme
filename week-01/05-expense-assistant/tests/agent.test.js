/** Full agent loop with a scripted model; real createAgent, tools and business logic. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AIMessage, fakeModel } from "langchain";
import { createExpenseAgent } from "../src/agent.js";
import { createApp } from "../src/app.js";
import { EXPENSES, MONTHLY_BUDGET } from "../src/data.js";
import { createExpenseStore } from "../src/expenses.js";
import { createChatService } from "../src/service.js";
import { createExpenseTools } from "../src/tools.js";
import { captureLogger, postJson, withServer } from "./helpers.js";

function setup(model) {
  const store = createExpenseStore(EXPENSES);
  const agent = createExpenseAgent({ model, tools: createExpenseTools({ store, budget: MONTHLY_BUDGET }) });
  const logger = captureLogger();
  const app = createApp({ chatService: createChatService({ agent, logger, timeoutMs: 5_000 }), logger });
  return { app, store, logger };
}

const lastToolOutputs = (model) =>
  model.calls.at(-1).messages.filter((m) => m.type === "tool").map((m) => JSON.parse(m.content));

describe("expense agent (scripted model, real tools)", () => {
  it("runs multiple tools for a combined question and returns only the final text", async () => {
    const model = fakeModel()
      .respondWithTools([
        { name: "get_expense_breakdown", args: {}, id: "c1" },
        { name: "get_budget_status", args: {}, id: "c2" },
      ])
      .respond(new AIMessage("Shopping is highest at INR 5,500. INR 6,500 of your budget remains."));
    const { app, logger } = setup(model);

    await withServer(app, async (url) => {
      const { status, body } = await postJson(url, "/expenses/chat", {
        prompt: "Where am I spending the most money and how much budget is left?",
      });
      assert.equal(status, 200);
      assert.deepEqual(Object.keys(body), ["response"]);
    });

    const [breakdown, budget] = lastToolOutputs(model);
    assert.deepEqual(breakdown.highestCategories, ["shopping"]);
    assert.equal(budget.remaining, 6500);
    assert.ok(logger.lines.some((l) => l.includes("2 tool call(s)")));
    assert.ok(logger.lines.some((l) => l.includes("get_budget_status({}) [success]")));
  });

  it("computes a proposed purchase in JavaScript, not in the model", async () => {
    const model = fakeModel()
      .respondWithTools([{ name: "get_budget_status", args: { proposedAmount: 8000 }, id: "c1" }])
      .respond(new AIMessage("That would exceed your budget by INR 1,500."));
    const { app } = setup(model);
    await withServer(app, (url) => postJson(url, "/expenses/chat", { prompt: "Can I spend another INR 8,000?" }));
    assert.equal(lastToolOutputs(model)[0].proposedPurchase.exceedsBudgetBy, 1500);
  });

  it("does NOT add an expense when the request lacks authorizeWrites", async () => {
    const model = fakeModel()
      .respondWithTools([{ name: "add_expense", args: { category: "food", amount: 500 }, id: "c1" }])
      .respond(new AIMessage("Nothing was recorded; please authorise the change."));
    const { app, store } = setup(model);
    await withServer(app, (url) => postJson(url, "/expenses/chat", { prompt: "Add INR 500 for food" }));
    assert.equal(lastToolOutputs(model)[0].added, false);
    assert.equal(store.list().length, 10);
  });

  it("adds an expense when the request explicitly sets authorizeWrites: true", async () => {
    const model = fakeModel()
      .respondWithTools([{ name: "add_expense", args: { category: "food", amount: 500 }, id: "c1" }])
      .respond(new AIMessage("Recorded INR 500 for food."));
    const { app, store } = setup(model);
    await withServer(app, (url) =>
      postJson(url, "/expenses/chat", { prompt: "Add INR 500 for food", authorizeWrites: true }),
    );
    assert.equal(store.list().length, 11);
  });

  it("returns 502 when the model fails", async () => {
    const { app } = setup(fakeModel().alwaysThrow(new Error("timeout")));
    await withServer(app, async (url) => {
      assert.equal((await postJson(url, "/expenses/chat", { prompt: "total?" })).status, 502);
    });
  });

  for (const [name, payload] of [
    ["blank prompt", { prompt: " " }],
    ["missing prompt", {}],
    ["non-boolean authorizeWrites", { prompt: "add food 10", authorizeWrites: "yes" }],
  ]) {
    it(`rejects ${name} with 400`, async () => {
      const model = fakeModel();
      const { app } = setup(model);
      await withServer(app, async (url) => {
        assert.equal((await postJson(url, "/expenses/chat", payload)).status, 400);
      });
      assert.equal(model.callCount, 0);
    });
  }
});
