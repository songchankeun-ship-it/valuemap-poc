import yearEnd from "./krxYearEnd.json";

// Verified exceptions only, not an inferred annual exchange calendar.
// KRX 2026-12-17: https://kind.krx.co.kr/external/2026/12/17/000119/20261216003059/99303.htm
const closures = new Set(yearEnd.holidays);
const dayMs = 86_400_000;

// Use UTC midnight to represent a KST calendar day, independent of server TZ.
export function kstDay(now: Date): Date {
  return new Date(Math.floor((now.getTime() + 9 * 3_600_000) / dayMs) * dayMs);
}

export function marketDay(ymd: string | undefined): Date | null {
  if (!ymd || !/^\d{8}$/.test(ymd)) return null;
  const parsed = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6)));
  return parsed.toISOString().slice(0, 10).replaceAll("-", "") === ymd ? parsed : null;
}

export function isMarketClosed(day: Date): boolean {
  const weekday = day.getUTCDay();
  return weekday === 0 || weekday === 6 || closures.has(day.toISOString().slice(0, 10));
}

/** Count sessions in (from, to]. Unverified weekdays still count as potential sessions. */
export function marketDaysBetween(from: Date, to: Date): number {
  let days = 0;
  for (const cursor = new Date(from); cursor < to;) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (!isMarketClosed(cursor)) days++;
  }
  return days;
}

export function calendarDaysSince(ymd: string | undefined, now: Date): number | null {
  const from = marketDay(ymd);
  return from ? (kstDay(now).getTime() - from.getTime()) / dayMs : null;
}
