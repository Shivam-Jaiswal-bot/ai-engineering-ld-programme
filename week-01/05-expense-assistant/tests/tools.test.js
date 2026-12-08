import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EXPENSES, MONTHLY_BUDGET } from "../src/data.js";
import { createExpenseStore } from "../src/expenses.js";
import { createExpenseTools } from "../src/tools.js";

function toolsByName() {
  const store = createExpenseStore(EXPENSES);
  const tools = createExpenseTools({ store, budget: MONTHLY_BUDGET });
  return { store, ...Object.fromEntries(tools.map((t) => [t.name, t])) };
}

const run = async (t, args, config) => JSON.parse(await t.invoke(args, config));

describe("expense tools", () => {
  it("registers four read tools plus the bonus write tool with distinct names", () => {
    const names = createExpenseTools({ store: createExpenseStore([]), budget: 1 }).map((t) => t.name);
    assert.deepEqual(names, [
      "get_total_expenses",
      "get_category_expenses",
      "get_expense_breakdown",
      "get_budget_status",
      "add_expense",
    ]);
  });

  it("get_total_expenses returns the total in INR", async () => {
    const { get_total_expenses } = toolsByName();
    assert.deepEqual(await run(get_total_expenses, {}), { currency: "INR", totalSpent: 13500 });
  });

  it("get_category_expenses handles known and unknown categories", async () => {
    const { get_category_expenses } = toolsByName();
    assert.equal((await run(get_category_expenses, { category: "food" })).total, 2200);
    assert.equal((await run(get_category_expenses, { category: "rent" })).found, false);
  });

  it("get_budget_status supports an optional proposed amount", async () => {
    const { get_budget_status } = toolsByName();
    assert.equal((await run(get_budget_status, {})).remaining, 6500);
    assert.equal((await run(get_budget_status, { proposedAmount: 8000 })).proposedPurchase.exceedsBudgetBy, 1500);
  });

  it("rejects invalid tool arguments via Zod", async () => {
    const { get_budget_status, get_category_expenses, add_expense } = toolsByName();
    await assert.rejects(get_budget_status.invoke({ proposedAmount: -5 }));
    await assert.rejects(get_budget_status.invoke({ proposedAmount: "8000" }));
    await assert.rejects(get_category_expenses.invoke({ category: "" }));
    await assert.rejects(add_expense.invoke({ category: "food", amount: 0 }));
    await assert.rejects(add_expense.invoke({ category: "food", amount: Number.POSITIVE_INFINITY }));
    await assert.rejects(add_expense.invoke({ category: "<script>", amount: 10 }));
  });
});

describe("add_expense authorisation (bonus)", () => {
  it("refuses to write without explicit authorisation in the request context", async () => {
    const { add_expense, store } = toolsByName();
    const result = await run(add_expense, { category: "food", amount: 300 });
    assert.equal(result.added, false);
    assert.equal(store.list().length, 10);
  });

  it("writes when the request context authorises it", async () => {
    const { add_expense, get_total_expenses, store } = toolsByName();
    const result = await run(add_expense, { category: "food", amount: 300 }, { context: { allowWrites: true } });
    assert.equal(result.added, true);
    assert.equal(store.list().length, 11);
    assert.equal((await run(get_total_expenses, {})).totalSpent, 13800);
  });

  it("does not treat truthy non-boolean values as authorisation", async () => {
    const { add_expense, store } = toolsByName();
    await run(add_expense, { category: "food", amount: 300 }, { context: { allowWrites: "yes" } });
    assert.equal(store.list().length, 10);
  });
});
