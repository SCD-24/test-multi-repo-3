import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from './useReducedMotion';

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

interface TweenState {
  startTime: number | null;
}

function tweenStep(
  from: number,
  target: number,
  durationMs: number,
  state: TweenState,
  setValue: (value: number) => void,
  frameRef: { current: number | null },
  now: number
): void {
  if (state.startTime === null) {
    state.startTime = now;
  }
  const elapsed = now - state.startTime;
  const t = Math.min(1, elapsed / durationMs);
  if (t >= 1) {
    setValue(target);
    frameRef.current = null;
    return;
  }
  setValue(from + (target - from) * easeOutCubic(t));
  frameRef.current = requestAnimationFrame((next) =>
    tweenStep(from, target, durationMs, state, setValue, frameRef, next)
  );
}

function startTween(
  from: number,
  target: number,
  durationMs: number,
  setValue: (value: number) => void,
  frameRef: { current: number | null }
): () => void {
  const state: TweenState = { startTime: null };
  frameRef.current = requestAnimationFrame((now) =>
    tweenStep(from, target, durationMs, state, setValue, frameRef, now)
  );
  return () => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  };
}

/**
 * Smoothly animates a displayed number toward `target` over `durationMs`,
 * using an ease-out curve. Returns `target` verbatim (with no scheduling at
 * all) when reduced motion is preferred or `target` is not a finite number.
 */
export function useTweenedNumber(target: number, durationMs = 200): number {
  const reducedMotion = useReducedMotion();
  const [value, setValue] = useState(target);
  const frameRef = useRef<number | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const skip = reducedMotion || !Number.isFinite(target);

  useEffect(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    if (skip) {
      setValue(target);
      return;
    }
    if (valueRef.current === target) {
      return;
    }
    return startTween(valueRef.current, target, durationMs, setValue, frameRef);
  }, [target, durationMs, skip]);

  return skip ? target : value;
}
