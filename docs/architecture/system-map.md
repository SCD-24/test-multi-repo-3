<!-- generated:start file:system-map -->
# System Map

```mermaid
graph TD
    analytics-api["Analytics API <br/> <small>(BACKEND)</small>"]
    custom-component["Custom Component <br/> <small>(CUSTOM)</small>"]
    dashboard["Dashboard <br/> <small>(FRONTEND)</small>"]
    analytics-api -->|HTTPS (REST + SSE)| dashboard
```

## Components

- [Analytics API](overview.md) (`analytics-api`, backend)
- [Custom Component](overview.md) (`custom-component`, custom)
- [Dashboard](overview.md) (`dashboard`, frontend)

## Interactions

- [analytics-api → dashboard](interactions/analytics-api--dashboard.md) via `HTTPS (REST + SSE)`
<!-- generated:end file:system-map -->
