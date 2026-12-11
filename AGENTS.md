<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## AI-native workflow

This repository is maintained end-to-end by autonomous coding agents (implement →
QA review → ops) with the owner locking product decisions. Agents working on this
repo follow these agreements:

- **Domain terms are law** — every line of code, UI text, and schema must use the
  terms defined in [`GLOSSARY.md`](./GLOSSARY.md), exactly as defined there.
- **Decisions land as ADRs** — product and architecture decisions are recorded in
  `docs/adr/` before or together with the change that implements them.
- **Every change goes through a PR** — with the test suite (`npm run test`) green
  and a review gate, before it reaches `main`.
- **Static export only** — production is a static build served at
  money.quantumatr.com (see `DEPLOY.md`). There is no server runtime; do not
  reintroduce backend-era configuration (`Dockerfile`, `docker-compose`, `proxy.ts`,
  server APIs) — the app is local-first by decision (ADR-0003).
- **Screenshots never contain real data** — demo/seed data only, labeled `Demo …`.
