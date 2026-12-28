/**
 * 시장 데이터 신선도 판정 — "파이프라인 정상"과 "최신 시세 반영"을 분리하기 위한 순수 헬퍼.
 *
 * 배경(출시 QA): 데이터 상태가 "정상"으로만 보이면, 금요일 장마감 이후에 들어온 사용자가
 * 전 거래일(목) 종가를 최신으로 오해할 수 있다. "정상"은 생성 파이프라인이 죽지 않았다는 뜻이지
 * "가장 최근 거래일 종가가 반영됐다"는 뜻이 아니다. 이 둘을 화면에서 반드시 분리한다.
 *
 * 이 모듈은 stocks.json 등 무거운 데이터를 import하지 않는 순수 함수만 노출한다
 * (클라이언트 번들 경량 유지). 판정은 데이터 기준일(YYYYMMDD)과 현재 시각(KST)만으로 결정론적이다.
 * 마지막 거래일은 평일에서 확인된 휴장일만 제외해 추정하며, 뒤처짐이 1영업일이고
 * 오늘 장마감 수집 시점을 지난 경우에만 awaiting_close로 완화 판정한다(휴장일 오탐 최소화).
 */
import type { Locale } from "@/lib/i18n";
import { isMarketClosed, kstDay, marketDay, marketDaysBetween } from "./marketCalendar";

export type MarketFreshnessState = "fresh" | "awaiting_close" | "stale" | "unknown";

export interface MarketFreshness {
  state: MarketFreshnessState;
  /** 오늘(KST) 기준 종가가 이미 수집돼 있어야 할 예상 거래일 YYYYMMDD(평일 근사). 판정 불가 시 null. */
  expectedTradingDate: string | null;
  /** 데이터 기준일이 예상 거래일보다 며칠(평일) 뒤처졌는지. 판정 불가 시 null. */
  tradingDaysBehind: number | null;
  /** 오늘(KST)이 평일이고 장마감 수집 컷오프를 지났는지. */
  afterClose: boolean;
}

/**
 * KRX 정규장 마감(15:30 KST) 이후, 일일 데이터 수집(장마감 후 배치)이 당일 종가를 반영할 것으로
 * 기대하는 KST 시각. 이 시각 전에는 "오늘 종가가 아직 없다"가 정상이므로 신선도 경고를 내지 않는다.
 */
export const COLLECTION_CUTOFF_MINUTES = 19 * 60 + 30; // 19:30 KST

// Only these two clock boundaries can change a date-only freshness verdict.
export function marketClockWindow(now: number) {
  const midnight = kstDay(new Date(now)).getTime() - 9 * 3_600_000;
  const cutoff = midnight + COLLECTION_CUTOFF_MINUTES * 60_000;
  return now < cutoff
    ? { start: midnight, next: cutoff }
    : { start: cutoff, next: midnight + 86_400_000 };
}

/** Before the existing 19:30 cutoff only the prior close is required. */
export function computeMarketFreshness(asOf: string | undefined, now: Date): MarketFreshness {
  const asOfDate = marketDay(asOf);
  if (!asOfDate || !Number.isFinite(now.getTime())) {
    return { state: "unknown", expectedTradingDate: null, tradingDaysBehind: null, afterClose: false };
  }

  const kst = new Date(now.getTime() + 9 * 3_600_000);
  const expected = kstDay(now);
  const afterClose = !isMarketClosed(expected) &&
    kst.getUTCHours() * 60 + kst.getUTCMinutes() >= COLLECTION_CUTOFF_MINUTES;
  if (!afterClose) {
    do {
      expected.setUTCDate(expected.getUTCDate() - 1);
    } while (isMarketClosed(expected));
  }
  const expectedYmd = expected.toISOString().slice(0, 10).replaceAll("-", "");
  const behind = marketDaysBetween(asOfDate, expected);
  if (behind === 0) {
    return { state: "fresh", expectedTradingDate: expectedYmd, tradingDaysBehind: 0, afterClose };
  }

  // 정확히 1거래일 뒤처졌고 오늘 평일 장마감 컷오프를 지난 상황 → "오늘 장마감 데이터 수집 전".
  // 파이프라인 실패가 아니라 당일 종가 반영 대기이므로 경미(warning) 처리한다.
  if (behind === 1 && afterClose) {
    return { state: "awaiting_close", expectedTradingDate: expectedYmd, tradingDaysBehind: 1, afterClose };
  }

  return { state: "stale", expectedTradingDate: expectedYmd, tradingDaysBehind: behind, afterClose };
}

/**
 * 신선도 상태별 표시 문구(로케일). 날짜/숫자/상태 종류는 동일하게 두고 라벨·의미만 로케일 분기.
 * 투자자문 표현 없이 탐색/확인/한계 어휘만 사용한다.
 */
export const marketFreshnessCopy = {
  ko: {
    /** 배지 소형 라벨(신선도 = awaiting_close). */
    awaitingBadge: "전 거래일 기준",
    /** 헤더/홈 짧은 보조 문구. */
    awaitingShort: "오늘 마감 미반영",
    /** /status 등 한 줄 설명. */
    awaitingNote: "오늘 종가 미반영",
    awaitingDetail:
      "표시된 가격과 점수는 전 거래일 종가 기준입니다. 오늘 종가는 아직 이 화면에 반영되지 않았습니다.",
    delayedBadge: "갱신 지연",
    delayedDetail: "최근 거래일 종가가 반영되지 않았습니다. 표시된 기준일을 확인해 주세요.",
    checkDate: "기준일 확인",
    freshShort: "최신 거래일 반영",
    staleNote: "갱신 지연 · 확인 필요",
    /** 파이프라인 정상 ≠ 최신 시세 — 신뢰 분리 핵심 문구. */
    pipelineVsLatest:
      "가격과 점수는 표시된 기준일의 종가로 계산합니다. 실시간 시세나 자동 저장 결과를 나타내지 않습니다.",
  },
  en: {
    awaitingBadge: "Prior trading day",
    awaitingShort: "today's close pending",
    awaitingNote: "Today's close not yet reflected",
    awaitingDetail:
      "Prices and scores reflect the previous trading day's close, not today's close.",
    delayedBadge: "Update delayed",
    delayedDetail: "The latest close is not reflected here. Check the displayed date.",
    checkDate: "Check date",
    freshShort: "Latest trading day reflected",
    staleNote: "Update delayed · needs review",
    pipelineVsLatest:
      "Prices and scores reflect the displayed closing date, not live quotes or confirmation of storage.",
  },
} as const satisfies Record<Locale, unknown>;
