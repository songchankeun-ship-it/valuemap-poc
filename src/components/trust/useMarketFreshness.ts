"use client";

/**
 * 방문 시각(브라우저 KST) 기준으로 시장 데이터 신선도를 계산하는 클라이언트 훅.
 *
 * 신선도는 "지금 사용자가 보는 시점"에 달렸다(예: 금요일 장마감 후 방문 시 목요일 데이터).
 * SSG/빌드 시각으로 굳으면 이 판정이 틀리므로, 마운트 이후 실제 브라우저 시각으로 계산한다.
 * 마운트 전(=서버 렌더 및 첫 클라이언트 렌더)에는 null을 반환해 하이드레이션 불일치를 피한다.
 */
import { useSyncExternalStore } from "react";
import { computeMarketFreshness, marketClockWindow, marketFreshnessCopy } from "@/lib/freshness";
import type { Locale } from "@/lib/i18n";
import { calendarDaysSince } from "@/lib/marketCalendar";

// One timer for the entire page. A restored tab may have missed both boundaries.
const subscribers = new Set<() => void>();
let timer: number;
function syncClock() {
  window.clearTimeout(timer);
  const now = Date.now();
  timer = window.setTimeout(syncClock, marketClockWindow(now).next - now);
  subscribers.forEach(notify => notify());
}
function subscribe(notify: () => void) {
  subscribers.add(notify);
  if (subscribers.size === 1) {
    window.addEventListener("pageshow", syncClock);
    document.addEventListener("visibilitychange", syncClock);
    syncClock();
  }
  return () => {
    subscribers.delete(notify);
    if (subscribers.size === 0) {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", syncClock);
      document.removeEventListener("visibilitychange", syncClock);
    }
  };
}

const readClock = () => marketClockWindow(Date.now()).start;
const serverClock = () => null;
export function useMarketFreshness(asOf: string | undefined) {
  const stamp = useSyncExternalStore<number | null>(subscribe, readClock, serverClock);
  if (stamp === null) return null;
  const now = new Date(stamp);
  return { ...computeMarketFreshness(asOf, now), age: calendarDaysSince(asOf, now) };
}

export function useCloseNotice(asOf: string | undefined, locale: Locale, delayed = false) {
  const freshness = useMarketFreshness(asOf);
  const copy = marketFreshnessCopy[locale];
  if (delayed || freshness?.state === "stale")
    return { tone: "delayed" as const, label: copy.delayedBadge, short: copy.delayedBadge, detail: copy.delayedDetail };
  if (freshness?.state === "awaiting_close")
    return { tone: "partial" as const, label: copy.awaitingBadge, short: copy.awaitingShort, detail: copy.awaitingDetail };
  if (!freshness || freshness.state === "unknown")
    return { tone: "limited" as const, label: copy.checkDate, short: "", detail: copy.pipelineVsLatest };
  return null;
}
