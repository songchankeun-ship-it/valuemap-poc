"use client";

import Link from "next/link";
import { useLanguage } from "./LanguageProvider";
import { useCloseNotice } from "./trust/useMarketFreshness";

type AppFooterProps = {
  globalAsOfDate: string | undefined;
  globalAsOfLabel: string;
  metricsVersionLabel: string;
  dataStale: boolean;
  commitSha?: string;
};

export function AppFooter({
  globalAsOfDate,
  globalAsOfLabel,
  metricsVersionLabel,
  dataStale,
  commitSha,
}: AppFooterProps) {
  const { copy, locale } = useLanguage();
  const notice = useCloseNotice(globalAsOfDate, locale, dataStale);

  return (
    <footer className="max-w-5xl mx-auto px-3 md:px-4 pb-10 pt-3 mt-4 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-zinc-600 dark:text-zinc-300">
      <span className="tabular-nums" title={commitSha ? `${copy.footer.code} ${commitSha}` : undefined}>
        {copy.footer.dataPrefix} {globalAsOfLabel} {copy.footer.marketClose}
      </span>
      <span>·</span>
      <span>
        {copy.footer.metricsPrefix} {metricsVersionLabel}
      </span>
      <span>·</span>
      <Link
        href="/status"
        className={
          (notice?.tone === "limited" ? "text-zinc-600 dark:text-zinc-300" : notice
            ? "text-amber-700 dark:text-amber-300"
            : "text-emerald-700 dark:text-emerald-300") + " inline-flex min-h-8 items-center hover:underline"
        }
      >
        {copy.footer.dataStatus} {notice?.label ?? copy.footer.dataNormal}
      </Link>
      <span>·</span>
      <span>{copy.footer.disclaimer}</span>
      <span>·</span>
      <Link href="/about" className="inline-flex min-h-8 items-center hover:text-zinc-900 dark:hover:text-white underline">
        {copy.footer.about}
      </Link>
      <Link href="/pricing" className="inline-flex min-h-8 items-center hover:text-zinc-900 dark:hover:text-white underline">
        {copy.footer.pricing}
      </Link>
      <Link href="/terms" className="inline-flex min-h-8 items-center hover:text-zinc-900 dark:hover:text-white underline">
        {copy.footer.terms}
      </Link>
      <Link href="/privacy" className="inline-flex min-h-8 items-center hover:text-zinc-900 dark:hover:text-white underline">
        {copy.footer.privacy}
      </Link>
      <Link href="/data-deletion" className="inline-flex min-h-8 items-center hover:text-zinc-900 dark:hover:text-white underline">
        {copy.footer.dataDeletion}
      </Link>
      <Link href="/status#report" className="inline-flex min-h-8 items-center hover:text-zinc-900 dark:hover:text-white underline">
        {copy.footer.report}
      </Link>
      <Link href="/beta#feedback" className="inline-flex min-h-8 items-center hover:text-zinc-900 dark:hover:text-white underline">
        {copy.footer.betaFeedback}
      </Link>
    </footer>
  );
}
