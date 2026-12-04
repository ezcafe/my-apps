"use client";

import { AnimatedNumber } from "@/components/ui/animated-number";
import { AboutDisclosure } from "@/components/ui/about-disclosure";
import { useTheme } from "@/components/theme-provider";
import { chartExpenseColor } from "@/components/charts/chart-income-expense-colors";
import { formatMinor, formatCompactMinor } from "@/lib/format-money";
import { useFormatDate } from "@/lib/format-date";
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
  const { resolved, style } = useTheme();
  const { formatDate, formatPeriod } = useFormatDate();
  const remainingColor = chartExpenseColor(resolved, style);
  const aprLabel =
    atf.summary.weightedAprBps == null
      ? "—"
      : formatAprBps(atf.summary.weightedAprBps);
  const period = formatPeriod(atf.range.from, atf.range.to);
  const animationKey = `${atf.range.from}-${atf.range.to}`;
  const overviewMode = overdueCount != null;
  const showRemaining = compose?.showRemaining ?? true;
  const showObligation = compose?.showObligation ?? true;
  const showNextPayment = compose?.showNextPayment ?? true;
  const showApr = compose?.showApr ?? true;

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
        className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] divide-y divide-border/70 overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface sm:divide-x sm:divide-y-0"
        aria-label="Summary metrics"
      >
        {showRemaining ? (
          <div className="min-w-0 px-4 py-3.5">
            <p className="text-sm font-medium text-muted">Remaining</p>
            <p
              title={formatMinor(atf.summary.remainingMinor, currency)}
              className="mt-1.5 font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl"
            >
              <AnimatedNumber
                value={atf.summary.remainingMinor}
                format={(n) => formatCompactMinor(Math.round(n), currency)}
                style={{ color: remainingColor }}
                animationKey={animationKey}
              />
            </p>
          </div>
        ) : null}
        {overviewMode ? (
          <div className="min-w-0 px-4 py-3.5">
            <p className="text-sm font-medium text-muted">Overdue</p>
            <p className="mt-1.5 font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
              <AnimatedNumber
                value={overdueCount}
                format={(n) => String(Math.round(n))}
                animationKey={animationKey}
              />
            </p>
          </div>
        ) : showObligation ? (
          <div className="min-w-0 px-4 py-3.5">
            <p className="text-sm font-medium text-muted">Monthly obligation</p>
            <p
              title={formatMinor(atf.summary.monthlyObligationMinor, currency)}
              className="mt-1.5 font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl"
            >
              <AnimatedNumber
                value={atf.summary.monthlyObligationMinor}
                format={(n) => formatCompactMinor(Math.round(n), currency)}
                style={{ color: remainingColor }}
                animationKey={animationKey}
              />
            </p>
          </div>
        ) : null}
        {showApr ? (
          <div className="min-w-0 px-4 py-3.5">
            <p className="flex items-center gap-1 text-sm font-medium text-muted">
              Weighted APR
              <AboutDisclosure compact label="About weighted APR">
                Remaining-balance-weighted average of each active loan&apos;s APR.
              </AboutDisclosure>
            </p>
            <p className="mt-1.5 font-display text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
              {aprLabel}
            </p>
          </div>
        ) : null}
        {showNextPayment ? (
          <div className="min-w-0 px-4 py-3.5">
            <p className="text-sm font-medium text-muted">Next due</p>
            <p className="mt-1.5 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              {atf.summary.nextDueDate
                ? formatDate(atf.summary.nextDueDate, { omitYearIfCurrent: true })
                : "—"}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
