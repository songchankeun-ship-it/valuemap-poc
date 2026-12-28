import { notFound } from "next/navigation";
import Link from "next/link";
import { LivePrice } from "@/components/LivePrice";
import { getStockByTicker } from "@/lib/mockData";
import { StockDisclosuresLazy } from "@/components/StockDisclosuresLazy";
import { AddToCompareButton } from "@/components/AddToCompareButton";
import { AddToWatchlistButton } from "@/components/AddToWatchlistButton";
import { RecentViewTracker } from "@/components/RecentViewTracker";
import { ShareButton } from "@/components/ShareButton";
import { ScoreHistoryChart } from "@/components/ScoreHistoryChart";
import { StockEventTimelineLazy } from "@/components/StockEventTimelineLazy";
import { getScoreHistory, type ScorePoint } from "@/lib/scoreHistory";
import {
  type ComparisonBasis,
  UNAVAILABLE_BASIS,
  classifyComparisonBasis,
  comparisonBasisDateHint,
} from "@/lib/scoreComparison";
import { StockPriceChartLazy } from "@/components/StockPriceChartLazy";
import { VolumeTrend } from "@/components/VolumeTrend";
import { volumeWindow } from "@/lib/volumeWindow";
import { StockPriceSummary } from "@/components/StockPriceSummary";
import { getPriceHistory } from "@/lib/priceHistory";
import { BeginnerReading } from "@/components/BeginnerReading";
import { getDataChecks, dataCompleteness } from "@/lib/dataQuality";
import { MetricInsightCards } from "@/components/stock/MetricInsightCards";
import { SectorComparison } from "@/components/stock/SectorComparison";
import { StockTabs } from "@/components/StockTabs";
import { sectorValueScore, sectorOf } from "@/lib/sector";
import { formerNamesOf } from "@/lib/stockAliases";
import { realStockPool, dataMetadata, formatBizDateLong } from "@/lib/realStocks";
import { dataStatus } from "@/lib/dataStatus";
import { compositeOf } from "@/lib/score";
import { curatedPairsForTicker } from "@/lib/comparison";
import { StockConclusionHero, type HeroRiskAlert } from "@/components/stock/StockConclusionHero";
import { CompareTray } from "@/components/stock/CompareTray";
import { StockChecklist } from "@/components/stock/StockChecklist";
import { RecentComparePrompt } from "@/components/stock/RecentComparePrompt";
import { classifyConclusion } from "@/lib/conclusion";
import { ScoreBasisBreakdown } from "@/components/stock/ScoreBasisBreakdown";
import { buildScoreBasis } from "@/lib/scoreBasis";
import { valuationBasisOf } from "@/lib/financialEvidence";
import {
  StockBreadcrumb,
  MetricsSectionHeader,
  MetricsDetailsSection,
  RiskDetailCard,
  DataBasisCard,
  SectorValueCard,
  FinancialsSection,
  DataWarningsBanner,
} from "@/components/stock/StockDetailIntro";

export const revalidate = 3600;

/** 서버 SSR 데이터 호출이 렌더를 막지 않도록 짧은 타임아웃과 경쟁시키고, 초과 시
 *  폴백으로 넘어간다(today/page.tsx 와 동일 패턴). 점수 히스토리는 기본 탭이 아닌
 *  '근거' 탭의 보조 데이터라, 원격 조회가 멈추면 차트/타임라인만 빈 상태로 graceful
 *  degrade 하고 결론·지표·재무·공시는 영향받지 않는다. 정상(특히 캐시 적중) 시에는
 *  타임아웃 한참 전에 반환되어 동작 무변경. */
async function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    p.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

// 138개 종목 페이지를 빌드 시 전부 정적 생성 → 배포마다 전체 갱신(구버전 캐시 잔존 방지).
export function generateStaticParams() {
  return realStockPool.map((s) => ({ ticker: s.ticker }));
}

interface PageProps { params: Promise<{ ticker: string }>; }

function stockSeoDescription(name: string, ticker: string): string {
  return `${name}(${ticker})의 추세·거래활성도·밸류·위험조정 지표와 재무, 공시, 데이터 기준일을 확인하세요. 투자 추천이 아닌 종목 탐색 도구입니다.`;
}

function stockStructuredDataDate(): string | undefined {
  if (dataMetadata.generatedAt) return dataMetadata.generatedAt;
  const d = dataMetadata.asOfBusinessDate;
  if (d && /^\d{8}$/.test(d)) {
    return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T00:00:00+09:00`;
  }
  return undefined;
}

export async function generateMetadata({ params }: PageProps) {
  const { ticker } = await params;
  const s = getStockByTicker(ticker);
  if (!s) return { title: "종목을 찾을 수 없습니다" };
  const title = `${s.name} (${ticker}) 분석 — 오른스코어`;
  const description = stockSeoDescription(s.name, ticker);
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `https://ornscore.com/stock/${ticker}`,
      siteName: "오른스코어",
      locale: "ko_KR",
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    alternates: { canonical: `/stock/${ticker}` },
  };
}

