import type { ReactNode } from "react";
import { CHART_CARD_HEIGHT_TALL, CHART_CARD_LAYOUT } from "@/components/analytics-chart-layout";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { cn } from "@/lib/cn";

export const LOAN_DETAIL_PAYMENT_ROW =
  "flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border pb-4";
export const LOAN_DETAIL_PAYMENT_COPY = "min-w-0 flex-[1_1_22rem] break-words";
export const LOAN_DETAIL_SCHEDULE_FILTERS = [
  { value: "all", label: "All" },
  { value: "upcoming", label: "Upcoming" },
  { value: "paid", label: "Paid" },
] as const;
export const LOAN_DETAIL_SCHEDULE_FILTER_GROUP = "flex min-w-0 flex-wrap gap-1.5";
export const LOAN_DETAIL_SCHEDULE_SECTION =
  "grid w-full min-w-0 grid-cols-[minmax(0,1fr)] border-t border-border pt-2";
export const LOAN_DETAIL_SECTION_HEADER =
  "flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pb-2";
export const LOAN_DETAIL_SECTION_HEADING =
  "flex min-h-11 items-center text-xl font-medium tracking-tight";
export const LOAN_DETAIL_SCHEDULE_COLUMNS = [
  { label: "#", width: "w-10" },
  { label: "Due date", width: "w-24" },
  { label: "Payment", align: "end" },
  { label: "Interest", align: "end" },
  { label: "Principal", align: "end" },
  { label: "Balance after", align: "end" },
  { label: "Status", width: "w-28" },
] as const;
export const LOAN_DETAIL_SCHEDULE_TABLE = {
  columns: LOAN_DETAIL_SCHEDULE_COLUMNS,
  label: "Installments",
  tableMinWidthClass: "[&>table]:min-w-[54rem]",
};
export const LOAN_DETAIL_PAYOFF_SECTION = "flex min-w-0 flex-col";
export const LOAN_DETAIL_PAYOFF_CHART = cn(CHART_CARD_LAYOUT, CHART_CARD_HEIGHT_TALL);

export function LoanDetailLayout({
  summary,
  payment,
  payoff,
  schedule,
  loading = false,
}: {
  summary: ReactNode;
  payment: ReactNode;
  payoff: ReactNode;
  schedule: ReactNode;
  loading?: boolean;
}) {
  return (
    <div
      className={cn(SHELL_FULL_SPAN, "space-y-6")}
      role={loading ? "status" : undefined}
      aria-busy={loading || undefined}
      aria-label={loading ? "Loading loan" : undefined}
    >
      {summary}
      {payment}
      {payoff}
      {schedule}
    </div>
  );
}
