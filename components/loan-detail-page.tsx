"use client";

import { queryErrorMessage } from "@/lib/user-facing-error";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useSetAppHeader } from "@/components/app-header-override";
import {
  LOAN_DETAIL_PAYMENT_COPY,
  LOAN_DETAIL_PAYMENT_ROW,
  LOAN_DETAIL_PAYOFF_CHART,
  LOAN_DETAIL_PAYOFF_SECTION,
  LOAN_DETAIL_SECTION_HEADING,
  LoanDetailLayout,
} from "@/components/loan-detail-layout";
import { LoanDetailOptionsMenu } from "@/components/loan-detail-options-menu";
import { LoanPayActions } from "@/components/loan-pay-actions";
import { ChartLegendList } from "@/components/charts/chart-legend-list";
import {
  loanProgressSeriesColors,
  type LoanProgressSeriesKey,
} from "@/components/charts/loan-progress-colors";
import { useTheme } from "@/components/theme-provider";
import { LoanDetailStats } from "@/components/loan-detail-stats";
import { LoanInstallmentsTable } from "@/components/loan-installments-table";
import { LoanDetailChartAreaSkeleton, LoanDetailPageSkeleton } from "@/components/loan-detail-skeleton";
import {
  LoansWorkspaceProvider,
  useLoansWorkspace,
} from "@/components/loans-workspace-provider";
import { Alert } from "@/components/ui/alert";
import { buttonClassName } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMinor, formatCompactMinor } from "@/lib/format-money";
import { useFormatDate } from "@/lib/format-date";
import { toggleSetKey } from "@/lib/chart-legend-toggle";
import { MoneyStatusEmphasis, MoneyStatusStrip } from "@/lib/money-status-strip";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { loanDetailQueryOptions, type LoanDetail } from "@/lib/loans-query-options";
import { cn } from "@/lib/cn";
import { LoansChartDrilldownModal } from "@/components/loans-chart-drilldown-modal";
import {
  loansDrilldownForProgressPoint,
  type LoansChartDrilldownPayload,
} from "@/lib/loans-chart-drilldown";

const AnalyticsChartContainer = dynamic(
  () =>
    import("@/components/analytics-chart-card-shared").then((m) => ({
      default: m.AnalyticsChartContainer,
    })),
  { ssr: false, loading: () => <LoanDetailChartAreaSkeleton /> },
);

const LoanProgressChart = dynamic(
  () =>
    import("@/components/charts/loan-progress-chart").then((m) => ({
      default: m.LoanProgressChart,
    })),
  {
    ssr: false,
    loading: () => (
      <Skeleton className="h-full min-h-0 w-full rounded-[var(--radius-sm)]" />
    ),
  },
);

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function daysUntilDue(dueDate: string, today: string): number {
  const due = new Date(`${dueDate}T12:00:00`);
  const cur = new Date(`${today}T12:00:00`);
  return Math.round((due.getTime() - cur.getTime()) / (24 * 60 * 60 * 1000));
}

function LoanDetailHeaderSync({ loanName }: { loanName: string }) {
  useSetAppHeader({
    title: loanName,
    meta: null,
    breadcrumbs: [
      { label: "Loans", href: "/loans" },
      { label: loanName },
    ],
    cta: null,
  });
  return null;
}

export function LoanDetailPage({ loanId }: { loanId: string }) {
  return (
    <LoansWorkspaceProvider>
      <LoanDetailInner loanId={loanId} />
    </LoansWorkspaceProvider>
  );
}

function LoanPayoffProgress({ loan }: { loan: LoanDetail }) {
  const { resolved, style } = useTheme();
  const [hiddenSeries, setHiddenSeries] = useState(
    () => new Set<LoanProgressSeriesKey>(),
  );
  const [chartDrilldown, setChartDrilldown] =
    useState<LoansChartDrilldownPayload | null>(null);
  const colors = loanProgressSeriesColors(resolved, style);
  const lastPoint = loan.chart[loan.chart.length - 1];

  const legendItems = useMemo(
    () =>
      (
        [
          { key: "actual" as const, label: "Paid" },
          { key: "scheduled" as const, label: "Scheduled" },
          { key: "projected" as const, label: "Projected" },
        ] as const
      ).map(({ key, label }) => ({
        key,
        label,
        color: colors[key],
        valueText: formatCompactMinor(
          lastPoint
            ? key === "actual"
              ? lastPoint.actualCumulativeMinor
              : key === "scheduled"
                ? lastPoint.scheduledCumulativeMinor
                : lastPoint.projectedCumulativeMinor
            : 0,
          loan.currency,
        ),
      })),
    [colors, lastPoint, loan.currency],
  );

  return (
    <>
      <section
        className={LOAN_DETAIL_PAYOFF_SECTION}
        aria-labelledby="loan-payoff-heading"
      >
        <h2 id="loan-payoff-heading" className={LOAN_DETAIL_SECTION_HEADING}>
          Payoff progress
        </h2>
        <p className="mb-3 text-sm text-muted">
          Solid: principal paid to date. Dashed: scheduled. Dotted: projected.
        </p>
        <div className={LOAN_DETAIL_PAYOFF_CHART}>
          <AnalyticsChartContainer
            legendLayout="compact"
            legend={
              loan.chart.length > 0 ? (
                <ChartLegendList
                  items={legendItems}
                  hiddenKeys={hiddenSeries}
                  onToggle={(key) =>
                    setHiddenSeries((s) =>
                      toggleSetKey(s, key as LoanProgressSeriesKey),
                    )
                  }
                  showValues={false}
                />
              ) : undefined
            }
          >
            <LoanProgressChart
              data={loan.chart}
              formatY={(minor) => formatCompactMinor(minor, loan.currency)}
              hiddenSeries={hiddenSeries}
              onItemClick={(item) => {
                setChartDrilldown(
                  loansDrilldownForProgressPoint({
                    loanId: loan.id,
                    label: item.label,
                  }),
                );
              }}
            />
          </AnalyticsChartContainer>
        </div>
      </section>
      <LoansChartDrilldownModal
        open={Boolean(chartDrilldown)}
        onClose={() => setChartDrilldown(null)}
        drill={chartDrilldown}
      />
    </>
  );
}

