# Week 2 — Integrating AI into MERN applications

| # | Assignment | Folder | Primary concept | Status |
| --- | --- | --- | --- | --- |
| 01 | Personalized AI Study Plan Generator | [01-study-plan](01-study-plan/README.md) | Dynamic prompts, preview → confirm, stale-preview 409 | ✅ |
| 02 | AI Interview Preparation Workspace | [02-interview-prep](02-interview-prep/README.md) | Multiple AI services, saved context, feedback history | ✅ |
| 03 | AI Project Submission Review Dashboard | [03-project-reviewer](03-project-reviewer/README.md) | Rubric-grounded drafts, human approval | ✅ |

Shared conventions (each folder is self-contained so it can be graded on its own):

- `server/`: Express 5, Mongoose 9, LangChain chat model created once at startup (`LLM_PROVIDER=openai`
  by default, or `gemini` for the class integration). A single `llm.service.js` adds a timeout, maps
  provider failures to **502** and rejects empty output, so nothing empty is ever saved.
- Deterministic validation (IDs, ranges, state transitions) runs **before** any model call.
- Typed errors → one HTTP mapping: 400 / 404 / 409 / 502 / 500. Provider and database details go only
  to the server log, with API keys redacted.
- `client/`: React 19 + Vite; the dev server proxies `/api`, so no CORS middleware is needed.
- Tests: `node:test` against a real MongoDB (`MONGODB_URI_TEST`) with a scripted fake model; no API key
  is needed.
