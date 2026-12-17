"use client";

import { useLanguage } from "@/components/LanguageProvider";
import type { volumeWindow } from "@/lib/volumeWindow";
import s from "./VolumeTrend.module.css";

const md = (date: string) => date.slice(5).replace("-", ".");
export function VolumeTrend({ name, data }: { name: string; data: ReturnType<typeof volumeWindow> }) {
  const ko = useLanguage().locale === "ko";
  const fmt = new Intl.NumberFormat(ko ? "ko-KR" : "en-US");
  const shares = (n: number) => fmt.format(Math.trunc(n)) + (ko ? "주" : " shares");
  const last = data?.days.at(-1);
  const heading = ko ? `${name} 거래량 추세` : `${name} volume trend`;
  const peak = data ? Math.max(...data.days.map(p => p.v)) : 0;
  return <section id="volume-trend" tabIndex={-1} aria-labelledby="volume-trend-title" className={s.section}>
    <header className={s.mast}><h2 id="volume-trend-title">{heading}</h2>
      {last && <time dateTime={last.d}>{last.d} {ko ? "장마감" : "close"}</time>}</header>
    {data && last ? <>
      <div className={s.reading}>
        <p className={s.value}>{fmt.format(data.ratio)}<span>{ko ? "배" : "×"}</span></p>
        <p className={s.explain}>{ko ? "최근 5거래일 평균 ÷ 20거래일 평균" : "Last 5-session average ÷ 20-session average"}<br/>
          <strong>{shares(data.mean5)} ÷ {shares(data.mean20)}</strong></p>
      </div>
      <figure aria-labelledby="volume-trend-caption">
        <div className={s.legend}><span>{ko ? "일별 거래량" : "Daily volume"}</span>
          <span className={s.keyRecent}>{ko ? "최근 5거래일" : "Last 5 sessions"}</span>
          <span className={s.keyMean}>{ko ? "20일 평균" : "20-session mean"}</span></div>
        <div className={s.plot} aria-hidden="true">
          {data.days.map((p, i) => <div key={p.d} className={i >= 15 ? s.recent : s.day}>
            <i style={{height: `${p.v / peak * 100}%`}} /></div>)}
          <i className={s.mean} style={{bottom: `${data.mean20 / peak * 100}%`}}/>
        </div>
        <div className={s.dates} aria-hidden="true"><span>{md(data.days[0].d)}</span><span>{md(data.days[15].d)}</span><span>{md(last.d)}</span></div>
        <figcaption id="volume-trend-caption" className={s.caption}>
          {ko ? <>최근 5거래일 중 <strong>{data.above}일</strong>이 20일 평균을 넘었습니다.</>
            : <><strong>{data.above} of the last 5 sessions</strong> exceeded the 20-session mean.</>}
          {" "}{ko ? `마지막 날은 ${shares(last.v)}입니다.` : `The final session recorded ${shares(last.v)}.`}
        </figcaption>
      </figure>
      <details className={s.details}><summary>{ko ? "20거래일 거래량 표" : "Daily volumes for all 20 sessions"}</summary>
        <table><thead><tr><th scope="col">{ko ? "거래일" : "Session"}</th><th scope="col">{ko ? "거래량 (주)" : "Volume (shares)"}</th></tr></thead>
          <tbody>{data.days.map(p => <tr key={p.d}><th scope="row">{p.d}</th><td>{fmt.format(p.v)}</td></tr>)}</tbody></table></details>
    </> : <p className={s.empty}>{ko ? "같은 기준일의 20거래일 거래량과 공개 평균을 대조할 수 없어 비교를 표시하지 않습니다."
      : "A matching 20-session series and published averages are unavailable."}</p>}
  </section>;
}
