# Assignment 03 — AI Career Research Assistant

**Difficulty:** Medium · **Primary concept:** LangChain `createAgent()` + Tavily search

Researches current job requirements for a target role and location, compares them with the student's skills, and returns:

- strengths and prioritised skill gaps;
- a learning roadmap (4 weeks by default, or `weeksAvailable` for the **bonus**);
- project ideas;
- **source URLs that were actually retrieved**.

## Request flow

```
POST /career/analyze
   │
   ▼
Zod validation ──invalid──▶ 400
   │
   ▼
buildUserMessage()   today's date + roadmap length + <student_profile>…</student_profile>
   │
   ▼
createAgent loop:  LLM ──tool call──▶ tavily_search ──results──▶ LLM ──▶ … ──▶ final answer
   │               (recursionLimit 20, 60 s timeout; every executed search is logged)
   ▼
grounding.js (deterministic, after the agent)
   ├─ any URL in the answer that no search returned → "[link removed: not found in search results]"
   └─ no successful search at all → append "Note: Live job-market search was unavailable…"
   │
   ▼
200 { "response": "1. Current market requirements …" }
```

## Setup and run

```bash
npm install                                  # at repo root
cd week-01/03-career-research
cp .env.example .env                         # OPENAI_API_KEY (or Gemini), TAVILY_API_KEY
npm start                                    # http://localhost:3003
npm run demo                                 # all profiles; watch the server log for tavily_search calls
CASE=backend npm run demo                    # a single case
npm test
```

## API

### `POST /career/analyze`

```json
{
  "targetRole": "Backend Developer",
  "currentSkills": ["JavaScript", "Node.js", "Express", "MongoDB"],
  "experienceLevel": "Fresher",
  "location": "India",
  "weeksAvailable": 6
}
```

| Field | Rules |
| --- | --- |
| `targetRole`, `experienceLevel`, `location` | non-empty strings |
| `currentSkills` | array of non-empty strings (≤ 50). `[]` means beginner. Duplicates are removed case-insensitively. |
| `weeksAvailable` | optional integer from 1 to 52 (bonus, default 4) |

Response sections: **1** market requirements · **2** existing strengths · **3** gaps and priorities · **4** roadmap · **5** projects · **6** sources.

| Status | Meaning |
| --- | --- |
| 200 | `{ "response": "…" }` |
| 400 | Validation failure, e.g. missing `targetRole` or `currentSkills: "js"` |
| 502 | The LLM (OpenAI/Gemini) failed or returned no final answer |

A Tavily failure is **not** a 502. The agent still answers, and the response ends with an explicit disclosure that market claims are unverified (spec: "clear error **or disclosure**").

## Example server log (tool execution evidence)

```
[agent 5f1c2a90] finished in 8123 ms with 2 tool call(s)
[agent 5f1c2a90]   1. tavily_search({"query":"backend developer fresher job requirements India 2026"}) [success] → {"query":…,"results":[{"url":"https://…
[agent 5f1c2a90]   2. tavily_search({"query":"most in-demand backend skills India"}) [success] → …
```

## Design decisions

- **Prompt rules plus code-level guardrails.** The system prompt asks the model to cite only retrieved URLs, but prompts are probabilistic, so `enforceUrlGrounding()` checks every URL in the answer against the URLs in actual `tavily_search` results and strips any that weren't retrieved. The check is O(U) set lookups for U URLs in the answer.
- **Tavily reports failures as data.** `TavilySearch` returns `{ "error": "…" }` to the model instead of throwing. `summarizeSearches()` therefore judges success by the presence of results, not by the absence of an exception.
- **Trace from `ToolMessage`s.** A `ToolMessage` only exists if the runtime really executed the tool, so it's stronger evidence than the model's tool-call *request*. Logging works for Tavily too, without wrapping third-party code.
- **Today's date in the prompt** steers searches toward recent postings. The date comes from an injected clock, so tests stay deterministic.
- **Profile as delimited data.** The profile and retrieved web pages are both untrusted; neither may change the rules.

**Limitations:** a handful of search results is a sample, not the market, and the prompt makes the model say so. A URL being present doesn't prove it supports the claim next to it, so open a few links when evaluating.
