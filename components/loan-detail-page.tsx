"use client";

import { queryErrorMessage } from "@/lib/user-facing-error";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  CHART_CARD_HEIGHT_TALL,
  CHART_CARD_LAYOUT,
} from "@/components/analytics-chart-layout";
import { useSetAppHeader } from "@/components/app-header-override";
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
import { LoanDetailPageSkeleton } from "@/components/loan-detail-skeleton";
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
  { ssr: false },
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

const LOAN_DETAIL_GRID_CLASS = cn(
  SHELL_FULL_SPAN,
  "grid w-full grid-cols-2 gap-2 md:grid-cols-6 md:gap-3 lg:grid-cols-12 lg:gap-3",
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

const LOAN_DETAIL_META =
  "Track payoff, record payments, and review your schedule.";

function LoanDetailHeaderSync({
  loanName,
}: {
  loanName: string;
}) {
  useSetAppHeader({
    title: loanName,
    meta: LOAN_DETAIL_META,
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

function LoanPayoffProgressCard({ loan }: { loan: LoanDetail }) {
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
        className={`col-span-2 w-full min-w-0 rounded-[var(--radius-md)] border border-border bg-surface p-4 md:col-span-6 lg:col-span-12 ${CHART_CARD_LAYOUT} ${CHART_CARD_HEIGHT_TALL}`}
      >
        <h2 className="mb-2 font-display text-lg font-medium">Payoff progress</h2>
        <p className="mb-2 text-sm text-muted">
          Solid: principal paid to date. Dashed: scheduled. Dotted: projected.
        </p>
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
  const isUrgentPayment = nextOverdue || nextDueSoon;

  const paymentCard = nextPending ? (
    <section
      className={cn(
        "col-span-2 w-full min-w-0 rounded-[var(--radius-md)] border border-border bg-surface p-4 md:col-span-6 lg:col-span-12",
        nextOverdue && "border-[var(--alert-warning-border)]",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-medium">
            {nextOverdue
              ? "Overdue payment"
              : nextDueSoon
                ? "Payment due soon"
                : "Next payment"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Installment #{nextPending.installmentNumber} · due{" "}
            {formatDate(nextPending.dueDate, { omitYearIfCurrent: true })}
          </p>
        </div>
        <p className="font-display text-2xl font-semibold tabular-nums">
          {formatMinor(nextPending.paymentMinor, loan.currency)}
        </p>
      </div>
      {nextOverdue ? (
        <Alert
          variant="warning"
          title="This installment is past due"
          description="Record the payment to keep your schedule on track."
          className="mt-4"
        />
      ) : null}
      <div className="mt-4">
        <LoanPayActions
          scheduleInstallmentId={nextPending.scheduleInstallmentId}
          loanName={loan.name}
          installmentNumber={nextPending.installmentNumber}
          paymentMinor={nextPending.paymentMinor}
          currency={loan.currency}
          moneyAccountId={loan.moneyAccountId}
          moneyCategoryId={loan.moneyCategoryId}
        />
      </div>
    </section>
  ) : loan.status === "paid_off" ? (
    <section className="col-span-2 w-full min-w-0 rounded-[var(--radius-md)] border border-border bg-surface p-4 md:col-span-6 lg:col-span-12">
      <h2 className="font-display text-lg font-medium text-accent">
        Loan paid off
      </h2>
      <p className="mt-1 text-sm text-muted">
        All installments are complete. No further payments are due.
      </p>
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

      <div className={LOAN_DETAIL_GRID_CLASS}>
        {isUrgentPayment ? paymentCard : null}
        <LoanDetailStats loan={loan} />
        {!isUrgentPayment ? paymentCard : null}

        <LoanPayoffProgressCard loan={loan} />

        <LoanInstallmentsTable
          loan={loan}
          nextPendingId={nextPending?.scheduleInstallmentId ?? null}
        />
      </div>
    </>
  );
}
