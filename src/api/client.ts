/**
 * One-shot REST client used to hydrate the UI on mount.
 *
 * The live view is driven by SSE, but the first `update` frame can be up to a second away
 * and the stream tells us nothing if the API is simply dead. Hydrating over REST means the
 * operator sees real numbers immediately and a dead API surfaces as an error straight away
 * instead of as an indefinitely empty screen.
 *
 * It deliberately does NOT call /api/timeseries: the charts are built purely from live
 * update frames, so there is no history to fetch.
 */

import { ANALYTICS_API_URL } from '../config';
import type { AnomalyRecord, DeviceHealth, Envelope, Kpis } from '../types';

/** Error carrying the HTTP status so callers can distinguish 4xx/5xx from a dead socket. */
export class ApiError extends Error {
  readonly status: number | undefined;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface ClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

/** The hydrated view of the API, plus the API's own stale flag. */
export interface HydrationResult {
  kpis: Kpis;
  devices: DeviceHealth[];
  anomalies: AnomalyRecord[];
  stale: boolean;
}

async function getEnvelope<T>(path: string, options: ClientOptions): Promise<Envelope<T>> {
  const doFetch = options.fetchImpl ?? globalThis.fetch;
  const url = `${options.baseUrl ?? ANALYTICS_API_URL}${path}`;
  let response: Response;
  try {
    response = await doFetch(url, options.signal ? { signal: options.signal } : {});
  } catch (cause) {
    throw new ApiError(`Network failure requesting ${path}: ${String(cause)}`);
  }
  if (!response.ok) {
    throw new ApiError(`Request to ${path} failed with ${response.status}`, response.status);
  }
  return (await response.json()) as Envelope<T>;
}

export function fetchKpis(options: ClientOptions = {}): Promise<Envelope<Kpis>> {
  return getEnvelope<Kpis>('/api/kpis', options);
}

export function fetchDevices(options: ClientOptions = {}): Promise<Envelope<DeviceHealth[]>> {
  return getEnvelope<DeviceHealth[]>('/api/devices', options);
}

export function fetchAnomalies(options: ClientOptions = {}): Promise<Envelope<AnomalyRecord[]>> {
  return getEnvelope<AnomalyRecord[]>('/api/anomalies', options);
}

/**
 * Fetch all three hydration endpoints in parallel. Any failure rejects: a partially
 * hydrated dashboard would be more misleading than an explicit "API unreachable".
 */
export async function hydrate(options: ClientOptions = {}): Promise<HydrationResult> {
  const [kpis, devices, anomalies] = await Promise.all([
    fetchKpis(options),
    fetchDevices(options),
    fetchAnomalies(options),
  ]);
  return {
    kpis: kpis.data,
    devices: devices.data,
    anomalies: anomalies.data,
    stale: kpis.stale || devices.stale || anomalies.stale,
  };
}
