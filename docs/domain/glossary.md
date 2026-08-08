<!-- generated:start cap:glossary-intro -->
# System Intent & Glossary

The overall outcome this system exists to achieve, the canonical component names projected from the architecture canvas, and the authoritative business vocabulary. Treat these terms as carrying their defined meaning throughout the project.
<!-- generated:end cap:glossary-intro -->

<!-- generated:start cap:components-heading -->
## Components

Canonical component names projected from the architecture canvas.
<!-- generated:end cap:components-heading -->

<!-- generated:start comp:analytics-api -->
- **Analytics API** (`analytics-api`) — backend component. Ingests Readings from the Telemetry Generator into an in-memory Ring Buffer holding the last 60 minutes (no persistence beyond this window). Computes live analytics — KPIs, time-series Buckets (10s/1m/5m: avg/min/max/p95/count by metric, optionally by device or site), Device Health (online<5s / stale<30s / offline), and Anomaly detection (readings beyond k standard deviations, default k=3, of a rolling per-device+metric window). Serves the Dashboard over REST plus an SSE live stream. Degrades gracefully: when the generator connection is down it keeps serving whatever the ring buffer holds and sets stale:true on all responses. Migrated from the new-test2 repo; its source now lives in this repo under server/ as a separate node process.
<!-- generated:end comp:analytics-api -->

<!-- generated:start comp:custom-component -->
- **Custom Component** (`custom-component`) — custom component.
<!-- generated:end comp:custom-component -->

<!-- generated:start comp:dashboard -->
- **Dashboard** (`dashboard`) — frontend component. Renders the live analytics for operators: KPI tiles, per-metric time-series charts, a device health grid (online/stale/offline across the 3 sites), and an anomaly feed. Stays live by subscribing to the Analytics API SSE stream and falling back to REST polling. Degrades gracefully: on SSE disconnect it shows its own "reconnecting" state (distinct from the backend's stale flag) and keeps displaying last-known data; when the backend reports stale:true it surfaces that the data is not fresh.
<!-- generated:end comp:dashboard -->
