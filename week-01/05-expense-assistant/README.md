# Assignment 05 — AI Smart Expense Assistant

**Difficulty:** Medium–Hard · **Primary concept:** multiple custom tools + deterministic business logic

Answers natural-language questions about a month of spending, calculates the remaining budget, checks whether a purchase is affordable, and gives suggestions grounded in the actual breakdown. **All arithmetic is done in JavaScript, never by the LLM.** Bonus: an `add_expense` tool with **server-enforced** authorisation.

## Architecture

```
POST /expenses/chat { prompt, authorizeWrites? }
   │
   ▼
Zod validation ──▶ 400
   │
   ▼
agent.invoke(messages, { context: { allowWrites } })   ◀── permission comes from the REQUEST, not the prompt
   │
   ├─ get_total_expenses       ─┐
   ├─ get_category_expenses    ─┤
   ├─ get_expense_breakdown    ─┼──▶ expenses.js (pure functions, filter/reduce, O(n))
   ├─ get_budget_status        ─┤        ▲
   └─ add_expense (bonus)      ─┘        │ reads copies from the in-memory store
             └─ checks runtime.context.allowWrites === true before writing
   │
   ▼
200 { "response": "…" }
```

## Setup and run

```bash
npm install                                  # at repo root
cd week-01/05-expense-assistant
cp .env.example .env                         # OPENAI_API_KEY (default) or LLM_PROVIDER=gemini + GEMINI_API_KEY
npm start                                    # http://localhost:3005
npm run demo
npm test
```

## API

`POST /expenses/chat`

```json
{ "prompt": "Where am I spending the most money and how much budget is left?" }
{ "prompt": "Add an expense of INR 500 for food.", "authorizeWrites": true }
```

`authorizeWrites` is optional and must be a real boolean; `"yes"` is rejected with 400.

### Tools

| Tool | Input | Output |
| --- | --- | --- |
| `get_total_expenses` | `{}` | `{ currency, totalSpent }` |
| `get_category_expenses` | `{ category }` | `{ found, category, total, transactions }`, or `found:false` + `knownCategories` |
| `get_expense_breakdown` | `{}` | categories sorted high→low with `shareOfTotalPercent`, plus `highestCategories` (ties reported) |
| `get_budget_status` | `{ proposedAmount? }` | `budget, totalSpent, remaining, percentUsed, overBudget` + `proposedPurchase { remainingAfterPurchase, withinBudget, exceedsBudgetBy }` |
| `add_expense` *(bonus)* | `{ category, amount > 0 }` | `added:true` + expense, or `added:false` + reason |

## Reference values (all verified in `tests/expenses.test.js`)

| Question | Answer |
| --- | --- |
| Total spent | INR 13,500 |
| Food | INR 2,200 |
| Highest category | Shopping (INR 5,500) |
| Remaining budget | INR 6,500 |
| Another INR 8,000? | Exceeds the budget by INR 1,500 |
| Rent | No recorded category |

## Design decisions

- **Deterministic money.** LLMs are unreliable at exact arithmetic, and financial numbers must be reproducible and auditable. Every number comes from a pure function. `roundMoney()` prevents float drift (`0.1 + 0.2 !== 0.3`).
- **Extended budget tool contract.** "Can I spend another 8,000?" needs `remaining − 8000`. Instead of letting the model subtract, `get_budget_status` accepts an optional `proposedAmount` (the brief explicitly allows this).
- **Read-only tools can't mutate.** The starter data is deep-frozen, and the store returns copies.
- **Authorisation lives in application code, not the prompt.** The model *can* call `add_expense`, but the tool checks `runtime.context.allowWrites`. That value is set by the server from the request's `authorizeWrites` field, which the model can't influence. Model instructions alone are not a permission check.
  - In a real app this would be an authenticated user's permission or a UI confirmation step.
  - Writes are in-memory and reset on restart, and the agent is told to say so.
- **Ties are explicit.** Food and entertainment are both INR 2,200, so "highest" returns an array rather than silently picking one.

**Alternative:** a single `query_expenses(sql)` tool would be flexible but unsafe and hard to validate. Four narrow tools with Zod schemas are easier for the model to choose between and impossible to misuse.
