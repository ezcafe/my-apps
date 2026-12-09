import { expect, test, type Locator, type Page } from "@playwright/test";
import { gotoAppPath, hasAuthStorage } from "./helpers/shell";

const loan = {
  id: "00000000-0000-4000-8000-000000000031",
  name: "Home renovation",
  currency: "VND",
  principalMinor: 900_000_000,
  annualRateBps: 450,
  termMonths: 48,
  paymentMinor: 19_000_000,
  calculationMethod: "equal_payment",
  status: "active",
  percentComplete: 20,
  remainingMinor: 720_000_000,
  nextDueDate: null,
  nextScheduleInstallmentId: null,
  nextInstallmentNumber: null,
  moneyAccountId: null,
  moneyCategoryId: null,
};

const range = { from: "2026-11-01", to: "2026-11-30" };
const results = 123_000_000;
const instrumentId = "00000000-0000-4000-8000-000000000032";

async function mockFinanceData(page: Page, firstInvestmentSummary: Promise<void>) {
  let showingFirstInvestmentSummary = true;
  await page.route("**/api/graphql", async (route) => {
    const request = route.request().postDataJSON();
    const operation = /\bquery\s+(\w+)/.exec(request?.query ?? "")?.[1];
    let data: object;
    switch (operation) {
      case "InvestmentInsightsAtf":
        if (showingFirstInvestmentSummary) {
          showingFirstInvestmentSummary = false;
          await firstInvestmentSummary;
        }
        data = {
          investmentInsightsAtf: {
            range,
            summary: { resultsMinor: results, openNotionalMinor: 456_000_000, realizedPnlMinor: 78_000_000, openLotsCount: 1 },
            series: [],
            allocation: [{ label: "ETF", valueMinor: 456_000_000 }],
          },
        };
        break;
      case "InvestmentHoldingsSnapshot":
        data = {
          investmentHoldingsSnapshot: [{ instrumentId, symbol: "VTI", name: "Total stock market", currency: "VND", quantity: 12, valueMinor: 456_000_000 }],
        };
        break;
      case "InvestmentOpenActivities":
        data = {
          investmentOpenActivities: [{ id: "open-1", instrumentId, instrumentSymbol: "VTI", type: "buy", quantity: "12", openPrice: "38000000", activityDate: range.from }],
        };
        break;
      case "LoansInsightsAtf":
        data = {
          loansInsightsAtf: {
            range,
            summary: { remainingMinor: loan.remainingMinor, monthlyObligationMinor: loan.paymentMinor, weightedAprBps: 450, nextDueDate: null, loanCount: 1 },
            remainingByLoan: [{ id: loan.id, label: loan.name, valueMinor: loan.remainingMinor }],
            paidPrincipalMinor: 180_000_000,
            paidInterestMinor: 24_000_000,
          },
        };
        break;
      case "LoansList":
        data = { loans: [loan] };
        break;
      case "LoanDetail":
        data = {
          loan: {
            ...loan,
            startDate: "2026-01-01",
            dueDayOfMonth: 1,
            installmentCount: 48,
            paidInstallmentCount: 10,
            overdueInstallmentCount: 0,
            nextPaymentMinor: null,
            summary: { totalPaidMinor: 180_000_000, remainingMinor: loan.remainingMinor, percentComplete: 20, projectedPayoffDate: null, monthsAheadBehind: 0 },
            chart: [],
          },
        };
        break;
      case "LoansInstallments": {
        const { status, cursor } = request.variables?.query ?? {};
        const paid = status === "paid";
        data = {
          loansInstallments: {
            items: [{
              scheduleInstallmentId: paid ? "paid-1" : "pending-1",
              loanId: loan.id,
              loanName: loan.name,
              installmentNumber: paid ? 10 : cursor ? 12 : 11,
              dueDate: "2099-01-01",
              paymentMinor: loan.paymentMinor,
              principalMinor: 17_000_000,
              interestMinor: 2_000_000,
              balanceAfterMinor: loan.remainingMinor,
              status: paid ? "paid" : "pending",
              paidAt: null,
              currency: loan.currency,
              paidWithoutTransaction: paid,
            }],
            nextCursor: paid || cursor ? null : "next-page",
          },
        };
        await new Promise((resolve) => setTimeout(resolve, 400));
        break;
      }
      default:
        return route.fallback();
    }
    await route.fulfill({ json: { data } });
  });
}

async function expectLeadAmount(summary: Locator, leading: string, secondary: string) {
  const valueBelow = (label: string) =>
    summary.locator("p")
      .filter({ hasText: new RegExp(`^${label}`) })
      .locator("xpath=following-sibling::p[1]");
  const leadValue = valueBelow(leading);
  const secondaryValue = valueBelow(secondary);
  await expect(leadValue).toBeVisible();
  await expect(secondaryValue).toBeVisible();
  const fontSize = (value: Locator) => value.evaluate((node) => Number.parseFloat(getComputedStyle(node).fontSize));
  expect(await fontSize(leadValue)).toBeGreaterThan(await fontSize(secondaryValue) * 2);
}

