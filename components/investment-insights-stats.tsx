"use client";

import { AnimatedNumber } from "@/components/ui/animated-number";
import { AboutDisclosure } from "@/components/ui/about-disclosure";
import { formatMinor, formatCompactMinor } from "@/lib/format-money";
import { useFormatDate } from "@/lib/format-date";
import {
  STATEMENT_SUMMARY_FRAME,
  STATEMENT_SUMMARY_AMOUNT,
  STATEMENT_SUMMARY_SECONDARY,
} from "@/components/feature-statement-summary";
import { cn } from "@/lib/cn";
import type { InvestmentInsightsAtf } from "@/lib/investment-query-options";

export function InvestmentInsightsStats({
  atf,
  currency,
  showPeriodCaption = true,
  variant = "grid",
}: {
  atf: Pick<InvestmentInsightsAtf, "range" | "summary">;
  currency: string;
  showPeriodCaption?: boolean;
  variant?: "grid" | "page";
}) {
  const { formatPeriod } = useFormatDate();
  const period = formatPeriod(atf.range.from, atf.range.to);
  const animationKey = `${atf.range.from}-${atf.range.to}`;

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
          {period ? <>Results for {period}</> : <>Results for the default range</>}
        </p>
      ) : null}
      <div
        className={STATEMENT_SUMMARY_FRAME}
        aria-label="Summary metrics"
      >
        <div className="min-w-0">
          <p className="flex items-center gap-1 text-sm font-medium text-muted">
            Results
            <AboutDisclosure compact label="About results">
              Cash net on investment accounts for this range (income minus
              expenses) — the same Net as the investments ledger.
            </AboutDisclosure>
          </p>
          <p
            title={formatMinor(atf.summary.resultsMinor, currency)}
            className={cn(STATEMENT_SUMMARY_AMOUNT, atf.summary.resultsMinor < 0 && "text-destructive")}
          >
            <AnimatedNumber
              value={atf.summary.resultsMinor}
              format={(n) => formatCompactMinor(Math.round(n), currency)}
              animationKey={animationKey}
            />
          </p>
        </div>
        <div className={STATEMENT_SUMMARY_SECONDARY}>
          <div className="min-w-0">
            <p className="flex items-center gap-1 text-sm font-medium text-muted">
              Open notional
              <AboutDisclosure compact label="About open notional">
                Absolute exposure of open lots: volume × contract size × price.
              </AboutDisclosure>
            </p>
            <p
              title={formatMinor(atf.summary.openNotionalMinor, currency)}
              className="mt-1 text-base break-words font-medium"
            >
              <AnimatedNumber
                value={atf.summary.openNotionalMinor}
                format={(n) => formatCompactMinor(Math.round(n), currency)}
                animationKey={animationKey}
              />
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted">Realized P&amp;L</p>
            <p
              title={formatMinor(atf.summary.realizedPnlMinor, currency)}
              className={cn("mt-1 text-base break-words font-medium", atf.summary.realizedPnlMinor < 0 && "text-destructive")}
            >
              <AnimatedNumber
                value={atf.summary.realizedPnlMinor}
                format={(n) => formatCompactMinor(Math.round(n), currency)}
                animationKey={animationKey}
              />
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted">
              Open lots
            </p>
            <p
              className="mt-1 text-base break-words font-medium"
            >
              <AnimatedNumber
                value={atf.summary.openLotsCount}
                format={(n) => String(Math.round(n))}
                animationKey={animationKey}
              />
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
