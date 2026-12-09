import type { ReactNode } from "react";
import { MoneyPickerCheck } from "@/components/money-filter-chrome";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  type TableAlign,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { moneyCompactChipCls } from "@/lib/money-quick-pick-chip-cls";
import { cn } from "@/lib/cn";
import { MONEY_STATEMENT_DIVIDER, MONEY_STATEMENT_LIST } from "@/lib/money-statement";

const filterOptions = [
  ["all", "All"],
  ["overdue", "Overdue"],
  ["due_soon", "Due soon"],
  ["active", "Active"],
  ["paid_off", "Paid off"],
] as const;

export type LoanFilter = (typeof filterOptions)[number][0];

export function LoansHomeFilters({
  selected,
  onSelect,
}: {
  selected?: LoanFilter;
  onSelect?: (filter: LoanFilter) => void;
}) {
  return (
    <div className="flex min-w-0 flex-wrap gap-1.5" role="group" aria-label="Filter loans">
      {filterOptions.map(([value, label]) => (
        onSelect ? (
          <button
            key={value}
            type="button"
            aria-pressed={selected === value}
            className={cn(moneyCompactChipCls(selected === value), "gap-2")}
            onClick={() => onSelect(value)}
          >
            <MoneyPickerCheck selected={selected === value} compact />
            {label}
          </button>
        ) : (
          <Skeleton
            key={value}
            className={cn(moneyCompactChipCls(false), "gap-2 border-transparent bg-transparent")}
          >
            <span className="size-3.5 shrink-0" />
            <span className="invisible">{label}</span>
          </Skeleton>
        )
      ))}
    </div>
  );
}

type LoanStatementColumn = { label: string; width?: string; align?: TableAlign };

const columns: LoanStatementColumn[] = [
  { label: "Loan name" },
  { label: "Next due", width: "w-20" },
  { label: "Progress", width: "w-20", align: "end" },
  { label: "Monthly", width: "w-36", align: "end" },
  { label: "Remaining", width: "w-48", align: "end" },
  { label: "Status", width: "w-20" },
];

const cellSpacing = "px-1.5! first:ps-0! last:pe-0!";

export function LoansHomeTableHeader({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pb-2">
      <h2 className="flex min-h-11 items-center text-xl font-medium tracking-tight">Your loans</h2>
      {children}
    </div>
  );
}

export function LoansHomeTable({ children }: { children: ReactNode }) {
  return <LoanStatementTable columns={columns} label="Your loans">{children}</LoanStatementTable>;
}

export function LoanStatementTable({
  children,
  columns,
  label,
  loading = false,
  tableMinWidthClass = "[&>table]:min-w-[45rem]",
}: {
  children: ReactNode;
  columns: readonly LoanStatementColumn[];
  label: string;
  loading?: boolean;
  tableMinWidthClass?: string;
}) {
  return (
    <Table
      role={loading ? undefined : "region"}
      aria-label={loading ? undefined : `${label} table`}
      tabIndex={loading ? undefined : 0}
      aria-hidden={loading || undefined}
      className={cn(
        MONEY_STATEMENT_LIST,
        "w-full min-w-0 border-x-0! border-b-0! focus-visible:outline focus-visible:outline-ring [&>table]:w-full [&>table]:table-fixed [&>table]:divide-y-0",
        tableMinWidthClass,
      )}
    >
      <TableCaption>{label}</TableCaption>
      <colgroup>
        {columns.map(({ label, width }) => <col key={label} className={width} />)}
      </colgroup>
      <TableHeader className="bg-transparent!">
        <TableRow className={cn(MONEY_STATEMENT_DIVIDER, "hover:bg-transparent!")}>
          {columns.map(({ label, align }) => (
            <TableHead key={label} align={align} className={cn(cellSpacing, "static! bg-transparent! text-sm text-muted")}>
              {label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody className="divide-y-0!">{children}</TableBody>
    </Table>
  );
}

export function LoansHomeTableRow({ cells }: { cells: [ReactNode, ReactNode, ReactNode, ReactNode, ReactNode, ReactNode] }) {
  return <LoanStatementTableRow columns={columns} cells={cells} />;
}

export function LoanStatementTableRow({
  columns,
  cells,
  current = false,
}: {
  columns: readonly LoanStatementColumn[];
  cells: readonly ReactNode[];
  current?: boolean;
}) {
  return (
    <TableRow aria-current={current ? "step" : undefined} className={cn(
      MONEY_STATEMENT_DIVIDER,
      "h-12 text-foreground hover:bg-transparent! hover:text-accent focus-within:text-accent",
    )}>
      {columns.map(({ label, align }, index) => (
        <TableCell key={label} align={align} className={cn(
          cellSpacing,
          "align-baseline! [overflow-wrap:anywhere]",
          align === "end" && "font-medium",
        )}>
          {cells[index]}
        </TableCell>
      ))}
    </TableRow>
  );
}
