/**
 * Skeleton placeholder.
 *
 * Signals "data has not yet arrived" — a loading/waiting state — and stands
 * in for a genuine "waiting for the first frame" condition only. It must
 * never be confused with, or substituted for, "the real value is zero": a
 * skeleton means the API hasn't answered yet, not that it answered with 0.
 */

import type { CSSProperties } from 'react';

export interface SkeletonProps {
  variant: 'line' | 'tile' | 'chart';
  count?: number;
  label: string;
}

const hiddenStyle: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: 'hidden',
  clip: 'rect(0,0,0,0)',
  whiteSpace: 'nowrap',
  border: 0,
};

export default function Skeleton({ variant, count, label }: SkeletonProps): JSX.Element {
  const placeholderCount = count ?? 1;

  return (
    <div role="status" aria-busy="true" aria-label={label} data-testid="skeleton">
      <span style={hiddenStyle}>{label}</span>
      {Array.from({ length: placeholderCount }).map((_, index) => (
        <div key={index} className={`skeleton skeleton-${variant}`} />
      ))}
    </div>
  );
}
