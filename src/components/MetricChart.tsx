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
import type { ChartColors } from '../theme';
import { METRIC_LABELS, METRIC_UNITS, type Metric } from '../types';

export interface MetricChartProps {
  metric: Metric;
  points: SeriesPoint[];
  /** Fixed width forces a deterministic (non-responsive) render, used by tests. */
  width?: number;
  height?: number;
  /**
   * Required, with no default: a chart that quietly fell back to one palette
   * would be the single element on the page disagreeing with the active theme,
   * which is exactly the per-component override this system exists to avoid.
   */
  colors: ChartColors;
}

/** Axis tick: only the clock time matters at this resolution. */
export function formatWindowStart(windowStart: number): string {
  return new Date(windowStart).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function ChartBody({ metric, points, width, height = 200, colors }: MetricChartProps) {
  const chart = (
    <LineChart data={points} {...(width === undefined ? {} : { width })} height={height}>
      <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} />
      <XAxis dataKey="windowStart" tickFormatter={formatWindowStart} stroke={colors.axis} />
      <YAxis stroke={colors.axis} unit={METRIC_UNITS[metric]} />
      <Tooltip labelFormatter={(label: number) => formatWindowStart(label)} />
      <Line type="monotone" dataKey="avg" stroke={colors.line} dot isAnimationActive={false} />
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