function LoanDetailInner({ loanId }: { loanId: string }) {
  const { workspaceReady } = useLoansWorkspace();
  const { formatDate } = useFormatDate();
  const detailQuery = useQuery({
    ...loanDetailQueryOptions(loanId),
    enabled: workspaceReady,
  });
  const loan = detailQuery.data;

  if (detailQuery.isLoading || !workspaceReady) {
    return <LoanDetailPageSkeleton />;
  }

  if (detailQuery.isError || !loan) {
    return (
      <div className={SHELL_FULL_SPAN}>
        <Alert
          variant="error"
          title="Couldn’t load loan"
          description={
            queryErrorMessage(detailQuery.error) ?? "Loan not found"
          }
        />
        <Link
          href="/loans"
          className={buttonClassName({
            variant: "secondary",
            size: "md",
            className: "mt-4",
          })}
        >
          Back to loans
        </Link>
      </div>
    );
  }

  const today = todayIso();
  const nextPending =
    loan.nextScheduleInstallmentId &&
    loan.nextDueDate &&
    loan.nextInstallmentNumber != null &&
    loan.nextPaymentMinor != null
      ? {
          scheduleInstallmentId: loan.nextScheduleInstallmentId,
          dueDate: loan.nextDueDate,
          installmentNumber: loan.nextInstallmentNumber,
          paymentMinor: loan.nextPaymentMinor,
        }
      : null;
  const dueDays = nextPending ? daysUntilDue(nextPending.dueDate, today) : null;
  const nextOverdue = dueDays != null && dueDays < 0;
  const nextDueSoon = dueDays != null && dueDays >= 0 && dueDays <= 7;
  const paymentSection = nextPending ? (
    <section className={LOAN_DETAIL_PAYMENT_ROW} aria-label="Next installment">
      <MoneyStatusStrip className={LOAN_DETAIL_PAYMENT_COPY}>
        <MoneyStatusEmphasis
          className={cn(
            nextOverdue && "text-destructive",
            nextDueSoon && "text-[var(--alert-warning-title)]",
          )}
        >
          {nextOverdue ? "Overdue payment" : nextDueSoon ? "Payment due soon" : "Next payment"}
        </MoneyStatusEmphasis>
        {" · Installment #"}{nextPending.installmentNumber}{" · Due "}
        <time dateTime={nextPending.dueDate}>
          {formatDate(nextPending.dueDate, { omitYearIfCurrent: true })}
        </time>
        {" · "}
        <MoneyStatusEmphasis>
          <span title={formatMinor(nextPending.paymentMinor, loan.currency)}>
            {formatCompactMinor(nextPending.paymentMinor, loan.currency)}
          </span>
        </MoneyStatusEmphasis>
      </MoneyStatusStrip>
      <LoanPayActions
        scheduleInstallmentId={nextPending.scheduleInstallmentId}
        loanName={loan.name}
        installmentNumber={nextPending.installmentNumber}
        paymentMinor={nextPending.paymentMinor}
        currency={loan.currency}
        moneyAccountId={loan.moneyAccountId}
        moneyCategoryId={loan.moneyCategoryId}
      />
    </section>
  ) : loan.status === "paid_off" ? (
    <section className={LOAN_DETAIL_PAYMENT_ROW} aria-label="Loan completion">
      <MoneyStatusStrip>
        <MoneyStatusEmphasis className="text-accent">Loan paid off</MoneyStatusEmphasis>
        {" · No further payments are due."}
      </MoneyStatusStrip>
    </section>
  ) : null;

  return (
    <>
      <LoanDetailHeaderSync loanName={loan.name} />
      <LoanDetailOptionsMenu
        loanId={loan.id}
        loanName={loan.name}
        status={loan.status}
      />

      <LoanDetailLayout
        summary={<LoanDetailStats loan={loan} />}
        payment={paymentSection}
        payoff={<LoanPayoffProgress loan={loan} />}
        schedule={
          <LoanInstallmentsTable
            loan={loan}
            nextPendingId={nextPending?.scheduleInstallmentId ?? null}
          />
        }
      />
    </>
  );
}
