/**
 * Fleet health grid, grouped by site.
 *
 * The status shown is exactly the status the Analytics API assigned: thresholds
 * are never recomputed here, so the dashboard can't disagree with the API about
 * whether a device is offline.
 */
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';
import Skeleton from './Skeleton';
import type { DeviceHealth } from '../types';

export interface DeviceHealthGridProps {
  devices: DeviceHealth[];
  /** Injectable so the rendered "age" is deterministic in tests. */
  now?: number;
}

/** Compact age label; ages are read at a glance, so seconds/minutes is enough. */
export function formatAge(lastSeenTs: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - lastSeenTs) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${seconds % 60}s ago`;
}

function groupBySite(devices: DeviceHealth[]): [string, DeviceHealth[]][] {
  const bySite = new Map<string, DeviceHealth[]>();
  for (const device of devices) {
    bySite.set(device.siteId, [...(bySite.get(device.siteId) ?? []), device]);
  }
  return [...bySite.entries()].sort(([left], [right]) => left.localeCompare(right));
}

/**
 * Flags a brief `true` window when `status` differs from its previous value,
 * so the caller can pulse the change. Initializes its "previous" ref to the
 * current status so first paint (and a newly-mounted card for a device that
 * just appeared) never flags a change. Withholds the pulse entirely when the
 * user prefers reduced motion.
 */
function useStatusChangeFlag(status: string): boolean {
  const reducedMotion = useReducedMotion();
  const previousStatus = useRef(status);
  const [changed, setChanged] = useState(false);

  useEffect(() => {
    if (reducedMotion) {
      previousStatus.current = status;
      return;
    }
    if (previousStatus.current === status) {
      return;
    }
    previousStatus.current = status;
    setChanged(true);
    const timeout = setTimeout(() => setChanged(false), 200);
    return () => clearTimeout(timeout);
  }, [status, reducedMotion]);

  return !reducedMotion && changed;
}

function DeviceCard({ device, now }: { device: DeviceHealth; now: number }) {
  const statusChanged = useStatusChangeFlag(device.status);
  return (
    <div
      className="device-card"
      data-testid={`device-${device.deviceId}`}
      {...(statusChanged ? { 'data-status-changed': 'true' } : {})}
    >
      <div className="device-id">{device.deviceId}</div>
      <div className={`status-${device.status}`} data-testid={`status-${device.deviceId}`}>
        {device.status}
      </div>
      <div className="muted">{formatAge(device.lastSeenTs, now)}</div>
    </div>
  );
}

export default function DeviceHealthGrid({ devices, now = Date.now() }: DeviceHealthGridProps) {
  return (
    <section className="panel" aria-label="Device health">
      <h2>Device Health ({devices.length})</h2>
      {devices.length === 0 ? (
        <Skeleton variant="tile" count={6} label="Waiting for device health" />
      ) : (
        groupBySite(devices).map(([siteId, siteDevices]) => (
          <div key={siteId} data-testid={`site-${siteId}`}>
            <h3>{siteId}</h3>
            <div className="device-grid">
              {siteDevices.map((device) => (
                <DeviceCard key={device.deviceId} device={device} now={now} />
              ))}
            </div>
          </div>
        ))
      )}
    </section>
  );
}