interface ReasonV2 {
  strengths: { metric: string; score: number }[];
  cautions: { metric: string; score: number }[];
  interpretation: string;
}

interface RecentChangeItem {
  kind: "score" | "flow" | "return3m" | "disclosure";
  label: string;
  value: string;
  hint: string;
  tone?: "good" | "bad" | "neutral";
  href?: string;
}

function composeReasonV2(m: number, f: number, v: number, vo: number, valuationUnavailable: boolean): ReasonV2 {
  const metrics = [
    { metric: "추세", score: m },
    { metric: "거래활성도", score: f },
    { metric: "밸류", score: v },
    { metric: "위험조정", score: vo },
  ].filter(({ metric }) => !valuationUnavailable || metric !== "밸류");
  const strengths = metrics.filter(x => x.score >= 70).map(x => ({ metric: x.metric, score: x.score }));
  const cautions = metrics.filter(x => x.score < 50).map(x => ({ metric: x.metric, score: x.score }));

  let interpretation = "";
  if (strengths.length === 0 && cautions.length === 0) {
    interpretation = "네 지표 모두 중간대 — 두드러진 신호 없음";
  } else if (strengths.length === 4) {
    interpretation = "네 지표 모두 우호적인 상태입니다. 시장 전반 변동성도 함께 고려 권장.";
  } else if (strengths.length > 0 && cautions.length === 0) {
    const sNames = strengths.map(s => s.metric).join("·");
    interpretation = sNames + " 지표가 우호적이고 나머지는 중립권입니다.";
  } else if (strengths.length > 0 && cautions.length > 0) {
    const sNames = strengths.map(s => s.metric).join("·");
    const cNames = cautions.map(c => c.metric).join("·");
    interpretation = sNames + " 지표는 강하지만 " + cNames + " 지표는 약한 상태입니다.";
  } else {
    interpretation = "전반적으로 중립~약세 흐름. 추가 분석 권장.";
  }
  return { strengths, cautions, interpretation };
}

function signedNumber(value: number | null, digits = 0): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const fixed = digits === 0 ? String(Math.round(value)) : value.toFixed(digits);
  return value > 0 ? "+" + fixed : fixed;
}

function signedPct(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return signedNumber(value, 1) + "%";
}

function toneOf(value: number | null, neutralBand = 0.5): "good" | "bad" | "neutral" {
  if (value === null || !Number.isFinite(value) || Math.abs(value) < neutralBand) return "neutral";
  return value > 0 ? "good" : "bad";
}

