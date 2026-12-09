"use client";

import { FeatureStatementSummarySkeleton } from "@/components/feature-statement-summary";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  InvestmentHoldingsTable,
  InvestmentOpenActivitiesTable,
} from "@/components/investment-insights-tables";
import { INVESTMENT_SNAPSHOT_GRID, InvestmentTableSectionSkeleton } from "@/components/investment-page-skeleton";
import { InvestmentInsightsStats } from "@/components/investment-insights-stats";
import { MoneyTransactionsPage } from "@/components/money-transactions-page";
import { useInvestmentWorkspace } from "@/components/investment-workspace-provider";
import { MONEY_LEDGER_INVESTMENT } from "@/lib/money-ledger-presets";
import { SHELL_DASHBOARD_STACK, SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { cn } from "@/lib/cn";
import { investmentInsightsDefaultRange } from "@/lib/money-first-load-filters";
import {
  investmentHoldingsQueryOptions,
  investmentInsightsAtfQueryOptions,
  investmentOpenActivitiesQueryOptions,
} from "@/lib/investment-query-options";

export function InvestmentOverviewPage({
  userSub,
  authenticated,
}: {
  userSub?: string;
  authenticated: boolean;
}) {
  const { workspaceReady, defaultCurrency } = useInvestmentWorkspace();
  const pageDefault = useMemo(() => investmentInsightsDefaultRange(), []);
  const atfQuery = useQuery({
    ...investmentInsightsAtfQueryOptions(pageDefault.from, pageDefault.to),
    enabled: workspaceReady,
  });
  const holdingsQuery = useQuery({
    ...investmentHoldingsQueryOptions(),
    enabled: workspaceReady,
  });
  const openQuery = useQuery({
    ...investmentOpenActivitiesQueryOptions(),
    enabled: workspaceReady,
  });

  return (
    <div className={cn(SHELL_FULL_SPAN, SHELL_DASHBOARD_STACK)}>
      {atfQuery.data ? (
        <section aria-label="Portfolio summary">
          <InvestmentInsightsStats
            atf={atfQuery.data}
            currency={defaultCurrency}
            showPeriodCaption={false}
            variant="page"
          />
        </section>
      ) : workspaceReady ? (
        <FeatureStatementSummarySkeleton />
      ) : null}

      <section aria-label="Portfolio snapshot" className={INVESTMENT_SNAPSHOT_GRID}>
        {holdingsQuery.isLoading ? (
          <InvestmentTableSectionSkeleton titleWidthClass="w-24" columns={5} />
        ) : holdingsQuery.isSuccess ? (
          <InvestmentHoldingsTable holdings={holdingsQuery.data} />
        ) : null}
        <InvestmentOpenActivitiesTable query={openQuery} />
      </section>

      <MoneyTransactionsPage
        userSub={userSub}
        authenticated={authenticated}
        preset={MONEY_LEDGER_INVESTMENT}
        variant="section"
        showSummaryStats
        deferLedgerFetchUntilVisible={false}
      />
    </div>
  );
}
