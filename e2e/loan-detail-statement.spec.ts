import { expect, test, type Page } from "@playwright/test";
import { gotoAppPath, hasAuthStorage } from "./helpers/shell";

const id = "00000000-0000-4000-8000-000000000031";
const installmentId = "00000000-0000-4000-8000-000000000032";
const dueDate = "2026-12-14";
const paymentMinor = 19_000_000;
const remainingMinor = 720_123_456;

async function mockLoanDetail(page: Page) {
  await page.route("**/api/graphql", async (route) => {
    const request = route.request().postDataJSON();
    const operation = /\bquery\s+(\w+)/.exec(request?.query ?? "")?.[1];
    if (operation === "LoanDetail") {
      await route.fulfill({ json: { data: { loan: {
        id,
        name: "Home renovation",
        currency: "VND",
        principalMinor: 900_000_000,
        annualRateBps: 450,
        termMonths: 48,
        paymentMinor,
        calculationMethod: "equal_payment",
        status: "active",
        percentComplete: 20,
        remainingMinor,
        nextDueDate: dueDate,
        nextScheduleInstallmentId: installmentId,
        nextInstallmentNumber: 11,
        moneyAccountId: null,
        moneyCategoryId: null,
        startDate: "2026-01-01",
        dueDayOfMonth: 14,
        installmentCount: 48,
        paidInstallmentCount: 10,
        overdueInstallmentCount: 0,
        nextPaymentMinor: paymentMinor,
        summary: {
          totalPaidMinor: 180_000_000,
          remainingMinor,
          percentComplete: 20,
          projectedPayoffDate: null,
          monthsAheadBehind: 0,
        },
        chart: [{
          label: "2026-12",
          scheduledCumulativeMinor: 200_000_000,
          actualCumulativeMinor: 180_000_000,
          projectedCumulativeMinor: 200_000_000,
        }],
      } } } });
      return;
    }
    if (operation === "MoneyBootstrap") {
      await route.fulfill({ json: { data: { moneyBootstrap: {
        workspaceId: id,
        accounts: [
          { id: "loan-account", name: "Loans", type: "loan", systemKey: "loan", currency: "VND", balanceMinor: 0 },
          { id: "bank-account", name: "Bank", type: "checking", currency: "VND", balanceMinor: 25_000_000 },
        ],
        categories: [
          { id: "expenses", name: "Expenses", kind: "expense", parentId: null },
          { id: "loan-payment", name: "Loan payment", kind: "expense", parentId: "expenses" },
          { id: "salary", name: "Salary", kind: "income", parentId: null },
        ],
      } } } });
      return;
    }
    if (operation === "LoansInstallments") {
      const { status, cursor, limit } = request.variables?.query ?? {};
      const paid = status === "paid";
      await route.fulfill({ json: { data: { loansInstallments: {
        items: Array.from({ length: paid || cursor ? 1 : limit }, (_, index) => ({
          scheduleInstallmentId: index === 0 ? installmentId : `installment-${index}`,
          loanId: id,
          loanName: "Home renovation",
          installmentNumber: paid ? 10 : cursor ? 61 : 11 + index,
          dueDate,
          paymentMinor,
          principalMinor: 17_000_000,
          interestMinor: 2_000_000,
          balanceAfterMinor: remainingMinor,
          status: paid ? "paid" : "pending",
          paidAt: null,
          currency: "VND",
          paidWithoutTransaction: paid,
        })),
        nextCursor: cursor ? null : "next-page",
      } } } });
      return;
    }
    await route.fallback();
  });
}

