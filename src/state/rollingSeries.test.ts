import { describe, expect, it } from 'vitest';
import { BASE_TS, makeBucket, makeSnapshot } from '../test-utils/fixtures';
import { SERIES_CAP, appendSnapshot, emptySeries, isEmpty } from './rollingSeries';

describe('emptySeries', () => {
  it('starts empty for every metric, because there is no history on page load', () => {
    const series = emptySeries();
    expect(series.temperature).toEqual([]);
    expect(isEmpty(series, 'humidity')).toBe(true);
    expect(isEmpty(series, 'power_draw')).toBe(true);
  });
});

describe('appendSnapshot', () => {
  it('appends one point per metric from a frame', () => {
    const series = appendSnapshot(emptySeries(), makeSnapshot());
    expect(series.temperature).toHaveLength(1);
    expect(series.humidity).toHaveLength(1);
    expect(series.power_draw).toHaveLength(1);
    expect(series.temperature[0]).toMatchObject({ windowStart: BASE_TS, avg: 22 });
  });

  it('grows as successive frames arrive', () => {
    let series = emptySeries();
    for (let index = 0; index < 3; index += 1) {
      series = appendSnapshot(
        series,
        makeSnapshot({
          latestBuckets: [makeBucket({ windowStart: BASE_TS + index * 10_000, avg: index })],
        }),
      );
    }
    expect(series.temperature.map((point) => point.avg)).toEqual([0, 1, 2]);
  });

  it('dedupes by windowStart, keeping the newest aggregate for the open window', () => {
    let series = appendSnapshot(
      emptySeries(),
      makeSnapshot({ latestBuckets: [makeBucket({ avg: 20, count: 4 })] }),
    );
    series = appendSnapshot(
      series,
      makeSnapshot({ latestBuckets: [makeBucket({ avg: 21, count: 9 })] }),
    );

    expect(series.temperature).toHaveLength(1);
    expect(series.temperature[0]).toMatchObject({ avg: 21, count: 9 });
  });

  it('drops an out-of-order bucket older than the newest point', () => {
    let series = appendSnapshot(
      emptySeries(),
      makeSnapshot({ latestBuckets: [makeBucket({ windowStart: BASE_TS + 10_000, avg: 30 })] }),
    );
    const before = series.temperature;
    series = appendSnapshot(
      series,
      makeSnapshot({ latestBuckets: [makeBucket({ windowStart: BASE_TS, avg: 99 })] }),
    );

    expect(series.temperature).toBe(before);
    expect(series.temperature.map((point) => point.avg)).toEqual([30]);
  });

  it('evicts the oldest points beyond the cap', () => {
    let series = emptySeries();
    for (let index = 0; index < 12; index += 1) {
      series = appendSnapshot(
        series,
        makeSnapshot({
          latestBuckets: [makeBucket({ windowStart: BASE_TS + index * 1_000, avg: index })],
        }),
        10,
      );
    }
    expect(series.temperature).toHaveLength(10);
    expect(series.temperature[0]!.avg).toBe(2);
    expect(series.temperature.at(-1)!.avg).toBe(11);
  });

  it('defaults the cap to one hour of ten-second windows', () => {
    expect(SERIES_CAP).toBe(360);
  });

  it('returns the same series reference when a frame changes nothing', () => {
    const series = appendSnapshot(emptySeries(), makeSnapshot());
    expect(appendSnapshot(series, makeSnapshot({ latestBuckets: [] }))).toBe(series);
  });

  it('tolerates a frame with no buckets or an unknown metric', () => {
    const series = emptySeries();
    expect(appendSnapshot(series, makeSnapshot({ latestBuckets: [] }))).toBe(series);
    const unknown = makeSnapshot({
      latestBuckets: [{ ...makeBucket(), metric: 'pressure' as never }],
    });
    expect(appendSnapshot(series, unknown)).toBe(series);
  });
});
