/**
 * Rolling per-metric chart series.
 *
 * The series is built ONLY from live `update` frames: the dashboard does not
 * fetch history on load, so charts start empty and fill as frames arrive. That
 * keeps a single source of truth (the stream) and avoids stitching a REST
 * history onto live data with a seam in the middle.
 */

import { METRICS, type Bucket, type Metric, type Snapshot } from '../types';

/** ~360 points ≈ 1 hour of 10-second windows: matches the API's retention window. */
export const SERIES_CAP = 360;

export interface SeriesPoint {
  windowStart: number;
  avg: number;
  min: number;
  max: number;
  p95: number;
  count: number;
}

export type RollingSeries = Record<Metric, SeriesPoint[]>;

export function emptySeries(): RollingSeries {
  return { temperature: [], humidity: [], power_draw: [] };
}

function toPoint(bucket: Bucket): SeriesPoint {
  return {
    windowStart: bucket.windowStart,
    avg: bucket.avg,
    min: bucket.min,
    max: bucket.max,
    p95: bucket.p95,
    count: bucket.count,
  };
}

/**
 * Append one bucket to one metric's series.
 *
 * Returns the same array reference when nothing changes so React can skip
 * re-rendering charts whose data did not move.
 */
export function appendPoint(
  points: SeriesPoint[],
  bucket: Bucket,
  cap: number = SERIES_CAP,
): SeriesPoint[] {
  const last = points.at(-1);
  if (last && bucket.windowStart < last.windowStart) return points;
  const point = toPoint(bucket);
  if (last && bucket.windowStart === last.windowStart) {
    return [...points.slice(0, -1), point];
  }
  const next = [...points, point];
  return next.length > cap ? next.slice(next.length - cap) : next;
}

/** Fold a snapshot's latest buckets into the rolling series. */
export function appendSnapshot(
  series: RollingSeries,
  snapshot: Snapshot,
  cap: number = SERIES_CAP,
): RollingSeries {
  const buckets = snapshot.latestBuckets ?? [];
  if (buckets.length === 0) return series;
  const next: RollingSeries = { ...series };
  let changed = false;
  for (const bucket of buckets) {
    if (!METRICS.includes(bucket.metric)) continue;
    const updated = appendPoint(next[bucket.metric], bucket, cap);
    if (updated === next[bucket.metric]) continue;
    next[bucket.metric] = updated;
    changed = true;
  }
  return changed ? next : series;
}

/** True while no frame has contributed a point for this metric yet. */
export function isEmpty(series: RollingSeries, metric: Metric): boolean {
  return series[metric].length === 0;
}
