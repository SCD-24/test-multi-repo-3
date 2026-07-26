/**
 * Fleet KPI tiles.
 *
 * Renders whatever the API reported and nothing more: no client-side averaging,
 * so the numbers an operator quotes always match the API's own answer.
 */

import { METRICS, METRIC_LABELS, METRIC_UNITS, type Kpis, type Metric, type MetricStats } from '../types';

export interface KpiTilesProps {
  kpis: Kpis | null;
}

/** One decimal is enough for a glanceable tile and avoids jitter on every frame. */
export function formatValue(value: number | undefined): string {
  return value === undefined || Number.isNaN(value) ? '—' : value.toFixed(1);
}

function MetricTile({ metric, stats }: { metric: Metric; stats: MetricStats | undefined }) {
  return (
    <div className="kpi-tile" data-testid={`kpi-${metric}`}>
      <h3>{METRIC_LABELS[metric]}</h3>
      <div className="value">
        {formatValue(stats?.avg)} {METRIC_UNITS[metric]}
      </div>
      <dl>
        <dt>min</dt>
        <dd>{formatValue(stats?.min)}</dd>
        <dt>max</dt>
        <dd>{formatValue(stats?.max)}</dd>
        <dt>p95</dt>
        <dd>{formatValue(stats?.p95)}</dd>
        <dt>count</dt>
        <dd>{stats?.count ?? 0}</dd>
      </dl>
    </div>
  );
}

/**
 * Index the API's metric summaries for tile lookup.
 *
 * The API sends `byMetric` as a list, but tiles render in a fixed display
 * order, so the list is turned into a lookup rather than iterated directly —
 * that way the order shown never depends on the order received.
 */
function indexByMetric(kpis: Kpis): Map<Metric, MetricStats> {
  return new Map(kpis.byMetric.map((summary) => [summary.metric, summary]));
}

export default function KpiTiles({ kpis }: KpiTilesProps) {
  if (!kpis) {
    return (
      <section className="panel" aria-label="Fleet KPIs">
        <h2>Fleet KPIs</h2>
        <p className="empty">Waiting for first frame…</p>
      </section>
    );
  }

  const statsByMetric = indexByMetric(kpis);

  return (
    <section className="panel" aria-label="Fleet KPIs">
      <h2>Fleet KPIs</h2>
      <div className="kpi-tiles">
        {METRICS.map((metric) => (
          <MetricTile key={metric} metric={metric} stats={statsByMetric.get(metric)} />
        ))}
        <div className="kpi-tile" data-testid="kpi-active-devices">
          <h3>Active Devices</h3>
          <div className="value">{kpis.activeDevices}</div>
        </div>
        <div className="kpi-tile" data-testid="kpi-anomalies">
          <h3>Anomalies</h3>
          <div className="value">{kpis.anomalyCount}</div>
        </div>
      </div>
    </section>
  );
}
