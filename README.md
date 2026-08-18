# Dashboard + Analytics API

React + Vite operator view for the telemetry pipeline. It hydrates from the Analytics API over
REST, then follows a live SSE stream. It is the tail of the pipeline: it owns no data and stores
nothing — everything on screen came from the API within the last window.

Panels: fleet KPIs, per-metric time series, device health, and recent anomalies.

## Two processes, one repo

The Analytics API was migrated here from `new-test2`. It lives in `server/` and is still a
*separate process* with its own runtime, tsconfig and test project — nothing is shared with the
browser bundle except this repo.

| Path | What it is | Runtime |
| --- | --- | --- |
| `src/`, `vite.config.ts` | Dashboard bundle | browser (jsdom in tests) |
| `server/src/`, `server/test/` | Analytics API | node |

`tsconfig.json` excludes `server/`, which has its own NodeNext config; `vitest.workspace.ts` runs
both test projects (jsdom and node) in one `npm test`.

## Local commands

```bash
npm run dev               # vite dev server on http://localhost:5173
npm run build             # tsc --noEmit && vite build
npm run preview           # serve the built bundle
npm test                  # vitest run — BOTH projects (dashboard + analytics-api)
npm run typecheck         # tsc --noEmit (dashboard only)

npm run dev:server        # tsx watch server/src/index.ts — API on :4002
npm run build:server      # tsc -p server/tsconfig.json  → server/dist
npm run start:server      # node server/dist/index.js
npm run typecheck:server  # tsc -p server/tsconfig.json --noEmit
```

## Pointing it at the Analytics API

Configuration lives in [.env.example](.env.example) — a single variable:

```
VITE_ANALYTICS_API_URL=http://localhost:4002
```

Two things about it are easy to get wrong:

- **It is baked in at build time.** Vite inlines `import.meta.env.*` during `npm run build`, so a
  built bundle cannot be repointed by changing the environment of whatever serves it. Deploying
  against a different API means rebuilding.
- **The browser calls the API directly.** There is no dev proxy — the requests go cross-origin
  from this origin to the API's. The Analytics API's `CORS_ORIGIN` must therefore name this
  dashboard's exact origin (`http://localhost:5173` in dev, which is its default). If the KPI
  tiles stay empty and the console shows a CORS error, that variable is the thing to check.

## Running the full pipeline

Three processes, started independently, each in its own terminal. Two of them are now in this
repo.

| Order | Service | Repo | Port | Depends on |
| --- | --- | --- | --- | --- |
| 1 | Telemetry Generator | `new-test1` | `4001` | — |
| 2 | Analytics API | `new-test3` (`server/`) | `4002` | generator on `4001` |
| 3 | Dashboard | `new-test3` | `5173` | Analytics API on `4002` |

```bash
# terminal 1 — new-test1
npm run dev                       # serves http://localhost:4001/stream

# terminal 2 — this repo
npm run dev:server                # GENERATOR_URL defaults to http://localhost:4001/stream

# terminal 3 — this repo
npm run dev                       # then open http://localhost:5173
```

### Reading what you see

Charts start empty. Neither the generator nor the API replays history on connect, so the window
fills in only as new readings arrive — give it a few seconds before concluding something is broken.

Three "not live" signals are distinct and can appear together:

| Signal | Meaning |
| --- | --- |
| Disconnected banner | The browser lost the Analytics API (SSE dropped; it retries). |
| `stale` badge on a panel | The API is reachable but *it* lost the generator feed. |
| A device shown `stale` / `offline` | That single device stopped reporting — the generator injects dropouts deliberately. |

The theme toggle lives in the header and cycles dark -> light -> green -> dark on click. The
choice is remembered across reloads in `localStorage` under the key `dashboard-theme` (falling
back to dark if unset or unreadable), so a first-time visitor sees dark. Each theme is a complete
palette — surfaces, text, banners and the chart line colors all move together, never one in
isolation.

### Contract note

`src/types.ts` mirrors the Analytics API's domain types; it is deliberately still **not** a shared
module, even though the API now sits in `server/` of this same repo — the browser build and the
node build have different module resolution, and coupling them would drag node types into the
bundle. The API owns those shapes — if a panel renders `—` or `undefined` where data is expected,
compare that file against `server/src/domain/types.ts` before changing anything here.
