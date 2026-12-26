import type { CandidateScoreRow } from "./todayCandidateEvidence";
import { SCORE_UNIVERSE_SIZE } from "./publishedScorePersistence";
import { comparableValuation } from "./todayCandidateEvidence";
import { valuationBasisOf } from "./financialEvidence";

interface PublishedStock {
  ticker: string;
  name: string;
  compositeScore: unknown;
  momentum: unknown;
  flow: unknown;
  value: unknown;
  volScore: unknown;
  per?: number | null;
  pbr?: number | null;
  valueNA?: boolean;
}

function score(v: unknown) {
  const n = typeof v === "string" && /^\d+(?:\.\d+)?$/.test(v) ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
}

function difference(after: number, before: number) {
  return Math.round((after - before) * 10) / 10;
}

/** Individual changes may survive partial history; ambiguous rows must not become zeroes. */
export function watchlistScoreDeltas(
  stocks: readonly Pick<PublishedStock, "ticker" | "compositeScore">[],
  previousDate: string | null,
  history: readonly Pick<CandidateScoreRow, "ticker" | "business_date" | "composite">[],
): Record<string, number> {
  const deltas: Record<string, number> = {};
  if (!previousDate) return deltas;
  const prior = new Map<string, number | null>();
  for (const row of history) {
    if (row.business_date !== previousDate) continue;
    prior.set(row.ticker, prior.has(row.ticker) ? null : score(row.composite));
  }
  for (const stock of stocks) {
    const before = prior.get(stock.ticker);
    const after = score(stock.compositeScore);
    if (/^\d{6}$/.test(stock.ticker) && before != null && after !== null) {
      deltas[stock.ticker] = difference(after, before);
    }
  }
  return deltas;
}

/** Cross-sectional ranks and threshold counts require the same complete universe on both dates. */
export function todayMarketChanges(
  stocks: readonly PublishedStock[], count: number, previousDate: string | null,
  history: readonly CandidateScoreRow[],
) {
  if (!previousDate || count !== SCORE_UNIVERSE_SIZE || stocks.length !== count || history.length !== count) return null;
  const byTicker = new Map(history.map(row => [row.ticker, row]));
  const datesMatch = history.every(row => row.business_date === previousDate);
  if (!datesMatch || byTicker.size !== count || new Set(stocks.map(s => s.ticker)).size !== count) return null;

  const rows: {
    ticker: string; name: string; before: number; composite: number; delta: number;
    metricChange: { momentum: number; flow: number; value?: number; vol: number };
  }[] = [];
  for (const s of stocks) {
    const prior = byTicker.get(s.ticker);
    if (!prior || !/^\d{6}$/.test(s.ticker)) return null;
    const [before, after, m0, m1, f0, f1, v0, v1, r0, r1] =
      [prior.composite, s.compositeScore, prior.momentum, s.momentum, prior.flow, s.flow,
       prior.value, s.value, prior.vol, s.volScore].map(score);
    if (before === null || after === null || m0 === null || m1 === null || f0 === null ||
        f1 === null || v0 === null || v1 === null || r0 === null || r1 === null) return null;
    rows.push({ ticker: s.ticker, name: s.name, before, composite: after, delta: difference(after, before),
      metricChange: { momentum: difference(m1, m0), flow: difference(f1, f0), vol: difference(r1, r0),
        ...(comparableValuation(valuationBasisOf(s) === "measured", prior) ? { value: difference(v1, v0) } : {}) } });
  }
  const rank = (key: "before" | "composite", value: number) => 1 + rows.filter(r => r[key] > value).length;
  const ranked = (a: typeof rows[number], b: typeof rows[number]) => b.delta - a.delta || a.ticker.localeCompare(b.ticker);
  return {
    newEntrants: rows.filter(r => r.before < 80 && r.composite >= 80).sort(ranked).slice(0, 6),
    dropouts: rows.filter(r => r.before >= 80 && r.composite < 80).sort((a, b) => a.delta - b.delta || a.ticker.localeCompare(b.ticker)).slice(0, 6),
    bigMovers: rows.filter(r => Math.abs(r.delta) >= 8).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.ticker.localeCompare(b.ticker)).slice(0, 6),
    rankRisers: rows.map(r => ({ ticker: r.ticker, name: r.name, change: rank("before", r.before) - rank("composite", r.composite) }))
      .filter(r => r.change >= 5).sort((a, b) => b.change - a.change || a.ticker.localeCompare(b.ticker)).slice(0, 6),
  };
}
