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
      case "MoneyTransactions":
        data = {
          moneyTransactions: {
            data: [{
              id: "00000000-0000-4000-8000-000000000033",
              accountId: instrumentId,
              kind: "expense",
              amountMinor: 50_000,
              occurredAt: new Date().toISOString(),
              categoryId: null,
              merchantId: null,
              notes: "ETF purchase",
              tagIds: [],
            }],
            total: 1,
            page: 1,
            pageSize: 20,
            hasMore: false,
          },
        };
        break;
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
      case "InvestmentInstruments":
        data = {
          investmentInstruments: [{
            id: instrumentId,
            symbol: "VTI",
            kind: "stocks",
            currency: "VND",
            contractSize: "1",
            yahooSymbol: "VTI",
            isActive: true,
          }],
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
      case "InvestmentInsightsMore":
        data = { investmentInsightsMore: { realizedMinor: 5, unrealizedMinor: 3, maxDrawdownMinor: 0, closedCount: 1, winningClosedCount: 1, pnlBySymbol: [{ symbol: "VTI", label: "VTI", valueMinor: 5 }] } };
        break;
      case "LoansInsightsMore":
        data = { loansInsightsMore: { remainingInterestMinor: 0, ltvPct: null, progress: [{ id: loan.id, name: loan.name, remainingMinor: loan.remainingMinor, percentComplete: 20 }], combinedChart: [] } };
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
        const { status, cursor, limit } = request.variables?.query ?? {};
        const paid = status === "paid";
        data = {
          loansInstallments: {
            items: Array.from({ length: paid || cursor ? 1 : limit }, (_, index) => ({
              scheduleInstallmentId: paid ? "paid-1" : `pending-${index + 1}`,
              loanId: loan.id,
              loanName: loan.name,
              installmentNumber: paid ? 10 : cursor ? 61 : 11 + index,
              dueDate: "2099-01-01",
              paymentMinor: loan.paymentMinor,
              principalMinor: 17_000_000,
              interestMinor: 2_000_000,
              balanceAfterMinor: loan.remainingMinor,
              status: paid ? "paid" : "pending",
              paidAt: null,
              currency: loan.currency,
              paidWithoutTransaction: paid,
            })),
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

async function prepareStatementPage(page: Page, width: number, theme: "light" | "dark") {
  await page.setViewportSize({ width, height: 850 });
  await page.addInitScript((preference) => {
    localStorage.setItem("workspace_theme", preference);
    localStorage.setItem("workspace_style", "quiet");
  }, theme);
  // Make SSR prefetch stale so the client reads these fixture responses.
  await page.clock.setFixedTime(Date.now() + 15 * 60_000);
}

async function expectStatementRow(row: Locator) {
  await expect(row).toBeVisible();
  await expect(row).toHaveCSS("display", "grid");
  await expect(row).toHaveCSS("align-items", "baseline");
  await expect(row).toHaveCSS("column-gap", "12px");
  await expect(row.locator(":scope > :last-child")).toHaveCSS("text-align", "end");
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
    test(`Finance home statements at ${width}px in ${theme}`, async ({ page }) => {
      test.skip(!hasAuthStorage(), "requires a signed-in workspace");
      await prepareStatementPage(page, width, theme);
      let releaseSummary!: () => void;
      const firstInvestmentSummary = new Promise<void>((resolve) => { releaseSummary = resolve; });
      await mockFinanceData(page, firstInvestmentSummary);

      await gotoAppPath(page, "/money");
      const moneyAdd = page.getByRole("link", { name: "Add transaction", exact: true });
      await expect(moneyAdd.getByText("Add", { exact: true })).toBeVisible();
      const moneyAddClasses = await moneyAdd.getAttribute("class");

      await gotoAppPath(page, "/investments");
      await expect(page.getByRole("heading", { name: "Investments", exact: true })).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("data-style", "quiet");
      await expect.poll(() => page.locator("html").evaluate((node) => node.classList.contains("dark"))).toBe(theme === "dark");
      const addActivity = page.getByRole("link", { name: "Add activity", exact: true });
      await expect(addActivity).toHaveAttribute("href", "/investments/new");
      await expect(addActivity.getByText("Add activity")).toBeVisible();
      await expect(addActivity).toHaveAttribute("class", moneyAddClasses!, { timeout: 5_000 });
      const activity = page.getByRole("region", { name: "Activity", exact: true });
      const activityRow = activity.getByRole("link", { name: /ETF purchase/ });
      await expectStatementRow(activityRow);
      await expect(activityRow.locator(":scope > time:first-child")).toBeVisible();
      await expect(activity.getByText("Today", { exact: true })).toHaveCount(0);
      const portfolioSummary = page.getByRole("region", { name: "Portfolio summary" });
      const loadingSummary = portfolioSummary.getByRole("status", { name: "Loading summary", exact: true });
      await expect(loadingSummary).toBeVisible();
      const pendingSummaryHeight = await loadingSummary.evaluate((node) => node.getBoundingClientRect().height);
      releaseSummary();
      const period = portfolioSummary.getByLabel("Results period, November 2026");
      await expect(period).toBeVisible();
      const metrics = portfolioSummary.locator("p").filter({ hasText: /^(Open notional|Realized P&L|Open lots) / });
      await expect(metrics).toHaveCount(3);
      for (const metric of await metrics.all()) {
        await expect(metric).toHaveCSS("font-size", "14px");
        await expect(metric.locator(":scope > span:first-child")).toHaveCSS("color", await metric.evaluate((element) => {
          const sample = document.createElement("span");
          sample.style.color = "var(--muted)";
          element.append(sample);
          const color = getComputedStyle(sample).color;
          sample.remove();
          return color;
        }));
      }
      const liveSummaryHeight = await portfolioSummary.evaluate((node) => node.getBoundingClientRect().height);
      expect(Math.abs(pendingSummaryHeight - liveSummaryHeight)).toBeLessThanOrEqual(2);
      await expect(page.getByRole("heading", { name: "Holdings", exact: true })).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Open positions", exact: true })).toHaveCount(0);
      await period.click();
      await expect(portfolioSummary.getByText("2026-11-01 – 2026-11-30", { exact: true })).toBeVisible();
      await period.press("Escape");
      await expectNoOverflow(page, width);

      await gotoAppPath(page, "/loans");
      const addLoan = page.getByRole("link", { name: "Add loan", exact: true });
      await expect(addLoan).toHaveAttribute("href", "/loans/new");
      await expect(addLoan.getByText("Add loan")).toBeVisible();
      await expect(addLoan).toHaveAttribute("class", moneyAddClasses!);
      await expect(page.getByText("Active loans, upcoming payments, and payoff progress.", { exact: true })).toHaveCount(0);
      const table = page.getByRole("table", { name: "Your loans" });
      await expect(table.getByRole("columnheader")).toHaveText(
        ["Loan name", "Next due", "Progress", "Monthly", "Remaining", "Status"],
        { timeout: 5_000 },
      );
      const monthly = table.getByRole("columnheader", { name: "Monthly", exact: true });
      const remainingHeader = table.getByRole("columnheader", { name: "Remaining", exact: true });
      expect((await monthly.boundingBox())!.width).toBeGreaterThanOrEqual(143);
      expect((await remainingHeader.boundingBox())!.width).toBeGreaterThanOrEqual(191);
      const row = table.getByRole("row").filter({ hasText: loan.name });
      await expect(row.getByRole("cell")).toHaveText([
        loan.name, "—", "20.0%", "19m ₫", "720m ₫", "Active",
      ]);
      await expect(row.locator("[title='19.000.000₫']")).toBeVisible();
      await expect(row.locator("[title='720.000.000₫']")).toBeVisible();
      await expect(row.getByRole("link", { name: loan.name })).toHaveAttribute("href", `/loans/${loan.id}`);
      await expect(row).toHaveCSS("border-bottom-width", "1px");
      const scrollRegion = page.getByRole("region", { name: "Your loans table" });
      const loanSection = page.getByRole("region", { name: "Loan list" });
      expect((await scrollRegion.boundingBox())!.width).toBeCloseTo((await loanSection.boundingBox())!.width, 0);
      if (width > 320) {
        expect((await table.boundingBox())!.width).toBeCloseTo((await scrollRegion.boundingBox())!.width, 0);
      }
      if (width === 320) {
        expect(await scrollRegion.evaluate((node) => node.scrollWidth)).toBeGreaterThan(
          await scrollRegion.evaluate((node) => node.clientWidth),
        );
      }

      const filters = page.getByRole("group", { name: "Filter loans" });
      await expect(filters.getByRole("button")).toHaveText(
        ["All", "Overdue", "Due soon", "Active", "Paid off"],
        { timeout: 5_000 },
      );
      for (const button of await filters.getByRole("button").all()) await expect(button).toBeVisible();
      await expect(filters.getByRole("searchbox")).toHaveCount(0);
      await expect(filters.getByRole("combobox")).toHaveCount(0);
      const all = filters.getByRole("button", { name: "All", exact: true });
      const selectedStyle = await filters.evaluate((group) => {
        const sample = document.createElement("span");
        sample.className = "bg-accent/10 text-accent border-accent";
        group.append(sample);
        const { backgroundColor, color, borderTopColor } = getComputedStyle(sample);
        sample.remove();
        return { backgroundColor, color, borderTopColor };
      });
      await expect(all).toHaveAttribute("aria-pressed", "true");
      await expect(all.locator('[data-active="true"] svg')).toBeVisible({ timeout: 5_000 });
      await expect(all).toHaveCSS("background-color", selectedStyle.backgroundColor, { timeout: 5_000 });
      await filters.getByRole("button", { name: "Paid off", exact: true }).click();
      await expect(page.getByText("No loans match this filter.")).toBeVisible();
      const active = filters.getByRole("button", { name: "Active", exact: true });
      await active.click();
      await page.mouse.move(0, 0);
      await expect(active).toHaveAttribute("aria-pressed", "true");
      await expect(active.locator('[data-active="true"] svg')).toBeVisible();
      await expect(all.locator('[data-active="true"] svg')).toHaveCount(0);
      await expect(active).toHaveCSS("background-color", selectedStyle.backgroundColor);
      await expect(active).toHaveCSS("color", selectedStyle.color);
      await expect(active).toHaveCSS("border-top-color", selectedStyle.borderTopColor);
      await expect(all).toHaveAttribute("aria-pressed", "false");
      await expect(all).not.toHaveCSS("background-color", selectedStyle.backgroundColor);
      await expect(row).toBeVisible();

      const summary = page.getByRole("region", { name: "Loans summary" });
      const loanMetrics = summary.locator("p").filter({ hasText: /^(Overdue|Weighted APR|Next due) / });
      await expect(loanMetrics).toHaveText(["Overdue 0", "Weighted APR 4.50%", "Next due —"]);
      for (const metric of await loanMetrics.all()) {
        await expect(metric).toHaveCSS("font-size", "14px");
        await expect(metric).toHaveCSS("font-weight", "400");
        await expect(metric.locator(":scope > span:first-child")).toHaveCSS("color", await metric.evaluate((element) => {
          const sample = document.createElement("span");
          sample.style.color = "var(--muted)";
          element.append(sample);
          const color = getComputedStyle(sample).color;
          sample.remove();
          return color;
        }));
      }
      const remaining = summary.getByText("Remaining", { exact: true }).locator("xpath=following-sibling::p[1]");
      expect(await remaining.evaluate((node) => parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThan(28);
      await expectNoOverflow(page, width);

    });

    test(`Finance insights and loan schedule at ${width}px in ${theme}`, async ({ page }) => {
      test.skip(!hasAuthStorage(), "requires a signed-in workspace");
      await prepareStatementPage(page, width, theme);
      await mockFinanceData(page, Promise.resolve());

      await gotoAppPath(page, "/investments/insights");
      await expectLeadAmount(page.getByRole("region", { name: "Summary metrics" }), "Results", "Open notional");
      const investmentMore = page.getByRole("button", { name: "More insights", exact: true });
      await investmentMore.click();
      await expect(page.getByRole("heading", { name: "Realized vs unrealized" })).toBeVisible();
      await page.getByRole("button", { name: "Show fewer insights" }).click();
      await expect(investmentMore).toHaveAttribute("aria-expanded", "false");
      await expectNoOverflow(page, width);

      await gotoAppPath(page, "/loans/insights");
      await expectLeadAmount(page.getByRole("region", { name: "Summary metrics" }), "Remaining", "Monthly obligation");
      const loansMore = page.getByRole("button", { name: "More insights", exact: true });
      await loansMore.click();
      await expect(page.getByRole("button", { name: "Show fewer insights" })).toHaveAttribute("aria-expanded", "true");
      await expectNoOverflow(page, width);

      await gotoAppPath(page, `/loans/${loan.id}`);
      const loanSummary = page.getByRole("region", { name: "Loan summary" });
      const balance = loanSummary.getByText("Remaining balance", { exact: true }).locator("xpath=following-sibling::p[1]");
      const monthly = loanSummary.getByText("Monthly payment", { exact: true });
      const fontSize = (value: Locator) => value.evaluate((node) => Number.parseFloat(getComputedStyle(node).fontSize));
      await expect(balance).toBeVisible();
      await expect(monthly).toBeVisible();
      expect(await fontSize(balance)).toBeGreaterThan(await fontSize(monthly) * 2);
      const schedule = page.getByRole("region", { name: "Payment schedule" });
      const paid = schedule.getByRole("radio", { name: "Paid", exact: true });
      await expect(schedule.getByText("Pending", { exact: true }).first()).toBeVisible();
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

for (const width of [320, 1280]) {
  for (const theme of ["light", "dark"] as const) {
    test(`Finance instruments at ${width}px in ${theme}`, async ({ page }) => {
      test.skip(!hasAuthStorage(), "requires a signed-in workspace");
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height: 850 });
      await page.addInitScript((preference) => {
        localStorage.setItem("workspace_theme", preference);
        localStorage.setItem("workspace_style", "quiet");
      }, theme);
      await page.clock.setFixedTime(Date.now() + 15 * 60_000);
      await mockFinanceData(page, Promise.resolve());

      await gotoAppPath(page, "/investments/instruments");
      const addInstrument = page.getByRole("link", { name: "Add instrument", exact: true }).first();
      await expect(addInstrument.getByText("Add instrument")).toBeVisible();
      await expectAccentAction(addInstrument);
      await expect(page.getByRole("button", { name: "Refresh quotes" })).toBeVisible();
      await expectNoOverflow(page, width);

      await addInstrument.click();
      await expect(page.getByRole("textbox", { name: "Symbol", exact: true })).toBeVisible();
      await expect(page.getByRole("region", { name: "Ledger defaults" })).toBeVisible();
      await page.getByText("Quote settings", { exact: true }).click();
      await expect(page.getByRole("textbox", { name: /^Yahoo symbol/ })).toBeVisible();
      await expectNoOverflow(page, width);
    });

    test(`Finance entry at ${width}px in ${theme}`, async ({ page }) => {
      test.skip(!hasAuthStorage(), "requires a signed-in workspace");
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height: 850 });
      await page.addInitScript((preference) => {
        localStorage.setItem("workspace_theme", preference);
        localStorage.setItem("workspace_style", "quiet");
      }, theme);
      await page.clock.setFixedTime(Date.now() + 15 * 60_000);
      await mockFinanceData(page, Promise.resolve());

      await gotoAppPath(page, "/investments/new");
      await expect(page.getByText("Record trades and close open positions.", { exact: false })).toHaveCount(0);
      await expect.poll(() => page.locator("html").evaluate((node) => node.classList.contains("dark"))).toBe(theme === "dark");
      const activityType = page.getByRole("button", { name: /^Activity type:/ });
      const activityForm = page.locator("form").filter({ has: activityType });
      const activityRow = activityForm.locator("[data-entry-pickers]");
      await expect(activityRow.locator(":scope > *")).toHaveCount(7);
      await expect(activityRow.locator("legend")).toHaveCount(0);
      await expect(activityType).toHaveText("trade");
      if (width === 1280) {
        await expect.poll(() => activityRow.locator(":scope > *").evaluateAll((fields) =>
          new Set(fields.map((field) => field.getBoundingClientRect().top)).size,
        )).toBe(1);
      }
      await expect(activityForm.getByRole("textbox").first()).toHaveAccessibleName("Open price");
      await expect(async () => {
        await activityType.click();
        await expect(activityType).toHaveAccessibleName("Activity type: open", { timeout: 500 });
      }).toPass({ timeout: 15_000 });
      await activityType.click();
      await expect(activityForm.getByRole("textbox").first()).toHaveAccessibleName("Close price");
      await activityType.click();
      await expect(activityType).toHaveAccessibleName("Activity type: trade");
      const direction = activityRow.getByRole("button", { name: /^Direction:/ });
      await direction.click();
      await expect(direction).toHaveAccessibleName("Direction: sell");
      const symbol = activityRow.getByRole("button", { name: /^Symbol:/ });
      await symbol.click();
      const symbolPicker = activityRow.getByRole("group", { name: "Symbol picker" });
      await expect(symbolPicker).toHaveCSS("order", "9999");
      await symbolPicker.getByRole("combobox", { name: "Search symbols" }).fill("vti");
      await symbolPicker.getByRole("option", { name: "VTI", exact: true }).click();
      await expect(symbol).toHaveText("VTI");

      const activityDate = activityForm.getByRole("button", { name: "Activity date", exact: true });
      const originalDate = await activityDate.innerText();
      await activityDate.click();
      const activityCalendar = activityRow.locator("+ [role=group]");
      await expect(activityCalendar).toHaveAccessibleName("Activity date picker");
      await expect(activityCalendar.getByRole("button", { name: "Previous month" })).toBeVisible();
      await expectNoOverflow(page, width);
      await activityCalendar.getByRole("button", { name: "Yesterday", exact: true }).click();
      await expect(activityDate).not.toHaveText(originalDate);
      await expect(activityDate).toBeFocused();
      const notes = page.getByRole("textbox", { name: "Activity notes" });
      const fee = activityForm.getByRole("textbox", { name: "Fee", exact: true });
      await expect(notes).toBeHidden();
      await expect(fee).toBeHidden();
      await activityRow.getByRole("button", { name: "More", exact: true }).click();
      await expect(fee).toBeVisible();
      await fee.fill("25");
      await notes.fill("Review after closing");
      await activityRow.getByRole("button", { name: "More", exact: true }).click();
      await activityRow.getByRole("button", { name: "More", exact: true }).click();
      await expect(notes).toHaveValue("Review after closing");
      await expect(fee).toHaveValue("25");
      await expectNoOverflow(page, width);

      await gotoAppPath(page, "/loans/new");
      await expect(page.getByText("Set up a loan with balance, rate, and payment schedule.", { exact: true })).toHaveCount(0);
      const principal = page.getByRole("textbox", { name: /^Principal/ });
      await expect(page.locator("form").getByRole("textbox").first()).toHaveAccessibleName(/^Principal/);
      await expect(async () => {
        await principal.fill("");
        await principal.fill("1m");
        await principal.press("Tab");
        await expect(principal).toHaveValue(/^1[,.]000[,.]000$/, { timeout: 500 });
      }).toPass({ timeout: 15_000 });
      await expectNoOverflow(page, width);

      const loanRow = page.locator("[data-entry-pickers]");
      await expect(loanRow.locator(":scope > *")).toHaveCount(5);
      await expect(loanRow.locator("legend")).toHaveCount(0);
      if (width === 1280) {
        await expect.poll(() => loanRow.locator(":scope > *").evaluateAll((fields) =>
          new Set(fields.map((field) => field.getBoundingClientRect().top)).size,
        )).toBe(1);
      }
      const dueDay = loanRow.getByRole("textbox", { name: "Due day of month (1–28)" });
      await expect(dueDay).toHaveValue("25");
      await expect(loanRow.locator(":scope > *").nth(3)).toContainText("Due day");
      await loanRow.getByRole("button", { name: "Start date" }).click();
      const loanCalendar = loanRow.locator("+ [role=group]");
      await expect(loanCalendar).toHaveAccessibleName("Start date picker");
      await expectNoOverflow(page, width);
      await loanRow.getByRole("button", { name: "More", exact: true }).click();
      const loanMore = loanRow.locator("+ [role=group]");
      await expect(loanMore).toHaveAccessibleName("More details");
      await expect(loanMore.getByRole("group", { name: "Pay from account", exact: true })
        .getByRole("button", { name: "No account", exact: true })).toBeVisible();
      await expect(loanMore.getByRole("group", { name: "Category", exact: true })
        .getByRole("button", { name: "No category", exact: true })).toBeVisible();
      const customPayment = loanMore.getByRole("checkbox", { name: "Custom monthly payment" });
      await loanMore.getByText("Custom monthly payment", { exact: true }).click();
      await expect(customPayment).toBeChecked();
      await expect(loanMore.getByRole("textbox", { name: /^Monthly payment/ })).toBeVisible();
      await expectNoOverflow(page, width);

      await gotoAppPath(page, `/loans/${loan.id}/edit`);
      await expect(page.getByRole("textbox", { name: "Loan name" })).toHaveValue(loan.name);
      await expectNoOverflow(page, width);
    });
  }
}


for (const width of [320, 1280]) {
  for (const theme of ["light", "dark"] as const) {
    test(`Finance settings and import at ${width}px in ${theme}`, async ({ page }) => {
      test.skip(!hasAuthStorage(), "requires a signed-in workspace");
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height: 850 });
      await page.addInitScript((preference) => {
        localStorage.setItem("workspace_theme", preference);
        localStorage.setItem("workspace_style", "quiet");
      }, theme);

      await gotoAppPath(page, "/investments/settings");
      await expect(page.getByRole("heading", { name: "Cash & ledger accounts" })).toBeVisible();
      await expect.poll(() => page.locator("html").evaluate((node) => node.classList.contains("dark"))).toBe(theme === "dark");
      await expectNoOverflow(page, width);
      await page.getByRole("link", { name: "Import statement", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Choose a platform" })).toBeVisible();
      await page.getByRole("button", { name: /^Auto-detect/ }).click();
      await expect(page.getByLabel("Statement file")).toBeVisible();
      await page.getByText("Paste statement instead", { exact: true }).click();
      await expect(page.getByLabel("Statement contents")).toBeVisible();
      await expectNoOverflow(page, width);

      await gotoAppPath(page, "/investments/settings/import");
      await expect(page.getByRole("heading", { name: "Choose a platform" })).toBeVisible();
      await expectNoOverflow(page, width);

      await gotoAppPath(page, "/loans/settings");
      await expect(page.getByRole("heading", { name: "Payment reminders" })).toBeVisible();
      await expectNoOverflow(page, width);
      await page.getByRole("link", { name: "Import all", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Import all data", level: 1 })).toHaveCount(1);
      await expect(page.getByLabel("ZIP file")).toBeVisible();
      await expectNoOverflow(page, width);

      for (const kind of ["loans", "installments"]) {
        await gotoAppPath(page, `/loans/import/${kind}`);
        await expect(page.getByRole("heading", { name: `Import ${kind}`, level: 1 })).toHaveCount(1);
        await expect(page.getByLabel("CSV file")).toBeVisible();
        await page.getByText("CSV columns", { exact: true }).click();
        await expect(page.getByText(/principalMinor,/)).toBeVisible();
        await expectNoOverflow(page, width);
      }
    });
  }
}
