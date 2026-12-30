import { isSuspect } from "./dataQuality";
import { valuationBasisOf } from "./financialEvidence";
import type { RealStock } from "./realStocks";
import { sectorOf } from "./sector";
import { CURATED_COMPARISON_PAIRS } from "./seoContract";

const PUBLIC_TICKER_RE = /^\d{6}$/;

export const TOPIC_COMPARE_LIMIT = 3;

export type TopicCompareStart = {
  tickers: string[];
  href: string;
};

export function buildTopicCompareStart(
  candidates: ReadonlyArray<{ ticker: string }>,
): TopicCompareStart | null {
  const tickers: string[] = [];

  for (const candidate of candidates) {
    if (!PUBLIC_TICKER_RE.test(candidate.ticker) || tickers.includes(candidate.ticker)) continue;
    tickers.push(candidate.ticker);
    if (tickers.length === TOPIC_COMPARE_LIMIT) break;
  }

  if (tickers.length < 2) return null;

  const params = new URLSearchParams({ stocks: tickers.join(",") });
  return { tickers, href: `/compare?${params.toString()}` };
}

type Peer = Pick<RealStock, "ticker" | "name" | "themes" | "per" | "pbr" | "roe" | "valueNA">;

// Keep the canonical pair order, even when the topic ranks the two stocks in reverse.
export function lowPerExample(stocks: readonly Peer[]) {
  const eligible = new Map(stocks.filter((s) =>
    valuationBasisOf(s) === "measured" && Number.isFinite(s.roe) && s.roe > 0 && !isSuspect(s)
  ).map((s) => [s.ticker, s]));
  let closest: { slug: string; sector: string; stocks: Peer[]; gap: number } | null = null;
  for (const pair of CURATED_COMPARISON_PAIRS) {
    const a = eligible.get(pair.a);
    const b = eligible.get(pair.b);
    if (!a || !b) continue;
    const sector = sectorOf(a.themes, a.ticker);
    if (sector === "기타" || sector !== sectorOf(b.themes, b.ticker)) continue;
    // Compare the hundredths the visitor sees, not hidden precision.
    const gap = Number(Math.abs(Number(a.per.toFixed(2)) - Number(b.per.toFixed(2))).toFixed(2));
    if (!closest || gap < closest.gap) closest = { slug: pair.slug, sector, stocks: [a, b], gap };
  }
  return closest;
}
