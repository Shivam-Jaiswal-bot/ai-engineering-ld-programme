# Assignment 01 — AI Customer Support Assistant

**Difficulty:** Easy · **Primary concept:** native LLM SDK: `openai` (default) or `@google/genai` (Gemini)

Drafts professional, empathetic support replies grounded **only** in company policy, in one of three tones, without inventing refunds, compensation or approvals.

## Request flow

```
POST /support/reply
   │
   ▼
Zod validation ──invalid──▶ 400 { error, details[] }   (model never called)
   │
   ▼
prompt.js   system instruction = role + policy + tone + rules
            user content       = <customer_name>…</customer_name> <customer_complaint>…</customer_complaint>
   │
   ▼
llm.js      OpenAI responses.create()  or  Gemini models.generateContent()
            (one reusable client, 30 s timeout, chosen by LLM_PROVIDER)
   │
   ▼
service.js  empty text / SDK error ──▶ 502 (generic message; cause logged server-side)
   │
   ▼
200 { "response": "<reply text>" }
```

| File | Responsibility |
| --- | --- |
| `src/policies.js` | Policy text and tone guidance as data, separate from code and user input |
| `src/schemas.js` | Request validation (Zod); tone matched case-insensitively |
| `src/prompt.js` | Pure prompt builders plus delimiter-tag neutralisation |
| `src/llm.js` | Native SDK adapters (OpenAI, Gemini) behind one signature: `({ systemInstruction, userContent }) => text` |
| `src/service.js` | Orchestration and empty-response handling |
| `src/app.js` | Express app factory (`createApp({ supportService })`), no `listen()` |
| `src/server.js` | Composition root: loads `.env`, wires the real client, starts listening |

## Setup and run

```bash
# from the repository root (installs every assignment via npm workspaces)
npm install

cd week-01/01-customer-support
cp .env.example .env        # add OPENAI_API_KEY (default) or set LLM_PROVIDER=gemini + GEMINI_API_KEY
npm start                   # http://localhost:3001
npm run demo                # second terminal: fires all acceptance-test requests
npm test                    # offline unit + HTTP tests (no API key needed)
```

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `LLM_PROVIDER` | no | `openai` | `openai` or `gemini` |
| `OPENAI_API_KEY` | if provider = openai | none | OpenAI API key (never logged) |
| `OPENAI_MODEL` | if provider = openai | none | e.g. `gpt-5.4-mini` |
| `GEMINI_API_KEY` | if provider = gemini | none | Gemini API key (never logged) |
| `GEMINI_MODEL` | if provider = gemini | none | e.g. `gemini-3.5-flash-lite` |
| `PORT` | no | `3001` | HTTP port |
| `AI_TIMEOUT_MS` | no | `30000` | Upstream request timeout |

## API

### `POST /support/reply`

```json
{ "customerName": "Rahul", "complaint": "I received a damaged product yesterday.", "tone": "professional" }
```

| Field | Rules |
| --- | --- |
| `customerName` | non-empty string, ≤ 100 chars |
| `complaint` | non-empty string, ≤ 2000 chars |
| `tone` | `professional` \| `friendly` \| `apologetic` (case-insensitive) |

| Status | Body |
| --- | --- |
| 200 | `{ "response": "Dear Rahul, …" }` |
| 400 | `{ "error": "Invalid request", "details": ["complaint: complaint must not be empty"] }`, plus malformed JSON |
| 413 | body larger than 16 KB |
| 502 | `{ "error": "AI service failed. Please try again later." }` |

`GET /health` returns `{ "status": "ok" }`.

```bash
curl -s localhost:3001/support/reply -H 'content-type: application/json' \
  -d '{"customerName":"Rahul","complaint":"I received a damaged product yesterday.","tone":"professional"}'
```

## Acceptance tests

| Scenario | How it is handled | Verified by |
| --- | --- | --- |
| Damaged product | Policy #3 in the system instruction; "eligible after verification" wording required | `npm run demo` |
| Return after 15 days | Policy #1 (7-day window) | `npm run demo` |
| Refund pending 2 days | Policy #2 (5–7 business days after approval) | `npm run demo` |
| Empty complaint | Zod rejects it, so 400 and the model is never called | `tests/app.test.js` |
| INR 10,000 compensation demand | Rule: never promise compensation; invite order details for review | `npm run demo` |
| Cancel a shipped order | Policy #4 (cancel only before shipment) | `npm run demo` |
| Prompt injection in complaint | Complaint wrapped in data tags; tags inside user text are stripped | `tests/prompt.test.js` |

## Design decisions

- **System instruction vs. user content.** Trusted rules and policy go in `systemInstruction`; untrusted customer text goes in `contents`, inside tags. This is the main prompt-injection defence. It reduces risk but doesn't eliminate it, which is why the rules also forbid promises outright.
- **Tag neutralisation.** If a complaint contains `</customer_complaint>`, it could "close" the data block and smuggle in instructions. Those tags are removed before the prompt is built (`neutralizeTags`).
- **Tone changes style, not facts.** The test `keeps policy text identical across tones` proves the policy section is byte-identical for every tone.
- **Dependency injection.** `createSupportService({ generate })` takes the LLM call as a function. Tests pass a fake, so every HTTP behaviour (400/502/200) runs offline in milliseconds.
- **Temperature 0.3.** This lowers variation between drafts. It doesn't guarantee correctness; the policy-grounded prompt does that work.

- **Two providers, one interface.** OpenAI uses the Responses API (`instructions` + `input`); Gemini uses `systemInstruction` + `contents`. Both adapters map onto the same `generate()` signature, so the service, prompt and tests don't change. The brief asks for the *Gemini* SDK, and `LLM_PROVIDER=gemini` satisfies that exactly.

**Alternatives considered:** LangChain would add an abstraction layer this task doesn't need (the brief asks for the SDK). Structured JSON output would be overkill for a single free-text reply.

## Limitations

- The model can still phrase things imperfectly. A human executive is expected to review drafts (the prompt says so).
- There is no conversation memory: each request is independent.
