"use client";

import { AnimatedNumber } from "@/components/ui/animated-number";
import { AboutDisclosure } from "@/components/ui/about-disclosure";
import { MoneyStatementMetric } from "@/components/money-statement";
import { formatMinor, formatCompactMinor } from "@/lib/format-money";
import { useFormatDate } from "@/lib/format-date";
import {
  STATEMENT_SUMMARY_FRAME,
  STATEMENT_SUMMARY_AMOUNT,
  STATEMENT_SUMMARY_SECONDARY,
  STATEMENT_SUMMARY_STACK,
} from "@/components/feature-statement-summary";
import { cn } from "@/lib/cn";
import type { LoansInsightsAtf } from "@/lib/loans-query-options";

function formatAprBps(bps: number): string {
  return `${(bps / 100).toFixed(2)}%`;
}

export function LoansInsightsStats({
  atf,
  currency,
  showPeriodCaption = true,
  showActiveLoansCaption = true,
  variant = "grid",
  overdueCount,
  compose,
}: {
  atf: Pick<LoansInsightsAtf, "range" | "summary">;
  currency: string;
  showPeriodCaption?: boolean;
  showActiveLoansCaption?: boolean;
  variant?: "grid" | "page";
  /** When set, replaces monthly obligation with an overdue-loan count (overview). */
  overdueCount?: number;
  /** Kiosk Source compose: tuned hides APR; show only picked fields. */
  compose?: {
    tuned: boolean;
    showRemaining: boolean;
    showObligation: boolean;
    showNextPayment: boolean;
    showApr: boolean;
  };
}) {
  const { formatDate, formatPeriod } = useFormatDate();
  const aprLabel =
    atf.summary.weightedAprBps == null
      ? "—"
      : formatAprBps(atf.summary.weightedAprBps);
  const period = formatPeriod(atf.range.from, atf.range.to);
  const animationKey = `${atf.range.from}-${atf.range.to}`;
  const showRemaining = compose?.showRemaining ?? true;
  const showObligation = compose?.showObligation ?? true;
  const showNextPayment = compose?.showNextPayment ?? true;
  const showApr = compose?.showApr ?? true;
  const nextDueLabel = atf.summary.nextDueDate
    ? formatDate(atf.summary.nextDueDate, { omitYearIfCurrent: true })
    : "—";
  const aprHelp = (
    <AboutDisclosure compact label="About weighted APR">
      Remaining-balance-weighted average of each active loan&apos;s APR.
    </AboutDisclosure>
  );

  return (
    <div
      className={cn(
        variant === "grid"
          ? "col-span-2 grid gap-3 md:col-span-6 lg:col-span-12"
          : "grid gap-3",
        "fx-fade-in",
      )}
    >
      {showPeriodCaption ? (
        <p className="text-sm text-muted">
          {period ? <>Metrics for {period}</> : <>Metrics for the default range</>}
        </p>
      ) : null}
      {showActiveLoansCaption ? (
        <p className="text-sm text-muted">
          Active loans
          {atf.summary.loanCount > 0 ? ` · ${atf.summary.loanCount} on file` : null}
        </p>
      ) : null}
      <div
        className={STATEMENT_SUMMARY_FRAME}
        aria-label="Summary metrics"
      >
        {showRemaining ? (
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted">Remaining</p>
            <p
              title={formatMinor(atf.summary.remainingMinor, currency)}
              className={STATEMENT_SUMMARY_AMOUNT}
            >
              <AnimatedNumber
                value={atf.summary.remainingMinor}
                format={(n) => formatCompactMinor(Math.round(n), currency)}
                animationKey={animationKey}
              />
            </p>
          </div>
        ) : null}
        {overdueCount != null ? (
          <div className={STATEMENT_SUMMARY_STACK}>
            <MoneyStatementMetric
              label="Overdue"
              value={
                <AnimatedNumber
                  value={overdueCount}
                  format={(n) => String(Math.round(n))}
                  animationKey={animationKey}
                />
              }
            />
            {showApr ? (
              <div className="flex items-center gap-1">
                <MoneyStatementMetric label="Weighted APR" value={aprLabel} />
                {aprHelp}
              </div>
            ) : null}
            {showNextPayment ? <MoneyStatementMetric label="Next due" value={nextDueLabel} /> : null}
          </div>
        ) : (
          <div className={STATEMENT_SUMMARY_SECONDARY}>
            {showObligation ? (
              <div className="min-w-0">
                <p className="text-sm font-medium text-muted">Monthly obligation</p>
                <p
                  title={formatMinor(atf.summary.monthlyObligationMinor, currency)}
                  className="mt-1 text-base break-words font-medium"
                >
                  <AnimatedNumber
                    value={atf.summary.monthlyObligationMinor}
                    format={(n) => formatCompactMinor(Math.round(n), currency)}
                    animationKey={animationKey}
                  />
                </p>
              </div>
            ) : null}
            {showApr ? (
              <div className="min-w-0">
                <p className="flex items-center gap-1 text-sm font-medium text-muted">
                  Weighted APR
                  {aprHelp}
                </p>
                <p className="mt-1 text-base break-words font-medium">{aprLabel}</p>
              </div>
            ) : null}
            {showNextPayment ? (
              <div className="min-w-0">
                <p className="text-sm font-medium text-muted">Next due</p>
                <p className="mt-1 text-base break-words font-medium">{nextDueLabel}</p>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
