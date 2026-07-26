/**
 * Recent anomalies, newest first.
 *
 * The list is capped because an operator only ever acts on the most recent
 * detections; an unbounded list would grow all session and bury them.
 */

import { METRIC_LABELS, type AnomalyRecord } from '../types';

export interface AnomalyListProps {
  anomalies: AnomalyRecord[];
  cap?: number;
}

export const DEFAULT_ANOMALY_CAP = 20;

/** Detection time is what the operator correlates against, not the reading time. */
export function formatDetectedAt(detectedTs: number): string {
  return new Date(detectedTs).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function AnomalyRow({ anomaly }: { anomaly: AnomalyRecord }) {
  const { reading, zScore, detectedTs } = anomaly;
  return (
    <li data-testid={`anomaly-${reading.id}`}>
      <span className="device-id">{reading.deviceId}</span>{' '}
      <span>{METRIC_LABELS[reading.metric]}</span>{' '}
      <strong>
        {reading.value} {reading.unit}
      </strong>{' '}
      <span data-testid={`zscore-${reading.id}`}>z={zScore.toFixed(2)}</span>{' '}
      <span className="muted">{formatDetectedAt(detectedTs)}</span>
    </li>
  );
}

export default function AnomalyList({ anomalies, cap = DEFAULT_ANOMALY_CAP }: AnomalyListProps) {
  const visible = [...anomalies].sort((left, right) => right.detectedTs - left.detectedTs).slice(0, cap);

  return (
    <section className="panel" aria-label="Anomalies">
      <h2>Anomalies ({anomalies.length})</h2>
      {visible.length === 0 ? (
        <p className="empty">No anomalies detected…</p>
      ) : (
        <ul className="anomaly-list">
          {visible.map((anomaly) => (
            <AnomalyRow key={anomaly.reading.id} anomaly={anomaly} />
          ))}
        </ul>
      )}
    </section>
  );
}
