/**
 * One live chart per metric, plotted from the rolling series.
 *
 * The series only ever contains points delivered by `update` frames, so a fresh
 * page legitimately has nothing to draw. That is shown as an explicit "waiting
 * for data" state rather than an empty axis, which would read as "the fleet is
 * reporting zero".
 */

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SeriesPoint } from '../state/rollingSeries';
import { METRIC_LABELS, METRIC_UNITS, type Metric } from '../types';

export interface MetricChartProps {
  metric: Metric;
  points: SeriesPoint[];
  /** Fixed width forces a deterministic (non-responsive) render, used by tests. */
  width?: number;
  height?: number;
}

/** Axis tick: only the clock time matters at this resolution. */
export function formatWindowStart(windowStart: number): string {
  return new Date(windowStart).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function ChartBody({ metric, points, width, height = 200 }: MetricChartProps) {
  const chart = (
    <LineChart data={points} {...(width === undefined ? {} : { width })} height={height}>
      <CartesianGrid strokeDasharray="3 3" stroke="#232c38" />
      <XAxis dataKey="windowStart" tickFormatter={formatWindowStart} stroke="#93a1b1" />
      <YAxis stroke="#93a1b1" unit={METRIC_UNITS[metric]} />
      <Tooltip labelFormatter={(label: number) => formatWindowStart(label)} />
      <Line type="monotone" dataKey="avg" stroke="#4aa3ff" dot isAnimationActive={false} />
    </LineChart>
  );
  if (width !== undefined) return chart;
  return (
    <ResponsiveContainer width="100%" height={height}>
      {chart}
    </ResponsiveContainer>
  );
}

export default function MetricChart(props: MetricChartProps) {
  const { metric, points } = props;
  return (
    <section className="panel" aria-label={`${METRIC_LABELS[metric]} chart`}>
      <h2>
        {METRIC_LABELS[metric]} ({METRIC_UNITS[metric]})
      </h2>
      {points.length === 0 ? (
        <p className="empty">Waiting for data…</p>
      ) : (
        <div data-testid={`chart-${metric}`} data-points={points.length}>
          <ChartBody {...props} />
        </div>
      )}
    </section>
  );
}
