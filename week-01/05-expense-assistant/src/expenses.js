/**
 * Deterministic business logic. ALL arithmetic lives here, never in the LLM:
 * language models are unreliable at exact arithmetic, and financial numbers
 * must be reproducible (same data ⇒ same numbers) and auditable.
 *
 * Every function is pure: it reads the array it is given and never mutates it.
 * Each is O(n) in the number of expenses.
 */

/** Round to paise to avoid floating-point drift such as 0.1 + 0.2 = 0.30000000000000004. */
export const roundMoney = (value) => Math.round(value * 100) / 100;

export const normalizeCategory = (category) => category.trim().toLowerCase().replace(/\s+/g, " ");

export function getTotalExpenses(expenses) {
  return roundMoney(expenses.reduce((sum, expense) => sum + expense.amount, 0));
}

export function getKnownCategories(expenses) {
  return [...new Set(expenses.map((expense) => expense.category))].sort();
}

export function getCategoryExpenses(expenses, category) {
  const key = normalizeCategory(category);
  const matching = expenses.filter((expense) => expense.category === key);

  if (matching.length === 0) {
    return {
      found: false,
      category: key,
      message: `No expenses are recorded in the "${key}" category.`,
      knownCategories: getKnownCategories(expenses),
    };
  }
  return { found: true, category: key, total: getTotalExpenses(matching), transactions: matching.length };
}

/** Group by category (accumulating AMOUNTS, not counting records), sorted highest first. */
export function getExpenseBreakdown(expenses) {
  const totals = new Map();
  for (const { category, amount } of expenses) {
    const entry = totals.get(category) ?? { category, total: 0, transactions: 0 };
    entry.total = roundMoney(entry.total + amount);
    entry.transactions += 1;
    totals.set(category, entry);
  }

  const total = getTotalExpenses(expenses);
  const categories = [...totals.values()]
    .map((entry) => ({ ...entry, shareOfTotalPercent: total ? Math.round((entry.total / total) * 1000) / 10 : 0 }))
    .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));

  // Report ties explicitly instead of silently picking one.
  const highestTotal = categories[0]?.total;
  const highestCategories = categories.filter((c) => c.total === highestTotal).map((c) => c.category);

  return { total, categories, highestCategories };
}

/**
 * Budget position, optionally including a proposed purchase.
 * Exact "can I afford it" arithmetic is done here so the model only explains it.
 */
export function getBudgetStatus(expenses, budget, proposedAmount) {
  const totalSpent = getTotalExpenses(expenses);
  const remaining = roundMoney(budget - totalSpent);

  const status = {
    budget,
    totalSpent,
    remaining,
    percentUsed: budget > 0 ? Math.round((totalSpent / budget) * 1000) / 10 : null,
    overBudget: remaining < 0,
  };

  if (proposedAmount !== undefined) {
    const remainingAfter = roundMoney(remaining - proposedAmount);
    status.proposedPurchase = {
      amount: proposedAmount,
      remainingAfterPurchase: remainingAfter,
      withinBudget: remainingAfter >= 0,
      exceedsBudgetBy: remainingAfter < 0 ? -remainingAfter : 0,
    };
  }
  return status;
}

/**
 * Minimal in-memory store for the bonus add_expense tool. Reads return copies
 * so read-only tools can never mutate stored data. Data resets on restart.
 */
export function createExpenseStore(initialExpenses) {
  const items = initialExpenses.map((expense) => ({ ...expense }));

  return {
    list: () => items.map((expense) => ({ ...expense })),
    add({ category, amount }) {
      const id = items.reduce((max, expense) => Math.max(max, expense.id), 0) + 1;
      const expense = { id, category: normalizeCategory(category), amount: roundMoney(amount) };
      items.push(expense);
      return { ...expense };
    },
  };
}
