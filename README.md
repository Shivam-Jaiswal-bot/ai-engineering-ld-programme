# AI Engineering — L&D Programme

[![CI](https://github.com/Shivam-Jaiswal-bot/ai-engineering-ld-programme/actions/workflows/ci.yml/badge.svg)](https://github.com/Shivam-Jaiswal-bot/ai-engineering-ld-programme/actions/workflows/ci.yml)

Assignments and project implementations for the AI Engineering course (L&D Programme), built with Node.js, Express, OpenAI (default) or Gemini, LangChain, Tavily and Zod.

## Progress

| Week | Topics | Assignments |
| --- | --- | --- |
| [Week 1](week-01/README.md) | LLM SDKs (OpenAI / Gemini), LangChain, Tavily, custom tools, AI agents | 6 / 6 (all bonuses done) |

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

Requires **Node.js 20+**.

```bash
npm install        # installs every assignment (npm workspaces)
npm test           # runs every assignment's tests (offline, no API keys)
npm run lint       # ESLint across the repo
npm run check      # lint + test
```

To run an assignment against the real APIs, follow its README: copy `.env.example` to `.env`, add your keys, then run `npm start`.

CI (GitHub Actions) runs lint and the full test suite on Node 20 and 22 for every push and pull request.
