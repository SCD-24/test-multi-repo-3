/**
 * Recent anomalies, newest first.
 * The list is capped because an operator only ever acts on the most recent
 * detections; an unbounded list would grow all session and bury them.
 */
import { useEffect, useRef, useState } from 'react';
import { METRIC_LABELS, type AnomalyRecord } from '../types';
import { useReducedMotion } from '../hooks/useReducedMotion';
import Skeleton from './Skeleton';

export interface AnomalyListProps {
  anomalies: AnomalyRecord[];
  cap?: number;
  hasLoaded?: boolean;
}

export const DEFAULT_ANOMALY_CAP = 20;

/** How long a freshly-entered row keeps its CSS entrance-animation trigger. */
const ROW_ENTER_MS = 120;

/** Detection time is what the operator correlates against, not the reading time. */
export function formatDetectedAt(detectedTs: number): string {
  return new Date(detectedTs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/**
 * Tracks which of `ids` have never been seen before, across renders.
 * The very first render never reports anything as "new" — a full list
 * arriving at hydration must not cascade-animate as if each row just
 * appeared one after another.
 */
function useNewlyEnteredIds(ids: string[]): Set<string> {
  const seenRef = useRef<Set<string>>(new Set());
  const hasRenderedRef = useRef(false);
  const newly = new Set<string>();
  if (hasRenderedRef.current) {
    for (const id of ids) {
      if (!seenRef.current.has(id)) newly.add(id);
    }
  }
  for (const id of ids) seenRef.current.add(id);
  hasRenderedRef.current = true;
  return newly;
}

function AnomalyRow({ anomaly, isEnter }: { anomaly: AnomalyRecord; isEnter: boolean }) {
  const { reading, zScore, detectedTs } = anomaly;
  const [entering, setEntering] = useState(isEnter);
  // One-shot entrance timer keyed off this instance's MOUNT-time state only:
  // `isEnter` is recomputed fresh on every AnomalyList render (including ones
  // that don't touch this row at all), so depending on it here would let an
  // unrelated re-render flip isEnter back to false and cancel the pending
  // "stop entering" timeout via cleanup before it ever fires, leaving
  // `entering` stuck true forever. The row's own instance lifetime (its
  // key === reading.id) already guarantees a fresh mount for a genuinely new
  // row, so a plain one-time effect is the correct and sufficient trigger.
  useEffect(() => {
    if (!entering) return undefined;
    const timer = setTimeout(() => setEntering(false), ROW_ENTER_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally one-shot, see comment above
  }, []);
  return (
    <li data-testid={`anomaly-${reading.id}`} {...(entering ? { 'data-enter': 'true' } : {})}>
      <span className="device-id">{reading.deviceId}</span>{' '}
      <span>{METRIC_LABELS[reading.metric]}</span>{' '}
      <strong>{reading.value} {reading.unit}</strong>{' '}
      <span data-testid={`zscore-${reading.id}`}>z={zScore.toFixed(2)}</span>{' '}
      <span className="muted">{formatDetectedAt(detectedTs)}</span>
    </li>
  );
}

export default function AnomalyList({ anomalies, cap = DEFAULT_ANOMALY_CAP, hasLoaded = false }: AnomalyListProps) {
  const visible = [...anomalies].sort((left, right) => right.detectedTs - left.detectedTs).slice(0, cap);
  const reducedMotion = useReducedMotion();
  const newlyEntered = useNewlyEnteredIds(visible.map((anomaly) => anomaly.reading.id));
  return (
    <section className="panel" aria-label="Anomalies">
      <h2>Anomalies ({anomalies.length})</h2>
      {visible.length === 0 ? (
        hasLoaded ? (
          <p className="empty">No anomalies detected…</p>
        ) : (
          <Skeleton variant="line" count={3} label="No anomalies detected yet" />
        )
      ) : (
        <ul className="anomaly-list">
          {visible.map((anomaly) => (
            <AnomalyRow
              key={anomaly.reading.id}
              anomaly={anomaly}
              isEnter={!reducedMotion && newlyEntered.has(anomaly.reading.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
