# Assignment 04 — AI University Helpdesk Agent

**Difficulty:** Medium · **Primary concept:** one custom tool (`tool()` + Zod) registered with `createAgent()`

Answers student questions about attendance, exams, fees, library hours, assignments and scholarships. It retrieves official information through a custom tool instead of guessing, and says so clearly when information doesn't exist.

## Request flow

```
POST /helpdesk/chat { prompt }
   │
   ▼
Zod validation ──invalid──▶ 400
   │
   ▼
createAgent loop:
   LLM decides     ──▶ get_university_information({ topic: "fees" })   (Zod-validated args)
                         │
                         ▼
                   lookup.js  (plain JS, O(1) Map lookup, aliases, not-found result)
                         │
   LLM answers     ◀─────┘   (may call the tool several times for multi-topic questions)
   │
   ▼
200 { "response": "…" }      (only the final AI text; tool traffic is logged, never returned)
```

## Setup and run

```bash
npm install                                  # at repo root
cd week-01/04-university-helpdesk
cp .env.example .env                         # OPENAI_API_KEY (or Gemini); no Tavily needed
npm start                                    # http://localhost:3004
npm run demo                                 # all acceptance prompts
npm test
```

## API

`POST /helpdesk/chat` takes `{ "prompt": "What happens if my attendance is 70%?" }`. The prompt must be a non-empty string of at most 2000 characters.

Responses: **200** `{ "response": "…" }` · **400** invalid prompt · **502** model failure, empty answer, or a runaway tool loop.

### Tool contract

| Name | Input (Zod) | Output (JSON string) |
| --- | --- | --- |
| `get_university_information` | `{ topic: string (1–100, trimmed) }` | `{ found: true, topic, information }` or `{ found: false, topic, message, availableTopics }` |

## Acceptance tests

| Prompt | Expected | How |
| --- | --- | --- |
| Can I enter the library at 9 PM? | Yes (8 AM–10 PM) | The model maps the paraphrase to `library`, then compares the times |
| When must I pay fees? | December 5 | `fees` |
| Is 70% attendance enough? | No, below 75% | `attendance`; the prompt says to compare numbers precisely |
| When are exams and fees due? | Both | Two tool calls (see `tests/agent.test.js`) |
| Hostel Wi-Fi password? | Not available | Tool returns `found:false`; prompt forbids guessing |
| Guaranteed scholarship at 9.2 CGPA? | Eligible to apply, not guaranteed | Prompt: "eligible to apply ≠ guaranteed" |

## Example server log

```
[agent 9d1e0c44] finished in 2140 ms with 2 tool call(s)
[agent 9d1e0c44]   1. get_university_information({"topic":"examination"}) [success] → {"found":true,"topic":"examination","information":"End-term examinations begin on December 15."}
[agent 9d1e0c44]   2. get_university_information({"topic":"fees"}) [success] → {"found":true,"topic":"fees","information":"The semester fee payment deadline is December 5."}
```

## Design decisions

- **Topic names are in the system prompt, policies are not.** If the policies were in the prompt, the model could answer without the tool, and answers wouldn't change when the data does. A test asserts that no policy text appears in the system prompt.
- **Semantic matching is the model's job; exact retrieval is ours.** The model maps "Can I enter at 9 PM?" to `library`. `lookup.js` does exact matching plus a small alias table (`exams` → `examination`) as a safety net.
- **Zod validates *shape*, not *truth*.** A valid `topic` string can still be unknown, which is why there's an explicit `found:false` result.
- **Integration tests use the real agent runtime.** `fakeModel()` scripts the LLM's decisions, but `createAgent`, tool execution, the Zod tool and the lookup are all real, so the tests prove the tool really runs.
- **`recursionLimit`** caps the model⇄tool loop. A test simulates a model that never stops calling tools and expects 502 rather than an infinite bill.

*Would changing the starter data change the answer without retraining the model?* Yes, and `tests/lookup.test.js` shows it: the agent reads the data at request time.
