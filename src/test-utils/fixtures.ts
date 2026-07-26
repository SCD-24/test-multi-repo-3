/**
 * Snapshot fixtures shared by the stream, component and app tests.
 *
 * Built by small factories rather than frozen literals so each test can vary the
 * one field it cares about without restating a whole Snapshot.
 */

import {
  METRICS,
  type AnomalyRecord,
  type Bucket,
  type DeviceHealth,
  type Kpis,
  type Metric,
  type MetricSummary,
  type Reading,
  type Snapshot,
} from '../types';

export const BASE_TS = 1_700_000_000_000;

export function makeReading(overrides: Partial<Reading> = {}): Reading {
  return {
    id: 'r-1',
    deviceId: 'dev-north-1',
    siteId: 'site-north',
    metric: 'temperature',
    value: 22.5,
    unit: 'C',
    ts: BASE_TS,
    ...overrides,
  };
}

export function makeBucket(overrides: Partial<Bucket> = {}): Bucket {
  return {
    windowStart: BASE_TS,
    metric: 'temperature',
    avg: 22,
    min: 20,
    max: 24,
    p95: 23.5,
    count: 10,
    ...overrides,
  };
}

export function makeDevice(overrides: Partial<DeviceHealth> = {}): DeviceHealth {
  return {
    deviceId: 'dev-north-1',
    siteId: 'site-north',
    status: 'online',
    lastSeenTs: BASE_TS,
    ...overrides,
  };
}

export function makeAnomaly(overrides: Partial<AnomalyRecord> = {}): AnomalyRecord {
  return {
    reading: makeReading({ value: 91.2 }),
    zScore: 7.4,
    detectedTs: BASE_TS,
    ...overrides,
  };
}

/** Plausible per-metric averages, matching the generator's operating ranges. */
const METRIC_AVERAGES: Record<Metric, number> = {
  temperature: 22,
  humidity: 45,
  power_draw: 120,
};

export function makeMetricSummary(
  metric: Metric,
  overrides: Partial<MetricSummary> = {},
): MetricSummary {
  const avg = METRIC_AVERAGES[metric];
  return { metric, avg, min: avg - 2, max: avg + 2, p95: avg + 1.5, count: 12, ...overrides };
}

/**
 * A KPI payload as the Analytics API would actually serve it.
 *
 * `byMetric` carries every metric, because the API builds it by mapping over
 * its full metric list — a metric with no readings arrives with `count: 0`, it
 * does not go missing. `totalReadings` is summed from those counts rather than
 * hard-coded so the fixture cannot state a total the entries contradict.
 */
export function makeKpis(overrides: Partial<Kpis> = {}): Kpis {
  const byMetric = METRICS.map((metric) => makeMetricSummary(metric));
  return {
    windowMs: 3_600_000,
    totalReadings: byMetric.reduce((sum, summary) => sum + summary.count, 0),
    deviceCount: 12,
    activeDevices: 11,
    anomalyCount: 3,
    byMetric,
    ...overrides,
  };
}

export function makeSnapshot(overrides: Partial<Snapshot> = {}): Snapshot {
  const metrics: Metric[] = ['temperature', 'humidity', 'power_draw'];
  return {
    generatedTs: BASE_TS,
    stale: false,
    kpis: makeKpis(),
    latestBuckets: metrics.map((metric, index) =>
      makeBucket({ metric, avg: 22 + index * 20, windowStart: BASE_TS }),
    ),
    devices: [makeDevice()],
    anomalies: [makeAnomaly()],
    ...overrides,
  };
}
