import { realStockPool, type RealStock } from "@/lib/realStocks";

export interface SeoTopic {
  slug: string;
  title: string;
  h1: string;
  shortLabel: string;
  category: string;
  description: string;
  intro: string;
  selectionLabel: string;
  filterNote: string;
  primaryMetric: string;
  keywords: string[];
  stocksHref: string;
  stockSelector: () => RealStock[];
}

const TOPIC_LIMIT = 12;

function byComposite(a: RealStock, b: RealStock): number {
  return (b.compositeScore ?? 0) - (a.compositeScore ?? 0);
}

function takeTop(stocks: RealStock[]): RealStock[] {
  return stocks.slice(0, TOPIC_LIMIT);
}

function matchesAnyTheme(stock: RealStock, terms: readonly string[]): boolean {
  return stock.themes.some((theme) => terms.some((term) => theme.includes(term)));
}

export const seoTopics: SeoTopic[] = [
  {
    slug: "undervalued-stocks",
    title: "저평가 주식 탐색 | PER·PBR·밸류 점수",
    h1: "저평가 주식 탐색",
    shortLabel: "저평가 주식",
    category: "가치",
    description:
      "PER, PBR, ROE와 오른스코어 밸류 점수를 함께 보며 저평가 가능성이 있는 한국 주식 후보를 탐색합니다.",
    intro:
      "밸류 점수가 높고 PER·PBR 값이 확인되는 종목을 우선 보여줍니다. 업종 구조 차이와 일회성 이익을 함께 확인해야 합니다.",
    selectionLabel: "밸류 점수 높은 순",
    filterNote: "PER·PBR이 모두 양수인 종목을 밸류 점수순으로 정렬하고, 동점이면 종합 점수가 높은 종목을 먼저 표시합니다.",
    primaryMetric: "밸류",
    keywords: ["저평가 주식", "저평가 종목", "가치주", "PER PBR 비교", "한국 저평가 주식"],
    stocksHref: "/stocks",
    stockSelector: () =>
      takeTop(
        realStockPool
          .filter((stock) => stock.per > 0 && stock.pbr > 0)
          .sort((a, b) => b.value - a.value || (b.compositeScore ?? 0) - (a.compositeScore ?? 0) || a.per - b.per),
      ),
  },
  {
    slug: "dividend-stocks",
    title: "배당주 탐색 | 배당수익률·밸류·위험조정",
    h1: "배당주 탐색",
    shortLabel: "배당주",
    category: "배당",
    description:
      "배당수익률이 확인되는 한국 주식을 밸류, 위험조정, 종합 점수와 함께 비교합니다.",
    intro:
      "배당수익률이 높은 종목을 먼저 보되, 배당이 높다는 이유만으로 안정적이라고 단정하지 않습니다. 가격 하락, 이익 지속성, 업종 특성을 같이 봅니다.",
    selectionLabel: "배당수익률 높은 순",
    filterNote: "배당수익률이 양수인 종목을 대상으로 하며, 동률이면 위험조정 점수가 높은 종목을 먼저 표시합니다.",
    primaryMetric: "배당수익률",
    keywords: ["배당주", "배당수익률 높은 주식", "고배당주", "한국 배당주", "배당 종목"],
    stocksHref: "/stocks",
    stockSelector: () =>
      takeTop(
        realStockPool
          .filter((stock) => stock.dividendYield > 0)
          .sort((a, b) => b.dividendYield - a.dividendYield || b.vol - a.vol || byComposite(a, b)),
      ),
  },
  {
    slug: "low-per-stocks",
    title: `저PER 종목 찾기 | ${realStockPool.length}개 한국 주식 PER 비교`,
    h1: "저PER 종목 찾기",
    shortLabel: "저PER 종목",
    category: "가치",
    description:
      `한국 주식 ${realStockPool.length}개에서 PER이 0보다 큰 종목을 낮은 순으로 비교합니다. PBR·ROE·밸류 점수와 함께 낮은 PER의 배경과 다음 확인 순서를 점검하세요.`,
    intro:
      `분석 대상 ${realStockPool.length}개 중 PER이 0보다 큰 종목을 낮은 순으로 보여줍니다. 낮은 PER은 이익 대비 가격이 낮다는 뜻이지만 업황 둔화나 일회성 이익의 결과일 수도 있으므로, PBR과 ROE를 다음 순서로 확인하세요.`,
    selectionLabel: "PER 낮은 순",
    filterNote: "PER이 0보다 큰 종목 중 낮은 PER을 우선 정렬하고, 밸류 점수로 보조 정렬합니다.",
    primaryMetric: "PER",
    keywords: ["저PER 종목", "저 per 종목", "PER 낮은 종목", "저PER 주식", "PER 낮은 주식", "PER 비교"],
    stocksHref: "/stocks",
    stockSelector: () =>
      takeTop(realStockPool.filter((stock) => stock.per > 0).sort((a, b) => a.per - b.per || b.value - a.value)),
  },
  {
    slug: "low-pbr-stocks",
    title: "PBR 낮은 종목 탐색 | 저PBR 주식 비교",
    h1: "PBR 낮은 종목 탐색",
    shortLabel: "PBR 낮은 종목",
    category: "가치",
    description:
      "PBR 값이 낮은 종목을 ROE, PER, 밸류 점수와 함께 비교해 자산가치 대비 가격을 점검합니다.",
    intro:
      "PBR이 낮다는 사실만으로 저평가를 뜻하지는 않습니다. 자본 효율, 업종 특성, 실적 흐름을 함께 봐야 합니다.",
    selectionLabel: "PBR 낮은 순",
    filterNote: "PBR이 양수인 종목을 낮은 순으로 정렬하고, 동률이면 ROE가 높은 종목을 먼저 표시합니다.",
    primaryMetric: "PBR",
    keywords: ["PBR 낮은 종목", "저PBR 주식", "PBR 낮은 주식", "PBR 비교", "자산가치 주식"],
    stocksHref: "/stocks",
    stockSelector: () =>
      takeTop(realStockPool.filter((stock) => stock.pbr > 0).sort((a, b) => a.pbr - b.pbr || b.roe - a.roe)),
  },
  {
    slug: "high-roe-stocks",
    title: "ROE 높은 종목 탐색 | 수익성 주식 비교",
    h1: "ROE 높은 종목 탐색",
    shortLabel: "ROE 높은 종목",
    category: "수익성",
    description:
      "ROE가 높은 한국 주식을 PER, PBR, 종합 점수와 함께 비교해 수익성과 가격 부담을 동시에 봅니다.",
    intro:
      "ROE는 자기자본 대비 이익 창출력을 보여주지만, 부채 구조와 일회성 이익의 영향을 받을 수 있습니다. 가격 부담 지표와 함께 보는 것이 안전합니다.",
    selectionLabel: "ROE 높은 순",
    filterNote: "ROE가 양수인 종목을 높은 순으로 정렬하고, 동률이면 종합 점수가 높은 종목을 먼저 표시합니다.",
    primaryMetric: "ROE",
    keywords: ["ROE 높은 종목", "ROE 높은 주식", "수익성 좋은 주식", "ROE 비교", "한국 수익성 주식"],
    stocksHref: "/stocks",
    stockSelector: () =>
      takeTop(realStockPool.filter((stock) => stock.roe > 0).sort((a, b) => b.roe - a.roe || byComposite(a, b))),
  },
  {
    slug: "battery-stocks",
    title: "2차전지 관련주 탐색 | 배터리 테마 종목",
    h1: "2차전지 관련주 탐색",
    shortLabel: "2차전지 관련주",
    category: "테마",
    description:
      "2차전지, 배터리, 전기차 테마 종목을 추세, 거래활성도, 밸류, 위험조정 지표로 비교합니다.",
    intro:
      "2차전지 관련주는 업황과 가격 변동성이 함께 커질 수 있습니다. 테마 노출뿐 아니라 밸류와 위험조정 점수를 같이 확인하세요.",
    selectionLabel: "테마 내 종합 점수 높은 순",
    filterNote: "2차전지·배터리·전기차 테마가 붙은 종목을 대상으로 정렬합니다.",
    primaryMetric: "종합 점수",
    keywords: ["2차전지 관련주", "배터리 관련주", "전기차 배터리 관련주", "2차전지 테마주", "배터리 주식"],
    stocksHref: `/stocks?theme=${encodeURIComponent("2차전지")}`,
    stockSelector: () =>
      takeTop(
        realStockPool
          .filter((stock) => matchesAnyTheme(stock, ["2차전지", "배터리", "전기차"]))
          .sort(byComposite),
      ),
  },
  {
    slug: "semiconductor-stocks",
    title: "반도체 관련주 탐색 | HBM·소재 테마 종목",
    h1: "반도체 관련주 탐색",
    shortLabel: "반도체 관련주",
    category: "테마",
    description:
      "반도체, HBM, 반도체 소재 테마 종목을 추세, 거래활성도, 밸류, 위험조정 지표로 비교합니다.",
    intro:
      "반도체 관련주는 사이클과 수급 영향을 크게 받습니다. 테마명만 보지 말고 가격 흐름, 거래활성도, 밸류 부담을 함께 점검하세요.",
    selectionLabel: "테마 내 종합 점수 높은 순",
    filterNote: "반도체·HBM·DDR5·반도체 소재 테마가 붙은 종목을 대상으로 정렬합니다.",
    primaryMetric: "종합 점수",
    keywords: ["반도체 관련주", "HBM 관련주", "반도체 소재 관련주", "반도체 테마주", "한국 반도체 주식"],
    stocksHref: `/stocks?theme=${encodeURIComponent("반도체")}`,
    stockSelector: () =>
      takeTop(
        realStockPool
          .filter((stock) => matchesAnyTheme(stock, ["반도체", "HBM", "DDR5"]))
          .sort(byComposite),
      ),
  },
  {
    slug: "bio-stocks",
    title: "바이오 관련주 탐색 | 제약·바이오 테마 종목",
    h1: "바이오 관련주 탐색",
    shortLabel: "바이오 관련주",
    category: "테마",
    description:
      "바이오, 제약 테마 종목을 추세, 거래활성도, 밸류, 위험조정 지표로 비교합니다.",
    intro:
      "바이오·제약 관련주는 임상 결과와 파이프라인 기대가 가격을 크게 흔들 수 있습니다. 테마 노출뿐 아니라 밸류와 위험조정 점수, 실적 지속성을 함께 확인하세요.",
    selectionLabel: "테마 내 종합 점수 높은 순",
    filterNote: "바이오·제약 테마가 붙은 종목을 대상으로 종합 점수 순으로 정렬합니다.",
    primaryMetric: "종합 점수",
    keywords: ["바이오 관련주", "제약 관련주", "바이오 테마주", "신약 관련주", "한국 바이오 주식"],
    stocksHref: `/stocks?theme=${encodeURIComponent("바이오")}`,
    stockSelector: () =>
      takeTop(
        realStockPool
          .filter((stock) => matchesAnyTheme(stock, ["바이오", "제약"]))
          .sort(byComposite),
      ),
  },
  {
    slug: "shipbuilding-stocks",
    title: "조선 관련주 탐색 | 조선·조선기자재 테마 종목",
    h1: "조선 관련주 탐색",
    shortLabel: "조선 관련주",
    category: "테마",
    description:
      "조선, 조선기자재 테마 종목을 추세, 거래활성도, 밸류, 위험조정 지표로 비교합니다.",
    intro:
      "조선 관련주는 수주 사이클과 선가, 환율에 민감합니다. 테마명만 보지 말고 가격 흐름, 거래활성도, 밸류 부담을 함께 점검하세요.",
    selectionLabel: "테마 내 종합 점수 높은 순",
    filterNote: "조선·조선기자재 테마가 붙은 종목을 대상으로 종합 점수 순으로 정렬합니다.",
    primaryMetric: "종합 점수",
    keywords: ["조선 관련주", "조선주", "조선기자재 관련주", "조선 테마주", "한국 조선 주식"],
    stocksHref: `/stocks?theme=${encodeURIComponent("조선")}`,
    stockSelector: () =>
      takeTop(
        realStockPool
          .filter((stock) => matchesAnyTheme(stock, ["조선"]))
          .sort(byComposite),
      ),
  },
];

export function getSeoTopic(slug: string): SeoTopic | undefined {
  return seoTopics.find((topic) => topic.slug === slug);
}

export function featuredSeoTopics(): SeoTopic[] {
  return seoTopics;
}