function RecentChangeSummary({ ticker, items }: { ticker: string; items: RecentChangeItem[] }) {
  const toneClass = {
    good: "text-emerald-700 dark:text-emerald-300",
    bad: "text-rose-700 dark:text-rose-300",
    neutral: "text-zinc-800 dark:text-zinc-200",
  } as const;
  const priorityItem =
    items.find((item) => item.href && item.tone === "bad") ??
    items.find((item) => item.href && item.tone === "good") ??
    items.find((item) => item.href);
  const priorityLabel =
    priorityItem?.tone === "bad"
      ? "주의 변화 먼저 확인"
      : priorityItem?.tone === "good"
        ? "강한 변화 먼저 확인"
        : "변화 근거 먼저 확인";
  return (
    <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 md:p-4">
      <div className="flex items-baseline justify-between gap-3 flex-wrap mb-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">최근 변화</h2>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">점수·거래활성도·가격 흐름을 먼저 확인할 수 있게 요약했어요.</p>
        </div>
        <a
          href="#basis"
          aria-label={`${ticker} 변화 근거 보기: 점수 근거 섹션으로 이동`}
          data-analytics-event="stock_recent_change_basis_open"
          data-analytics-ticker={ticker}
          data-analytics-target="basis"
          className="inline-flex min-h-[44px] items-center rounded-md px-2 text-[11px] font-medium text-blue-700 transition hover:bg-blue-50 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:text-blue-400 dark:hover:bg-blue-950/20 dark:hover:text-blue-300 dark:focus-visible:ring-offset-zinc-900"
        >
          변화 근거 보기
        </a>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {items.map((item) => {
          const body = (
            <>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">{item.label}</div>
              <div className={"mt-0.5 text-lg font-bold tabular-nums " + toneClass[item.tone ?? "neutral"]}>{item.value}</div>
              <div className="mt-1 text-[10px] leading-snug text-zinc-500 dark:text-zinc-400">{item.hint}</div>
              {item.href ? (
                <div className="mt-2 inline-flex rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-blue-700 dark:bg-zinc-900 dark:text-blue-300">
                  관련 탭 보기
                </div>
              ) : null}
            </>
          );
          const className = "block h-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 px-3 py-2.5 hover:border-blue-300 dark:hover:border-blue-800 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900";
          return item.href ? (
            <a
              key={item.label}
              href={item.href}
              aria-label={`${item.label} ${item.value}. ${item.hint}. 관련 탭 보기`}
              data-analytics-event="stock_recent_change_card_open"
              data-analytics-ticker={ticker}
              data-analytics-kind={item.kind}
              data-analytics-tone={item.tone ?? "neutral"}
              data-analytics-target={item.href.replace(/^#/, "")}
              className={className}
            >
              {body}
            </a>
          ) : (
            <div key={item.label} className={className}>{body}</div>
          );
        })}
      </div>
      {priorityItem?.href ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-1 font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            우선 확인
          </span>
          <a
            href={priorityItem.href}
            aria-label={`${priorityLabel}: ${priorityItem.label} ${priorityItem.value}. ${priorityItem.hint}`}
            data-analytics-event="stock_recent_change_priority_open"
            data-analytics-ticker={ticker}
            data-analytics-kind={priorityItem.kind}
            data-analytics-tone={priorityItem.tone ?? "neutral"}
            data-analytics-target={priorityItem.href.replace(/^#/, "")}
            className="inline-flex min-h-[44px] min-w-0 flex-1 items-center gap-1.5 rounded-md px-1.5 font-medium text-blue-700 transition hover:text-blue-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:text-blue-400 dark:hover:text-blue-300 dark:focus-visible:ring-offset-zinc-900"
          >
            <span className="shrink-0">{priorityLabel}</span>
            <span className="min-w-0 break-words text-zinc-500 dark:text-zinc-400">
              {priorityItem.label} {priorityItem.value} · {priorityItem.hint}
            </span>
          </a>
        </div>
      ) : null}
      {/* 다음 한 걸음 — 신호를 본 뒤의 결정(추적할지 / 나중에 확인할지)을 이 자리에서 바로 이어준다.
          담기 토글은 상단 히어로의 '관심 종목'이 단일 소유(중복 CTA 방지) → 여기서는 이동만 한다.
          관심 목록(=담아 둔 종목의 변화 추적)과 요약 탭 확인 체크리스트(=나중에 확인)로 각각 연결. */}
      <div className="mt-3 border-t border-zinc-100 dark:border-zinc-800 pt-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="shrink-0 rounded-full bg-blue-50 px-2 py-1 font-semibold text-blue-700 dark:bg-blue-950/30 dark:text-blue-300">
            다음 한 걸음
          </span>
          <span className="min-w-0 break-words text-zinc-500 dark:text-zinc-400">
            신호를 확인했다면 계속 지켜볼지 지금 정해요 · 관심 종목에 담아 두면 변화를 모아 봐요.
          </span>
        </div>
        <div className="mt-2 grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
          <a
            href="/watchlist"
            aria-label={`${ticker} 관심 목록으로 이동: 담아 둔 종목의 점수·공시 변화 추적`}
            data-analytics-event="stock_recent_change_track_open"
            data-analytics-ticker={ticker}
            data-analytics-target="watchlist"
            className="min-h-[44px] inline-flex items-center justify-between gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 px-3 py-2 text-[11px] font-semibold text-zinc-800 dark:text-zinc-100 hover:border-blue-300 dark:hover:border-blue-800 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900"
          >
            <span className="min-w-0 break-words">관심 목록에서 변화 추적</span>
            <span aria-hidden="true" className="shrink-0 text-blue-600 dark:text-blue-400">→</span>
          </a>
          <a
            href="#summary"
            aria-label={`${ticker} 요약 탭 확인 체크리스트로 이동: 나중에 확인할 항목 남기기`}
            data-analytics-event="stock_recent_change_checklater_open"
            data-analytics-ticker={ticker}
            data-analytics-target="summary"
            className="min-h-[44px] inline-flex items-center justify-between gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/40 px-3 py-2 text-[11px] font-semibold text-zinc-800 dark:text-zinc-100 hover:border-blue-300 dark:hover:border-blue-800 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900"
          >
            <span className="min-w-0 break-words">확인 체크리스트에 남기기</span>
            <span aria-hidden="true" className="shrink-0 text-blue-600 dark:text-blue-400">→</span>
          </a>
        </div>
      </div>
    </section>
  );
}

export default async function StockDetailPage({ params }: PageProps) {
  const { ticker } = await params;
  const s = getStockByTicker(ticker);
  if (!s) notFound();
  const composite = Math.round(compositeOf(s));
  const valuationBasis = valuationBasisOf(realStockPool.find((stock) => stock.ticker === ticker) ?? s);
  const valuationUnavailable = valuationBasis !== "measured";
  const reason = composeReasonV2(s.momentum, s.flow, s.value, s.vol, valuationUnavailable);
  const [scoreHistory, priceHistory] = await Promise.all([
    // 유일한 요청 시점 원격 호출(Supabase daily_scores). 캐시 적중 시 즉시 반환되고,
    // 원격이 느리거나 멈추면 4초 후 빈 배열로 떨어져 렌더(및 빌드/ISR 재생성)가 막히지
    // 않게 가드한다. 프로덕션(동위치 Supabase)에서는 4초 한참 전에 반환되어 동작 무변경.
    withTimeout(getScoreHistory(ticker, 30), 4000, [] as ScorePoint[]),
    getPriceHistory(ticker),
  ]);

  // ★ 가격/날짜는 차트 데이터를 진실의 원천으로 → 헤더 가격과 차트가 항상 일치
  const lastPoint = priceHistory?.points?.[priceHistory.points.length - 1];
  const prevPoint = priceHistory?.points?.[priceHistory.points.length - 2];
  const displayPrice = lastPoint?.c ?? s.currentPrice;
  const displayChangePct = (lastPoint && prevPoint && prevPoint.c > 0)
    ? ((lastPoint.c - prevPoint.c) / prevPoint.c) * 100
    : s.changePct;
  const vs = s.volStats;
  const priceAsOf = lastPoint?.d ?? null;
  // ── 데이터 기준일 통일(설계서 P0-1 A안) ───────────────────────────────
  // 전 화면(헤더/푸터/홈/탐색/상태)이 읽는 전역 스냅샷 기준일을 종목 상세도 동일하게 사용한다.
  // 종목 주가의 마지막 거래일(priceAsOf)을 YYYYMMDD로 정규화해 전역 기준일과 비교 →
  //  - 같으면(정상): 전역 기준일을 그대로 노출해 값·포맷이 /status·헤더와 일치.
  //  - priceAsOf가 더 과거면(지연): 전역 기준일을 보여주되 종목 주가 기준이 더 과거임을 명시(B안 안내).
  const globalAsOf = formatBizDateLong(dataMetadata.asOfBusinessDate);
  const priceAsOfDigits = priceAsOf ? priceAsOf.replace(/-/g, "") : null;
  const priceLagsGlobal =
    !!priceAsOfDigits &&
    /^\d{8}$/.test(priceAsOfDigits) &&
    !!dataMetadata.asOfBusinessDate &&
    /^\d{8}$/.test(dataMetadata.asOfBusinessDate) &&
    priceAsOfDigits < dataMetadata.asOfBusinessDate;
  // 지연 시에만 종목 주가의 실제 기준일(과거)을 정식 포맷으로 표기. 정상이면 null.
  const priceLagAsOf =
    priceLagsGlobal && priceAsOfDigits ? formatBizDateLong(priceAsOfDigits) : null;
  // LivePrice 종가 라벨: 정상이면 전역 기준일, 지연이면 종가가 실제로 찍힌 과거 기준일.
  const livePriceAsOf = priceLagAsOf ?? globalAsOf;
  const dataChecks = getDataChecks(s, priceHistory);
  // 3개월(약 63거래일) 급등 위험 — 점수보다 먼저 노출
  let surge3m: number | null = null;
  {
    const pp = priceHistory?.points;
    if (pp && pp.length > 63) {
      const lastC = pp[pp.length - 1]?.c;
      const pastC = pp[pp.length - 1 - 63]?.c;
      if (lastC && pastC && pastC > 0) surge3m = ((lastC - pastC) / pastC) * 100;
    }
  }
  const completeness = dataCompleteness(s, priceHistory);
  const sectorValue = sectorValueScore(s, realStockPool);
  const poolN = realStockPool.length;
  const overallRank = realStockPool.filter((p) => Math.round(compositeOf(p)) > composite).length + 1;
  const overallTieCount = realStockPool.filter((p) => Math.round(compositeOf(p)) === composite).length;
  const mySector = sectorOf(s.themes, s.ticker);
  const sectorPeers = realStockPool.filter((p) => sectorOf(p.themes, p.ticker) === mySector);
  const sectorRank = sectorPeers.filter((p) => Math.round(compositeOf(p)) > composite).length + 1;
  const sectorTieCount = sectorPeers.filter((p) => Math.round(compositeOf(p)) === composite).length;
  const sectorCount = sectorPeers.length;
  const sectorSorted = [...sectorPeers].sort((a, b) => compositeOf(b) - compositeOf(a));
  const meInTop = sectorSorted.slice(0, 6).some((p) => p.ticker === s.ticker);
  const meRow = sectorPeers.find((p) => p.ticker === s.ticker);
  const sectorTop = meInTop || !meRow ? sectorSorted.slice(0, 6) : [...sectorSorted.slice(0, 5), meRow];
  // 업종 비교 시각화 행 — 종합점수는 여기서 1회 계산해 넘긴다(컴포넌트는 표시만).
  const sectorRows = sectorTop.map((p) => ({
    ticker: p.ticker,
    name: p.name,
    composite: Math.round(compositeOf(p)),
    per: p.per,
    changePct: p.changePct,
    rank: sectorSorted.findIndex((x) => x.ticker === p.ticker) + 1,
    isMe: p.ticker === s.ticker,
  }));
  const topPctOf = (val: number, key: "momentum" | "flow" | "value" | "vol") => {
    const better = realStockPool.filter((p) => (key === "momentum" ? p.momentum : key === "flow" ? p.flow : key === "value" ? p.value : p.vol) > val).length;
    return Math.max(1, Math.round(((better + 1) / poolN) * 100));
  };
  const rankOf = (val: number, key: "momentum" | "flow" | "value" | "vol") =>
    realStockPool.filter((p) => (key === "momentum" ? p.momentum : key === "flow" ? p.flow : key === "value" ? p.value : p.vol) > val).length + 1;

  // ── 종합 점수 근거(설계서 2 §5.1~5.2) — 표시 파생만, 점수 계산식 무변경 ──
  const scoreBasis = buildScoreBasis({
    momentum: s.momentum,
    flow: s.flow,
    value: s.value,
    vol: s.vol,
    per: s.per,
    pbr: s.pbr,
    roe: s.roe,
    total: poolN,
    returns: s.returns,
    volStats: vs,
    flowStats: s.flowStats,
    sectorValue,
    ranks: {
      momentum: { rank: rankOf(s.momentum, "momentum"), topPct: topPctOf(s.momentum, "momentum") },
      flow: { rank: rankOf(s.flow, "flow"), topPct: topPctOf(s.flow, "flow") },
      value: { rank: rankOf(s.value, "value"), topPct: topPctOf(s.value, "value") },
      vol: { rank: rankOf(s.vol, "vol"), topPct: topPctOf(s.vol, "vol") },
    },
  });

  // ── 상단 결론 카드(StockConclusionHero) 입력값 ──────────────────────
  const conclusion = classifyConclusion({ momentum: s.momentum, flow: s.flow, value: s.value, vol: s.vol, surge3m, valuationUnavailable });
  const metricSignals = [
    { metric: "추세", score: s.momentum },
    { metric: "거래활성도", score: s.flow },
    { metric: "밸류", score: s.value },
    { metric: "위험조정", score: s.vol },
  ].filter(({ metric }) => !valuationUnavailable || metric !== "밸류");
  const sortedStrengths = [...reason.strengths].sort((a, b) => b.score - a.score);
  const sortedCautions = [...reason.cautions].sort((a, b) => a.score - b.score);
  const strongestMetric = [...metricSignals].sort((a, b) => b.score - a.score)[0]!;
  const weakestMetric = [...metricSignals].sort((a, b) => a.score - b.score)[0]!;
  const leadStrength = sortedStrengths[0] ?? strongestMetric;
  const leadCheck = sortedCautions[0] ?? weakestMetric;
  const leadStrengthSignal = { label: leadStrength.metric, score: leadStrength.score };
  const leadCheckSignal = { label: leadCheck.metric, score: leadCheck.score };
  const heroStrengths = sortedStrengths.map((x) => x.metric);
  const heroWarnings: string[] = sortedCautions.map((x) => x.metric + " 약함");
  const latestScorePoint = scoreHistory.length >= 1 ? scoreHistory[scoreHistory.length - 1] : null;
  const prevScorePoint = scoreHistory.length >= 2 ? scoreHistory[scoreHistory.length - 2] : null;
  const scoreDelta = prevScorePoint ? composite - Math.round(compositeOf(prevScorePoint)) : null;
  const flowDelta = prevScorePoint ? s.flow - prevScorePoint.flow : null;
  // 단일 종목은 마켓 캘린더가 없어 "전일"이라 단정하지 않는다 — 실제 비교 날짜(recent-stored)를 힌트에 명시.
  const scoreChangeBasis: ComparisonBasis = prevScorePoint
    ? classifyComparisonBasis(latestScorePoint?.date, prevScorePoint.date, [])
    : UNAVAILABLE_BASIS;
  const recentChangeItems: RecentChangeItem[] = [
    {
      kind: "score",
      label: "종합 점수",
      value: signedNumber(scoreDelta),
      hint: comparisonBasisDateHint(scoreChangeBasis, "ko"),
      tone: toneOf(scoreDelta),
      href: "#basis",
    },
    {
      kind: "flow",
      label: "거래활성도",
      value: signedNumber(flowDelta),
      hint: prevScorePoint ? "최근 관심 변화 확인" : "점수 이력 부족",
      tone: toneOf(flowDelta),
      href: "#basis",
    },
    {
      kind: "return3m",
      label: "3개월 수익률",
      value: signedPct(surge3m),
      hint: surge3m === null ? "가격 이력 부족" : "상승폭이 크면 사유 확인",
      tone: toneOf(surge3m, 1),
      href: "#summary",
    },
    {
      kind: "disclosure",
      label: "최근 공시",
      value: "공시 탭",
      hint: "원문과 확인 포인트 보기",
      tone: "neutral",
      href: "#disclosures",
    },
  ];
  // 급등/상승폭 확대는 별도 riskAlert와 "먼저 확인" 문장으로 강조한다.
  // 확인할 점 목록에는 지표 약점만 남겨 상단 요약의 반복을 줄인다.
  const riskAlert: HeroRiskAlert | null =
    surge3m !== null && surge3m >= 80
      ? { level: "high", label: "변동성 확대", text: `최근 63거래일(약 3개월) +${Math.round(surge3m)}%. 최근 상승폭이 커 변동성이 확대될 수 있습니다. 급등 원인과 지속 가능성을 확인하세요.` }
      : surge3m !== null && surge3m >= 50
      ? { level: "warn", label: "상승폭 확대", text: `최근 63거래일(약 3개월) +${Math.round(surge3m)}%. 최근 상승폭이 커 변동성이 확대될 수 있습니다. 급등 원인과 지속 가능성을 확인하세요.` }
      : null;

  // 구조화 데이터 (JSON-LD) — 구글 검색 결과 풍부한 표시
  const structuredDataDate = stockStructuredDataDate();
  // 구(舊) 사명은 통제된 별칭으로만 노출한다(Slice H): canonical name/headline/제목/URL 은
  // 항상 현재 사명(s.name)을 쓰고, 과거 사명은 alternateName 별칭 필드에서만 검색 힌트로 제공한다.
  const formerNames = formerNamesOf(ticker);
  // 큐레이션 비교(Slice C) — 이 종목이 포함된 허용목록 비교 랜딩으로의 서버 렌더 내부 링크.
  const curatedComparisons = curatedPairsForTicker(s.ticker);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: `${s.name} (${ticker}) 종목 분석 — 오른스코어`,
        description: stockSeoDescription(s.name, ticker),
        author: {
          "@type": "Organization",
          name: "오른스코어",
          url: "https://ornscore.com",
        },
        publisher: {
          "@type": "Organization",
          name: "오른스코어",
          url: "https://ornscore.com",
        },
        datePublished: structuredDataDate,
        dateModified: structuredDataDate,
        mainEntityOfPage: `https://ornscore.com/stock/${ticker}`,
        about: {
          "@type": "Thing",
          name: `${s.name} (${ticker})`,
          ...(formerNames.length ? { alternateName: [...formerNames] } : {}),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "홈", item: "https://ornscore.com" },
          { "@type": "ListItem", position: 2, name: "종목 탐색", item: "https://ornscore.com/stocks" },
          { "@type": "ListItem", position: 3, name: `${s.name}`, item: `https://ornscore.com/stock/${ticker}` },
        ],
      },
    ],
  };

  return (
    <div className="research-desk research-stock space-y-3 md:space-y-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <RecentViewTracker ticker={s.ticker} name={s.name} />

      <StockBreadcrumb name={s.name} />

      <StockConclusionHero
        sector={mySector}
        name={s.name}
        ticker={s.ticker}
        asOfLabel={globalAsOf}
        priceLagAsOf={priceLagAsOf}
        priceSlot={<LivePrice fallbackPrice={displayPrice} fallbackChangePct={displayChangePct} asOf={livePriceAsOf} />}
        actionsSlot={
          <>
            <AddToWatchlistButton ticker={s.ticker} name={s.name} />
            <AddToCompareButton ticker={s.ticker} name={s.name} />
            <ShareButton name={s.name} ticker={s.ticker} />
          </>
        }
        score={composite}
        overallRank={overallRank}
        overallTieCount={overallTieCount}
        poolN={poolN}
        sectorRank={sectorRank}
        sectorTieCount={sectorTieCount}
        sectorCount={sectorCount}
        completeness={completeness}
        metricsVersion={dataStatus.metricsVersionLabel}
        valuationBasis={valuationBasis}
        checkReasons={dataChecks.map(({ reason, reasonEn }) => ({ ko: reason, en: reasonEn }))}
        conclusion={conclusion}
        strengths={heroStrengths}
        warnings={heroWarnings}
        riskAlert={riskAlert}
        leadStrength={leadStrengthSignal}
        leadCheck={leadCheckSignal}
      />

      <RecentComparePrompt ticker={s.ticker} name={s.name} />

      {/* Slice F(설계서 §9.3): 결론(히어로) 다음의 '더 깊은 순서'를 근거 → 최근 변화 → 공시 →
          재무/밸류 → 차트/추가 분석으로 고정한다. 탭은 점진적 공개 수단으로 유지하되 좌→우 순서를
          이 순서에 맞춰 재배열하고(점수 근거가 기본/첫 탭), 항상 노출되던 '최근 변화' 요약은 근거 바로
          뒤(점수 근거 탭 내부)로 옮겨 근거→변화 순서를 지킨다. 점수·데이터·공시 계산은 무변경. */}
      <StockTabs
        tabs={[
          {
            id: "basis",
            labelKey: "basis",
            content: (
              <>
      <DataWarningsBanner warnings={dataChecks.map(check => check.message)} />

      {/* 왜 이 점수? — 종합 점수 근거 보기(설계서 2 §5.1~5.2). 결론 다음 첫 깊이 = 근거 */}
      <ScoreBasisBreakdown basis={scoreBasis} valuationBasis={valuationBasis} />

      {/* 업종 대비 밸류 — 이미 계산된 같은 업종 상대 밸류(sectorValueScore)를 근거 탭(기본/첫 탭)
          에서 항상 보이게 배치해 접근성을 높인다(Slice G). 종합 점수식에 들어가지 않는 별도 참고
          지표이며(표시/문구만, 산식 무변경), 상세 순위 비교는 요약 탭의 '같은 업종 비교' 표로 잇는다. */}
      {!valuationUnavailable ? <SectorValueCard
        hasScore={sectorValue.score >= 0}
        sectorName={sectorValue.sector}
        peers={sectorValue.peers}
        score={sectorValue.score}
        poolN={poolN}
        valueScore={s.value}
      /> : null}

      {/* 최근 변화 — 근거 바로 뒤(설계서 §9.3 순서 2). 점수·거래활성도·가격·공시 변화 요약. */}
      <RecentChangeSummary ticker={s.ticker} items={recentChangeItems} />

      {scoreHistory.length > 0 ? (
        <section><ScoreHistoryChart history={scoreHistory} currentScore={composite} currentAsOf={dataMetadata.asOfBusinessDate} /></section>
      ) : null}
      <section><StockEventTimelineLazy ticker={s.ticker} scores={scoreHistory} /></section>
              </>
            ),
          },
          {
            id: "disclosures",
            labelKey: "disclosures",
            content: (
              <>
      <section><StockDisclosuresLazy ticker={s.ticker} /></section>              </>
            ),
          },
          {
            id: "financials",
            labelKey: "financials",
            content: (
              <FinancialsSection
                per={s.per}
                pbr={s.pbr}
                roe={s.roe}
                dividendYield={s.dividendYield}
                themes={s.themes}
              />
            ),
          },
          {
            id: "summary",
            labelKey: "summary",
            content: (
              <>
      {/* 주가 차트 (가격 데이터 있을 때만) — 설계서 §9.3 순서 5: 차트/추가 분석은 마지막 깊이 */}
      <VolumeTrend name={s.name} data={volumeWindow(priceHistory?.points, dataMetadata.publishedBusinessDate, s.flowStats, s.currentPrice)} />
      {priceHistory && priceHistory.points.length >= 2 ? (
        <>
          <StockPriceChartLazy ticker={s.ticker} name={s.name} points={priceHistory.points} />
          {/* 차트는 ssr:false 지연 로드라 검색엔진·스크린리더·비JS에 빈 섹션으로 보인다.
              서버 렌더 텍스트 요약으로 차트 섹션이 비지 않게 보완(가격 시계열 파생 수치만). */}
          <StockPriceSummary name={s.name} points={priceHistory.points} />
        </>
      ) : null}

      {/* 초보자 해석 — 확인 순서(점수 → 공시 → 재무) 가이드. 상단 히어로가 '현재 이 종목은' 결론을
          소유하므로 여기서는 중복 헤드라인을 빼고(설계서 §18 Slice F: 상단·요약 중복 제거) 확인 순서만 남긴다. */}
      <BeginnerReading s={{
        momentum: s.momentum,
        flow: s.flow,
        value: s.value,
        vol: s.vol,
        per: s.per,
        pbr: s.pbr,
        roe: s.roe,
        valuationUnavailable,
      }} />

      {/* 확인 완료 체크리스트 — 직접 확인한 항목(공시·실적·밸류·업종 비교)을 이 기기에만 기록하는 재방문 장치.
          점수/데이터/공시 로직 무변경 · 로그인 동기화·알림 없음. 각 라벨은 해당 탭 해시로 이어진다. */}
      <StockChecklist ticker={s.ticker} name={s.name} />

      {/* 지표 상세·순위·산식 — 설계서 5-4: 기본 접힘, '대표 신호(히어로) → 자세히 보기' 흐름.
          4지표 카드·위험 상세·업종 대비 밸류·같은 업종 비교를 한 번에 펼친다(점수/순위 계산 무변경). */}
      <MetricsDetailsSection>
        {/* 자체 지표 4종 (점수 카드) */}
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3 md:p-4">
          <MetricsSectionHeader poolN={poolN} />
          <MetricInsightCards valuationUnavailable={valuationUnavailable} metrics={[
            { label: "추세", kind: "momentum", score: s.momentum, topPct: topPctOf(s.momentum, "momentum"), rank: rankOf(s.momentum, "momentum"), total: poolN },
            { label: "거래활성도", kind: "flow", score: s.flow, topPct: topPctOf(s.flow, "flow"), rank: rankOf(s.flow, "flow"), total: poolN },
            { label: "밸류", kind: "value", score: s.value, topPct: topPctOf(s.value, "value"), rank: rankOf(s.value, "value"), total: poolN, per: s.per, pbr: s.pbr },
            { label: "위험조정", kind: "vol", score: s.vol, topPct: topPctOf(s.vol, "vol"), rank: rankOf(s.vol, "vol"), total: poolN },
          ]} />
        </section>

        {/* 위험 상세 — 위험조정 점수와 별개로 실제 변동성·낙폭 (설계서 6.4) */}
        {vs && (vs.annualStd != null || vs.maxDrawdown != null) ? (
          <RiskDetailCard
            days={vs.days ?? 0}
            annualStd={vs.annualStd ?? null}
            maxDrawdown={vs.maxDrawdown ?? null}
            worstDay={vs.worstDay ?? null}
          />
        ) : null}

        {/* 같은 업종 비교(종합점수 순위 표) — 업종 대비 밸류 카드는 근거 탭(항상 노출)로 옮겨
            접근성을 높였고(Slice G), 여기서는 상세 순위 시각화만 유지한다. */}
        <SectorComparison rows={sectorRows} sector={mySector} sectorCount={sectorCount} />
      </MetricsDetailsSection>

      {/* 데이터 기준 (설계서 12.2) — 접힘 밖에 두어 기준일이 요약 탭 SSR 본문에 항상 남게 한다 */}
      <DataBasisCard
        priceAsOf={globalAsOf}
        priceLagAsOf={priceLagAsOf}
        poolN={poolN}
        scoreDate={globalAsOf}
        formulaVersion={dataStatus.metricsVersionLabel}
      />

              </>
            ),
          },
        ]}
      />

      {/* 큐레이션 비교(Slice C) — 이 종목이 속한 승인 비교 랜딩으로의 서버 렌더 내부 링크.
          허용목록에 없는 종목이면 렌더되지 않는다(빈 섹션/임의 쌍 노출 없음). */}
      {curatedComparisons.length > 0 ? (
        <section className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3 md:p-4">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">이 종목이 담긴 비교</h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            같은 업종 종목과 지표를 중립적으로 나란히 봅니다.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {curatedComparisons.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/compare/${c.slug}`}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 transition hover:border-blue-300 hover:text-blue-700 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-blue-700 dark:hover:text-blue-400"
                >
                  {s.name} vs {c.other.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* 설계서 5-8: 비교함에 종목이 담겨 있을 때만 뜨는 비교 유도 트레이. 담기 로직은 히어로의
          '비교 추가'가 소유하고, 이 트레이는 상태 반영 + /compare 이동만 담당(중복 CTA 방지). */}
      <CompareTray />
    </div>
  );
}
