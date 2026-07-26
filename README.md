# Dashboard

React + Vite operator view for the telemetry pipeline. It hydrates from the Analytics API over
REST, then follows a live SSE stream. It is the tail of the pipeline: it owns no data and stores
nothing — everything on screen came from the API within the last window.

Panels: fleet KPIs, per-metric time series, device health, and recent anomalies.

## Local commands

```bash
npm run dev        # vite dev server on http://localhost:5173
npm run build      # tsc -b && vite build
npm run preview    # serve the built bundle
npm test           # vitest run
npm run typecheck  # tsc --noEmit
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

The three services are separate repositories, started independently, each in its own terminal.

| Order | Service | Repo | Port | Depends on |
| --- | --- | --- | --- | --- |
| 1 | Telemetry Generator | `new-test1` | `4001` | — |
| 2 | Analytics API | `new-test2` | `4002` | generator on `4001` |
| 3 | Dashboard | `new-test3` | `5173` | Analytics API on `4002` |

```bash
# terminal 1 — new-test1
npm run dev                       # serves http://localhost:4001/stream

# terminal 2 — new-test2
npm run dev                       # GENERATOR_URL defaults to http://localhost:4001/stream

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

### Contract note

`src/types.ts` mirrors the Analytics API's domain types; it is not a shared package. The API owns
those shapes — if a panel renders `—` or `undefined` where data is expected, compare that file
against the API's `src/domain/types.ts` before changing anything here.
