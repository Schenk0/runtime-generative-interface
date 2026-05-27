# Features Plan

A detailed plan of what's in the initial scaffold, what's stubbed, and how each remaining feature should be built. Read alongside [`README.md`](./README.md) and [`CLAUDE.md`](./CLAUDE.md).

Status legend: ✅ done · 🟡 partially wired · ⬜ stubbed/TODO.

---

## 1. Mock backend (PulseBoard) ✅

A minimal Node HTTP server that serves five JSON endpoints from static fixture files. Lives under [`template/server/`](./template/server/).

- ✅ `GET /api/kpis` — MRR, ARR, active customers, monthly churn %, NPS.
- ✅ `GET /api/revenue?range=30d|90d|1y` — daily revenue points, returns sliced range.
- ✅ `GET /api/customers` — array of `{ id, name, plan, mrr, healthScore, lastSeen, owner }`.
- ✅ `GET /api/activity` — recent product events (`signup`, `upgrade`, `downgrade`, `churn`, `feature_used`, ...).
- ✅ `GET /api/segments` — segment breakdown by industry / size / lifecycle.

**Design constraints worth preserving:**
- Endpoints are stable. The premise of agent-defined frontends is that the *backend contract is fixed* and only the UI varies. New endpoints should require explicit justification.
- Responses include realistic noise (varied health scores, plausible churn rates) so the dashboards feel like real product surfaces, not toy demos.
- Server is dependency-free Node (no Express) to keep WebContainer boot fast and the surface area small.

**Future extension:** add `?since=<cursor>` paging on `/api/activity`. Already speculatively documented in the system prompt so the agent doesn't get confused later.

---

## 2. Starter dashboard frontend ✅

A simple React + Vite dashboard that calls all five endpoints and displays them in a conventional grid. Lives under [`template/app/`](./template/app/).

- ✅ KPI cards row, revenue line chart, customer table, activity feed, segments donut.
- ✅ `template/app/api.ts` typed fetchers for every endpoint.
- ✅ Boring default styling — the agent's job is to make it interesting.

**Why intentionally plain:** if the starter looks too polished, users won't ask the agent to change it, and the demo falls flat. The starter should feel like a competent intern's first draft.

---

## 3. WebContainer host integration ✅

The outer app boots a WebContainer at load time, mounts the template files, runs `npm install`, then `npm run dev`, and embeds the resulting URL in an iframe.

