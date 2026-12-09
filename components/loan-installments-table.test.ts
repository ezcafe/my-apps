import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { LoanInstallmentsTable } from "@/components/loan-installments-table";
import { PreferencesProvider } from "@/components/preferences-provider";
import { loansInstallmentsQueryOptions } from "@/lib/loans-query-options";

function renderSchedule(rowCount: number, nextCursor: string | null) {
  const loan = { id: "loan-1", currency: "VND" };
  const query = loansInstallmentsQueryOptions({
    loanId: loan.id,
    status: "pending",
    limit: 50,
    cursor: undefined,
  });
  const client = new QueryClient();
  client.setQueryData(query.queryKey, {
    items: Array.from({ length: rowCount }, (_, index) => ({
      scheduleInstallmentId: `installment-${index + 1}`,
      loanId: loan.id,
      loanName: "Test loan",
      installmentNumber: index + 1,
      dueDate: "2099-01-01",
      paymentMinor: 100,
      interestMinor: 10,
      principalMinor: 90,
      balanceAfterMinor: 200,
      status: "pending",
      paidAt: null,
      currency: loan.currency,
      paidWithoutTransaction: false,
    })),
    nextCursor,
  });

  const schedule = createElement(LoanInstallmentsTable, { loan, nextPendingId: null });
  const preferences = createElement(PreferencesProvider, null, schedule);
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, preferences));
}

test("Next is hidden when the current page is short, even if a cursor is returned", () => {
  const html = renderSchedule(10, "next-page");
  assert.match(html, /Installments table/);
  assert.doesNotMatch(html, />Next<\/button>/);
});

test("Next requires another page even when the current page is full", () => {
  assert.doesNotMatch(renderSchedule(50, null), />Next<\/button>/);
  assert.match(renderSchedule(50, "next-page"), />Next<\/button>/);
});
