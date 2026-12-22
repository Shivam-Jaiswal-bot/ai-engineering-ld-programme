# Week 3 · Assignment 02 — Multi-Conversation AI Chat UI

A React client for the Map-backed tutor ([Week 3 · 01](../01-memory-tutor/README.md)). Each chat has its own
`crypto.randomUUID()` conversation ID, so the backend keeps each history separate. Switching chats restores
that chat's transcript. **No persistence:** a refresh clears the list (by design for this milestone; MongoDB
history comes in Assignment 03).

```
client/
  src/lib/chats.js     pure, immutable state helpers (unit-tested): create/select/append/fail/remove
  src/App.jsx          sidebar + transcript + composer; async routing by captured conversation ID
  tests/chats.test.js  node:test (no browser needed)
```

## State model

```js
{ chats: { [uuid]: { id, title, messages: [{ role, content, failed? }] } }, order: [uuid, …], activeId }
```

- The visible transcript is **derived** (`chats[activeId].messages`), never copied, so switching cannot
  desynchronise.
- The first chat's UUID comes from a **lazy `useState` initializer**. Each new one comes from the *New chat*
  handler, never from render or per request.
- Title = the first user message, trimmed and truncated (no LLM titles).

## Async safety

```js
const originId = state.activeId;          // captured BEFORE await
const data = await api("/tutor/chat", "POST", { conversationId: originId, prompt });
setState((s) => appendMessage(s, originId, { role: "assistant", content: data.response }));
```

Two safeguards: (1) while a reply is pending, *New chat*, switching and delete are disabled; (2) even if
they weren't, the reply is appended to `originId`, not to "whatever is active now" (unit-tested). A late
reply for a deleted chat is dropped.

On failure the user message is marked **"Not answered: …"**. No assistant text is ever fabricated.

## Run

```bash
npm start -w @week-03/memory-tutor-server   # :3301 (needs .env with a model key)
npm run dev -w @week-03/multi-chat-client   # http://localhost:5302 (proxy /api → :3301)
```

## Evidence (2026-12-22)

Real W3-01 Express server with a **labelled fake model** (no API key), driven in Chrome:

| # | Acceptance scenario | Result |
| --- | --- | --- |
| 1 | First chat | UUID `b1af1e3a-…` generated once; Send disabled while empty ✅ |
| 2 | Send in chat A | "Tutor is thinking…", Send shows "Waiting…", New chat disabled ✅ |
| 3 | New chat B | new UUID `54569cc0-…`, blank transcript, listed first ✅ |
| 4 | Python in B, then "Which language?" | server trace: B's second call = `user(32) → assistant → user(27)`, B only ✅ |
| 5 | Switch back to A | A's transcript restored; A's follow-up carried only A's history ✅ |
| 6 | Simulated provider failure | "Not answered: AI service failed…", no fake assistant reply ✅ |
| 7 | Delete chat (bonus) | removed locally **and** `DELETE /api/tutor/conversations/:id` (204); other chat becomes active ✅ |
| 8 | Refresh | single fresh "New chat" (documented limitation) ✅ |

Server trace for that run (shape only, from `TRACE_MODEL_INPUT`):

```
map b1af1e3a-…: system(330) → user(36)
map 54569cc0-…: system(330) → user(32)
map 54569cc0-…: system(330) → user(32) → assistant(98) → user(27)
map b1af1e3a-…: system(330) → user(36) → assistant(102) → user(27)
```

`npm test -w @week-03/multi-chat-client` runs 8 state tests (routing to the originating chat, immutability,
titles, failure marking, delete fallbacks).

## Limitations

- In-memory UI state plus the in-RAM backend: a refresh or a server restart loses chats.
- One request at a time across all chats (deliberately simple). Concurrent per-chat requests would need
  per-chat pending flags; the routing helper already supports them.
- UUIDs are unguessable partitions, not authentication.
