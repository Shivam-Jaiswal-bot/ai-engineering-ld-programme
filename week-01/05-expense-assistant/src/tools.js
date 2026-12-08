import { tool } from "langchain";
import { z } from "zod";
import {
  getBudgetStatus,
  getCategoryExpenses,
  getExpenseBreakdown,
  getTotalExpenses,
} from "./expenses.js";

const MAX_AMOUNT = 10_000_000;

const money = (description) =>
  z.number().finite().positive().max(MAX_AMOUNT).describe(description);

/**
 * Four independent read-only tools + the bonus write tool. Each tool reads a
 * fresh copy from the store, does deterministic JS math, and returns compact
 * JSON. The model decides WHICH tools to call; it never does the arithmetic.
 */
export function createExpenseTools({ store, budget, currency = "INR" }) {
  const json = (payload) => JSON.stringify({ currency, ...payload });

  const getTotal = tool(async () => json({ totalSpent: getTotalExpenses(store.list()) }), {
    name: "get_total_expenses",
    description: "Get the total amount spent this month across all categories.",
    schema: z.object({}),
  });

  const getCategory = tool(async ({ category }) => json(getCategoryExpenses(store.list(), category)), {
    name: "get_category_expenses",
    description:
      "Get the total spent in ONE category (e.g. food, travel). Returns found=false with the known categories if nothing is recorded.",
    schema: z.object({
      category: z.string().trim().min(1).max(40).describe("Expense category name, e.g. 'food'."),
    }),
  });

  const getBreakdown = tool(async () => json(getExpenseBreakdown(store.list())), {
    name: "get_expense_breakdown",
    description:
      "Get spending grouped by category, sorted from highest to lowest, with each category's share of the total and the highest category (or tied categories).",
    schema: z.object({}),
  });

  const getBudget = tool(
    async ({ proposedAmount }) => json(getBudgetStatus(store.list(), budget, proposedAmount)),
    {
      name: "get_budget_status",
      description:
        "Get the monthly budget, total spent and remaining balance. Pass proposedAmount to check whether a planned purchase fits in the remaining budget and by how much it would exceed it.",
      schema: z.object({
        proposedAmount: money("Optional amount the user is considering spending.").optional(),
      }),
    },
  );

  // Bonus: write tool. Authorisation is enforced HERE in application code,
  // from per-request context set by the server — not by asking the model nicely.
  const addExpense = tool(
    async ({ category, amount }, runtime) => {
      if (runtime?.context?.allowWrites !== true) {
        return json({
          added: false,
          reason:
            "Not authorised: the request did not include explicit write authorisation (authorizeWrites: true). No data was changed.",
        });
      }
      const expense = store.add({ category, amount });
      return json({ added: true, expense, note: "Stored in memory only; it resets when the server restarts." });
    },
    {
      name: "add_expense",
      description:
        "Record a NEW expense. Only use when the user explicitly asks to add/record an expense. Requires server-side authorisation; report the result honestly.",
      schema: z.object({
        category: z
          .string()
          .trim()
          .min(1)
          .max(40)
          .regex(/^[a-zA-Z][a-zA-Z &-]*$/, "category must contain letters only")
          .describe("Expense category, e.g. 'food'."),
        amount: money("Positive amount in INR."),
      }),
    },
  );

  return [getTotal, getCategory, getBreakdown, getBudget, addExpense];
}
