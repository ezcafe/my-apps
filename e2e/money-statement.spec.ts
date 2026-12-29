import { expect, test } from "@playwright/test";
import { gotoAppPath, hasAuthStorage } from "./helpers/shell";

test("Spending shows a monthly statement and keeps the selected scope on View all", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires an authenticated Money workspace");
  await page.setViewportSize({ width: 320, height: 850 });
  const workspaceId = "00000000-0000-4000-8000-000000000001";
  const accountId = "00000000-0000-4000-8000-000000000002";
  const transactionId = "00000000-0000-4000-8000-000000000003";
  const accounts = [{ id: accountId, name: "Cash", currency: "VND", type: "cash", balanceMinor: 100000 }];
  const categories = [{ id: "refunds", name: "Refunds", kind: "income", parentId: null }];
  const merchants = [{ id: "corner-shop", name: "Corner Shop" }];
  const workspace = {
    workspaceId, defaultWorkspaceId: workspaceId, defaultCurrency: "VND", tzName: "UTC",
    needsCurrencySetup: false, accounts, categories, tags: [],
    workspaces: [{ id: workspaceId, name: "Test workspace", kind: "personal", defaultCurrency: "VND", role: "owner", isDefault: true }],
  };
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterdayFrom = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 0, 0, 0, 0).toISOString();
  const yesterdayTo = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 23, 59, 59, 999).toISOString();
  const yesterdayNoon = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 12, 0, 0, 0).toISOString();
  const yesterdayMorning = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 8, 0, 0, 0).toISOString();
  const row = {
    id: transactionId, accountId, kind: "expense", amountMinor: 50000, occurredAt: yesterdayNoon,
    categoryId: null, merchantId: null, notes: "Lunch", tagIds: [], excludeFromAnalyticsAndBudget: false,
  };
  let workspaceBudgetSet = true;
  let emptyYesterdayActivity = false;
  const capturedTransactionsQueries: Array<Record<string, unknown>> = [];
  const capturedBudgetsQueries: Array<Record<string, unknown>> = [];
  await page.route("**/api/graphql", async (route) => {
    const query: string = route.request().postDataJSON()?.query ?? "";
    const variables = route.request().postDataJSON()?.variables;
    let data: object;
    if (/query MoneyBootstrap\b/.test(query)) data = { moneyBootstrap: workspace };
    else if (/query MoneyWorkspaceState\b/.test(query)) data = { moneyWorkspaceState: workspace };
    else if (/query MoneyAnalyticsChartLookups\b/.test(query)) data = { moneyAccounts: accounts, moneyCategories: categories, moneyTags: [] };
    else if (/query MoneyAnalyticsMerchantLookups\b/.test(query)) data = { moneyMerchants: merchants };
    else if (/query MoneyFormLookups\b/.test(query)) data = { moneyAccounts: accounts, moneyCategories: categories, moneyMerchants: merchants, moneyTopAmounts: [], moneyTags: [] };
    else if (/query MoneyAnalyticsBudgets\b/.test(query)) {
      if (variables?.filters) capturedBudgetsQueries.push(variables.filters);
      data = { moneyAnalyticsBudgets: { budgets: [
        { scopeType: "category", limitAmountMinor: 999000 },
        ...(workspaceBudgetSet ? [{ scopeType: "workspace", limitAmountMinor: 2000000, currency: "VND" }] : []),
      ] } };
    }
    else if (/query MoneyAnalyticsSummary\b/.test(query)) data = { moneyAnalyticsSummary: { stats: { expenseMinor: 50000, incomeMinor: 8000000 } } };
    else if (/query MoneyTransactions\b/.test(query)) {
      const varsQuery = variables.query;
      capturedTransactionsQueries.push(varsQuery);
      const { page: requestedPage, sort, dir, from, to } = varsQuery;
      expect(sort).toBe("occurredAt");
      expect(dir).toBe("desc");
      if (emptyYesterdayActivity && from === yesterdayFrom && to === yesterdayTo) {
        data = { moneyTransactions: { data: [], total: 0, hasMore: false } };
      } else {
        const older = { ...row, id: "00000000-0000-4000-8000-000000000004", notes: "Earlier coffee", occurredAt: yesterdayMorning };
        data = { moneyTransactions: { data: requestedPage === 2 ? [older] : [row], total: 2, hasMore: requestedPage === 1 } };
      }
    }
    else if (/query MoneyTransactionById\b/.test(query)) data = { moneyTransaction: row };
    else return route.fallback();
    await route.fulfill({ json: { data } });
  });
  await gotoAppPath(page, "/money?month=2026-12");
  await expect(page.getByRole("heading", { name: "Spending", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add transaction", exact: true })).toBeVisible();
  await expect(page.getByText("50k ₫", { exact: true })).toBeVisible();
  await expect(page.getByText("50k ₫", { exact: true })).toHaveAttribute("title", "50.000₫");
  const activity = page.getByRole("region", { name: "Monthly statement" });
  const income = activity.locator("p").filter({ hasText: /^Income.*8m ₫/ });
  const budget = activity.locator("p").filter({ hasText: /^Budget.*2m ₫/ });
  await expect(income).toBeVisible();
  await expect(income.locator("[title='8.000.000₫']")).toBeVisible();
  await expect(budget).toBeVisible();
  await expect(budget.locator("[title='2.000.000₫']")).toBeVisible();
  expect((await budget.boundingBox())!.y).toBeGreaterThan((await income.boundingBox())!.y);
  workspaceBudgetSet = false;
  await page.reload();
  await expect(activity.getByText(/Income.*8m ₫/)).toBeVisible();
  await expect(activity.getByText("Budget", { exact: true })).toBeHidden();
  await expect(activity.getByRole("link", { name: /Lunch/ })).toBeVisible();
  await expect(activity.getByRole("link", { name: "View all" })).toHaveAttribute("href", "/money/transactions?scope=spending&month=2026-12");
  const monthSummary = activity.getByLabel("Choose statement month, December 2026");
  await monthSummary.press("Enter");
  const monthGroup = page.getByRole("group", { name: "Statement month" });
  await expect(monthGroup).toBeVisible();
  await expect(monthGroup.getByRole("button", { name: "December 2026", pressed: true })).toBeVisible();
  const searchInput = monthGroup.getByRole("searchbox", { name: "Search statement month" });
  await searchInput.fill("2025");
  await expect(monthGroup.getByRole("button", { name: /2025/ }).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await searchInput.press("Escape");
  await expect(monthGroup).toBeHidden();
  await expect(monthSummary).toBeFocused();
  await monthSummary.click();
  await expect(monthGroup).toBeVisible();
  await monthGroup.getByRole("button", { name: "November 2026" }).click();
  await expect(monthGroup).toBeHidden();
  await expect(page).toHaveURL(/\/money\?month=2026-11(?:&|$)/);
  await expect(activity.getByRole("link", { name: "View all" })).toHaveAttribute("href", "/money/transactions?scope=spending&month=2026-11");
  const novTxQuery = capturedTransactionsQueries.at(-1);
  expect(novTxQuery?.from).toBe(yesterdayFrom);
  expect(novTxQuery?.to).toBe(yesterdayTo);
  expect(novTxQuery?.excludeAccountTypes).toEqual(["savings", "investment", "loan"]);
  const expectedNovFrom = new Date(2026, 10, 1, 0, 0, 0, 0).toISOString();
  const expectedNovTo = new Date(2026, 10, 30, 23, 59, 59, 999).toISOString();
  await expect.poll(() => capturedBudgetsQueries.at(-1)?.from).toBe(expectedNovFrom);
  await expect.poll(() => capturedBudgetsQueries.at(-1)?.to).toBe(expectedNovTo);
  emptyYesterdayActivity = true;
  await page.reload();
  const achievementStatus = activity.getByRole("status");
  await expect(achievementStatus).toContainText("No transactions yesterday");
  await expect(achievementStatus).toContainText("Clean slate — zero spending activity yesterday.");
  await expect(activity.getByRole("link", { name: "New transaction" })).toHaveCount(0);
  emptyYesterdayActivity = false;
  await gotoAppPath(page, "/money?month=2026-12");
  await expect(activity.getByRole("link", { name: /Lunch/ })).toBeVisible();
  await activity.getByRole("link", { name: "View all" }).click();
  await expect(page.getByRole("heading", { name: "Transactions", exact: true })).toBeVisible();
  await expect(page.getByText("Spending accounts", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Older", exact: true }).click();
  await expect(page.getByRole("link", { name: /Earlier coffee/ })).toBeVisible();
  await expect(page).toHaveURL(/[?&]page=2(?:&|$)/);
  await page.reload();
  await expect(page.getByRole("link", { name: /Earlier coffee/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Older", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Newer", exact: true }).click();
  await expect(page.getByRole("link", { name: /Lunch/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("link", { name: /Earlier coffee/ })).toBeVisible();
  await gotoAppPath(page, `/money/transactions?scope=spending&month=2026-12&accountIds=${accountId}&kinds=expense`);
  await page.getByRole("link", { name: /Lunch/ }).click();
  await expect(page.getByRole("region", { name: "Transaction details" })).toContainText("Lunch");
  await page.getByRole("link", { name: /Back to activity/ }).click();
  await expect(page.getByRole("heading", { name: "Transactions", exact: true })).toBeVisible();
  const restored = new URL(page.url()).searchParams;
  expect(restored.get("accountIds")).toBe(accountId);
  expect(restored.get("kinds")).toBe("expense");
  expect(restored.get("scope")).toBe("spending");
  expect(restored.get("month")).toBe("2026-12");
  await gotoAppPath(page, `/money/transactions?month=2026-12&edit=${transactionId}`);
  await expect(page.getByRole("button", { name: "Cancel", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Filters & actions" })).toBeHidden();
  await expect(page.getByText(/^Showing Dec/)).toBeHidden();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("button", { name: "Filters & actions" })).toBeVisible();
  await gotoAppPath(page, "/money/new");
  await expect(async () => {
    await page.getByLabel("Description", { exact: true }).fill("REFUNDS FROM CASH AT CORNER SHOP #HOME 2026-12-08");
    await expect(page.getByRole("button", { name: "Transaction kind: income" })).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10000 });
  await expect(page.getByRole("button", { name: "Account: Cash" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Category: Refunds" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Date: 08/12/2026" })).toBeVisible();
  await page.getByRole("button", { name: "More", exact: true }).click();
  await expect(page.getByRole("button", { name: "Merchant: Corner Shop" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Tags" })).toHaveValue("HOME");
});
