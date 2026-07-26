/**
 * Wire types mirroring the Analytics API contract.
 *
 * These are a *mirror*, not a shared package: the dashboard is a separate deployable
 * and must keep compiling even while the API repo moves. Any change here should be
 * traceable to a change in the Analytics API's declared response shapes.
 */

/** The three metrics every device in the fleet reports. */
export type Metric = 'temperature' | 'humidity' | 'power_draw';

/** A single sensor measurement as emitted by the Telemetry Generator. */
export interface Reading {
  id: string;
  deviceId: string;
  siteId: string;
  metric: Metric;
  value: number;
  unit: string;
  ts: number;
}

/** Per-bucket statistics for one time window of one metric. */
export interface Bucket {
  windowStart: number;
  metric: Metric;
  avg: number;
  min: number;
  max: number;
  p95: number;
  count: number;
  deviceId?: string;
}

/** Liveness of a device, as classified by the API (never recomputed client-side). */
export interface DeviceHealth {
  deviceId: string;
  siteId: string;
  status: DeviceStatus;
  lastSeenTs: number;
}

export type DeviceStatus = 'online' | 'stale' | 'offline';

/** A reading the API flagged as beyond k standard deviations of its rolling window. */
export interface AnomalyRecord {
  reading: Reading;
  zScore: number;
  detectedTs: number;
}

/** Aggregate statistics for one metric over the API's rolling window. */
export interface MetricStats {
  avg: number;
  min: number;
  max: number;
  p95: number;
  count: number;
}

/**
 * Aggregate statistics for one metric, tagged with the metric they describe.
 *
 * The API sends these as a list rather than a keyed object, so the metric name
 * travels inside each entry.
 */
export interface MetricSummary extends MetricStats {
  metric: Metric;
}

/**
 * Fleet-wide key performance indicators.
 *
 * Source of truth: the Analytics API's `Kpis` (its `src/domain/types.ts`), as
 * served by `GET /api/kpis` and embedded in every `update` snapshot. `byMetric`
 * is built there by mapping over the full metric list, so all three metrics are
 * always present — an entry with `count: 0` means "no readings in the window",
 * whereas a missing entry means the contract has drifted.
 */
export interface Kpis {
  /** Width of the API's rolling window, in milliseconds. */
  windowMs: number;
  /** Readings retained in that window across the whole fleet. */
  totalReadings: number;
  /** Devices the API knows about, whatever their liveness. */
  deviceCount: number;
  /** Devices currently classified `online`. */
  activeDevices: number;
  anomalyCount: number;
  byMetric: MetricSummary[];
}

/** The full payload of one `event: update` SSE frame. */
export interface Snapshot {
  generatedTs: number;
  stale: boolean;
  kpis: Kpis;
  latestBuckets: Bucket[];
  devices: DeviceHealth[];
  anomalies: AnomalyRecord[];
}

/**
 * Every REST response is wrapped so a client can tell "this is current" from
 * "this is the last thing we had while the generator is unreachable".
 */
export interface Envelope<T> {
  stale: boolean;
  data: T;
}

/** Connection state of THIS UI's SSE link to the Analytics API. */
export type ConnectionState = 'connecting' | 'live' | 'disconnected';

/** The ordered metrics the dashboard renders, in display order. */
export const METRICS: readonly Metric[] = ['temperature', 'humidity', 'power_draw'];

/** Display units, kept next to the metric list so labels never drift apart. */
export const METRIC_UNITS: Record<Metric, string> = {
  temperature: 'C',
  humidity: '%',
  power_draw: 'W',
};

/** Human-readable metric labels for headings and tiles. */
export const METRIC_LABELS: Record<Metric, string> = {
  temperature: 'Temperature',
  humidity: 'Humidity',
  power_draw: 'Power Draw',
};
