"use client";

import { AnimatedNumber } from "@/components/ui/animated-number";
import {
  STATEMENT_SUMMARY_AMOUNT,
  STATEMENT_SUMMARY_FRAME,
  STATEMENT_SUMMARY_STACK,
} from "@/components/feature-statement-summary";
import { MoneyStatementMetric } from "@/components/money-statement";
import { formatMinor, formatCompactMinor } from "@/lib/format-money";
import { useFormatDate } from "@/lib/format-date";
import type { LoanDetail } from "@/lib/loans-query-options";

function formatApr(annualRateBps: number): string {
  return `${(annualRateBps / 100).toFixed(2)}%`;
}

function scheduleHint(monthsAheadBehind: number) {
  if (monthsAheadBehind === 0) {
    return { text: "On schedule", className: "text-muted" };
  }
  const months = Math.abs(monthsAheadBehind);
  return {
    text: `${months} month${months === 1 ? "" : "s"} ${monthsAheadBehind > 0 ? "ahead" : "behind"}`,
    className: monthsAheadBehind > 0 ? "text-accent" : "text-destructive",
  };
}

function rateScheduleLabel(loan: LoanDetail): string {
  if (
    loan.initialRateMonths != null &&
    loan.rateAfterInitialBps != null &&
    loan.initialRateMonths < loan.termMonths
  ) {
    return `${loan.termMonths}-month term · ${loan.initialRateMonths} months at ${formatApr(loan.annualRateBps)}, then ${formatApr(loan.rateAfterInitialBps)}`;
  }
  return `${loan.termMonths}-month term at ${formatApr(loan.annualRateBps)} APR`;
}

export function LoanDetailStats({ loan }: { loan: LoanDetail }) {
  const { formatDate } = useFormatDate();
  const schedule = scheduleHint(loan.summary.monthsAheadBehind);
  const paidOff = loan.status === "paid_off";
  const contextParts = [
    rateScheduleLabel(loan),
    `Started ${formatDate(loan.startDate, { omitYearIfCurrent: true })}`,
    loan.summary.projectedPayoffDate && !paidOff
      ? `Projected payoff ${formatDate(loan.summary.projectedPayoffDate, { omitYearIfCurrent: true })}`
      : null,
  ].filter(Boolean);

  return (
    <section className={STATEMENT_SUMMARY_FRAME} aria-label="Loan summary">
      <div className="min-w-0">
        <p className="text-sm font-medium text-muted">Remaining balance</p>
        <p
          title={formatMinor(loan.summary.remainingMinor, loan.currency)}
          className={STATEMENT_SUMMARY_AMOUNT}
        >
          <AnimatedNumber
            value={loan.summary.remainingMinor}
            format={(n) => formatCompactMinor(Math.round(n), loan.currency)}
            animationKey={loan.id}
          />
        </p>
      </div>
      <div className={STATEMENT_SUMMARY_STACK}>
        <MoneyStatementMetric
          label="Monthly payment"
          value={
            <>
              <span title={formatMinor(loan.paymentMinor, loan.currency)}>
                <AnimatedNumber
                  value={loan.paymentMinor}
                  format={(n) => formatCompactMinor(Math.round(n), loan.currency)}
                  animationKey={loan.id}
                />
              </span>
              <span className="text-muted"> · Due on day {loan.dueDayOfMonth}</span>
            </>
          }
        />
        <MoneyStatementMetric
          label="Total paid"
          value={
            <>
              <span title={formatMinor(loan.summary.totalPaidMinor, loan.currency)}>
                <AnimatedNumber
                  value={loan.summary.totalPaidMinor}
                  format={(n) => formatCompactMinor(Math.round(n), loan.currency)}
                  animationKey={loan.id}
                />
              </span>
              <span className="text-muted">
                {" · "}{loan.paidInstallmentCount} of {loan.installmentCount} installments
                {loan.overdueInstallmentCount > 0 ? ` · ${loan.overdueInstallmentCount} overdue` : null}
              </span>
            </>
          }
        />
        <MoneyStatementMetric
          label="Progress"
          value={
            <>
              <span className={loan.summary.percentComplete >= 100 ? "text-accent" : undefined}>
                {loan.summary.percentComplete.toFixed(1)}%
              </span>
              {!paidOff ? <span className={schedule.className}> · {schedule.text}</span> : null}
            </>
          }
        />
      </div>
      <p className="text-sm text-muted">{contextParts.join(" · ")}</p>
    </section>
  );
}
