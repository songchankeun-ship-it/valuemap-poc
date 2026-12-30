import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookmarkPlus, GitCompare } from "lucide-react";
import { dataMetadata, formatBizDateLong, type RealStock } from "@/lib/realStocks";
import { isSuspect } from "@/lib/dataQuality";
import { financialEvidenceCopy } from "@/lib/financialEvidence";
import { sectorOf } from "@/lib/sector";
import { getSeoTopic, seoTopics } from "@/lib/seoTopics";
import { metricKeywords, stockDiscoveryKeywords, trustKeywords, uniqueKeywords } from "@/lib/seoKeywords";
import { buildTopicCompareStart, lowPerExample } from "@/lib/topicCompare";

export const revalidate = 3600;

interface PageProps {
  params: Promise<{ slug: string }>;
}

function formatWon(price: number): string {
  if (!Number.isFinite(price) || price <= 0) return "-";
  return `${Math.round(price).toLocaleString("ko-KR")}원`;
}

function formatNumber(value: number, suffix: "배" | "%"): string {
  if (!Number.isFinite(value) || value <= 0) return "-";
  return `${value.toFixed(2)}${suffix}`;
}

function topicScore(stock: RealStock, metric: string): string {
  if (metric === "PER") return formatNumber(stock.per, "배");
  if (metric === "PBR") return formatNumber(stock.pbr, "배");
  if (metric === "ROE") return formatNumber(stock.roe, "%");
  if (metric === "배당수익률") return formatNumber(stock.dividendYield, "%");
  if (metric === "밸류") return String(Math.round(stock.value));
  return String(Math.round(stock.compositeScore ?? 0));
}

