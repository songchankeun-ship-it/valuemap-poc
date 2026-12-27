import { valuationBasisOf } from "./financialEvidence";
import type { SavedSearchConfig } from "./savedSearches";

export const NO_MAX = 999999;
export const DEFAULT_PER_MAX = 200;
export const DEFAULT_PBR_MAX = 30;

type Valuation = { per: number; pbr: number; value: number; valueNA?: boolean };
type Filters = Pick<SavedSearchConfig, "perMin" | "perMax" | "pbrMin" | "pbrMax" | "valueMin">;
type SortKey = "per" | "pbr" | "value";

// The composite may use a replacement value. It is never a valuation observation.
export function measuredValue(stock: Valuation): number | null {
  return valuationBasisOf(stock) === "measured" && Number.isFinite(stock.value) ? stock.value : null;
}

function multiple(n: number): number | null {
  return Number.isFinite(n) && n > 0 ? n : null;
}

function inRange(raw: number, defaultMax: number, min = 0, max = defaultMax): boolean {
  const n = multiple(raw);
  // Default outlier caps and "show all" are not user requests for a measured multiple.
  if (n === null) return min === 0 && (max === defaultMax || max === NO_MAX);
  return n >= min && n <= max;
}

export function matchesValuationFilters(s: Valuation, c: Filters): boolean {
  if (!inRange(s.per, DEFAULT_PER_MAX, c.perMin, c.perMax)) return false;
  if (!inRange(s.pbr, DEFAULT_PBR_MAX, c.pbrMin, c.pbrMax)) return false;
  const min = c.valueMin ?? 0;
  if (min <= 0) return true;
  const score = measuredValue(s);
  return score !== null && score >= min;
}

export function compareValuation(a: Valuation, b: Valuation, key: SortKey, direction: "asc" | "desc"): number {
  const left = key === "value" ? measuredValue(a) : multiple(a[key]);
  const right = key === "value" ? measuredValue(b) : multiple(b[key]);
  if (left === null) return right === null ? 0 : 1;
  if (right === null) return -1;
  return direction === "asc" ? left - right : right - left;
}