for (const width of [320, 1280]) {
  for (const theme of ["light", "dark"] as const) {
    test(`Loan detail follows the Loans home statement pattern at ${width}px in ${theme}`, async ({ page }) => {
      test.skip(!hasAuthStorage(), "requires a signed-in workspace");
      await page.setViewportSize({ width, height: 850 });
      await page.addInitScript((preference) => {
        localStorage.setItem("workspace_theme", preference);
        localStorage.setItem("workspace_style", "quiet");
      }, theme);
      await page.clock.setFixedTime(new Date("2026-12-10T12:00:00Z"));
      await mockLoanDetail(page);
      await gotoAppPath(page, `/loans/${id}`);

      const summary = page.getByRole("region", { name: "Loan summary" });
      await expect(summary.getByText("Remaining balance")).toBeVisible();
      await expect(summary.getByText("720m ₫", { exact: true })).toBeVisible();
      await expect(summary.locator("[title='720.123.456₫']")).toBeVisible();
      await expect(page.locator("html.dark")).toHaveCount(theme === "dark" ? 1 : 0);

      const payment = page.getByRole("region", { name: "Next installment" });
      await expect(payment.getByRole("status")).toContainText("Payment due soon");
      const schedule = page.getByRole("region", { name: "Payment schedule" });
      const payoff = page.getByRole("region", { name: "Payoff progress" });
      const roleNames = await summary.or(payment).or(schedule).or(payoff).evaluateAll((sections) =>
        sections.map((section) => section.getAttribute("aria-label") ??
          document.getElementById(section.getAttribute("aria-labelledby") ?? "")?.textContent?.trim()),
      );
      expect(roleNames).toEqual(["Loan summary", "Next installment", "Payoff progress", "Payment schedule"]);

      const paidSeries = payoff.getByRole("button", { name: "Hide Paid from chart" });
      await expect(paidSeries).toHaveAttribute("aria-pressed", "true");
      await paidSeries.click();
      await expect(payoff.getByRole("button", { name: "Show Paid in chart" })).toHaveAttribute("aria-pressed", "false");

      await payment.getByRole("button", { name: "More payment options" }).click();
      await page.getByText("Mark paid (no transaction)", { exact: true }).click();
      const markPaid = page.getByRole("dialog", { name: "Mark paid without transaction?" });
      await expect(markPaid).toBeVisible();
      await markPaid.getByRole("button", { name: "Cancel" }).click();
      await payment.getByRole("button", { name: "Add payment to Money" }).click();
      const paymentModal = page.getByRole("dialog", { name: "Add payment to Money" });
      await expect(paymentModal).toBeVisible();
      const accounts = paymentModal.getByRole("listbox", { name: "Accounts" });
      const categories = paymentModal.getByRole("listbox", { name: "Categories" });
      await expect(accounts).toBeVisible();
      await expect(categories).toBeVisible();
      const accountSearch = paymentModal.getByRole("combobox", { name: "Search accounts" });
      await expect(accountSearch).toBeVisible();
      await expect(paymentModal.getByRole("combobox", { name: "Search categories" })).toBeVisible();
      await expect(categories.getByRole("option", { name: "Salary" })).toHaveCount(0);

      const loansAccount = accounts.getByRole("option", { name: /Loans/ });
      await expect(loansAccount).toHaveAttribute("aria-selected", "true");
      await accountSearch.fill("Bank");
      await expect(loansAccount).toHaveCount(0);
      const bank = accounts.getByRole("option", { name: /Bank/ });
      const category = categories.getByRole("option", { name: /Loan payment/ });
      await bank.click();
      await category.click();
      await expect(bank).toHaveAttribute("aria-selected", "true");
      await expect(category).toHaveAttribute("aria-selected", "true");
      const noCategory = categories.getByRole("option", { name: "No category" });
      await noCategory.click();
      await expect(noCategory).toHaveAttribute("aria-selected", "true");
      await expect(accounts).toBeVisible();
      await expect(categories).toBeVisible();
      await accountSearch.press("Escape");
      await expect(paymentModal).toBeHidden();

      const table = schedule.getByRole("table");
      await expect(table).toBeVisible();
      await expect(table).toHaveCSS("table-layout", "fixed");
      const tableFrame = schedule.getByRole("region", { name: "Installments table" });
      const sectionWidth = await schedule.evaluate((section) => section.clientWidth);
      const frameWidth = await tableFrame.evaluate((frame) => frame.clientWidth);
      expect(frameWidth).toBe(sectionWidth);
      if (width === 1280) {
        expect(await table.evaluate((element) => element.clientWidth)).toBe(frameWidth);
      }
      for (const name of ["Payment", "Interest", "Principal", "Balance after"]) {
        const column = table.getByRole("columnheader", { name, exact: true });
        expect(await column.evaluate((header) => header.clientWidth)).toBeGreaterThanOrEqual(144);
      }

      const firstHeading = table.getByRole("columnheader", { name: "#" });
      await expect(firstHeading).toHaveCSS("position", "static");
      await expect(firstHeading).toHaveCSS("font-size", "14px");
      const paymentCell = table.getByRole("row").nth(1).getByRole("cell").nth(2);
      await expect(paymentCell).toHaveCSS("padding-inline-start", "6px");
      await expect(paymentCell).toHaveCSS("vertical-align", "baseline");
      await expect(paymentCell).toHaveCSS("font-weight", "500");

      const nextPage = schedule.getByRole("button", { name: "Next", exact: true });
      await expect(nextPage).toBeVisible();
      await nextPage.click();
      await expect(schedule.getByRole("cell", { name: "61", exact: true })).toBeVisible();
      await expect(nextPage).toHaveCount(0);
      await schedule.getByRole("radio", { name: "Paid", exact: true }).click();
      await expect(schedule.getByText("No ledger entry").filter({ visible: true })).toBeVisible();
      await expect(nextPage).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
}
