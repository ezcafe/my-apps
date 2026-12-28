"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import {
  INVESTMENT_STATEMENT_LAYOUT,
  InvestmentStatementSummarySkeleton,
} from "@/components/investment-page-skeleton";
import { MoneyQueryErrorAlert } from "@/components/money-feedback";
import { MoneyStatementFigures, MoneyStatementMetric, MoneyStatementPeriod } from "@/components/money-statement";
import { MoneyTransactionsPage } from "@/components/money-transactions-page";
import { useInvestmentWorkspace } from "@/components/investment-workspace-provider";
import { formatCompactMinor, formatMinor } from "@/lib/format-money";
import { investmentInsightsAtfQueryOptions } from "@/lib/investment-query-options";
import { moneyLedgerFilters } from "@/lib/money-statement";
import { MONEY_LEDGER_INVESTMENT } from "@/lib/money-ledger-presets";

export function InvestmentOverviewPage({
  userSub,
  authenticated,
}: {
  userSub?: string;
  authenticated: boolean;
}) {
  const { workspaceReady, defaultCurrency } = useInvestmentWorkspace();
  const searchParams = useSearchParams();
  const dateQuery = new URLSearchParams();
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  if (from) dateQuery.set("fromDate", from);
  if (to) dateQuery.set("toDate", to);
  const dates = moneyLedgerFilters(dateQuery.toString());
  const { fromDate, toDate } = dates.fromDate <= dates.toDate ? dates : moneyLedgerFilters();
  const atfQuery = useQuery({
    ...investmentInsightsAtfQueryOptions(fromDate, toDate),
    enabled: workspaceReady,
  });
  const statement = atfQuery.data;

  return (
    <div className={INVESTMENT_STATEMENT_LAYOUT}>
      <section aria-label="Portfolio summary" className="grid gap-2">
        {statement ? (
          <>
            <MoneyStatementPeriod {...statement.range} label="Results" scope="Investments" />
            <MoneyStatementFigures amountMinor={statement.summary.resultsMinor} currency={defaultCurrency}>
              <MoneyStatementMetric
                label="Open notional"
                value={
                  <span title={formatMinor(statement.summary.openNotionalMinor, defaultCurrency)}>
                    {formatCompactMinor(statement.summary.openNotionalMinor, defaultCurrency)}
                  </span>
                }
              />
              <MoneyStatementMetric
                label="Realized P&L"
                value={
                  <span title={formatMinor(statement.summary.realizedPnlMinor, defaultCurrency)}>
                    {formatCompactMinor(statement.summary.realizedPnlMinor, defaultCurrency)}
                  </span>
                }
              />
              <MoneyStatementMetric label="Open lots" value={String(statement.summary.openLotsCount)} />
            </MoneyStatementFigures>
          </>
        ) : atfQuery.isError ? (
          <MoneyQueryErrorAlert title="Couldn't load results" error={atfQuery.error} onRetry={() => void atfQuery.refetch()} />
        ) : (
          <InvestmentStatementSummarySkeleton />
        )}
      </section>

      <section aria-labelledby="investment-activity-heading" className="min-w-0">
        <h2 id="investment-activity-heading" className="flex min-h-11 items-center text-xl font-medium tracking-tight">Activity</h2>
        <MoneyTransactionsPage
          userSub={userSub}
          authenticated={authenticated}
          preset={MONEY_LEDGER_INVESTMENT}
          variant="section"
          statementReturnTo="/investments"
          statementRange={{ fromDate, toDate }}
          deferLedgerFetchUntilVisible={false}
        />
      </section>
    </div>
  );
}
