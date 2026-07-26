import { describe, expect, it, vi } from 'vitest';
import { ApiError, fetchAnomalies, fetchDevices, fetchKpis, hydrate } from './client';
import type { AnomalyRecord, DeviceHealth, Kpis } from '../types';
import { makeKpis } from '../test-utils/fixtures';

// Built from the shared fixture so this file cannot drift from the API's real
// KPI shape independently of the rest of the suite.
const kpis: Kpis = makeKpis({ anomalyCount: 2 });

const devices: DeviceHealth[] = [
  { deviceId: 'dev-north-1', siteId: 'site-north', status: 'online', lastSeenTs: 1000 },
];

const anomalies: AnomalyRecord[] = [
  {
    reading: {
      id: 'r-1',
      deviceId: 'dev-north-1',
      siteId: 'site-north',
      metric: 'temperature',
      value: 91,
      unit: 'C',
      ts: 1000,
    },
    zScore: 7.4,
    detectedTs: 1001,
  },
];

function okResponse(body: unknown): Response {
  return { ok: true, status: 200, json: async () => body } as unknown as Response;
}

function errorResponse(status: number): Response {
  return { ok: false, status, json: async () => ({}) } as unknown as Response;
}

function routedFetch(): typeof fetch {
  return vi.fn(async (input: unknown) => {
    const url = String(input);
    if (url.endsWith('/api/kpis')) return okResponse({ stale: false, data: kpis });
    if (url.endsWith('/api/devices')) return okResponse({ stale: false, data: devices });
    return okResponse({ stale: false, data: anomalies });
  }) as unknown as typeof fetch;
}

describe('REST hydration client', () => {
  it('unwraps the {stale, data} envelope on success', async () => {
    const fetchImpl = routedFetch();
    await expect(fetchKpis({ fetchImpl })).resolves.toEqual({ stale: false, data: kpis });
    await expect(fetchDevices({ fetchImpl })).resolves.toEqual({ stale: false, data: devices });
    await expect(fetchAnomalies({ fetchImpl })).resolves.toEqual({ stale: false, data: anomalies });
  });

  it('requests the configured base URL', async () => {
    const fetchImpl = routedFetch();
    await fetchKpis({ fetchImpl, baseUrl: 'https://api.example.com' });
    expect(fetchImpl).toHaveBeenCalledWith('https://api.example.com/api/kpis', {});
  });

  it('passes an abort signal through when given', async () => {
    const fetchImpl = routedFetch();
    const signal = new AbortController().signal;
    await fetchDevices({ fetchImpl, signal });
    expect(fetchImpl).toHaveBeenCalledWith(expect.stringContaining('/api/devices'), { signal });
  });

  it('raises ApiError with the status on a non-2xx response', async () => {
    const fetchImpl = vi.fn(async () => errorResponse(503)) as unknown as typeof fetch;
    const error = await fetchKpis({ fetchImpl }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(503);
  });

  it('raises ApiError without a status on a network failure', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;
    const error = await fetchDevices({ fetchImpl }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBeUndefined();
    expect((error as ApiError).message).toContain('Network failure');
  });

  it('hydrates all three endpoints and never calls /api/timeseries', async () => {
    const fetchImpl = routedFetch();
    const result = await hydrate({ fetchImpl });
    expect(result).toEqual({ kpis, devices, anomalies, stale: false });
    const urls = (fetchImpl as unknown as { mock: { calls: unknown[][] } }).mock.calls.map((c) =>
      String(c[0]),
    );
    expect(urls).toHaveLength(3);
    expect(urls.some((u) => u.includes('/api/timeseries'))).toBe(false);
  });

  it('reports stale when any endpoint reports stale', async () => {
    const fetchImpl = vi.fn(async (input: unknown) => {
      const url = String(input);
      if (url.endsWith('/api/kpis')) return okResponse({ stale: false, data: kpis });
      if (url.endsWith('/api/devices')) return okResponse({ stale: true, data: devices });
      return okResponse({ stale: false, data: anomalies });
    }) as unknown as typeof fetch;
    await expect(hydrate({ fetchImpl })).resolves.toMatchObject({ stale: true });
  });

  it('rejects hydration entirely if one endpoint fails', async () => {
    const fetchImpl = vi.fn(async (input: unknown) =>
      String(input).endsWith('/api/anomalies') ? errorResponse(500) : okResponse({ stale: false, data: kpis }),
    ) as unknown as typeof fetch;
    await expect(hydrate({ fetchImpl })).rejects.toBeInstanceOf(ApiError);
  });
});
