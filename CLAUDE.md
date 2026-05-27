# CLAUDE.md

Notes for future Claude Code sessions working in this repo.

## What this project is

A research demonstrator of "agent-defined frontends": a user-facing SaaS dashboard whose UI is rewritten live by an LLM agent through file edits inside a [WebContainer](https://webcontainers.io/). See [`README.md`](./README.md) for the full pitch.

## Mental model

Three layers live in this repo. Don't conflate them:

1. **Outer host** (`src/`, minus `src/api-spec/`) — the app the user loads in their browser. Renders the chat UI, the settings panel, and the iframe that hosts the WebContainer. Users do not edit this.
2. **API spec** (`src/api-spec/`) — single source of truth for the backend contract. Owns route metadata (`spec.ts`), response/query types (`types.ts`), mock handler implementations (`handlers/*.mjs`, where the "swap to real DB" change happens), the generic HTTP runtime (`server-runtime.mjs`), and codegen for the typed client + server-routes wiring (`codegen.ts`, `codegen-fs.ts`). At outer-app dev/build start, a Vite plugin in `vite.config.ts` projects all of this into `template/app/api-client.ts`, `template/app/api-types.ts`, and `template/server/**`. **The agent never sees this directory.**
3. **WebContainer template** (`template/`) — files mounted into the WebContainer at boot. Inside, Node runs the mock backend on port 4000 and Vite serves the dashboard on port 5173. The agent edits files in this tree at runtime, **only under `app/`**. Two files there are frozen for writes: `app/api-client.ts` (typed fetchers) and `app/api-types.ts` (response/query types) — both are codegen output. The `server/` tree is sandboxed out of the agent's tools entirely.

The agent's view of the WebContainer fs is `app/` only. It cannot list, read, or modify `/server/`.

## Tech stack

- Outer host: **Vite + React + TypeScript**, single-page.
- WebContainer template: **Vite + React + TypeScript** for the frontend, **Node (no build) + dependency-free `node:http`** for the backend, run together via `concurrently`.
- API spec: **plain TS** (route metadata + response types) and **plain ESM JS with JSDoc** (handlers — kept JS so they run as-is in the WC without transpilation). No Zod yet; add it if you want runtime validation at the server boundary.
- LLM: **Gemini** via `@google/genai`. Tool-calling for file operations.
- WebContainer: `@webcontainer/api`.

## Dev gotchas

- **WebContainer needs cross-origin isolation.** The Vite dev server config in `vite.config.ts` sets `Cross-Origin-Embedder-Policy: require-corp` and `Cross-Origin-Opener-Policy: same-origin`. If you change those, WebContainer.boot() will fail.
- **Only one WebContainer instance per page.** Boot it once at app startup; don't try to spin up a second one.
- **The agent's tool calls must write through the WebContainer's `fs` API**, not the host's filesystem. See `src/agent/tools.ts`.
- **The Gemini API key is user-supplied** and lives in `localStorage`. Never log it. Never send it anywhere except `generativelanguage.googleapis.com`.
- **Template files are bundled at build time** via `import.meta.glob('../../template/**/*', { query: '?raw', eager: true })` so they ship with the host app. Editing files under `template/` after `npm run dev` requires restarting the dev server.
- **The api-spec → template projection runs at outer-app dev/build start** (Vite plugin `rgi-api-spec-codegen` in `vite.config.ts`). Editing `src/api-spec/**` triggers a regen via the dev server's file watcher, but the *template glob above* still bundles at build time, so a full dev-server restart is needed for the new contract to reach the WebContainer mount.
- **Generated files are gitignored** — `template/app/api-client.ts`, `template/app/api-types.ts`, and `template/server/` are produced fresh every time. Don't edit them directly; edit the source under `src/api-spec/`.

## What's implemented vs stubbed

See [`FEATURES.md`](./FEATURES.md) — it tracks each feature's status. As of the initial scaffold, the agent loop and tool execution are stubbed; the WebContainer boot path and chat UI shell are skeletons. Mock backend and starter dashboard are the most complete pieces.

## Conventions

- Keep the **backend endpoints stable**. The whole premise is that the agent rewrites the frontend against a fixed API. To add or change an endpoint, edit `src/api-spec/`: update `types.ts` (shapes), add a handler under `handlers/`, register the route in `spec.ts`. The system prompt, the typed client, and the WC server are all derived — don't update any of them by hand.
- Don't add backend endpoints just because the agent could use them. Force the agent to compose with what's there.
- **Going from mock to real data is a per-handler change.** Each `src/api-spec/handlers/*.mjs` has a "SWAP TO REAL" block showing the exact replacement. The function signature does not change; only the body (e.g., from a literal return to a `db.query(...)`).
- Outer host UI should be **boring on purpose** — a thin shell. The interesting UI lives inside the iframe.
- When adding agent tools, define them in `src/agent/tools.ts`, advertise them in the system prompt (`src/agent/prompt.ts`), and execute them in the agent loop (`src/agent/client.ts`). The agent's FS sandbox lives in `tools.ts` (`ensureInApp`, `FROZEN_PATHS`) — every fs-touching tool must call it.

## Out of scope (don't add unless asked)

- Authentication, multi-user state, persistence beyond `localStorage`.
- A real backend / database.
- Server-side proxying of LLM calls (key stays client-side by design — see README rationale).
- Production deployment configs.
