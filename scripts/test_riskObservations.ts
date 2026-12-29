// Run with: npx tsx scripts/test_riskObservations.ts
import assert from "node:assert/strict";
import { buildScoreBasis, type ScoreBasisInput } from "../src/lib/scoreBasis";
import { readVol } from "../src/lib/metricReadings";

const rank = { rank: 2, topPct: 10 };
function basis(volStats: ScoreBasisInput["volStats"]) {
  return buildScoreBasis({
    momentum: 50, value: 50, flow: 50, vol: 10, total: 20,
    per: 10, pbr: 1, roe: 10, sectorValue: { score: 60, sector: "A", peers: 12 },
    ranks: { momentum: rank, flow: rank, value: rank, vol: rank }, volStats,
  });
}

const measured = { annualStd: 12.91, sharpe: -1.7, maxDrawdown: -27.1, worstDay: -10, days: 253 };
const sample = basis(measured);
const revised = basis({ ...measured, worstDay: -8.2, maxDrawdown: -18.6 });
assert.deepEqual(sample.risk, { days: 253, annualStd: 12.91, maxDrawdown: -27.1, worstDay: -10 });
assert.deepEqual(sample.parts, revised.parts);
assert.equal(sample.composite, revised.composite);
assert.deepEqual(sample.parts.find(p => p.kind === "vol")?.factors.map(f => f.label), ["연환산 변동성", "Sharpe"]);
assert.equal(basis(undefined).risk, null);
assert.equal(basis({ annualStd: -1, worstDay: NaN, maxDrawdown: 8 }).risk, null);
assert.deepEqual(basis({ maxDrawdown: 0, worstDay: 0, days: 0 }).risk,
  { days: null, annualStd: null, maxDrawdown: 0, worstDay: 0 });
assert.deepEqual(basis({ maxDrawdown: -5, days: 79.1, worstDay: -101 }).risk,
  { days: null, annualStd: null, maxDrawdown: -5, worstDay: null });
assert.equal(basis({ worstDay: 0.1 }).risk?.worstDay, 0.1);
assert.equal(basis({ annualStd: Infinity }).risk, null);
assert.match(readVol(50).meaning, /계산할 수 없을 때도 50점/);
for (const score of [0, 39.9, 40, 50, 69.9, 70, 99]) {
  const reading = readVol(score);
  assert.match(reading.meaning, /변동성 대비 초과수익/);
  assert.doesNotMatch(reading.meaning + reading.action, /변동성\)이 큰|오르내림 폭이 큰|위험하지도|안정적이지도/);
  assert.match(reading.action, /안전/);
}
console.log("PASS: observed downside is separate from risk-adjusted scores");
