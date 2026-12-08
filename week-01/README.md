# Week 1 — LLM SDKs, LangChain, Tavily, Custom Tools and Agents

Six independent Express backends, ordered by difficulty. Each folder is a self-contained package with its own `package.json`, `.env.example`, `README.md`, source code, tests and a demo script.

| # | Assignment | Concept | Endpoint | Port | Tests |
| --- | --- | --- | --- | --- | ---: |
| 01 | [Customer Support Assistant](01-customer-support/) | Native SDK (OpenAI / Gemini) | `POST /support/reply` | 3001 | 40 |
| 02 | [Interview Feedback System](02-interview-evaluator/) | LangChain `invoke()` | `POST /interview/evaluate` | 3002 | 39 |
| 03 | [Career Research Assistant](03-career-research/) | Agent + Tavily search | `POST /career/analyze` | 3003 | 39 |
| 04 | [University Helpdesk Agent](04-university-helpdesk/) | One custom tool | `POST /helpdesk/chat` | 3004 | 36 |
| 05 | [Smart Expense Assistant](05-expense-assistant/) | Multiple custom tools | `POST /expenses/chat` | 3005 | 52 |
| 06 | [Shopping Advisor](06-shopping-advisor/) | Internal tools + Tavily | `POST /shopping/chat` | 3006 | 41 |

Bonus challenges implemented: 02 reference answer · 03 `weeksAvailable` · 05 `add_expense` with server-enforced authorisation · 06 `calculate_bundle`.

## Quick start

```bash
# repo root: one install for every assignment (npm workspaces)
npm install
npm test                       # 247 offline tests, no API keys needed
npm run lint

# run one assignment
cd week-01/04-university-helpdesk
cp .env.example .env           # add your keys
npm start
npm run demo                   # in a second terminal: sends every acceptance-test request
```

Keys: an [OpenAI](https://platform.openai.com/api-keys) key (default) **or** a [Gemini](https://aistudio.google.com/apikey) key for all six; a [Tavily](https://app.tavily.com) key for 03 and 06 only.

## Choosing the LLM provider

Every assignment supports both providers. Choose one in that assignment's `.env`:

```bash
LLM_PROVIDER=openai          # default: uses OPENAI_API_KEY + OPENAI_MODEL (e.g. gpt-5.4-mini)
LLM_PROVIDER=gemini          # alternative: uses GEMINI_API_KEY + GEMINI_MODEL (e.g. gemini-3.5-flash-lite)
```

Only the selected provider's variables are required. Startup fails with a clear message if a value is missing or still the `.env.example` placeholder, and the banner prints which provider and model are active.

| Assignment | OpenAI (default) | Gemini (alternative) |
| --- | --- | --- |
| 01 | native `openai` SDK (Responses API) | native `@google/genai` SDK |
| 02–06 | LangChain `ChatOpenAI` | LangChain `ChatGoogle` |

How it works: services and agents depend only on a provider-neutral interface. That's a `generate()` function in 01 and LangChain's chat-model interface in 02–06. `llm.js` is the only file that knows which provider is in use (Strategy/Adapter pattern), so agents, tools, prompts and tests are identical for both.

> The brief was written for Gemini. To grade against it literally, set `LLM_PROVIDER=gemini`; the Gemini code paths are unchanged.

OpenAI note: GPT-5-family models are reasoning models and reject custom `temperature`, so no temperature is sent for OpenAI. Gemini still uses low temperatures.

## Shared architecture

Every assignment uses the same layering, so each layer can be tested in isolation:

```
server.js      composition root: load .env, build real clients ONCE, listen
   │
app.js         createApp({ service }): Express routes, JSON limits, 404, central error handler
   │           (no listen(), so tests can mount it on a random port)
schemas.js     Zod request validation → 400 with every field error, BEFORE any paid model call
   │
service.js     orchestration: build prompt → call LLM/agent → guardrails → final text
   │
prompt.js / agent.js         trusted instructions, kept separate from untrusted data
tools.js                     LangChain tool() + Zod schemas (thin wrappers)
data.js / lookup.js / expenses.js / catalog.js   pure business logic, no AI
```

Common building blocks, copied into each package so every folder stays standalone:

| Module | Purpose |
| --- | --- |
| `errors.js` | `ValidationError` → 400, `UpstreamError` → 502 |
| `http.js` | Central error mapping. Clients get generic 502 messages; the cause is logged server-side. |
| `validation.js` | `parseRequest(schema, body)` collects *all* Zod issues |
| `config.js` | Provider selection (`LLM_PROVIDER`) and fail-fast env validation, including placeholder detection |
| `redact.js` | Strips API keys from log lines (OpenAI echoes keys in its 401 errors) |
| `text.js` | Extract only `text` blocks from an `AIMessage` (no thinking or tool payloads) |
| `agent-runner.js` | `runAgent()`: recursion limit, timeout, final-text extraction, tool-execution trace from `ToolMessage`s |
| `grounding.js` | (03, 06) strip URLs not returned by search; disclose failed searches |

### Status codes (all endpoints)

| Code | When |
| --- | --- |
| 200 | `{ "response": "<non-empty text>" }` |
| 400 | Invalid fields or malformed JSON: `{ "error", "details": [...] }` |
| 404 | Unknown route |
| 413 | Body over the size limit |
| 502 | Model/provider error, empty answer, malformed output, or agent loop limit hit |

## Testing strategy

All tests are offline and deterministic. They use Node's built-in `node:test`, so there's no test-framework dependency.

| Level | What is real | What is faked |
| --- | --- | --- |
| Unit | Business logic, prompt builders, schemas, grounding | nothing |
| Tool | `tool()` wrappers incl. Zod rejection of bad arguments | nothing |
| Agent integration | `createAgent`, tool execution runtime, our tools, Express | LLM → LangChain `fakeModel()` scripted replies; Tavily → a tool with the same name and output shape |
| HTTP | Real Express server on a random port, real `fetch` | Service/LLM |

`npm run demo` in each folder exercises the real LLM (OpenAI or Gemini) and Tavily APIs against the spec's acceptance prompts. Use it for screenshots, and watch the server terminal for the tool-execution log.

## Security notes

- Real `.env` files are git-ignored; only `.env.example` placeholders are committed.
- Log lines pass through `redactSecrets()`, because some providers echo the API key in error messages.
- User text and web results are wrapped as data in prompts. Delimiter tags inside user text are stripped.
- Body size limits (16–32 KB) and per-field length limits bound cost.
- Agents have a `recursionLimit` and a timeout, so a runaway tool loop can't run up a bill.
- Write access (05) is authorised by application code from request context, never by the model.
