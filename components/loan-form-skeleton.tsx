import { FINANCE_ENTRY_LAYOUT, FINANCE_ENTRY_MORE_PANEL, FINANCE_ENTRY_PICKERS, FINANCE_ENTRY_PICKER_ROW, FinanceEntryAmountSkeleton } from "@/components/finance-entry-layout";
import { FINANCE_FORM_LAYOUT } from "@/components/finance-page-layout";
import { MoneyFilterPickerSkeleton, MoneyQuickPickGroupSkeleton } from "@/components/money-dashboard-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";

function FieldSkeleton({ className = "h-12" }: { className?: string }) {
  return (
    <div className="grid gap-2">
      <Skeleton className="h-4 w-28 max-w-full rounded-[var(--radius-sm)]" />
      <Skeleton className={`w-full rounded-[var(--radius-md)] ${className}`} />
    </div>
  );
}

export function LoanFormSkeleton({ edit = false }: { edit?: boolean }) {
  return (
    <div className={`${SHELL_FULL_SPAN} ${edit ? FINANCE_FORM_LAYOUT : FINANCE_ENTRY_LAYOUT}`} role="status" aria-label="Loading loan form">
      {edit ? <Skeleton className="h-10 w-full max-w-xl rounded-[var(--radius-sm)]" /> : null}
      {edit ? <FieldSkeleton className="h-16" /> : <FinanceEntryAmountSkeleton />}
      <FieldSkeleton />
      <div className="grid min-w-0 gap-4">
        <div className={edit ? FINANCE_ENTRY_PICKER_ROW : FINANCE_ENTRY_PICKERS}>
          <MoneyFilterPickerSkeleton width="w-32" />
          <MoneyFilterPickerSkeleton width="w-40" />
          <MoneyFilterPickerSkeleton width="w-20" />
          <MoneyFilterPickerSkeleton width="w-28" />
          <MoneyFilterPickerSkeleton width="w-16" />
        </div>
          {edit ? (
            <div className={FINANCE_ENTRY_MORE_PANEL}>
              {["Pay from account", "Category"].map((label) => (
                <div key={label} className="grid gap-2">
                  <Skeleton className="h-5 w-28 rounded-[var(--radius-sm)]" />
                  <MoneyQuickPickGroupSkeleton widths={["w-24", "w-20"]} />
                </div>
              ))}
              <FieldSkeleton />
              <FieldSkeleton />
              <FieldSkeleton />
              <Skeleton className="h-16 w-full rounded-[var(--radius-sm)]" />
            </div>
          ) : null}
      </div>
      <Skeleton className="h-5 w-72 max-w-full rounded-[var(--radius-sm)]" />
      <Skeleton className="h-11 w-full rounded-[var(--radius-md)]" />
    </div>
  );
}
