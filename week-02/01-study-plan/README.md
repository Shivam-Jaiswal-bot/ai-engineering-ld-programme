# Week 2 · Assignment 01 — Personalized AI Study Plan Generator

StudyPilot extension. A student picks a saved goal, **previews** a day-wise AI plan, optionally
regenerates or edits it, and **saves only when satisfied**. If the goal changes after the preview, saving
is refused until a fresh preview is made.

```
week-02/01-study-plan/
  server/   Express 5 + Mongoose + LangChain (OpenAI default, Gemini alternative)
    src/lib/plan-window.js        inclusive UTC days + 30-day / past-deadline rules (pure)
    src/prompts/planner.prompt.js system prompt + dynamic goal prompt
    src/services/planner.service.js  prompt → model, no database access
    src/services/llm.service.js   timeout, 502 mapping, empty-output guard
    src/controllers/ai-plans.js   preview (no write) / confirm (no model call)
    scripts/seed.js               synthetic React goal (deadline = today + 4 days)
  client/   StudyPilot React (Vite) — Plans page gains the AI preview panel
```

## What the model does vs what code enforces

| Responsibility | Where |
| --- | --- |
| Day-wise wording, topic ordering, practice ideas | **Model** (planner prompt) |
| Days available (inclusive UTC), total hours, past-deadline and 30-day limits | **JavaScript**, before any model call |
| Goal data (hours, deadline, topics, proficiency) | **MongoDB**: client-supplied values are ignored |
| Nothing saved on preview/regenerate; one save on confirm | **Controller** design |
| Stale preview after a goal edit → 409 | `goalVersion` (= goal `updatedAt`) compared on confirm |
| Duplicate confirm → 409 (bonus) | `previewId` + unique sparse index (race-safe) |

A prompt instruction such as "stay within 7.5 hours" is a *request*: the model may ignore it. Hard rules
(no past deadlines, at most 30 days, never trust client hours) are enforced in code, so an invalid window
never reaches the model.

## API

`POST /api/plans/preview` — body `{ "goalId": "<ObjectId>" }`

```json
200 { "goalId": "…", "days": 5, "availableHours": 7.5, "goalVersion": "2026-12-22T11:58:49.500Z",
      "previewId": "<uuid>", "generatedPlan": "Day 1: …" }
```

No database write.

`POST /api/plans/confirm` — body `{ "goalId", "goalVersion", "generatedPlan", "previewId"? }`

`201` returns the saved StudyPlan with `source: "ai"`. The saved text is the **student-approved, editable
draft**; the server does not claim it is unmodified model output. The text must be non-blank and at most
50,000 characters. The model is **not** called again.

| Status | When |
| --- | --- |
| 400 | malformed/missing ID, bad JSON, past deadline, > 30 days, blank or oversized draft, missing `goalVersion` |
| 404 | goal not found |
| 409 | goal edited after the preview, or the same preview already saved |
| 502 | provider error, timeout or empty model output (nothing saved) |
| 500 | database error (generic message; details only in the redacted server log) |

The StudyPilot starter CRUD (`/api/goals`, `/api/plans`) and a stateless `/api/ai/chat` are kept. The old
coupled `POST /api/plans/generate` (generate + save in one step) was replaced by preview → confirm.

## Run

```bash
npm install                                   # from the repo root (workspaces)
cp week-02/01-study-plan/server/.env.example week-02/01-study-plan/server/.env   # add your key + MONGO_URI
npm run seed  -w @week-02/study-plan-server   # synthetic React goal
npm start     -w @week-02/study-plan-server   # API on :8006
npm run dev   -w @week-02/study-plan-client   # UI on http://localhost:5201 (proxies /api)
```

## Tests

`npm test -w @week-02/study-plan-server` runs 25 tests. The date rules and prompt are pure; the **API
tests use a real MongoDB** (set `MONGODB_URI_TEST`; CI provides a `mongo:8` service) with a scripted fake
model, so no API key is needed.

| # | Scenario (acceptance table) | Result |
| --- | --- | --- |
| 1 | Goal 4 days after today, 1.5 h/day | 5 days, 7.5 h ✅ |
| 2 | Deadline today | 1-day plan ✅ |
| 3 | Past deadline / 31 days | 400, model never called ✅ |
| 4 | Preview + regenerate | 0 StudyPlan documents ✅ |
| 5 | Confirm preview | exactly 1 plan, correct `goalId`, `source: "ai"`, model not re-called ✅ |
| 6 | Goal edited after preview | 409, nothing saved ✅ |
| 7 | Invalid ID / unknown ID | 400 / 404, no model call ✅ |
| 8 | Empty model answer / provider error | 502, no plan; API key redacted from logs ✅ |
| 9 | Same preview confirmed twice, concurrently (bonus) | one 201 + one 409; 1 document ✅ |
| 10 | Blank / 50,001-char draft; 50,000 chars | 400 / 400 / 201 ✅ |
| 11 | Database error | controlled 500 ✅ |
| 12 | Client sends `hoursPerDay: 12` | ignored; prompt uses the saved 1.5 ✅ |

**Browser run (2026-12-22):** the real API and real local MongoDB, with a **labelled fake model** (no API
key available): select React → *Preview AI plan* ("Generating…") → "5 days · 7.5 h", 0 plans →
*Regenerate* → 0 plans → edit text → *Save this plan* → 1 plan, edit kept. New preview + goal edited to
2 h/day → *Save* → "The goal changed after this preview…", preview discarded. Two simulated provider
outages → "AI service failed…", nothing saved; the retry shows "5 days · 10 h".

**Not run here:** generation with a real OpenAI/Gemini key. Add your key to `.env` and check that the time
allocations are reasonable (wording is not graded).

## Limitations

- Single-user classroom app: no authentication. Run locally with synthetic data.
- `previewId` prevents double saves of one preview. It does not prove the text came from the model, by
  design: the student may edit the draft.
- The planner returns plain text; per-day hours are not parsed or re-verified.
