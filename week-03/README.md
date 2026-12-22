# Week 3 — Conversation memory

| # | Assignment | Folder | Primary concept | Status |
| --- | --- | --- | --- | --- |
| 01 | Memory-Enabled Coding Tutor | [01-memory-tutor](01-memory-tutor/README.md) | Stateless vs stateful, array vs Map | ✅ |
| 02 | Multi-Conversation AI Chat UI | [02-multi-chat](02-multi-chat/README.md) | UUIDs, React chat state, safe async routing | ✅ |
| 03 | Persistent AI Conversation History | [03-persistent-memory](03-persistent-memory/README.md) | Mongo Conversation/Message, upsert, history API | ✅ |

Each milestone has its own folder, so the RAM (Map) implementation and the MongoDB implementation can be
graded independently. The model never "remembers": every request explicitly includes the earlier
messages that the application selected for that conversation ID.
