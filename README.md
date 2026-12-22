# AI Engineering — L&D Programme

[![CI](https://github.com/Shivam-Jaiswal-bot/ai-engineering-ld-programme/actions/workflows/ci.yml/badge.svg)](https://github.com/Shivam-Jaiswal-bot/ai-engineering-ld-programme/actions/workflows/ci.yml)

Assignments and project implementations for the AI Engineering course (L&D Programme), built with Node.js, Express, OpenAI (default) or Gemini, LangChain, Tavily, Zod, MongoDB/Mongoose and React.

## Progress

| Week | Topics | Assignments |
| --- | --- | --- |
| [Week 1](week-01/README.md) | LLM SDKs (OpenAI / Gemini), LangChain, Tavily, custom tools, AI agents | 6 / 6 (all bonuses done) |
| [Week 2](week-02/README.md) | AI in MERN apps: dynamic prompts, preview/confirm, saved context, human approval | 3 / 3 |
| [Week 3](week-03/README.md) | Conversation memory: stateless vs Map, multi-chat UI, MongoDB history | 1 / 3 |

## Structure

Assignments are organised week by week. Each assignment folder is a standalone npm package with its own `README.md` that explains the task, the approach, and how to run it.

```
week-01/
  01-customer-support/
    src/            application code
    tests/          offline tests (node:test)
    scripts/demo.js acceptance-test requests against a running server
    .env.example    required configuration (placeholders only)
    README.md
  02-interview-evaluator/
  ...
week-02/
  ...
```

## Getting started

Requires **Node.js 20.19+** (Mongoose 9 and Vite 8).

```bash
npm install        # installs every assignment (npm workspaces)
npm test           # runs every assignment's tests (no API keys; LLMs are faked)
npm run build      # builds the React clients (Week 2+)
npm run lint       # ESLint across the repo
npm run check      # lint + test
```

To run an assignment against the real APIs, follow its README: copy `.env.example` to `.env`, add your keys, then run `npm start`.

From Week 2, persistence tests run against a **real MongoDB**: set `MONGODB_URI_TEST` (for example
`mongodb://127.0.0.1:27017`). Without it those suites are skipped with a visible reason.

CI (GitHub Actions) runs lint, the full test suite (with a `mongo:8` service container) and the client
builds on Node 20 and 22 for every push and pull request.
