"use client";

import { AnimatedNumber } from "@/components/ui/animated-number";
import {
  STATEMENT_SUMMARY_AMOUNT,
  STATEMENT_SUMMARY_FRAME,
  STATEMENT_SUMMARY_SECONDARY,
} from "@/components/feature-statement-summary";
import { formatMinor, formatCompactMinor } from "@/lib/format-money";
import { useFormatDate } from "@/lib/format-date";
import { cn } from "@/lib/cn";
import type { LoanDetail } from "@/lib/loans-query-options";

function formatApr(annualRateBps: number): string {
  return `${(annualRateBps / 100).toFixed(2)}%`;
}

function scheduleHint(monthsAheadBehind: number): {
  text: string;
  tone: "neutral" | "positive" | "negative";
} {
  if (monthsAheadBehind === 0) {
    return { text: "Payments match the original schedule", tone: "neutral" };
  }
  if (monthsAheadBehind > 0) {
    return {
      text: `${monthsAheadBehind} month${monthsAheadBehind === 1 ? "" : "s"} ahead of schedule`,
      tone: "positive",
    };
  }
  const behind = Math.abs(monthsAheadBehind);
  return {
    text: `${behind} month${behind === 1 ? "" : "s"} behind schedule`,
    tone: "negative",
  };
}

function toneClass(tone: "neutral" | "positive" | "negative"): string {
  if (tone === "positive") return "text-accent";
  if (tone === "negative") return "text-destructive";
  return "text-muted";
}

function rateScheduleLabel(loan: LoanDetail): string {
  if (
    loan.initialRateMonths != null &&
    loan.rateAfterInitialBps != null &&
    loan.initialRateMonths < loan.termMonths
  ) {
    return `${loan.initialRateMonths} months at ${formatApr(loan.annualRateBps)}, then ${formatApr(loan.rateAfterInitialBps)}`;
  }
  return `${loan.termMonths}-month term at ${formatApr(loan.annualRateBps)} APR`;
}

export function LoanDetailStats({ loan }: { loan: LoanDetail }) {
  const { formatDate } = useFormatDate();
  const schedule = scheduleHint(loan.summary.monthsAheadBehind);
  const paidCount = loan.paidInstallmentCount;
  const animationKey = loan.id;

  const contextParts = [
    rateScheduleLabel(loan),
    `Started ${formatDate(loan.startDate, { omitYearIfCurrent: true })}`,
    loan.status === "paid_off" ? "Paid off" : null,
  ].filter(Boolean);

  return (
    <div className="col-span-2 grid gap-3 md:col-span-6 lg:col-span-12 fx-fade-in">
      <p className="text-sm text-muted">
        {contextParts.join(" · ")}
        {loan.summary.projectedPayoffDate && loan.status !== "paid_off" ? (
          <>
            {" · "}
            Projected payoff{" "}
            {formatDate(loan.summary.projectedPayoffDate, {
              omitYearIfCurrent: true,
            })}
          </>
        ) : null}
      </p>
      <section
        className={STATEMENT_SUMMARY_FRAME}
        aria-label="Loan summary"
      >
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted">Remaining balance</p>
          <p
            title={formatMinor(loan.summary.remainingMinor, loan.currency)}
            className={STATEMENT_SUMMARY_AMOUNT}
          >
            <AnimatedNumber
              value={loan.summary.remainingMinor}
              format={(n) => formatMinor(Math.round(n), loan.currency)}
              animationKey={animationKey}
            />
          </p>
          <p className="mt-1 text-sm text-muted">
            {loan.status === "paid_off"
              ? "Loan is fully paid"
              : "Principal still owed"}
          </p>
        </div>

        <div className={STATEMENT_SUMMARY_SECONDARY}>
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted">Monthly payment</p>
            <p
              title={formatMinor(loan.paymentMinor, loan.currency)}
              className="mt-1 break-words text-base font-medium"
            >
              <AnimatedNumber
                value={loan.paymentMinor}
                format={(n) => formatCompactMinor(Math.round(n), loan.currency)}
                animationKey={animationKey}
              />
            </p>
            <p className="mt-1 text-sm text-muted">
              Due on day {loan.dueDayOfMonth} each month
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-sm font-medium text-muted">Total paid</p>
            <p
              title={formatMinor(loan.summary.totalPaidMinor, loan.currency)}
              className="mt-1 break-words text-base font-medium"
            >
              <AnimatedNumber
                value={loan.summary.totalPaidMinor}
                format={(n) => formatCompactMinor(Math.round(n), loan.currency)}
                animationKey={animationKey}
              />
            </p>
            <p className="mt-1 text-sm text-muted">
              {paidCount} of {loan.installmentCount} installments paid
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-sm font-medium text-muted">Progress</p>
            <p
              className={cn(
                "mt-1 break-words text-base font-medium",
                loan.summary.percentComplete >= 100
                  ? "text-accent"
                  : undefined,
              )}
            >
              {loan.summary.percentComplete.toFixed(1)}%
            </p>
            <p className={cn("mt-1 text-sm font-medium", toneClass(schedule.tone))}>
              {schedule.text}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
