<!-- generated:start cap:api-intro -->
# API Reference

Endpoints **declared on the architecture canvas** (`endpoints` widgets) — not extracted from source. Reconciliation against live routes is tooling-owned and will operate inside these same generated blocks.
<!-- generated:end cap:api-intro -->

<!-- generated:start comp:analytics-api -->
## Analytics API (`analytics-api`)

| Method | Path | Description |
|---|---|---|
| **GET** | `/api/kpis` | Fleet KPI rollup, wrapped in a { stale, data } envelope. |
| **GET** | `/api/timeseries` | Bucketed series (10s/1m/5m) by metric, optionally by device or site. |
| **GET** | `/api/anomalies` | Recent anomalies (reading, zScore, detectedTs). |
| **GET** | `/healthz` | Uptime, buffer size, subscriber count, generator connection state. |
<!-- generated:end comp:analytics-api -->
