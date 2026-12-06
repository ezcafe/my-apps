import { MONEY_RECORD_HEADER } from "@/lib/money-record-styles";
import type { ReactNode } from "react";
import { MoneyQuickPickGroupSkeleton } from "@/components/money-dashboard-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { MONEY_CONTENT_PAGE } from "@/lib/money-content-layout";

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
      <div className={`${MONEY_RECORD_HEADER} rounded-t-[var(--radius-sm)]`}>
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
      <Skeleton className="h-[2.375rem] w-32 rounded-[var(--radius-sm)]" />
      <Skeleton className="h-[2.375rem] w-16 rounded-[var(--radius-sm)]" />
    </div>
  );
}

function FormField({ hint = false, chipWidths }: { hint?: boolean; chipWidths?: string[] }) {
  return (
    <div className="grid gap-2">
      <Skeleton className="h-5 w-24 rounded-[var(--radius-sm)]" />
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
          <FormField hint />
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
        <div className="mt-1 flex h-[2.375rem] flex-wrap items-center gap-1 border-b border-border px-3">
          <Skeleton className="h-5 w-16 rounded-[var(--radius-sm)]" />
          <Skeleton className="h-5 w-16 rounded-[var(--radius-sm)]" />
        </div>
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

export function MoneyBudgetsSkeleton() {
  return (
    <SettingsLoadingPage>
      <Section>
        <div className="flex max-w-xl flex-col gap-3">
          <FormField chipWidths={["w-24", "w-24", "w-24", "w-24"]} />
          <FormField />
          <Submit />
        </div>
        <div className="mt-8 border-t border-border pt-8">
          <Skeleton className="h-5 w-28 rounded-[var(--radius-sm)]" />
          <div className="mt-3 rounded-[var(--radius-md)] border border-border bg-surface" />
        </div>
      </Section>
    </SettingsLoadingPage>
  );
}

function RuleMatchSkeleton() {
  return (
    <div className="grid gap-1.5">
      <Skeleton className="h-5 w-24 rounded-[var(--radius-sm)]" />
      <MoneyQuickPickGroupSkeleton compact widths={["w-24", "w-24", "w-24"]} />
    </div>
  );
}

function RuleSectionSkeleton() {
  return (
    <Section>
      <div className="flex max-w-xl flex-col gap-3">
        <FormField />
        <Skeleton className="h-5 w-48 rounded-[var(--radius-sm)]" />
        <RuleMatchSkeleton />
        <RuleMatchSkeleton />
        <Skeleton className="h-5 w-20 rounded-[var(--radius-sm)]" />
        <RuleMatchSkeleton />
        <FormField hint />
        <Submit />
      </div>
      <div className="mt-8 border-t border-border pt-8">
        <Skeleton className="h-5 w-36 rounded-[var(--radius-sm)]" />
        <Skeleton className="mt-3 h-5 w-20 rounded-[var(--radius-sm)]" />
      </div>
    </Section>
  );
}

export function MoneyRulesSkeleton() {
  return (
    <SettingsLoadingPage>
      <RuleSectionSkeleton />
      <RuleSectionSkeleton />
    </SettingsLoadingPage>
  );
}

export function MoneyRecurrenceSkeleton() {
  return (
    <SettingsLoadingPage>
      <Section>
        <div className="rounded-[var(--radius-md)] border border-border bg-surface p-4">
          <Skeleton className="h-6 w-52 max-w-full rounded-[var(--radius-sm)]" />
          <Skeleton className="mt-2 h-6 w-44 max-w-full rounded-[var(--radius-sm)]" />
          <div className="mt-2 space-y-1 pl-5">
            <Skeleton className="h-6 w-60 max-w-full rounded-[var(--radius-sm)]" />
            <Skeleton className="h-6 w-48 max-w-full rounded-[var(--radius-sm)]" />
            <Skeleton className="h-6 w-64 max-w-full rounded-[var(--radius-sm)]" />
          </div>
          <Skeleton className="mt-4 h-[3.125rem] w-24 rounded-[var(--radius-md)]" />
        </div>
        <div className="mt-8 flex items-center justify-between gap-2 border-b border-border/80 pb-3">
          <Skeleton className="h-6 w-44 rounded-[var(--radius-sm)]" />
          <Skeleton className="size-6 rounded-[var(--radius-sm)]" />
        </div>
      </Section>
    </SettingsLoadingPage>
  );
}
