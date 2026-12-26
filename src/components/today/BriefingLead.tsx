import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { todayCopy } from "@/lib/copy/today";
import type { TodayTopRaw } from "./TodayContent";
import s from "./BriefingLead.module.css";

export function BriefingLead({ stock }: { stock: TodayTopRaw }) {
  const { locale } = useLanguage();
  const ko = locale === "ko";
  const t = todayCopy[locale];
  const { volume, next, change } = stock.evidence;
  const volumeCheck = (next.kind === "flow" || next.kind === "volume-spike") && volume;
  const key = next.kind === "flow" || next.kind === "momentum" || next.kind === "value" || next.kind === "vol"
    ? next.kind : null;
  const digits = new Intl.NumberFormat(ko ? "ko-KR" : "en-US", { maximumFractionDigits: 2 });
  const num = volumeCheck ? volumeCheck.ratio : key ? stock.m[key] : null;
  const label = volumeCheck ? (ko ? "거래량 비율" : "Volume ratio")
    : key ? t.metric[key] : next.kind === "filing" ? (ko ? "공시 원문" : "Original filing") : (ko ? "데이터 기준" : "Data basis");
  const unit = volumeCheck ? t.topEvidence.times : t.topEvidence.points;
  const checkLink = <>{t.topEvidence.next[next.kind]} <ArrowRight size={16} aria-hidden="true" /></>;
  return (
    <section className={s.lead} aria-labelledby="briefing-lead-stock">
      <div className={s.subject}>
        <p className={s.caption}>{ko ? "종합점수 기준 첫 번째 후보" : "First candidate by composite score"}</p>
        <h2 id="briefing-lead-stock"><Link prefetch={false} href={`/stock/${stock.ticker}`}>{stock.name}</Link></h2>
        <p className={s.identity}>{stock.ticker}<span>{stock.sector}</span></p>
        <p className={s.score}>{ko ? "종합점수" : "Composite score"} <strong>{stock.score}{t.topEvidence.points}</strong></p>
        <p className={s.history}>{change.kind === "missing"
          ? (ko ? "전 거래일 점수: 비교 자료 없음" : "Prior-session score: comparison unavailable")
          : `${t.topEvidence.scoreChange}: ${change.delta > 0 ? "+" : ""}${digits.format(change.delta)}${t.topEvidence.points}`}</p>
      </div>
      <div className={s.next}>
        <h3>{t.topEvidence.nextLabel}<span>{label}</span></h3>
        {num !== null && Number.isFinite(num) && <p className={s.reading}>{digits.format(num)}<span>{unit}</span></p>}
        {volumeCheck && <p className={s.explain}>{ko ? "최근 5일 평균을 20일 평균으로 나눈 값" : "5-day average divided by 20-day average"}</p>}
        {volumeCheck && <dl className={s.bars}>
          {([ [t.topEvidence.avg5, volumeCheck.avg5], [ko ? "20일 평균 거래량" : "20-day avg. volume", volumeCheck.avg20] ] as const)
            .map(([period, value]) => <div key={period}>
              <dt>{period}</dt><dd><span className={s.track} aria-hidden="true"><i style={{width: `${100 * value / Math.max(volumeCheck.avg5, volumeCheck.avg20)}%`}} /></span>
                <span>{digits.format(value)}{t.topEvidence.shares}</span></dd>
            </div>)}
        </dl>}
        {key && !volumeCheck && <p className={s.explain}>{ko ? "분석 종목 안에서의 상대 점수입니다." : "Score relative to the covered stocks."}</p>}
        {next.kind === "filing" && <p className={s.explain}>{next.filingTitle}</p>}
        {!volume && next.kind === "basis" && <p className={s.explain}>{t.topEvidence.volumeUnavailable}</p>}
        {next.kind === "filing" ? <a className={s.action} href={next.href} target="_blank" rel="noopener noreferrer">{checkLink}</a>
          : <Link className={s.action} prefetch={false} href={next.href}>{checkLink}</Link>}
      </div>
    </section>
  );
}
