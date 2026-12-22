# Week 3 · Assignment 01 — Memory-Enabled Coding Tutor

A coding tutor that can answer follow-ups ("simplify the previous example") because **the application**
sends earlier turns to the model. The model itself remembers nothing between calls.

The three teaching stages are kept as interchangeable memory strategies (`MEMORY_MODE`), so each can be
evaluated on its own:

| Stage | File | What the model receives | Problem |
| --- | --- | --- | --- |
| 1 · stateless | `src/memory/stateless.js` | system + current prompt | cannot answer follow-ups |
| 2 · one array | `src/memory/array.js` | system + **everyone's** history + prompt | chat B sees chat A's facts |
| 3 · Map (default) | `src/memory/map.js` | system + **this conversation's** history + prompt | lives in RAM, grows forever |

```
server/
  src/memory/            stateless · array · map (same interface: getHistory / saveTurn / clear)
  src/services/tutor.service.js   assemble messages → model → save the pair ONLY on success
  src/services/llm.service.js     timeout, 502 mapping, empty-output guard
  src/prompts/tutor.prompt.js     system prompt (kept separate from history)
  scripts/trace-demo.js           offline trace of model inputs per stage (fake model, synthetic data)
```

## API

`POST /api/tutor/chat` — `{ "conversationId": "chat-1", "prompt": "…" }` → `200 { "conversationId": "chat-1", "response": "…" }`

`DELETE /api/tutor/conversations/:id` → `204`. Clears that conversation only; reusing the ID starts an
empty history. Clearing an unknown ID is also 204 (idempotent).

| Status | When |
| --- | --- |
| 400 | ID not 1–100 letters/digits/`-`/`_`, empty or > 4000-character prompt, bad JSON (no model call) |
| 502 | provider error, timeout or empty reply. **History is not modified.** |

## Context assembly

```js
[{ role: "system", content: TUTOR_SYSTEM_PROMPT }, ...history /* this ID, oldest first */, { role: "user", content: prompt }]
```

The current prompt is **not** stored before the call, so it appears exactly once in the model input. The
user/assistant pair is appended only after a successful, non-empty reply.

## Evidence: model inputs per stage (`npm run trace -w @week-03/memory-tutor-server`)

Offline, with a fake model and synthetic prompts. The trace prints roles and lengths only, never content:

```
=== MEMORY_MODE=stateless ===
  model sees stateless chat-A: system(330) → user(27)
  chat-A: "Which language do I prefer?" → "I don't know your preferred language."
=== MEMORY_MODE=array ===
  model sees array chat-B: system(330) → user(36) → assistant(20) → user(32)
  chat-B: "My preferred language is Python." → "You said JavaScript."      ← A's history leaked into B
=== MEMORY_MODE=map ===
  model sees map chat-A: system(330) → user(36) → assistant(20) → user(27)
  chat-A: "Which language do I prefer?" → "You said JavaScript."
  model sees map chat-B: system(330) → user(32) → assistant(16) → user(27)
  chat-B: "Which language do I prefer?" → "You said Python."
```

The live server with `TRACE_MODEL_INPUT=1` logs the same shape for every request. In the 2026-12-22 run
(real Express app, labelled fake model, `curl`): A, B, A → A's third call carried 2 history messages;
`DELETE chat-A` → 204, and the next A call carried 0 while B still carried 2. Then `bad id` → 400, and a
simulated provider failure → 502. The next B call carried 4 history messages, not 6: the failed turn was
never stored.

## Tests

`npm test -w @week-03/memory-tutor-server` runs 18 tests, offline (no database, fake model).

| # | Acceptance scenario | Result |
| --- | --- | --- |
| 1 | Chat A: JavaScript, then "which language?" | A's input holds only A's turns ✅ |
| 2 | Chat B: Python, then "which language?" | B's input holds only B's turns ✅ |
| 3 | "Simplify the previous example" | previous assistant message is in the input; prompt appears once ✅ |
| 4 | Clear chat A | next A input = system + user only ✅ |
| 5 | Chat B after clearing A | B history intact ✅ |
| 6 | Restart backend (new app + new Map) | histories gone ✅ |
| 7 | Missing/invalid ID, empty or oversized prompt | 400, no model call ✅ |
| 8 | Model failure / empty reply | 502; history unchanged ✅ |
| + | Stateless and array stages | shown with the same API ✅ |
| + | Memory service unit tests (bonus) | unseen IDs, ordering, isolation, copies ✅ |

## Run

```bash
cp week-03/01-memory-tutor/server/.env.example week-03/01-memory-tutor/server/.env   # add a key
npm start -w @week-03/memory-tutor-server          # :3301, MEMORY_MODE=map
MEMORY_MODE=array npm start -w @week-03/memory-tutor-server   # demonstrate the shared-array leak
```

## Limits (by design for this stage)

- **RAM lifetime:** a restart erases everything (fixed in Assignment 03 with MongoDB).
- **IDs are not authentication:** anyone who knows an ID can continue that chat.
- **Unbounded growth:** every turn is resent; long chats become slow and costly (windowing and
  summarisation come in later classes).
- **Concurrent turns** on one ID can both read the same history before either is saved, so one pair may
  be missing context. A per-ID queue or lock would fix it.
