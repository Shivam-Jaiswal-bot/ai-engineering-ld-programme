# Week 3 · Assignment 03 — Persistent AI Conversation History

The Week 3 · 01 tutor with its in-RAM `Map` replaced by **MongoDB**. Conversations survive server restarts,
and two history endpoints let a UI rebuild its sidebar and transcripts. The Map version stays in
[`../01-memory-tutor`](../01-memory-tutor/README.md) so both can be evaluated separately.

```
server/
  src/models/Conversation.js   { _id: conversationId (string), title ≤ 100 } + timestamps; index updatedAt
  src/models/Message.js        { conversationId, role, content } + timestamps; index { conversationId, createdAt, _id }
  src/memory/mongo.js          getHistory / saveTurn / clear: same interface as the Map
  src/services/tutor.service.js  unchanged from 01: only the storage moved
client/   (bonus) the 02 multi-chat UI, reconnected to the history endpoints
```

## Data model and why

| Decision | Reason |
| --- | --- |
| `Conversation._id` = the client's conversation ID | no separate lookup; the UUID from the UI is the key |
| One document **per message** (not an array in Conversation) | no 16 MB document limit or rewriting a growing array; cheap appends |
| Index `{ conversationId: 1, createdAt: 1, _id: 1 }` | the history query is an index scan in exact sort order (checked with `explain()` in tests) |
| Sort `createdAt`, then `_id` | `insertMany` gives the user/assistant pair the same timestamp; ObjectIds keep user before assistant |
| `.lean()` + projection mapped to `{ role, content }` | the model receives plain messages, never Mongoose documents or DB fields |

## Turn flow

```
validate → load history (lean, sorted) → [system, ...history, prompt] → model
  → success, non-empty:  Conversation.updateOne({ _id }, { $setOnInsert: { title } }, { upsert: true })
                         Message.insertMany([user, assistant])       (both awaited before responding)
  → failure: 502, nothing written (no empty conversation is created)
```

The title is set **only on insert** (first prompt, truncated to 100 characters). Later turns bump only
`updatedAt`, which drives "most recent first".

## API

| Method & path | Response |
| --- | --- |
| `POST /api/tutor/chat` `{ conversationId, prompt }` | `200 { conversationId, response }` |
| `GET /api/conversations` | `200 [{ id, title, updatedAt }]`, most recently updated first (cap 200) |
| `GET /api/conversations/:id/messages` | `200 { conversationId, messages: [{ role, content }] }` · `404` unknown |
| `DELETE /api/tutor/conversations/:id` | `204`; removes the conversation and its messages |

Errors: **400** invalid ID (1–100 of `A–Z a–z 0–9 - _`) or prompt · **404** unknown conversation ·
**502** provider failure or empty reply · **500** database failure (generic body; details only in the
redacted log).

## Run

```bash
cp week-03/03-persistent-memory/server/.env.example week-03/03-persistent-memory/server/.env   # key + MONGO_URI
npm start   -w @week-03/persistent-memory-server   # :3303
npm run dev -w @week-03/persistent-memory-client   # http://localhost:5303 (bonus UI)
```

## Evidence (2026-12-22, real MongoDB 8 + labelled fake model, no API key)

**Restart test (curl):** process 1 (pid 57773) stored chat A (JavaScript) and chat B (Python) → `kill` → health
check refused → process 2 (pid 57802). Its first reply counter restarted at #1, yet the model input was:

```
[model input] mongo chat-A: system(330) → user(36) → assistant(102) → user(27)
```

So the 2 earlier messages came from MongoDB, not RAM. `GET /api/conversations` → chat-A then chat-B (A updated
last); `GET …/chat-A/messages` → the 4 messages in order; `GET …/nope/messages` → 404.

**Bonus UI (Chrome):** the sidebar was rebuilt from the database on load; opening chat B lazily loaded its
transcript; a new UI chat (UUID `67f4afa4-…`) was saved. After **restarting the server and reloading the
page**, that chat was listed first, and a follow-up carried its 2 stored messages. *Delete chat* removed it
from the UI and from MongoDB.

## Tests

`MONGODB_URI_TEST=mongodb://127.0.0.1:27017 npm test -w @week-03/persistent-memory-server` runs 15 tests
(skipped with a reason if no test database is set; CI provides one).

| # | Scenario | Result |
| --- | --- | --- |
| 1 | First turn | conversation upserted with title; pair stored in order ✅ |
| 2 | Later turns | title unchanged (100-char truncation); `updatedAt` advances ✅ |
| 3 | Follow-up | system → stored history → prompt (once) ✅ |
| 4 | **Restart** (new app instance, same DB) | history continues ✅ |
| 5 | Two conversations | isolated ✅ |
| 6 | List endpoint | `{ id, title, updatedAt }`, most recent first ✅ |
| 7 | Messages endpoint | exact shape; 404 unknown; 400 invalid ✅ |
| 8 | Same `createdAt` | ordered by `_id` ✅ |
| 9 | Index | exists and is chosen by the query planner ✅ |
| 10 | Validation | 400, no model call, no writes ✅ |
| 11 | Provider failure / empty reply | 502, nothing written, no empty conversation ✅ |
| 12 | DB write failure | 500 generic, detail logged ✅ |
| 13 | Delete | one conversation and its messages only ✅ |

The bonus client adds 3 tests for hydration (11 client tests in total).

## Limits

- **Not atomic:** the upsert and `insertMany` are two writes. If the second fails, the request returns 500
  and the conversation exists with its previous messages (no partial pair, because `insertMany` is ordered).
  A replica-set transaction would make the turn atomic.
- **Unbounded context:** the full history is sent each turn; long chats grow in cost and latency. Windowing
  or summarising comes next.
- **No auth or ownership:** anyone with a conversation ID can read it. The list endpoint shows every
  conversation (capped at 200); a real app scopes by user.
- **Concurrent turns** on one ID can read the same history; both pairs are stored, ordered by write time.