export function generateStaticParams() {
  return seoTopics.map((topic) => ({ slug: topic.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const topic = getSeoTopic(slug);
  if (!topic) {
    return {
      title: "종목 탐색 주제를 찾을 수 없습니다 | 오른스코어",
      robots: { index: false, follow: true },
    };
  }

  return {
    title: `${topic.title} | 오른스코어`,
    description: topic.description,
    keywords: uniqueKeywords(topic.keywords, stockDiscoveryKeywords, metricKeywords, trustKeywords),
    alternates: { canonical: `/topics/${topic.slug}` },
    openGraph: {
      title: `${topic.title} | 오른스코어`,
      description: topic.description,
      url: `/topics/${topic.slug}`,
      siteName: "오른스코어",
      locale: "ko_KR",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${topic.title} | 오른스코어`,
      description: topic.description,
    },
  };
}

export default async function TopicPage({ params }: PageProps) {
  const { slug } = await params;
  const topic = getSeoTopic(slug);
  if (!topic) notFound();

  const stocks = topic.stockSelector();
  const peer = topic.slug === "low-per-stocks" ? lowPerExample(stocks) : null;
  const flagged = stocks.filter(isSuspect).length;
  const compareStart = buildTopicCompareStart(stocks);
  const relatedTopics = seoTopics
    .filter((candidate) => candidate.slug !== topic.slug)
    .sort((a, b) => Number(b.category === topic.category) - Number(a.category === topic.category))
    .slice(0, 4);
  const showPerColumn = topic.primaryMetric !== "PER";
  const showPbrColumn = topic.primaryMetric !== "PBR";
  const showRoeColumn = topic.primaryMetric !== "ROE";
  const showDividendColumn = topic.primaryMetric !== "배당수익률";
  const dataAsOf = formatBizDateLong(dataMetadata.asOfBusinessDate);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: topic.h1,
    description: topic.description,
    url: `https://ornscore.com/topics/${topic.slug}`,
    about: topic.keywords.slice(0, 5),
    isPartOf: {
      "@type": "WebSite",
      name: "오른스코어",
      url: "https://ornscore.com",
    },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: stocks.slice(0, 8).map((stock, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: `${stock.name} (${stock.ticker})`,
        url: `https://ornscore.com/stock/${stock.ticker}`,
      })),
    },
  };

  return (
    <div className="mx-auto max-w-6xl space-y-3 pb-10 pt-2 sm:space-y-5 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />

      <nav className="flex flex-wrap items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-blue-700 dark:hover:text-blue-400">
          홈
        </Link>
        <span aria-hidden="true">/</span>
        <Link href="/stocks" className="hover:text-blue-700 dark:hover:text-blue-400">
          종목 탐색
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-zinc-900 dark:text-zinc-100">{topic.shortLabel}</span>
      </nav>

      <section className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">
              {topic.category}
            </span>
            <span className="rounded-md bg-zinc-100 px-2 py-1 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              종가 {dataAsOf}
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-normal text-zinc-950 dark:text-zinc-50 md:text-3xl">
            {topic.h1}
          </h1>
          {peer ? (
            <section aria-labelledby="peer-heading" className="max-w-xl">
              <div className="flex items-center justify-between gap-2">
                <h2 id="peer-heading" className="break-keep text-[13px] font-semibold sm:text-base">
                  {peer.sector} 두 종목, PER {peer.gap === 0 ? "동일" : `차이 ${peer.gap.toFixed(2)}배`}
                </h2>
                <Link
                  href={`/compare/${peer.slug}`}
                  prefetch={false}
                  aria-label={`두 종목 비교: ${peer.stocks[0].name} vs ${peer.stocks[1].name}`}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1 text-xs font-semibold text-blue-700 hover:underline focus-visible:outline-2 dark:text-blue-300"
                >
                  두 종목 비교 <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <table aria-labelledby="peer-heading" className="w-full text-right text-xs tabular-nums sm:text-sm">
                <thead className="text-zinc-600 dark:text-zinc-400">
                  <tr>
                    <th scope="col" className="text-left font-medium">종목</th>
                    <th scope="col" className="font-medium">PER</th>
                    <th scope="col" className="font-medium">PBR</th>
                    <th scope="col" className="font-medium">ROE</th>
                  </tr>
                </thead>
                <tbody>
                  {peer.stocks.map((s) => (
                    <tr key={s.ticker} className="border-t border-zinc-200 dark:border-zinc-800">
                      <th scope="row" className="py-1 text-left font-semibold [overflow-wrap:anywhere]">{s.name}</th>
                      <td className="pl-1 font-semibold">{formatNumber(s.per, "배")}</td>
                      <td className="pl-1">{formatNumber(s.pbr, "배")}</td>
                      <td className="pl-1">{formatNumber(s.roe, "%")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : (
            <p className="max-w-3xl text-sm leading-6 text-zinc-600 dark:text-zinc-300">
              {topic.intro}
            </p>
          )}
        </div>
        <aside className="border-l-2 border-amber-500 pl-3 text-xs leading-5 text-zinc-700 dark:text-zinc-300">
          <strong className="block font-semibold text-zinc-950 dark:text-zinc-50">{financialEvidenceCopy.ko.financialPeriod}</strong>
          {peer ? "재무 지표는 매일 갱신되지 않습니다. 낮은 PER은 일회성 이익 때문일 수도 있습니다."
            : "PER·PBR·ROE·배당수익률은 저장된 값입니다. 종가가 바뀌어도 매일 다시 계산하지 않습니다."}
        </aside>
      </section>

      <section aria-labelledby="candidates" className="border-y border-zinc-200 dark:border-zinc-800">
        <div className="flex flex-wrap items-center justify-between gap-2 py-3">
          <div>
            <h2 id="candidates" className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              {peer ? "PER 낮은 순 (0배 초과)" : topic.selectionLabel}
            </h2>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              분석 {dataMetadata.count}개 중 {stocks.length}개 표시
              {flagged > 0 && <span className="block text-amber-800 dark:text-amber-300">검증보류 {flagged}개 포함</span>}
            </p>
          </div>
          {compareStart ? (
            <Link
              href={compareStart.href}
              data-analytics-event="topic_compare_start"
              data-analytics-topic={topic.slug}
              data-analytics-count={compareStart.tickers.length}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-blue-700 px-3 text-xs font-semibold text-white hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
            >
              <GitCompare className="h-4 w-4" aria-hidden="true" />
              앞의 {compareStart.tickers.length}개 비교
            </Link>
          ) : null}
        </div>

        <div className="overflow-x-auto [container-type:inline-size] focus-visible:outline-blue-500" role="region" aria-labelledby="candidates" tabIndex={0}>
          <table className="w-full min-w-[912px] table-fixed bg-white text-left text-xs dark:bg-zinc-950" aria-describedby="topic-basis">
            <thead className="bg-zinc-50 text-zinc-500 dark:bg-zinc-900/70 dark:text-zinc-400">
              <tr>
                <th className="sticky left-0 w-[40cqw] bg-zinc-50 px-2 py-2.5 font-semibold dark:bg-zinc-900 sm:w-40">종목</th>
                <th className="w-[28cqw] px-2 py-2.5 text-right font-semibold sm:w-24">{topic.primaryMetric}</th>
                <th className="w-[32cqw] px-2 py-2.5 text-right font-semibold sm:w-24">종가</th>
                <th className="w-28 px-3 py-2.5 font-semibold">업종</th>
                {showPerColumn ? <th className="px-3 py-2.5 text-right font-semibold">PER</th> : null}
                {showPbrColumn ? <th className="px-3 py-2.5 text-right font-semibold">PBR</th> : null}
                {showRoeColumn ? <th className="px-3 py-2.5 text-right font-semibold">ROE</th> : null}
                {showDividendColumn ? <th className="px-3 py-2.5 text-right font-semibold">배당</th> : null}
                <th className="px-4 py-2.5 text-right font-semibold">보기</th>
              </tr>
            </thead>
            <tbody>
              {stocks.map((stock) => {
                const up = stock.changePct >= 0;
                return (
                  <tr key={stock.ticker} className="border-t border-zinc-100 dark:border-zinc-800">
                    <th scope="row" className="sticky left-0 bg-white px-2 py-2 font-normal dark:bg-zinc-950">
                      <Link
                        href={`/stock/${stock.ticker}`}
                        data-analytics-event="topic_stock_open"
                        data-analytics-topic={topic.slug}
                        data-analytics-ticker={stock.ticker}
                        className="group flex min-h-11 flex-col justify-center [overflow-wrap:anywhere]"
                      >
                        <span className="font-semibold text-zinc-900 group-hover:text-blue-700 dark:text-zinc-100 dark:group-hover:text-blue-400">
                          {stock.name}
                        </span>
                        <span className="flex flex-wrap items-center gap-x-2 text-[11px]">
                          <span className="font-mono text-zinc-600 dark:text-zinc-400">{stock.ticker}</span>
                          {isSuspect(stock) && <span className="font-medium text-amber-800 dark:text-amber-300">검증보류</span>}
                        </span>
                      </Link>
                    </th>
                    <td className="px-2 py-3 text-right text-sm font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                      {topicScore(stock, topic.primaryMetric)}
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums">
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">{formatWon(stock.currentPrice)}</div>
                      <div className={up ? "text-red-600 dark:text-red-400" : "text-blue-600 dark:text-blue-400"}>
                        {up ? "+" : ""}
                        {stock.changePct.toFixed(2)}%
                      </div>
                    </td>
                    <td className="px-3 py-3 text-zinc-600 dark:text-zinc-300">{sectorOf(stock.themes, stock.ticker)}</td>
                    {showPerColumn ? (
                      <td className="px-3 py-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                        {formatNumber(stock.per, "배")}
                      </td>
                    ) : null}
                    {showPbrColumn ? (
                      <td className="px-3 py-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                        {formatNumber(stock.pbr, "배")}
                      </td>
                    ) : null}
                    {showRoeColumn ? (
                      <td className="px-3 py-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                        {formatNumber(stock.roe, "%")}
                      </td>
                    ) : null}
                    {showDividendColumn ? (
                      <td className="px-3 py-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                        {formatNumber(stock.dividendYield, "%")}
                      </td>
                    ) : null}
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/stock/${stock.ticker}`}
                        data-analytics-event="topic_stock_open"
                        data-analytics-topic={topic.slug}
                        data-analytics-ticker={stock.ticker}
                        className="inline-flex min-h-9 items-center rounded-md border border-zinc-200 px-2.5 text-[11px] font-medium text-zinc-700 transition hover:border-blue-300 hover:text-blue-700 dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-blue-700 dark:hover:text-blue-400"
                      >
                        상세
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
          <p id="topic-basis" className="leading-5 text-zinc-600 dark:text-zinc-400">
            {topic.filterNote} · Metrics {dataMetadata.metricsVersion ?? "-"}
          </p>
          <Link
            href={topic.stocksHref}
            data-analytics-event="topic_all_stocks_click"
            data-analytics-topic={topic.slug}
            className="inline-flex min-h-11 items-center gap-1 font-medium text-blue-700 hover:underline dark:text-blue-400"
          >
            {topic.slug === "low-per-stocks" ? "전체 종목 보기 (종합점수순)" : "전체 탐색"}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="rounded-md border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950/40">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">이 화면을 보는 방법</h2>
          {peer && <p className="mt-2 text-xs leading-6 text-zinc-700 dark:text-zinc-300">{topic.intro}</p>}
          {flagged > 0 && (
            <p className="mt-2 text-xs leading-6 text-amber-800 dark:text-amber-300">
              검증보류 종목에는 이례적으로 높거나 낮은 재무 수치가 있습니다. 종목 상세에서 해당 지표와 공시를 먼저 확인하세요.
            </p>
          )}
          <p className="mt-2 text-xs leading-6 text-zinc-600 dark:text-zinc-300">
            숫자가 좋아 보이는 종목도 업종, 최근 공시, 가격 기준일, 변동성을 함께 확인해야 합니다. 오른스코어의 점수는 종목을
            더 빨리 좁히기 위한 보조 지표이며 매수·매도 판단을 대신하지 않습니다.
          </p>
          <Link
            href={topic.stocksHref}
            data-analytics-event="topic_saved_filter_start"
            data-analytics-topic={topic.slug}
            data-analytics-filtered={topic.stocksHref.includes("?") ? "true" : "false"}
            className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
          >
            <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
            종목 탐색에서 조건 설정·저장
          </Link>
        </div>
        <div className="rounded-md border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">다음 확인</h2>
          <div className="mt-3 grid gap-2 text-xs">
            <Link href="/guide/metrics" className="font-medium text-blue-700 hover:underline dark:text-blue-400">
              PER·PBR·ROE 기준 보기
            </Link>
            <Link href="/disclosures" className="font-medium text-blue-700 hover:underline dark:text-blue-400">
              최근 DART 공시 신호 보기
            </Link>
            <Link href="/status" className="font-medium text-blue-700 hover:underline dark:text-blue-400">
              데이터 기준일 확인
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-zinc-200 pt-5 dark:border-zinc-800" aria-labelledby="related-topics-heading">
        <h2 id="related-topics-heading" className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          관련 조건도 비교하기
        </h2>
        <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
          한 가지 지표만으로 결론 내리지 말고 가까운 조건의 후보를 함께 확인하세요.
        </p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs">
          {relatedTopics.map((related) => (
            <Link
              key={related.slug}
              href={`/topics/${related.slug}`}
              className="inline-flex min-h-10 items-center font-medium text-blue-700 hover:underline dark:text-blue-400"
            >
              {related.shortLabel} · {related.primaryMetric}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
