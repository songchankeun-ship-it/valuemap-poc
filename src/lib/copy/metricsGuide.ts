import type { Locale } from "@/lib/i18n";

/**
 * 지표 가이드(/guide/metrics) 표시 카피 단일 소스 (다국어 v2).
 * ko = 기존 한국어 그대로, en = 충실 번역. 화면은 useLanguage()로 로케일만 바꿔 읽는다.
 *
 * 주의(보수적·비자문):
 * - "탐색 우선순위" → "research priority", "매수·매도 신호가 아닙니다" → "not a buy or sell signal",
 *   "실험 지표" → "experimental metric". 매수/매도/추천/수익 보장 표현 금지.
 * - 출처명(KRX/Naver/yfinance/FinanceDataReader/DART), 날짜, 숫자, 코드 식별자
 *   (compute_metrics.py, metrics.ts), 산식 버전 문자열(Metrics 2.4), GitHub URL은 원형 유지.
 *
 * 지표별 id/anchor와 color 클래스는 화면 쪽 상수로 고정하고, 여기서는 표시 텍스트만 둔다.
 * count(전체 풀 종목 수)는 서버에서 계산해 prop으로 받아 detailFn/valueNoteFn에 주입한다.
 */

export interface MetricCopy {
  /** 화면의 METRIC_META id와 매칭하는 키 (display 아님). */
  key: "momentum" | "flow" | "value" | "vol";
  name: string;
  desc: string;
  calc: string;
  /** count를 주입해 상세 문구를 만든다(밸류만 사용, 그 외는 무시). */
  detail: (count: number) => string;
  high: string;
  low: string;
}

interface MetricsGuideCopy {
  backHome: string;
  headerTitle: string;
  headerLead: string;
  navLabel: string;
  notInvestmentAdvice: {
    leadStrong: string;
    body: (count: number) => string;
  };
  reviewPoints: {
    title: string;
    items: (count: number) => readonly string[];
  };
  seoFaq: {
    title: string;
    note: string;
    items: readonly { question: string; answer: string }[];
  };
  metrics: readonly MetricCopy[];
  metricSection: {
    calcSummary: string;
    highTitle: string;
    lowTitle: string;
  };
  composite: {
    title: string;
    body: string;
    bodyStrong: string;
    bodyTail: string;
    note: string;
    noteStrong: string;
    noteTail: string;
  };
  commonBasis: {
    title: string;
    items: (count: number) => readonly string[];
    versionPrefix: string;
    appliedPrefix: string;
    samePolicy: string;
    changelogLink: string;
    codeIntro: string;
    codeGenerator: string;
    codeReference: string;
    codeNote: string;
  };
  footer: {
    sourcePrefix: string;
    body: (count: number) => string;
  };
  glossary: {
    title: string;
    note: string;
    items: readonly { term: string; def: string }[];
  };
}

