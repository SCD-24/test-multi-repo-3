/**
 * Fleet KPI tiles.
 *
 * Renders whatever the API reported and nothing more: no client-side averaging,
 * so the numbers an operator quotes always match the API's own answer.
 */

import { useEffect, useRef, useState } from 'react';
import { METRICS, METRIC_LABELS, METRIC_UNITS, type Kpis, type Metric, type MetricStats } from '../types';
import { useTweenedNumber } from '../hooks/useTweenedNumber';
import Skeleton from './Skeleton';

export interface KpiTilesProps {
  kpis: Kpis | null;
}

/** One decimal is enough for a glanceable tile and avoids jitter on every frame. */
export function formatValue(value: number | undefined): string {
  return value === undefined || Number.isNaN(value) ? '—' : value.toFixed(1);
}

/**
 * Flags `true` for one `--motion-base` window whenever `value` changes from a
 * previous, non-initial value. Never flags true on first mount.
 */
function useChangeFlash(value: string): boolean {
  const prevRef = useRef(value);
  const [changed, setChanged] = useState(false);

  useEffect(() => {
    if (prevRef.current === value) {
      return;
    }
    prevRef.current = value;
    setChanged(true);
    const timer = setTimeout(() => setChanged(false), 200);
    return () => clearTimeout(timer);
  }, [value]);

  return changed;
}

function changedAttr(changed: boolean): { 'data-changed'?: string } {
  return changed ? { 'data-changed': 'true' } : {};
}

function MetricTile({ metric, stats }: { metric: Metric; stats: MetricStats | undefined }) {
  const exact = formatValue(stats?.avg);
  const tweened = useTweenedNumber(stats?.avg ?? NaN);
  const changed = useChangeFlash(exact);

  return (
    <div className="kpi-tile" data-testid={`kpi-${metric}`} {...changedAttr(changed)}>
      <h3>{METRIC_LABELS[metric]}</h3>
      <div className="value" data-value={exact}>
        {formatValue(tweened)} {METRIC_UNITS[metric]}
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

function CountTile({ testId, title, value }: { testId: string; title: string; value: number }) {
  const exact = String(value);
  const tweened = useTweenedNumber(value);
  const changed = useChangeFlash(exact);

  return (
    <div className="kpi-tile" data-testid={testId} {...changedAttr(changed)}>
      <h3>{title}</h3>
      <div className="value" data-value={exact}>
        {Math.round(tweened)}
      </div>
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
        <Skeleton variant="tile" count={METRICS.length + 2} label="Waiting for first frame" />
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
        <CountTile testId="kpi-active-devices" title="Active Devices" value={kpis.activeDevices} />
        <CountTile testId="kpi-anomalies" title="Anomalies" value={kpis.anomalyCount} />
      </div>
    </section>
  );
}