async function expectAccentAction(action: Locator) {
  expect(await action.evaluate((node) => {
    const accentSample = document.createElement("span");
    accentSample.style.color = "var(--accent)";
    node.appendChild(accentSample);
    const isAccent = getComputedStyle(node).color === getComputedStyle(accentSample).color;
    accentSample.remove();
    return isAccent;
  })).toBe(true);
}

async function expectNoOverflow(page: Page, width: number) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
}

test("Investments streams a loading layout without extra ledger totals", async ({ request }) => {
  test.skip(!hasAuthStorage(), "requires a signed-in workspace");
  const response = await request.get("/investments");
  await expect(response).toBeOK();
  const html = await response.text();
  const fallback = html.indexOf('aria-label="Loading investments"');
  const activity = html.indexOf('aria-label="Loading transactions"', fallback);

  expect(fallback).toBeGreaterThanOrEqual(0);
  expect(activity).toBeGreaterThan(fallback);
  expect(html.slice(fallback, activity).includes('aria-label="Loading summary totals"')).toBe(false);
});

for (const width of [320, 1280]) {
  for (const theme of ["light", "dark"] as const) {
    test(`Finance statement pages at ${width}px in ${theme}`, async ({ page }) => {
      test.skip(!hasAuthStorage(), "requires a signed-in workspace");
      await page.setViewportSize({ width, height: 850 });
      await page.addInitScript((preference) => {
        localStorage.setItem("workspace_theme", preference);
        localStorage.setItem("workspace_style", "quiet");
      }, theme);
      // Make SSR prefetch stale so the client reads these fixture responses.
      await page.clock.setFixedTime(Date.now() + 120_000);
      let releaseSummary!: () => void;
      const firstInvestmentSummary = new Promise<void>((resolve) => { releaseSummary = resolve; });
      await mockFinanceData(page, firstInvestmentSummary);

      await gotoAppPath(page, "/investments");
      await expect(page.getByRole("heading", { name: "Investments", exact: true })).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("data-style", "quiet");
      await expect.poll(() => page.locator("html").evaluate((node) => node.classList.contains("dark"))).toBe(theme === "dark");
      const addActivity = page.getByRole("link", { name: "Add activity", exact: true });
      await expect(addActivity).toHaveAttribute("href", "/investments/new");
      await expect(addActivity.getByText("Add activity")).toBeVisible();
      await expectAccentAction(addActivity);
      const loadingSummary = page.getByRole("status", { name: "Loading summary", exact: true });
      await expect(loadingSummary).toBeVisible();
      const pendingSummaryHeight = await loadingSummary.evaluate((node) => node.getBoundingClientRect().height);
      releaseSummary();
      const portfolioSummary = page.getByRole("region", { name: "Portfolio summary" });
      await expectLeadAmount(portfolioSummary, "Results", "Open notional");
      const liveSummaryHeight = await portfolioSummary.evaluate((node) => node.getBoundingClientRect().height);
      expect(Math.abs(pendingSummaryHeight - liveSummaryHeight)).toBeLessThanOrEqual(2);
      await expect(page.getByRole("region", { name: "Portfolio snapshot" }).getByText("VTI", { exact: true })).toHaveCount(2);
      await expectNoOverflow(page, width);

      await gotoAppPath(page, "/investments/insights");
      await expectLeadAmount(page.getByRole("region", { name: "Summary metrics" }), "Results", "Open notional");
      await expectNoOverflow(page, width);

      await gotoAppPath(page, "/loans");
      const addLoan = page.getByRole("link", { name: "Add loan", exact: true });
      await expect(addLoan).toHaveAttribute("href", "/loans/new");
      await expect(addLoan.getByText("Add loan")).toBeVisible();
      await expectAccentAction(addLoan);
      const loans = page.getByRole("group", { name: "Filter loans" });
      await loans.getByRole("button", { name: "Paid off", exact: true }).click();
      await expect(page.getByText("No loans match this filter.")).toBeVisible();
      await loans.getByRole("button", { name: "Active", exact: true }).click();
      await expectLeadAmount(page.getByRole("region", { name: "Loans summary" }), "Remaining", "Overdue");
      await expectNoOverflow(page, width);

      await gotoAppPath(page, "/loans/insights");
      await expectLeadAmount(page.getByRole("region", { name: "Summary metrics" }), "Remaining", "Monthly obligation");
      await expectNoOverflow(page, width);

      await gotoAppPath(page, `/loans/${loan.id}`);
      const schedule = page.getByRole("region", { name: "Payment schedule" });
      const paid = schedule.getByRole("radio", { name: "Paid", exact: true });
      await expect(schedule.getByText("Pending", { exact: true }).filter({ visible: true })).toBeVisible();
      await schedule.getByRole("button", { name: "Next", exact: true }).click();
      await expect(schedule.getByRole("status", { name: "Loading installments" })).toBeVisible();
      await expect(schedule.getByRole("button", { name: "Next", exact: true })).toBeHidden();
      await paid.click();
      await expect(schedule.getByRole("status", { name: "Loading installments" })).toBeVisible();
      await expect(schedule.getByText("No ledger entry").filter({ visible: true })).toBeVisible();
      await expectNoOverflow(page, width);
    });
  }
}