export const metricsGuideCopy: Record<Locale, MetricsGuideCopy> = {
  ko: {
    backHome: "← 홈으로",
    headerTitle: "지표 가이드",
    headerLead:
      "같은 80점도 뜻이 다릅니다. 거래활성도 80점은 최근 거래량이 평소의 2.2배 수준이라는 뜻입니다. 위험조정 80점은 과거 변동성 대비 초과수익을 다른 종목과 비교한 점수입니다.",
    navLabel: "바로 가기:",
    notInvestmentAdvice: {
      leadStrong: "이 도구는 투자 추천이 아닙니다.",
      body: () =>
        "자체 지표는 어떤 종목을 더 자세히 들여다볼지를 정하는 탐색 우선순위에 도움을 주는 신호이며, 매수·매도 판단의 근거가 아닙니다. 모든 투자 결정과 책임은 사용자 본인에게 있습니다.",
    },
    reviewPoints: {
      title: "점수를 볼 때 먼저 확인할 것",
      items: (count: number) => [
        "종합 점수는 추세·거래활성도·밸류·위험조정의 평균입니다. 밸류를 계산할 수 없으면 나머지 세 지표의 평균으로 그 자리를 채웁니다.",
        "점수는 0~100 비교 척도입니다. 추세·위험조정·밸류는 현재 비교 대상(유니버스) 안의 백분위를 쓰므로 비교 종목이 달라지면 변할 수 있습니다. 상대순위는 전체에서 몇 번째인지를 뜻합니다.",
        `${count}개 종목의 밸류는 업종 차이를 보정하지 않습니다. 저PER 종목이라면 같은 업종의 배수와 이익이 일시적으로 늘었는지부터 확인하세요.`,
      ],
    },
    seoFaq: {
      title: "주식 지표 FAQ",
      note: "PER·PBR·ROE 같은 재무 지표는 단독 결론이 아니라 종목을 더 볼지 정하는 출발점입니다.",
      items: [
        {
          question: "PER이 낮으면 저평가 주식인가요?",
          answer:
            "PER이 낮은 종목은 이익 대비 가격이 낮다는 뜻이지만, 업황 부진이나 일회성 이익 때문에 낮아 보일 수도 있습니다. 오른스코어는 PER을 PBR, ROE, 추세, 거래활성도와 함께 확인합니다.",
        },
        {
          question: "PBR이 낮은 종목은 어떻게 봐야 하나요?",
          answer:
            "PBR은 순자산 대비 주가를 보는 지표입니다. 낮은 PBR은 저평가 단서일 수 있지만, 자산 효율이나 성장성이 낮은 경우도 있어 ROE와 업종 특성을 같이 봐야 합니다.",
        },
        {
          question: "ROE가 높으면 좋은 기업인가요?",
          answer:
            "ROE는 자기자본 대비 이익 창출력을 보여줍니다. 다만 부채 구조나 일회성 이익의 영향을 받을 수 있어 PER·PBR·배당수익률, 최근 실적 변화와 함께 보는 편이 안전합니다.",
        },
        {
          question: "배당수익률 높은 주식은 무조건 안정적인가요?",
          answer:
            "배당수익률은 현금 배당의 단서지만 주가 하락으로 높아 보일 수도 있습니다. 배당 지속 가능성, 이익 흐름, 재무 상태를 함께 확인해야 합니다.",
        },
        {
          question: "위험조정 점수가 높으면 더 안전한가요?",
          answer:
            "아니요. 과거에 변동성 대비 초과수익이 상대적으로 높았다는 뜻입니다. 주가가 크게 떨어진 적이 있어도 점수는 높을 수 있습니다. 종목 상세에서 ‘지표 상세·순위·산식’을 펼쳐 연환산 변동성과 최대낙폭을 확인하세요.",
        },
      ],
    },
    metrics: [
      {
        key: "momentum",
        name: "추세 (모멘텀)",
        desc: "최근 1개월·3개월·6개월 수익률을 가중평균한 추세 지표.",
        calc: "1개월(30%)·3개월(40%)·6개월(30%) 수익률을 가중평균합니다. 계산 가능한 종목 중 이 값이 해당 종목보다 낮은 비율을 점수로 씁니다.",
        detail: () =>
          "차트의 종가를 21·63·126거래일 전과 비교합니다. 유효한 종가가 130개 미만이면 추세는 50점입니다.",
        high: "최근 추세가 강한 상태. 다만 상승폭이 커져 변동성이 확대될 수 있어 원인·지속 가능성 확인이 필요합니다.",
        low: "최근 흐름이 부진합니다. 저평가 여부는 재무·공시로 별도 확인하세요.",
      },
      {
        key: "flow",
        name: "거래활성도",
        desc: "최근 거래량 변화로 측정한 시장 관심도 지표.",
        calc: "최근 5거래일 평균 거래량을 최근 20거래일 평균으로 나눕니다. 0.5배 이하는 10점, 1배는 50점, 2배는 75점, 3배 이상은 100점입니다. 사이 구간은 직선으로 잇습니다.",
        detail: () =>
          "기준: 최근 5거래일 vs 20거래일 평균 거래량 · 한계: 거래대금·가격 방향·수급(외국인/기관)은 미반영(순수 거래량 변화).",
        high: "거래량이 평소보다 증가 — 이슈·뉴스·공시·수급 변화 여부 확인 필요.",
        low: "최근 거래량이 평소보다 줄었습니다. 가격도 함께 내렸다는 뜻은 아닙니다.",
      },
      {
        key: "value",
        name: "밸류",
        desc: "이익과 순자산에 비해 주가가 어느 수준인지 비교합니다. 재무 수치의 기준일은 종가 기준일과 다를 수 있습니다.",
        calc: "PER과 PBR은 각각 양수인 종목끼리 비교합니다. 각 배수에서 해당 종목보다 낮은 값의 비율(%)을 100에서 빼고, 두 점수를 평균합니다.",
        detail: (count: number) =>
          `${count}개 중 PER이나 PBR이 없거나 0 이하인 종목은 밸류 대신 나머지 세 지표의 평균을 씁니다. 이 대체값으로 비싼지 싼지 판단할 수 없습니다.`,
        high: "대체값이 아니라면 PER·PBR이 비교적 낮은 편입니다. 이익이 일시적으로 늘었는지 확인하세요.",
        low: "대체값이 아니라면 PER·PBR이 비교적 높은 편입니다. 같은 업종과 비교해 보세요.",
      },
      {
        key: "vol",
        name: "위험조정 · 과거 수익-변동성 효율",
        desc: "안전(저위험) 점수가 아닙니다. 예를 들어 비교 가능한 10종목 중 8종목의 샤프 값이 이 종목보다 더 낮으면 80점입니다. 손실을 피할 확률이 80%라는 뜻은 아닙니다.",
        calc: "샤프 값 = (연환산 수익률 − 연 3.5%) ÷ 연환산 변동성. 소수 둘째 자리로 반올림한 뒤, 계산 가능한 종목 중 샤프 값이 더 낮은 종목의 비율(%)을 백분위 점수로 씁니다. 동점은 낮은 쪽에 세지 않습니다.",
        detail: () =>
          "최근 종가 최대 253개로 일별 수익률을 구합니다. 평균에 252를 곱하고 표준편차에 √252를 곱해 연환산합니다. 관측 종가가 60개 미만이거나 변동성이 0이면 50점입니다.",
        high: "과거 변동성 대비 초과수익이 다른 종목보다 높은 편입니다. 종목 상세에서 최대낙폭과 최악의 하루도 확인하세요.",
        low: "다른 종목에 비해 낮은 편입니다. 수익률이 낮았는지, 변동성이 컸는지 각각 확인하세요.",
      },
    ],
    metricSection: {
      calcSummary: "계산 방법 펼치기 ▾",
      highTitle: "점수가 높을 때 (70~100)",
      lowTitle: "점수가 낮을 때 (0~30)",
    },
    composite: {
      title: "종합 점수",
      body: "네 지표를 각각 25%씩 반영합니다. 예를 들어 90·90·90·30점이면 평균은 ",
      bodyStrong: '75점',
      bodyTail: "입니다. 평균이 높아도 한 지표는 낮을 수 있습니다.",
      note: "종합 점수는 매수 점수가 아니라 ",
      noteStrong: "탐색 우선순위",
      noteTail: "입니다. 어떤 종목을 더 자세히 들여다볼지 정하는 데 활용하세요. 점수 100인 종목이 항상 좋은 투자라는 보장은 없습니다.",
    },
    commonBasis: {
      title: "계산 공통 기준",
      items: (count: number) => [
        "가격과 거래량은 점수 기준일에 사용한 일봉을 기준으로 합니다. 나중에 과거 일봉이 수정되면 다시 계산한 값과 달라질 수 있습니다.",
        "추세·거래활성도·위험조정은 계산할 수 없으면 50점으로 처리합니다. 거래활성도는 20거래일 평균 거래량이 0일 때도 50점입니다.",
        "무위험률은 연 3.5%를 단순 적용합니다 (정밀 기준일 보정은 추후 반영).",
        `${count}개 종목 중 각 배수가 양수인 종목만 해당 배수의 비교 대상입니다. 업종 대비 밸류는 종합 점수에 반영하지 않습니다.`,
        "점수는 실험 지표입니다 — 백테스트 검증이 진행 중이라 참고용입니다.",
      ],
      versionPrefix: "산식 버전: ",
      appliedPrefix: " · 적용 ",
      samePolicy: ". 공개 점수는 아래 실제 데이터 생성기의 최종 계산을 따릅니다.",
      changelogLink: "산식 변경 이력 보기",
      codeIntro: "계산 코드 공개(산식 검증용) — ",
      codeGenerator: " (실제 데이터 생성기) · ",
      codeReference: " (참고용 예시로 최종 백분위 계산과 다릅니다). 점수는 ",
      codeNote: "이며 매수·매도 신호가 아닙니다.",
    },
    footer: {
      sourcePrefix: "데이터 출처:",
      body: (count: number) =>
        ` KRX 상장 종목 가격·거래량(Naver Finance 전달, FinanceDataReader 수집), Naver Finance PER·PBR·ROE, yfinance 보조 필드. 권리 검토 중인 소스는 기존 무료 베타 범위를 확대하지 않습니다. ${count}개 종목.`,
    },
    glossary: {
      title: "용어 한눈에",
      note: "화면 공간이 좁은 표 머리글·칩·배지에서는 ‘종합점수’처럼 붙여 쓰기도 하지만 뜻은 같습니다. 모든 용어는 참고 지표이며 매수·매도 신호가 아닙니다.",
      items: [
        { term: "종합 점수", def: "네 지표를 25%씩 반영한 평균입니다. 밸류가 없을 때는 나머지 세 지표의 평균으로 대체하므로 네 가지가 모두 측정된 것은 아닙니다." },
        { term: "추세 (모멘텀)", def: "최근 1·3·6개월 수익률을 가중평균해 흐름의 강도를 본 지표입니다." },
        { term: "거래활성도", def: "최근 거래량이 평소보다 얼마나 늘었는지로 시장 관심도를 본 지표입니다. 방향(상승·하락)을 뜻하지는 않습니다." },
        { term: "밸류 (저평가)", def: "PER·PBR을 전체 종목과 견줘 상대적으로 싼 편인지 본 지표입니다." },
        { term: "위험조정 (변동성조정)", def: "과거 변동성 대비 초과수익의 상대적 위치입니다. 손실 위험의 크기는 최대낙폭과 변동성으로 별도 확인합니다." },
        { term: "데이터 기준일", def: "가격과 점수의 기준 거래일입니다. 장마감 뒤에도 갱신이 늦어질 수 있으니 날짜를 먼저 확인하세요." },
        { term: "공시 신호", def: "DART에 올라온 자기주식·보유 변동·정정·계약·증자 같은 공시를 분류해 보여주는 참고 정보입니다. 호재·악재를 단정하지 않습니다." },
        { term: "관심 종목", def: "따로 저장해 두고 변화를 지켜보는 종목 목록입니다." },
        { term: "비교", def: "고른 종목들의 점수·PER·PBR·수익률·위험을 나란히 놓고 살펴보는 기능입니다." },
        { term: "주의", def: "호재·악재를 단정하는 게 아니라, 확인해 볼 한계나 유의점을 짚어 주는 안내입니다." },
      ],
    },
  },
  en: {
    backHome: "← Home",
    headerTitle: "Metric guide",
    headerLead:
      "A trading activity score of 80 means recent volume is about 2.2 times its usual level. A risk-adjusted score of 80 compares historical excess return per unit of volatility across stocks.",
    navLabel: "Jump to:",
    notInvestmentAdvice: {
      leadStrong: "This tool is not investment advice.",
      body: () =>
        "Our metrics are signals that help set a research priority — which stocks to look at more closely — and are not a basis for buy or sell decisions. All investment decisions and responsibility rest with you.",
    },
    reviewPoints: {
      title: "What to check first",
      items: (count: number) => [
        "The composite averages trend, trading activity, valuation and risk-adjusted scores. An unavailable valuation is replaced by the average of the other three scores.",
        "Scores use a comparative 0–100 scale. Trend and valuation use percentiles in the current universe, as does the risk-adjusted score. A change in the comparison group can change the scores. Relative rank gives a stock’s position in the full list.",
        `Valuation does not adjust for sectors across the ${count} stocks. For low PER, check industry peers and whether earnings include a one-off gain.`,
      ],
    },
    seoFaq: {
      title: "Stock metric FAQ",
      note: "Financial metrics such as PER, PBR, and ROE are starting points for research, not standalone conclusions.",
      items: [
        {
          question: "Does a low PER mean a stock is undervalued?",
          answer:
            "A low PER means the price is low relative to earnings, but it can also reflect weak industry conditions or one-off earnings. OrnScore reads PER together with PBR, ROE, trend, and trading activity.",
        },
        {
          question: "How should I read a low PBR stock?",
          answer:
            "PBR compares price with book value. A low PBR can be an undervaluation clue, but low asset efficiency or weak growth can also explain it, so ROE and sector context matter.",
        },
        {
          question: "Is a high ROE always good?",
          answer:
            "ROE shows profit generated per unit of equity. It can be affected by leverage or one-off gains, so compare it with PER, PBR, dividend yield, and recent earnings changes.",
        },
        {
          question: "Are high dividend-yield stocks always stable?",
          answer:
            "Dividend yield is a cash-return clue, but it can look high after a price decline. Check dividend sustainability, earnings flow, and financial condition together.",
        },
        {
          question: "Does a high risk-adjusted score mean a safer stock?",
          answer:
            "No. It indicates relatively high historical excess return per unit of volatility. A stock can still have had large losses. Expand metric details on the stock page to check annualized volatility and maximum drawdown.",
        },
      ],
    },
    metrics: [
      {
        key: "momentum",
        name: "Trend (Momentum)",
        desc: "A trend metric that takes a weighted average of 1-, 3-, and 6-month returns.",
        calc: "Weight the 1-, 3- and 6-month returns by 30%, 40% and 30%. The score is the percentage of eligible stocks with a lower weighted return.",
        detail: () =>
          "Compare chart closes 21, 63 and 126 sessions apart from the latest close. Fewer than 130 valid closes gives a trend score of 50.",
        high: "A recently strong trend. That said, a large run-up can widen volatility, so check the cause and whether it is likely to continue.",
        low: "Recent movement is weak. Check separately via financials and disclosures whether it is undervalued.",
      },
      {
        key: "flow",
        name: "Trading activity",
        desc: "A market-interest metric measured from recent changes in trading volume.",
        calc: "Divide the 5-session average volume by the 20-session average. Up to 0.5x scores 10, 1x scores 50, 2x scores 75 and 3x or more scores 100. Interpolate linearly between those points.",
        detail: () =>
          "Basis: average volume of the last 5 vs. 20 trading days · Limit: does not reflect traded value, price direction, or flows (foreign/institutional) — only pure volume change.",
        high: "Volume is higher than usual — check for any issues, news, disclosures, or changes in flows.",
        low: "Recent volume is below its usual level. That alone says nothing about price direction.",
      },
      {
        key: "value",
        name: "Valuation",
        desc: "Compare price with earnings and book value. The financial figures may refer to a different date than the closing price.",
        calc: "Use positive values separately for PER and PBR. For each multiple, subtract the percentage of strictly lower values from 100 and average the two scores.",
        detail: (count: number) =>
          `Among the ${count} stocks, if either multiple is missing or nonpositive, substitute the average of the other three scores. This fallback does not measure valuation.`,
        high: "Unless this is a fallback, the multiples are relatively low. Check for one-off earnings.",
        low: "Unless this is a fallback, the multiples are relatively high. Compare industry peers.",
      },
      {
        key: "vol",
        name: "Risk-adjusted · past return-to-volatility efficiency",
        desc: "This is not a safety (low-risk) score. If 8 of 10 eligible stocks have a lower Sharpe ratio, the score is 80. It is not an 80% chance of avoiding losses.",
        calc: "Sharpe ratio = (annualized return minus 3.5%) divided by annualized volatility. Round to two decimals. The percentage of eligible stocks with a strictly lower ratio gives the percentile score. Ties are not counted as lower.",
        detail: () =>
          "Use up to 253 closing prices. Multiply the mean daily return by 252 and its standard deviation by √252. Fewer than 60 closes or zero volatility gives a score of 50.",
        high: "Historical excess return per unit of volatility was relatively high. Check maximum drawdown and the worst day on the stock page too.",
        low: "Compare return and volatility separately to understand why the ratio ranked low.",
      },
    ],
    metricSection: {
      calcSummary: "Show calculation method ▾",
      highTitle: "When the score is high (70–100)",
      lowTitle: "When the score is low (0–30)",
    },
    composite: {
      title: "Composite score",
      body: "Each of the four scores has a 25% weight. For example, 90, 90, 90 and 30 average ",
      bodyStrong: '75',
      bodyTail: ". A high average can hide a low component.",
      note: "The composite score is not a buy score but a ",
      noteStrong: "research priority",
      noteTail: ". Use it to decide which stocks to look at more closely. A stock scoring 100 is not guaranteed to be a good investment.",
    },
    commonBasis: {
      title: "Common calculation basis",
      items: (count: number) => [
        "Scores use the daily closes and volumes available at calculation time. Later revisions can change a recalculation.",
        "Trend, trading activity and risk-adjusted scores default to 50 when unavailable. Trading activity also defaults to 50 if average volume over 20 sessions is zero.",
        "The risk-free rate is applied simply at 3.5% per year (precise reference-date adjustment is a later task).",
        `Across ${count} stocks, only positive values enter each multiple’s comparison. Sector-relative valuation is separate from the composite.`,
        "The score is an experimental metric — backtest validation is in progress, so it is for reference only.",
      ],
      versionPrefix: "Formula version: ",
      appliedPrefix: " · applied ",
      samePolicy: ". The published scores use the final calculations in the generator below.",
      changelogLink: "View formula change history",
      codeIntro: "Calculation code published (for formula verification) — ",
      codeGenerator: " (the actual data generator) · ",
      codeReference: " (an illustration, not the final percentile calculation). The score is a ",
      codeNote: " and is not a buy or sell signal.",
    },
    footer: {
      sourcePrefix: "Data sources:",
      body: (count: number) =>
        ` KRX-listed price and volume (Delivered via Naver Finance and collected by FinanceDataReader), Naver Finance PER·PBR·ROE, and yfinance supplementary fields. Sources under rights review are not expanded beyond the existing free beta. ${count} stocks.`,
    },
    glossary: {
      title: "Glossary at a glance",
      note: "In space-constrained tables, chips, and badges the Korean term may appear without a space, but the meaning is the same. Every term is a reference metric, not a buy or sell signal.",
      items: [
        { term: "Composite score", def: "An average of four scores at 25% each. Missing valuation is replaced by the other three scores’ average, so not all four inputs may have been observed." },
        { term: "Trend (Momentum)", def: "A weighted average of recent 1-, 3-, and 6-month returns that gauges how strong the recent move is." },
        { term: "Trading activity", def: "How much recent volume has risen versus usual, as a read on market interest. It does not imply direction (up or down)." },
        { term: "Valuation (undervaluation)", def: "How cheap a stock looks on PER and PBR relative to the whole pool." },
        { term: "Risk-adjusted (Volatility-adjusted)", def: "The relative standing of historical excess return per unit of volatility. Check maximum drawdown and volatility separately." },
        { term: "Data as of", def: "The trading date behind prices and scores. Updates after market close can be delayed. Check the displayed date first." },
        { term: "Disclosure signals", def: "DART filings — treasury stock, holdings changes, corrections, contracts, capital raises — sorted for reference. It does not judge good or bad news." },
        { term: "Watchlist", def: "A saved list of stocks you keep an eye on for changes." },
        { term: "Compare", def: "View the scores, PER/PBR, returns, and risk of the stocks you pick side by side." },
        { term: "Caution", def: "A note pointing out limits or things to check — not a verdict of good or bad news." },
      ],
    },
  },
};
