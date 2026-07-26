/**
 * Snapshot fixtures shared by the stream, component and app tests.
 *
 * Built by small factories rather than frozen literals so each test can vary the
 * one field it cares about without restating a whole Snapshot.
 */

import type {
  AnomalyRecord,
  Bucket,
  DeviceHealth,
  Kpis,
  Metric,
  Reading,
  Snapshot,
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

export function makeKpis(overrides: Partial<Kpis> = {}): Kpis {
  const stats = (avg: number) => ({ avg, min: avg - 2, max: avg + 2, p95: avg + 1.5, count: 12 });
  return {
    perMetric: {
      temperature: stats(22),
      humidity: stats(45),
      power_draw: stats(120),
    },
    activeDevices: 11,
    anomalyCount: 3,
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
