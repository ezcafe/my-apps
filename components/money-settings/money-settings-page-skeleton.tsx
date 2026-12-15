import { TabListSkeleton } from "@/components/ui/tab-list-skeleton";
import { MONEY_RECORD_HEADER } from "@/lib/money-record-styles";
import type { ReactNode } from "react";
import { MoneyQuickPickGroupSkeleton } from "@/components/money-dashboard-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { MONEY_CONTENT_PAGE } from "@/lib/money-content-layout";
import { moneyCompactChipHeightCls } from "@/lib/money-quick-pick-chip-cls";
import { cn } from "@/lib/cn";

function SettingsLoadingPage({ children }: { children: ReactNode }) {
  return (
    <div className={MONEY_CONTENT_PAGE} aria-busy="true" aria-label="Loading Money settings">
      <div aria-hidden className="space-y-4">{children}</div>
    </div>
  );
}

function Section({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-4">
      <div className={MONEY_RECORD_HEADER}>
        <Skeleton className="h-5 w-36 rounded-[var(--radius-sm)]" />
        <Skeleton className="mt-1 h-[1lh] w-full max-w-lg text-sm leading-relaxed rounded-[var(--radius-sm)]" />
      </div>
      <div className="pt-1">{children}</div>
    </div>
  );
}

function TransferActions() {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      <Skeleton className={cn(moneyCompactChipHeightCls, "w-24 rounded-[var(--radius-sm)]")} />
      <Skeleton className={cn(moneyCompactChipHeightCls, "w-14 rounded-[var(--radius-sm)]")} />
    </div>
  );
}

function FormField({ hint = false, chipWidths, wideLabel = false }: { hint?: boolean; chipWidths?: string[]; wideLabel?: boolean }) {
  return (
    <div className="grid gap-2">
      <Skeleton className={cn("h-5 rounded-[var(--radius-sm)]", wideLabel ? "w-32" : "w-24")} />
      {chipWidths
        ? <MoneyQuickPickGroupSkeleton compact widths={chipWidths} />
        : <Skeleton className="h-[3.125rem] w-full rounded-[var(--radius-md)]" />}
      {hint ? <Skeleton className="h-5 w-36 rounded-[var(--radius-sm)]" /> : null}
    </div>
  );
}

function Submit() {
  return <Skeleton className="h-[3.125rem] w-28 self-start rounded-[var(--radius-md)]" />;
}

export function MoneyAccountsSkeleton() {
  return (
    <SettingsLoadingPage>
      <Section>
        <TransferActions />
        <div className="flex max-w-xl flex-col gap-3">
          <FormField />
          <FormField chipWidths={["w-24", "w-24", "w-24", "w-24", "w-24"]} />
          <FormField hint wideLabel />
          <Submit />
        </div>
      </Section>
    </SettingsLoadingPage>
  );
}

export function MoneyNamedEntitySkeleton() {
  return (
    <SettingsLoadingPage>
      <Section>
        <TransferActions />
        <div className="flex max-w-xl flex-col gap-3">
          <FormField />
          <Submit />
        </div>
      </Section>
    </SettingsLoadingPage>
  );
}

export function MoneyCategoriesSkeleton() {
  return (
    <SettingsLoadingPage>
      <Section>
        <TransferActions />
        <TabListSkeleton labels={["Expense", "Income"]} className="mt-1" />
        <div className="mt-6">
          <Skeleton className="h-5 w-full max-w-md rounded-[var(--radius-sm)]" />
          <div className="mt-4 flex max-w-xl flex-col gap-3">
            <FormField />
            <div className="grid gap-1.5">
              <Skeleton className="h-5 w-32 rounded-[var(--radius-sm)]" />
              <MoneyQuickPickGroupSkeleton compact widths={["w-36", "w-24", "w-24"]} />
            </div>
            <Submit />
          </div>
        </div>
      </Section>
    </SettingsLoadingPage>
  );
}

function SavedSettingsRowsSkeleton({ actionWidth }: { actionWidth: string }) {
  return (
    <Section>
      <Skeleton className="h-5 w-36 rounded-[var(--radius-sm)]" />
      <div className="mt-3 rounded-[var(--radius-md)] border border-border bg-surface px-4 py-3">
        <Skeleton className="h-5 w-32 rounded-[var(--radius-sm)]" />
      </div>
      <Skeleton className={`mt-4 h-[3.125rem] ${actionWidth} rounded-[var(--radius-md)]`} />
    </Section>
  );
}

export function MoneyBudgetsSkeleton() {
  return (
    <SettingsLoadingPage>
      <SavedSettingsRowsSkeleton actionWidth="w-28" />
    </SettingsLoadingPage>
  );
}

export function MoneyRulesSkeleton() {
  return (
    <SettingsLoadingPage>
      <SavedSettingsRowsSkeleton actionWidth="w-36" />
      <SavedSettingsRowsSkeleton actionWidth="w-36" />
    </SettingsLoadingPage>
  );
}

export function MoneyRecurrenceSkeleton() {
  return (
    <SettingsLoadingPage>
      <Section>
        <div className="border-t border-border py-4">
          <Skeleton className="h-6 w-52 max-w-full rounded-[var(--radius-sm)]" />
          <div className="mt-2 space-y-1 pl-5">
            <Skeleton className="h-6 w-60 max-w-full rounded-[var(--radius-sm)]" />
            <Skeleton className="h-6 w-48 max-w-full rounded-[var(--radius-sm)]" />
            <Skeleton className="h-6 w-64 max-w-full rounded-[var(--radius-sm)]" />
          </div>
          <Skeleton className="mt-4 h-[3.125rem] w-24 rounded-[var(--radius-md)]" />
        </div>
      </Section>
    </SettingsLoadingPage>
  );
}
