/**
 * One live chart per metric, plotted from the rolling series.
 *
 * The series only ever contains points delivered by `update` frames, so a fresh
 * page legitimately has nothing to draw. That is shown as an explicit "waiting
 * for data" skeleton state rather than an empty axis, which would read as "the
 * fleet is reporting zero".
 *
 * Stroke colours are CSS custom properties, not hex literals, so the chart
 * follows the document's light/dark theme without React ever re-rendering it.
 *
 * The `Line`'s draw-in animation is conditional: it is only enabled for the
 * real responsive chart (no fixed `width` prop) when the user has not opted
 * into reduced motion. It stays off for the fixed-width deterministic path
 * used by tests, and off whenever reduced motion is preferred, so neither
 * case can be mistaken for live/changing data appearing where there is none.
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
import { useReducedMotion } from '../hooks/useReducedMotion';
import type { SeriesPoint } from '../state/rollingSeries';
import { METRIC_LABELS, METRIC_UNITS, type Metric } from '../types';
import Skeleton from './Skeleton';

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
  const reducedMotion = useReducedMotion();
  const animate = width === undefined && !reducedMotion;
  const chart = (
    <LineChart data={points} {...(width === undefined ? {} : { width })} height={height}>
      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
      <XAxis dataKey="windowStart" tickFormatter={formatWindowStart} stroke="var(--chart-axis)" />
      <YAxis stroke="var(--chart-axis)" unit={METRIC_UNITS[metric]} />
      <Tooltip labelFormatter={(label: number) => formatWindowStart(label)} />
      <Line
        type="monotone"
        dataKey="avg"
        stroke="var(--chart-line)"
        dot
        isAnimationActive={animate}
        animationDuration={300}
        animationEasing="ease-out"
      />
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
        <Skeleton variant="chart" count={1} label={`Waiting for ${METRIC_LABELS[metric]} data`} />
      ) : (
        <div data-testid={`chart-${metric}`} data-points={points.length}>
          <ChartBody {...props} />
        </div>
      )}
    </section>
  );
}