- ✅ `vite.config.ts` sets COOP/COEP headers (required by WebContainer).
- ✅ `src/template/loader.ts` bundles the template tree at build time via `import.meta.glob`.
- ✅ `src/hooks/useWebContainer.ts` — boot/mount/install/dev pipeline with stage-based status, log buffer, error capture, and a `retry()` action. Boot is a global singleton on `globalThis.__fosWc__` (NOT module-level: Vite HMR re-evaluates this module after unrelated edits, which would reset module-level state and trigger WebContainer's "Only a single instance can be booted" error since the underlying WC stays alive).
- ✅ `src/components/WebContainerFrame.tsx` — overlay with stage progress dots, current-stage label + detail line, collapsible logs, error card with **Retry** and **Clear cache & retry** buttons. Iframe renders only when `status === 'ready'`.
- ✅ Hot-restart: `restartDevServer()` exported from the hook kills the tracked dev process and respawns it. The agent's `restart_dev` tool calls into it. Note: post-restart logs are no longer piped to the host status panel — acceptable since the visual result is the iframe.
- ⬜ **Return-visit boot speed (deferred — three approaches tried)** — `src/template/cache.ts` exists with IndexedDB snapshot helpers but is no longer wired in. We tried: (1) restore + skip install entirely, (2) restore + `npm install --offline`, (3) restore + `npm rebuild`. All three failed with `jsh: command not found: concurrently` once the dev script ran. `wc.export('node_modules', { format: 'json' })` roundtrips file contents and symlink targets but doesn't preserve executable bits — and once binstubs in `node_modules/.bin/` come back unrunnable, neither offline-install nor rebuild reliably re-materializes them in a way `jsh` can execute. Every visit now runs a fresh `npm install --include=dev` (~30s). To re-enable, the most promising path is `@webcontainer/snapshot` (the binary snapshot format used internally by StackBlitz, which preserves more metadata than the JSON tree); failing that, accept the 30s cost and don't re-pursue. `clearSnapshots` is still wired into the **Clear cache & retry** button so any orphan IDB data can be cleaned up.
- ⬜ **First-visit boot speed (deferred)** — pre-bundling `node_modules` into the host artifact is impractical (~200 MB). Future paths: (a) ship a tarball as a static asset, fetch on first load, extract via a Web Worker; (b) accept the 30s cold start. (b) is the current posture.

**Implementation notes:**
- Only one WebContainer per page. The boot promise lives on `globalThis.__fosWc__.bootPromise` so it survives Vite HMR. A failed `boot()` cannot be recovered without a page refresh — the UI tells the user to refresh.
- The `server-ready` listener is registered once per attempt and gated by a closure-scoped `cancelled` flag. Stale listeners from earlier attempts are inert.
- **Log cleaning is stateful per attempt** (closure-scoped). It honors `\r` (cursor return — wipes the in-progress line) and `\b` (backspace) so npm spinner frames overwrite themselves instead of accumulating as a long ribbon of `|/-\` characters. ANSI CSI/OSC sequences are stripped. Only complete `\n`-terminated lines are flushed to the displayed log.
- **Dev process exit is observed.** If `npm run dev` exits before `server-ready` fires, the hook surfaces the failure as an `error` state so the user can reach the **Retry** / **Clear cache & retry** buttons instead of getting stuck on `'starting'`.
- **`npm install --include=dev` is required.** WebContainer sets `NODE_ENV=production` by default, which makes plain `npm install` skip devDependencies. The template's dev script depends on devDeps (`concurrently`, `vite`, `@vitejs/plugin-react`), so the flag is non-negotiable.

---

## 4. Chat panel ⬜

A right-hand drawer that toggles open via a button in the toolbar. Streaming chat with the agent.

- ⬜ Message list with role-tagged bubbles (user / assistant / tool-call / tool-result).
- ⬜ Streaming token rendering.
- ⬜ Render tool calls as collapsible diffs (e.g., "Edited `app/components/KpiCard.tsx`, +12 / −4 lines"). The diff is more interesting than the raw tool call.
- ⬜ Stop button to cancel an in-flight agent turn.
- ⬜ Conversation persists in `localStorage` per session; "New conversation" button to clear.

**UI principle:** the chat is a means, not the destination. Keep it visually subordinate to the iframe.

---

## 5. Agent loop ⬜

The agentic loop that turns a user message into a series of file edits.

- ⬜ `src/agent/client.ts` — `runAgentTurn(messages, tools, apiKey, onEvent)` using `@google/genai` with streaming + function calling.
- ⬜ Loop until the model returns a final text response with no tool calls (or a max-step cap is hit, default 25).
- ⬜ Each tool call streams an event to the chat panel (`tool_call_started`, `tool_call_completed`).
- ⬜ Errors during a tool call are returned to the model as a tool result, not thrown — let the agent recover.

**Tools the agent gets** (defined in `src/agent/tools.ts`, executed against the WebContainer's `fs`):

| Tool | Purpose |
|------|---------|
| `list_files(path)` | Tree view of the WebContainer filesystem from a path. |
| `read_file(path)` | Read a file's contents. |
| `write_file(path, contents)` | Create or overwrite a file. Triggers Vite HMR. |
| `delete_file(path)` | Remove a file. |
| `restart_dev()` | Kill and restart the dev server (use sparingly — most edits hot-reload). |

**Tools the agent does NOT get** (intentional):
- Shell access. The agent must not run arbitrary commands. If a new dependency is needed, that's a signal we should pre-install it in the template's `package.json`.
- Network calls outside the WebContainer. The agent works only with what's mounted.
- Backend file edits. The contract is fixed — the agent's tools should refuse paths under `server/`.

**System prompt** (`src/agent/prompt.ts`) tells the model:
- The available endpoints and their response shapes.
- The starter file layout.
- That its job is to edit `app/**` to satisfy the user's request.
- Style guidance (small, focused edits; preserve working behavior; avoid breaking the app).

---

## 6. API key handling ⬜

Users bring their own Gemini key. We never proxy it.

- ⬜ Settings dialog (`src/components/SettingsDialog.tsx`) — input field, link to AI Studio for getting a key, model picker (default `gemini-3.1-pro-preview`, with `gemini-3-flash-preview` option), test-connection button.
- ⬜ `src/hooks/useApiKey.ts` — reads/writes `localStorage` under a versioned key (`fos:gemini:v1`). React hook returns `{ apiKey, setApiKey, model, setModel }`.
- ⬜ When no key is set, chat input is disabled and shows a link to Settings.
- ⬜ Validate key on save by making a 1-token throwaway call.

**Security stance** (document in README): the key never leaves the user's machine except in direct calls to `generativelanguage.googleapis.com`. No analytics, no proxy, no logging. This matches the "open source, self-hosted feel" of the project.

---

## 7. Multi-provider support ⬜

Initially Gemini only. Architected so adding Anthropic / OpenAI later is a contained change.

- ⬜ `src/agent/client.ts` exposes a `LLMProvider` interface: `streamTurn(messages, tools, signal) → AsyncIterable<Event>`.
- ⬜ Concrete `GeminiProvider` is the only impl at v0.
- ⬜ Settings panel has a `provider` dropdown that's hidden behind a feature flag until a second provider lands.
- ⬜ Tool-call schema lives in a provider-neutral form and is translated at the edge.

When adding Anthropic: prompt caching on the system prompt + template file dump is a big win — the prompt will be ~50K tokens of file contents. See the `claude-api` skill for caching patterns.

---

## 8. Reset / undo / share ⬜

- ⬜ "Reset to starter" button — re-mounts the original template files and clears the conversation. One-click escape hatch when the agent has wedged the UI.
- ⬜ **Per-turn undo / snapshots** — before each agent turn writes to the WebContainer FS, snapshot the prior contents of every file the turn touches into an in-memory ring (default: last 20 turns). Expose an "undo last edit" affordance on each assistant message in the chat. Reset-to-starter is a sledgehammer that also wipes the conversation; per-turn undo is the everyday tool. Without it, one bad edit makes users feel they have to throw away the whole session, which kills the freewheeling experimentation the demo exists to enable. Implementation sketch: agent loop wraps each `write_file` / `delete_file` to capture pre-state into a `Map<turnId, Map<path, prevContents | null>>`; "undo" replays the inverse.
- ⬜ "Share" button — exports the current WebContainer file tree as a zip download (and/or a `gist`-able snippet). Lets users keep an agent-designed UI they like.

These are small but disproportionately important: without reset and undo, users won't experiment freely; without share, the UI they made evaporates on reload.

---

## 9. Telemetry & evals ⬜

Open question, not v0:
- Anonymous opt-in metrics: how many turns until users stop chatting? What % of sessions hit the agent error state?
- A small eval suite of sample prompts ("make this dark mode", "remove the activity feed", "add a search box to the customer table") with snapshots of expected file changes, runnable in CI against a recorded model.

Defer until the core loop is solid.

---

## Extra

⬜ Migrate template to pnpm

---

## Build order

Recommended sequence for the next person picking this up:

1. **API key + Settings dialog** (§6) — nothing else works without it; smallest piece, fastest feedback loop.
2. **Agent loop with one tool** (§5, just `write_file`) — get a single round-trip working end-to-end with a hardcoded message before adding the chat UI.
3. **Chat panel** (§4) — once the loop works, build the UI around it.
4. **Harden WebContainer host** (§3) — boot reliability + progress UI.
5. **Reset / share** (§8).
6. **Multi-provider** (§7) when there's a clear second-provider use case.

The mock backend and starter dashboard (§1, §2) are deliberately complete in the scaffold so the next person never has to think about them.
