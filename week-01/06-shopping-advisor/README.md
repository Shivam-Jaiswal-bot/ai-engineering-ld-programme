# Assignment 06 — AI Shopping Advisor and Market Comparison Agent

**Difficulty:** Hard · **Primary concept:** internal business tools + external web search in one agent

Helps shoppers find products by budget, RAM and availability from the store catalogue. When asked, it compares store prices with online prices via Tavily, keeps the two clearly separated and cites real sources. Bonus: a `calculate_bundle` tool for exact multi-item totals.

## Architecture

```
POST /shopping/chat { prompt }
   │
   ▼
Zod validation ──▶ 400
   │
   ▼
createAgent loop (recursionLimit 20, 60 s timeout)
   │
   ├── Store facts (INR, authoritative) ── catalog.js (pure, deterministic)
   │     search_product    exact → unique partial → ambiguous / not found
   │     filter_products   category + inclusive maxPrice + numeric minRamGB; out-of-stock kept but flagged
   │     check_stock       inStock flag + units
   │     calculate_bundle  (bonus) Σ price × qty, stock problems, budget check
   │
   ├── External evidence (untrusted) ── tavily_search  (only for comparisons / market questions)
   │
   └── General knowledge ── answered directly, no tools
   │
   ▼
grounding.js: strip URLs not returned by search; disclose if every attempted search failed
   │
   ▼
200 { "response": "Our store: … Online: … (https://…)" }
```

## Setup and run

```bash
npm install                                  # at repo root
cd week-01/06-shopping-advisor
cp .env.example .env                         # GEMINI_API_KEY, GEMINI_MODEL, TAVILY_API_KEY
npm start                                    # http://localhost:3006
npm run demo                                 # watch the server log: internal queries show NO tavily_search
npm test
```

## API

`POST /shopping/chat` takes `{ "prompt": "…" }` and returns **200** `{ response }`, **400** for an invalid prompt, or **502** when the model fails.

### Tool contracts

| Tool | Input | Notes |
| --- | --- | --- |
| `search_product` | `productName` | Case- and space-insensitive. `"macbook"` resolves uniquely; `"book"` is ambiguous (2 candidates). |
| `filter_products` | `category`, `maxPrice?` (≥ 0, inclusive), `minRamGB?` (> 0) | Accepts `laptops` for `laptop`. Products without RAM never satisfy a RAM filter. |
| `check_stock` | `productName` | `availability: "In stock (5 units)"` or `"Out of stock"` |
| `calculate_bundle` *(bonus)* | `items[{productName, quantity=1}]`, `budget?` | Exact total, `withinBudget` (inclusive), list of problems |
| `tavily_search` | `query` | External; untrusted; results must be cited |

## Acceptance tests

| Prompt | Expected | Deterministic part verified in `tests/catalog.test.js` |
| --- | --- | --- |
| Price of MacBook Air? | INR 90,000, internal only | `searchProduct` |
| Laptops ≤ INR 60,000? | Lenovo, ASUS, Dell; stock disclosed | Dell returned with `inStock:false` |
| Is Dell Inspiron available? | Out of stock | `checkStock` |
| Available 16 GB laptop ≤ 60,000 | ASUS Vivobook | Dell matches the filter but is excluded as unavailable |
| Compare ASUS with online prices | Internal + Tavily, model uncertainty disclosed | `tests/agent.test.js` (both tools logged) |
| Laptop + accessories ≤ 60,000 | Multiple lookups, exact budget check | ASUS + mouse + keyboard = 60,000, within budget (inclusive) |
| What is an operating system? | Direct answer | 0 tool calls (agent test) |

## Design decisions

- **One evidence source per claim type.** The system prompt maps store facts to internal tools, market prices to Tavily, and general knowledge to the model. Answers label `Our store:` vs `Online:`.
- **Numeric RAM.** `"8GB" > "16GB"` is `true` as strings (a test proves it), so RAM is parsed to numbers before comparing.
- **Out-of-stock items stay in filter results.** The user learns the Dell exists and fits the budget but isn't available. The prompt forbids recommending it as purchasable.
- **Ambiguity over guessing.** Multiple partial matches return candidates instead of the first hit.
- **Like-for-like honesty.** The catalogue only has brand, line and RAM, so the agent must call comparisons approximate unless a result clearly matches the configuration.
- **Grounding guardrail (shared with Assignment 03).** Fabricated URLs are stripped in code. A failed comparison search triggers a disclosure, but internal-only answers are left untouched, because skipping the web is correct for them.

**Trade-off:** letting the model choose tools, rather than routing by keywords, handles phrasing variety but can occasionally skip or over-use search. The tool-execution log makes that visible and auditable.
