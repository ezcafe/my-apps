import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("loan detail loading follows the statement page order", () => {
  const page = readFileSync("components/loan-detail-page.tsx", "utf8");
  const skeleton = readFileSync("components/loan-detail-skeleton.tsx", "utf8");
  const layout = readFileSync("components/loan-detail-layout.tsx", "utf8");
  assert.match(layout, /\{summary\}\s+\{payment\}\s+\{payoff\}\s+\{schedule\}/);
  assert.match(page, /<LoanDetailLayout\s+summary=\{<LoanDetailStats[\s\S]*?payment=\{paymentSection\}[\s\S]*?payoff=\{<LoanPayoffProgress[\s\S]*?schedule=\{[\s\S]*?<LoanInstallmentsTable/);
  assert.match(skeleton, /<LoanDetailLayout\s+summary=\{<LoanDetailStatsSkeleton \/>\}\s+payment=\{<LoanDetailNextPaymentSkeleton \/>\}\s+payoff=\{<LoanDetailChartSkeleton \/>\}\s+schedule=\{<LoanDetailTableSkeleton \/>\}/);
});

test("schedule and its loading rows use the same statement table as Loans home", () => {
  for (const path of [
    "components/loans-home-table.tsx",
    "components/loan-installments-table.tsx",
    "components/loan-detail-skeleton.tsx",
  ]) {
    const source = readFileSync(path, "utf8");
    assert.match(source, /<LoanStatementTable\b/, path);
    assert.match(source, /<LoanStatementTableRow\b/, path);
  }
});

test("schedule and loading table share the wider amount column layout", () => {
  for (const path of [
    "components/loan-installments-table.tsx",
    "components/loan-detail-skeleton.tsx",
  ]) {
    const source = readFileSync(path, "utf8");
    assert.match(source, /<LoanStatementTable\s+\{\.\.\.LOAN_DETAIL_SCHEDULE_TABLE\}/, path);
  }
});


test("schedule loading does not show a pagination placeholder", () => {
  const skeleton = readFileSync("components/loan-detail-skeleton.tsx", "utf8");
  assert.match(skeleton, /<LoanStatementTable[\s\S]*?<\/LoanStatementTable>\s*<\/div>/);
});
