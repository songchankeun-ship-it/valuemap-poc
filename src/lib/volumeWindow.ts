import type { PricePoint } from "./priceHistory";

type Stats = { recent5dAvg?: number; recent20dAvg?: number; ratio?: number };
export function volumeWindow(points: readonly PricePoint[] | undefined, asOf: string | undefined, stats: Stats | undefined, close: number) {
  const days = points?.slice(-20);
  if (!days || days.length !== 20 || !Number.isFinite(close) || close <= 0 || days[19]?.c !== close) return null;
  for (const [i, point] of days.entries()) {
    if (!point || typeof point.d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(point.d) ||
        !Number.isSafeInteger(point.v) || point.v < 0 || (i > 0 && days[i - 1].d >= point.d)) return null;
    const date = new Date(point.d);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== point.d) return null;
  }
  if (days[19].d.replaceAll("-", "") !== asOf) return null;
  const avg = (n: number) => days.slice(-n).reduce((s, p) => s + p.v, 0) / n;
  const mean20 = avg(20), mean5 = avg(5);
  // The published averages truncate fractional shares; the ratio uses untruncated means.
  if (!Math.trunc(mean20) || stats?.recent5dAvg !== Math.trunc(mean5) || stats.recent20dAvg !== Math.trunc(mean20) ||
      typeof stats.ratio !== "number" || !Number.isFinite(stats.ratio) || stats.ratio < 0 ||
      Number(stats.ratio.toFixed(2)) !== stats.ratio ||
      Math.abs(stats.ratio - mean5 / mean20) > 0.0050000001) return null;
  return { days: days.map(({ d, v }) => ({ d, v })), mean5, mean20, ratio: stats.ratio,
    above: days.slice(-5).filter(({ v }) => v > mean20).length };
}
