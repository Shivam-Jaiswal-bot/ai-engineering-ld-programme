# Submission tracker — AI Engineering L&D programme (GenAI)

Teacher spec: `mrinal1224/L-D_AI-Batch-2028-B/assignments`. One commit per assignment on `main`, in order.
The teacher repository defines no tag format for this course, so no tags are used.

| Assignment | Commit Created | Pushed | Commit Hash | Test Status |
| --- | --- | --- | --- | --- |
| W1-01 Customer support | ✅ | ✅ | `8ff98e5` | node:test, in CI |
| W1-02 … W1-06 | ✅ | ✅ | `02d98d1` … `acbd75e` | node:test, in CI |
| W2-01 Personalized study plan | ✅ | ✅ (verified 2026-12-22) | `8b877a5` | 25 tests (real MongoDB) + browser run |
| W2-02 AI interview preparation | ✅ | ✅ (verified 2026-12-22) | `c3fa3ee` | 18 tests (real MongoDB) + browser run |
| W2-03 AI project reviewer | ✅ | ✅ (verified 2026-12-22) | `b7149b6` | 19 tests (real MongoDB) + browser run |
| W3-01 Memory-enabled tutor | ✅ | ✅ (verified 2026-12-22) | `8149ae7` | 18 tests (offline) + stage trace + curl run |
| W3-02 Multi-chat frontend | ✅ | ✅ (verified 2026-12-22) | `9ac7468` | 8 state tests + browser run |
| W3-03 Persistent conversation memory | ✅ | ✅ (verified 2026-12-22) | `dc0a867` | 15 tests (real MongoDB) + 3 client + restart run |

Repo-wide on 2026-12-22 (with `MONGODB_URI_TEST`): `npm run lint` clean · `npm test` 361/361 · `npm run build` ok.

## Evidence caveat

Every run used a **labelled fake model** (`[FAKE MODEL — no API key]`) against the real Express apps and a real
local MongoDB. Generation quality with a real provider is **not yet verified**.

## Needs the student

- An LLM key (`OPENAI_API_KEY` or `GEMINI_API_KEY`) in each app's `server/.env` to run real generations.
- A MongoDB URI (`MONGO_URI`) for the Week 2 and Week 3 · 03 apps.
- Screenshots or recordings of the real-model runs, if the submission form asks for them.
