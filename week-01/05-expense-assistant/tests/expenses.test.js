import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EXPENSES, MONTHLY_BUDGET } from "../src/data.js";
import {
  createExpenseStore,
  getBudgetStatus,
  getCategoryExpenses,
  getExpenseBreakdown,
  getTotalExpenses,
  roundMoney,
} from "../src/expenses.js";

describe("reference values from the assignment", () => {
  it("total spent is INR 13,500", () => assert.equal(getTotalExpenses(EXPENSES), 13500));

  const reference = { food: 2200, travel: 1800, shopping: 5500, entertainment: 2200, utilities: 1800 };
  for (const [category, total] of Object.entries(reference)) {
    it(`${category} is INR ${total}`, () => assert.equal(getCategoryExpenses(EXPENSES, category).total, total));
  }

  it("shopping is the highest category", () => {
    const breakdown = getExpenseBreakdown(EXPENSES);
    assert.deepEqual(breakdown.highestCategories, ["shopping"]);
    assert.equal(breakdown.categories[0].category, "shopping");
  });

  it("remaining budget is INR 6,500", () => {
    assert.equal(getBudgetStatus(EXPENSES, MONTHLY_BUDGET).remaining, 6500);
  });

  it("another INR 8,000 exceeds the budget by INR 1,500", () => {
    assert.deepEqual(getBudgetStatus(EXPENSES, MONTHLY_BUDGET, 8000).proposedPurchase, {
      amount: 8000,
      remainingAfterPurchase: -1500,
      withinBudget: false,
      exceedsBudgetBy: 1500,
    });
  });

  it("rent has no recorded category", () => {
    const result = getCategoryExpenses(EXPENSES, "rent");
    assert.equal(result.found, false);
    assert.ok(result.knownCategories.includes("food"));
  });
});

describe("expense logic edge cases", () => {
  it("groups by summing amounts, not counting records", () => {
    const food = getExpenseBreakdown(EXPENSES).categories.find((c) => c.category === "food");
    assert.deepEqual(food, { category: "food", total: 2200, transactions: 3, shareOfTotalPercent: 16.3 });
  });

  it("normalises category input", () => {
    assert.equal(getCategoryExpenses(EXPENSES, "  FOOD ").total, 2200);
  });

  it("reports ties for highest category instead of picking one arbitrarily", () => {
    const tied = [
      { id: 1, category: "food", amount: 100 },
      { id: 2, category: "travel", amount: 100 },
    ];
    assert.deepEqual(getExpenseBreakdown(tied).highestCategories, ["food", "travel"]);
  });

  it("handles empty data", () => {
    assert.equal(getTotalExpenses([]), 0);
    assert.deepEqual(getExpenseBreakdown([]), { total: 0, categories: [], highestCategories: [] });
    assert.equal(getBudgetStatus([], 1000).remaining, 1000);
  });

  it("flags an already-exceeded budget", () => {
    const status = getBudgetStatus(EXPENSES, 10000);
    assert.equal(status.overBudget, true);
    assert.equal(status.remaining, -3500);
  });

  it("a purchase exactly equal to the remaining budget is within budget", () => {
    assert.equal(getBudgetStatus(EXPENSES, MONTHLY_BUDGET, 6500).proposedPurchase.withinBudget, true);
  });

  it("avoids floating-point drift", () => {
    const items = [{ id: 1, category: "food", amount: 0.1 }, { id: 2, category: "food", amount: 0.2 }];
    assert.equal(0.1 + 0.2 === 0.3, false); // the problem…
    assert.equal(getTotalExpenses(items), 0.3); // …and the fix
    assert.equal(roundMoney(2.345678), 2.35);
  });

  it("never mutates the input (starter data is deeply frozen)", () => {
    assert.ok(Object.isFrozen(EXPENSES) && Object.isFrozen(EXPENSES[0]));
    // Frozen objects throw in strict-mode modules if anything tries to write.
    getExpenseBreakdown(EXPENSES);
    getBudgetStatus(EXPENSES, MONTHLY_BUDGET, 100);
  });
});

describe("createExpenseStore", () => {
  it("returns copies so callers cannot mutate stored data", () => {
    const store = createExpenseStore(EXPENSES);
    store.list()[0].amount = 999999;
    assert.equal(store.list()[0].amount, 450);
  });

  it("adds with the next id and normalised category", () => {
    const store = createExpenseStore(EXPENSES);
    assert.deepEqual(store.add({ category: " Food ", amount: 250 }), { id: 11, category: "food", amount: 250 });
    assert.equal(getTotalExpenses(store.list()), 13750);
  });
});
