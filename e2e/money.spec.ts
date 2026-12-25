import { expect, test, type Page } from "@playwright/test";
import {
  appMenuPanel,
  clickSoftNav,
  expectMoneyWorkspaceReady,
  gotoAppPath,
  hasAuthStorage,
  openAppMenu,
  uniqueNote,
} from "./helpers/shell";

/**
 * Money Depth C smoke + write.
 * Needs E2E_STORAGE_STATE (auth-gated). Skip without storage.
 * Mutating runs: disposable local workspace only.
 */

const SETTINGS_CHILDREN = [
  { path: "/money/settings/accounts", title: "Accounts" },
  { path: "/money/settings/categories", title: "Categories" },
  { path: "/money/settings/recurrence", title: "Recurring transactions" },
  { path: "/money/settings/budgets", title: "Budgets" },
  { path: "/money/settings/rules", title: "Rules" },
  { path: "/money/settings/merchants", title: "Merchants" },
  { path: "/money/settings/tags", title: "Tags" },
] as const;

test.describe("Money e2e", () => {
  test.skip(
    !hasAuthStorage(),
    "needs E2E_STORAGE_STATE — Money routes redirect to /login without a session",
  );

  test("recurrence settings send the displayed slot and refresh a stale schedule", async ({ page }) => {
    const expectedSlots = ["2026-12-06T08:00:00.000Z", "2026-12-07T08:00:00.000Z"];
    const submittedSlots: unknown[] = [];
    const id = "22222222-2222-4222-8222-222222222222";

    await page.route("**/api/graphql", async (route) => {
      const body = route.request().postDataJSON() as {
        query?: string;
        variables?: Record<string, unknown>;
      } | null;
      if (body?.query?.includes("query MoneyListRecurrence")) {
        return route.fulfill({ json: { data: {
          moneyRecurrenceTemplates: [{
            id, name: "Recurring test", cadence: "daily", active: true,
            nextRunAt: expectedSlots[Math.min(submittedSlots.length, 1)],
            template: { accountId: id, kind: "expense", amountMinor: 300 },
          }],
        } } });
      }
      if (body?.query?.includes("mutation MoneyRecurrenceGenerate")) {
        submittedSlots.push(body.variables?.expectedNextRunAt);
        if (submittedSlots.length === 1) {
          return route.fulfill({ json: { errors: [{
            message: "The schedule changed. Refresh recurring transactions and try again.",
            extensions: { code: "CONFLICT" },
          }] } });
        }
        return route.fulfill({ json: { data: {
          moneyRecurrenceGenerate: { transaction: {}, nextRunAt: expectedSlots[1] },
        } } });
      }
      return route.continue();
    });

    await gotoAppPath(page, "/money/settings/recurrence");
    const generate = page.getByRole("button", { name: "Generate now" });
    const refreshed = page.waitForResponse((response) =>
      submittedSlots.length === 1
      && response.url().endsWith("/api/graphql")
      && Boolean(response.request().postData()?.includes("query MoneyListRecurrence")),
    );
    await generate.click();
    await expect(page.getByText("Couldn’t generate transaction")).toBeVisible();
    await refreshed;
    await expect.poll(() => submittedSlots).toEqual([expectedSlots[0]]);
    await expect(page.getByText("Recurring test")).toBeVisible();
    await generate.click();
    await expect(page.getByText("Transaction generated from recurrence.")).toBeVisible();
    expect(submittedSlots).toEqual(expectedSlots);
  });

  test("home shows Spending heading", async ({ page }) => {
    test.setTimeout(180_000);
    await gotoAppPath(page, "/money");
    await expectMoneyWorkspaceReady(page);
    await expect(
      page.getByRole("heading", { level: 1, name: "Spending" }),
    ).toBeVisible();
    // Wait for ledger chrome so the hamburger is not clicked mid-shift.
    await expect(
      page.getByRole("status", { name: /Loading transactions/i }),
    ).toHaveCount(0, { timeout: 60_000 });

    // On Money, current-app sections show; Other apps lists peer apps.
    // Re-open if a remount collapses the panel before links assert.
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      await openAppMenu(page);
      const menu = appMenuPanel(page);
      try {
        await expect(
          menu.getByRole("link", { name: /^Spending$/i }),
        ).toBeVisible({ timeout: 10_000 });
        await expect(
          menu.getByRole("link", { name: /^Investments$/i }),
        ).toBeVisible({ timeout: 10_000 });
        await expect(
          menu.getByRole("link", { name: /^(Reports|Add transaction|Settings)$/ }),
        ).toHaveCount(0);
        return;
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError;
  });

  test("ledger first load shows transactions without waiting on summary", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await gotoAppPath(page, "/money");
    await expectMoneyWorkspaceReady(page);
    await expect(
      page.getByRole("heading", { level: 1, name: "Spending" }),
    ).toBeVisible();
    // Grill Q1 structural bar: list chrome ready; do not wait for KPI numbers.
    await expect(
      page.getByRole("status", { name: /Loading transactions/i }),
    ).toHaveCount(0, { timeout: 60_000 });
    const filtersBtn = page.getByRole("button", { name: /Filters & actions/i });
    await expect(filtersBtn).toBeVisible();
    await expect(filtersBtn).toHaveAttribute("aria-expanded", "false");
    await filtersBtn.click();
    await expect(
      page.getByRole("searchbox", { name: "Search transactions" }),
    ).toBeVisible({ timeout: 30_000 });
  });

  test("adds a transaction with a unique note", async ({ page }) => {
    test.setTimeout(180_000);
    await gotoAppPath(page, "/money?view=quick-add");
    await expectMoneyWorkspaceReady(page);
    const form = page.getByRole("region", { name: "Quick add transaction" });
    await page.getByRole("textbox", { name: "Money command bar" }).fill("1");
    await form.getByRole("button", { name: "More", exact: true }).click();
    const extras = form.getByRole("group", { name: "More details" });
    const note = uniqueNote("money");
    await extras.getByLabel("Notes").fill(note);
    await form.getByRole("button", { name: "More", exact: true }).click();
    await expect(extras).toBeHidden();
    await form.getByRole("button", { name: "More", exact: true }).click();
    await expect(extras.getByLabel("Notes")).toHaveValue(note);
    for (const field of ["Type", "Amount", "Account", "Category", "Date"]) {
      await expect(extras.getByLabel(field, { exact: true })).toHaveCount(0);
    }
    await form.getByRole("button", { name: /Confirm & Route/ }).click();
    await expect(page.getByText("Transaction added", { exact: true })).toBeVisible();
  });

  test("Summary tiles stay current after creating and editing transactions", async ({ page }) => {
    test.setTimeout(180_000);
    await gotoAppPath(page, "/money");
    await expectMoneyWorkspaceReady(page);
    const command = page.getByRole("textbox", { name: "Money command bar" });
    const expense = page.getByText("Expenses", { exact: true }).locator("..").locator("p[title]");
    const net = page.getByText("Net", { exact: true }).locator("..").locator("p[title]");
    const income = page.getByText("Income", { exact: true }).locator("..").locator("p[title]");
    await expect(expense).toBeVisible();
    await expect(net).toBeVisible();
    await expect(income).toBeVisible();

    async function addTransaction(text: string, note: string) {
      await command.fill(text);
      const form = page.getByRole("region", { name: "Quick add transaction" });
      await form.getByRole("button", { name: "More", exact: true }).click();
      await form.getByRole("group", { name: "More details" }).getByLabel("Notes").fill(note);
      await form.getByRole("button", { name: /Confirm & Route/ }).click();
      await expect(command).toHaveValue("");
      await expect(page).toHaveURL("/money");
    }

    const originalExpense = await expense.getAttribute("title");
    const originalNet = await net.getAttribute("title");
    const originalIncome = await income.getAttribute("title");
    const expenseNote = uniqueNote("summary-expense");
    await addTransaction("100", expenseNote);
    await expect(expense).not.toHaveAttribute("title", originalExpense!);
    await expect(net).not.toHaveAttribute("title", originalNet!);
    await expect(income).toHaveAttribute("title", originalIncome!);

    const addedExpense = await expense.getAttribute("title");
    const netBeforeEdit = await net.getAttribute("title");
    const row = page.getByRole("button", { name: new RegExp(`^${expenseNote}`) });
    const item = page.getByRole("listitem").filter({ has: row });
    await row.click();
    const editor = item.getByRole("region", { name: "Edit transaction" });
    await editor.getByRole("button", { name: /^Amount:/ }).click();
    const keypad = editor.getByRole("group", { name: "Tactile numeric keypad" });
    await keypad.getByRole("button", { name: "Clear", exact: true }).click();
    for (const digit of "200") {
      await keypad.getByRole("button", { name: digit, exact: true }).click();
    }
    await editor.getByRole("button", { name: "Save changes" }).click();
    await expect(editor).toHaveCount(0);
    await expect(expense).not.toHaveAttribute("title", addedExpense!);
    await expect(net).not.toHaveAttribute("title", netBeforeEdit!);

    const netBeforeIncome = await net.getAttribute("title");
    const expenseBeforeIncome = await expense.getAttribute("title");
    await addTransaction("income 250", uniqueNote("summary-income"));
    await expect(income).not.toHaveAttribute("title", originalIncome!);
    await expect(net).not.toHaveAttribute("title", netBeforeIncome!);
    await expect(expense).toHaveAttribute("title", expenseBeforeIncome!);
  });

  test("Reports opens from the widget chips and survives reload and Back", async ({ page }) => {
    test.setTimeout(180_000);
    await gotoAppPath(page, "/money");
    await page.waitForLoadState("networkidle");
    const bar = page.getByRole("region", { name: "Money command bar" });
    await bar.getByRole("button", { name: /^Reports/ }).click();
    await expect(page).toHaveURL(/\/money\?view=reports$/);
    await expect(page.getByText("Cash flow estimate", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "30 days" })).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(page.getByText("Cash flow estimate", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "30 days" })).toHaveAttribute("aria-pressed", "true");
    await page.goBack();
    await expect(page).toHaveURL(/\/money$/);
  });

  test("Accounts and Categories open from the URL and can return to Transactions", async ({ page }) => {
    test.setTimeout(180_000);
    for (const [name, view] of [["Accounts", "accounts"], ["Categories", "categories"]]) {
      await gotoAppPath(page, "/money");
      await page.waitForLoadState("networkidle");
      const bar = page.getByRole("region", { name: "Money command bar" });
      const widget = page.getByRole("region", { name, exact: true });
      await bar.getByRole("button", { name: new RegExp(`^${name}`) }).click();
      await expect(page).toHaveURL(`/money?view=${view}`);
      await expect(widget).toBeVisible();
      await page.reload();
      await page.waitForLoadState("networkidle");
      await expect(widget).toBeVisible();
      await bar.getByRole("button", { name: /^Transactions/ }).click();
      await expect(page).toHaveURL("/money?view=transactions");
      await expect(widget).toHaveCount(0);
      await page.getByRole("button", { name: /Filters & actions/ }).click();
      await expect(page.getByRole("searchbox", { name: "Search transactions" })).toBeVisible();
      await page.goBack();
      await expect(widget).toBeVisible();
      await page.goForward();
      await expect(page).toHaveURL("/money?view=transactions");
      await expect(widget).toHaveCount(0);

      const command = bar.getByRole("textbox", { name: "Money command bar" });
      await command.fill(view === "accounts" ? "a" : "c");
      await command.press("Enter");
      await expect(page).toHaveURL(`/money?view=${view}`);
      await expect(widget).toBeVisible();
    }
  });

  test("Category siblings stay together and Filters & actions has an arrow", async ({ page }) => {
    test.setTimeout(180_000);
    await gotoAppPath(page, "/money?view=categories");
    await page.waitForLoadState("networkidle");
    const categoryRegion = page.getByRole("region", { name: "Categories", exact: true });
    const rows = categoryRegion.getByRole("region", { name: "Expense", exact: true }).getByRole("listitem");
    const labels = rows.getByRole("paragraph");
    await expect(labels.first()).toBeVisible();
    const names = await labels.allTextContents();
    const childNames = names.filter((label) => label.includes(": "));
    const uniqueParents = new Set(childNames.map((label) => label.split(": ")[0]));
    expect(childNames.length).toBeGreaterThan(uniqueParents.size);
    for (const parent of uniqueParents) {
      const siblings = names.filter((name) => name.startsWith(`${parent}: `));
      const firstSibling = names.indexOf(siblings[0]);
      expect(names.slice(firstSibling, firstSibling + siblings.length)).toEqual(siblings);
    }

    const filters = page.getByRole("button", { name: /Filters & actions/ });
    const arrow = filters.locator("svg");
    await expect(arrow).toBeVisible();
    await expect(filters).toHaveAttribute("aria-expanded", "false");
    await filters.click();
    await expect(filters).toHaveAttribute("aria-expanded", "true");
    await expect(arrow).toHaveClass(/rotate-180/);
    const [parent, child] = childNames[0].split(": ");
    await page.getByRole("searchbox", { name: "Search categories" }).fill(child);
    await expect(rows.getByText(`${parent}: ${child}`, { exact: true })).toBeVisible();
    await page.getByRole("searchbox", { name: "Search categories" }).fill(parent);
    await expect(rows.getByText(`${parent}: ${child}`, { exact: true })).toBeVisible();
    await page.getByRole("searchbox", { name: "Search categories" }).clear();
    await page.getByRole("radio", { name: "Expense", exact: true }).click();
    const income = categoryRegion.getByRole("region", { name: "Income", exact: true });
    await expect(income).toBeVisible();
    await expect(income.getByText("No matching income categories.")).toBeVisible();
    await expect(rows.first()).toBeVisible();
    const parentFilter = page.getByRole("group", { name: "Category parent" });
    const parentChip = parentFilter.getByRole("button", { name: parent, exact: true });
    if (!(await parentChip.isVisible())) await parentFilter.getByRole("searchbox").fill(parent);
    await parentChip.click();
    await expect(rows.getByText(`${parent}: ${child}`, { exact: true })).toBeVisible();
    expect(await rows.getByRole("paragraph").allTextContents()).toEqual(
      names.filter((name) => name === parent || name.startsWith(`${parent}: `)),
    );
    await expect(arrow).toBeVisible();
  });

  // Task 6 Settings B: one cold hub load, then each child via hub link
  // (not deep-link only). Soft-nav back via breadcrumb cuts per-child
  // cold boots. Extra budget for webpack compile/render stalls.
  test("settings hub and every child from hub", async ({ page }) => {
    test.setTimeout(480_000);

    async function assertSettingsHub(): Promise<void> {
      await expectMoneyWorkspaceReady(page, {
        loadingGone: /Loading settings content/i,
      });
      await expect(
        page.getByRole("heading", { level: 1, name: "Money settings" }),
      ).toBeVisible();
    }

    await gotoAppPath(page, "/money?view=settings");
    await assertSettingsHub();

    for (let i = 0; i < SETTINGS_CHILDREN.length; i++) {
      const { path, title } = SETTINGS_CHILDREN[i];
      const hubLink = page
        .locator('[aria-label="Money settings"]')
        .getByRole("link", { name: title, exact: true });
      // Soft-nav under webpack compile: waitUntil commit + retry (not load).
      await clickSoftNav(
        page,
        hubLink,
        new RegExp(`${path.replace(/\//g, "\\/")}(?:\\?.*)?$`),
        120_000,
      );
      await expectMoneyWorkspaceReady(page);
      await expect(
        page.getByRole("heading", { level: 1, name: title }),
      ).toBeVisible();

      if (i < SETTINGS_CHILDREN.length - 1) {
        const settingsCrumb = page
          .getByRole("navigation", { name: "Breadcrumb" })
          .getByRole("link", { name: "Settings" });
        await clickSoftNav(
          page,
          settingsCrumb,
          /\/money\?view=settings$/,
          120_000,
        );
        await assertSettingsHub();
      }
    }
  });

  test("import entry shows Import data", async ({ page }) => {
    // Retry on ERR_ABORTED; cold import compile can exceed 2 minutes.
    test.setTimeout(240_000);
    await gotoAppPath(page, "/money/import");
    await expectMoneyWorkspaceReady(page, {
      loadingGone: /Loading import wizard/i,
    });
    await expect(
      page.getByRole("heading", { level: 1, name: "Import data" }),
    ).toBeVisible();
  });

  test("2036 stream & hairline UI across ledger presets and dark mode", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    for (const [path, heading] of [
      ["/money/bills", "Bills"],
      ["/money/savings", "Savings"],
      ["/money?view=transactions", "Transactions"],
    ] as const) {
      await gotoAppPath(page, path);
      await page.waitForLoadState("networkidle");
      await expectMoneyWorkspaceReady(page);
      await expect(
        page.getByRole("heading", { level: 1, name: heading }),
      ).toBeVisible();
      const filtersBtn = page.getByRole("button", {
        name: /Filters & actions/i,
      });
      await expect(filtersBtn).toHaveAttribute("aria-expanded", "false");
      await filtersBtn.click();
      await expect(page.getByRole("searchbox", { name: "Search transactions" })).toBeVisible();
    }

    // Verify light/dark mode toggle survives on /money
    await page.evaluate(() => {
      document.documentElement.classList.add("dark");
    });
    await expect(
      page.getByRole("searchbox", { name: "Search transactions" }),
    ).toBeVisible();
    await page.evaluate(() => {
      document.documentElement.classList.remove("dark");
    });
  });
});

async function enterQuickAdd(page: Page) {
  const input = page.getByRole("textbox", { name: "Money command bar" });
  const original = await input.elementHandle();
  await input.pressSequentially("100k lunch cash");
  await expect(input).toBeFocused();
  expect(await original?.evaluate((node) => node === document.activeElement)).toBe(true);
  await expect(page.getByRole("textbox", { name: "Natural language transaction input" })).toHaveCount(0);
  return input;
}

test.describe("Money command center regressions", () => {
  test.skip(!hasAuthStorage(), "needs an authenticated disposable Money workspace");

  for (const submit of ["Enter", "Confirm & Route"]) {
    test(`creates one VND transaction via ${submit}`, async ({ page }) => {
      const writes: unknown[] = [];
      await page.route("**/api/graphql", async (route) => {
        const body = route.request().postDataJSON();
        if (body.query?.includes("query MoneyAnalyticsChartLookups")) {
          await route.fulfill({ json: { data: {
            moneyAccounts: [
              { id: "fixture-cash", name: "Cash", type: "cash", currency: "VND", balanceMinor: 250_000 },
              { id: "fixture-bank", name: "Bank", type: "checking", currency: "VND", balanceMinor: 750_000 },
            ],
            moneyCategories: [
              { id: "fixture-food", name: "Food", kind: "expense", parentId: null },
              { id: "fixture-salary", name: "Salary", kind: "income", parentId: null },
            ],
            moneyTags: [],
          } } });
          return;
        }
        if (!body.query?.includes("mutation MoneyTransactionCreate")) {
          await route.fallback();
          return;
        }
        writes.push(body.variables.input);
        await route.fulfill({ json: { data: { moneyTransactionCreate: { id: "quick-add-test" } } } });
      });
      await gotoAppPath(page, "/money?view=quick-add");
      await expectMoneyWorkspaceReady(page);
      const input = await enterQuickAdd(page);
      await expect(page.getByRole("button", { name: "Account: Cash" })).toBeVisible();
      if (submit === "Enter") await input.press("Enter");
      else await page.getByRole("button", { name: /Confirm & Route/ }).click();
      await expect(page.getByText("Transaction added", { exact: true })).toBeVisible();
      expect(writes).toEqual([expect.objectContaining({ accountId: "fixture-cash", amountMinor: 100_000, kind: "expense", notes: "lunch cash" })]);
    });
  }

  test("VND amount shortcuts append zeros and hide for USD", async ({ page }) => {
    await page.route("**/api/graphql", async (route) => {
      const { query = "" } = route.request().postDataJSON();
      const accounts = [
        { id: "fixture-cash", name: "Cash", type: "cash", currency: "VND", balanceMinor: 250_000 },
        { id: "fixture-usd", name: "US Wallet", type: "cash", currency: "USD", balanceMinor: 2_500 },
      ];
      if (query.includes("query MoneyBootstrap")) {
        const workspaceId = "00000000-0000-4000-8000-000000000003";
        await route.fulfill({ json: { data: { moneyBootstrap: {
          workspaceId, defaultWorkspaceId: workspaceId, defaultCurrency: "VND",
          tzName: "Asia/Ho_Chi_Minh", needsCurrencySetup: false,
          workspaces: [{
            id: workspaceId, name: "Test workspace", kind: "personal", ownedByUserSub: "test-user",
            defaultCurrency: "VND", role: "owner", isDefault: true,
          }],
          accounts, categories: [], tags: [],
        } } } });
      } else if (query.includes("query MoneyAnalyticsChartLookups") || query.includes("query MoneyFormLookups") || query.includes("query MoneyAnalyticsMerchantLookups")) {
        await route.fulfill({ json: { data: {
          moneyAccounts: accounts,
          moneyCategories: [],
          moneyMerchants: [],
          moneyTags: [],
          moneyTopAmounts: [],
        } } });
      } else {
        await route.fallback();
      }
    });

    for (const theme of ["light", "dark"] as const) {
      await gotoAppPath(page, "/money/new");
      await page.evaluate((preference) => localStorage.setItem("workspace_theme", preference), theme);
      await page.reload();

      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await gotoAppPath(page, "/money/new");
        await expectMoneyWorkspaceReady(page);
        if (theme === "dark") await expect(page.locator("html")).toHaveClass(/(?:^|\s)dark(?:\s|$)/);
        else await expect(page.locator("html")).not.toHaveClass(/(?:^|\s)dark(?:\s|$)/);
        const form = page.getByRole("region", { name: "Quick add transaction" });
        const amount = form.getByRole("textbox", { name: /^Amount/ });
        const shortcuts = form.getByRole("group", { name: "VND amount shortcuts" });
        const thousand = shortcuts.getByRole("button", { name: "000", exact: true });
        await expect(thousand).toBeDisabled();
        await expect(shortcuts.getByRole("button", { name: "000.000", exact: true })).toBeDisabled();
        const hitTarget = await thousand.evaluate((button) => {
          const after = getComputedStyle(button, "::after");
          return { width: after.width, height: after.height };
        });
        expect(hitTarget).toEqual({ width: "44px", height: "44px" });
        await amount.fill("25");
        await thousand.click();
        await expect(amount).toHaveValue("25.000");
        await shortcuts.getByRole("button", { name: "000.000", exact: true }).click();
        await expect(amount).toHaveValue("25.000.000.000");
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

        await form.getByRole("button", { name: "Account: Cash" }).click();
        const picker = form.getByRole("group", { name: "Account picker" });
        await picker.getByRole("combobox", { name: "Search accounts" }).fill("US Wallet");
        await picker.getByRole("option", { name: "US Wallet" }).click();
        await expect(form.getByRole("group", { name: "VND amount shortcuts" })).toHaveCount(0);
      }
    }
  });

  test("retired widget routes forward their context", async ({ page }) => {
    for (const [legacy, target] of [
      ["/money/new?kind=investment&instrumentId=demo", "/money?view=quick-add&kind=investment&instrumentId=demo"],
      ["/money/insights?search=food", "/money?view=reports&search=food"],
      ["/money/settings", "/money?view=settings"],
      ["/money/transactions/missing?returnTo=%2Fmoney%2Fbills", "/money?view=transactions&edit=missing&returnTo=%2Fmoney%2Fbills"],
    ]) {
      await gotoAppPath(page, legacy);
      await expect(page).toHaveURL((url) => url.pathname + url.search === target);
    }
  });

  for (const openFromLink of [false, true]) {
    test(`deleting the edited transaction closes the editor (${openFromLink ? "direct link" : "opened inline"})`, async ({ page }) => {
      await page.clock.setFixedTime(Date.now() + 10 * 60_000);
      const transaction = {
        id: "b23782eb-40c6-46c6-ad52-742a5d815be7",
        accountId: "fixture-cash",
        kind: "expense",
        amountMinor: 48_000,
        occurredAt: new Date().toISOString(),
        categoryId: null,
        merchantId: null,
        notes: "Transaction to delete",
        tagIds: [],
        excludeFromAnalyticsAndBudget: false,
      };
      const deletes: string[] = [];
      await page.route("**/api/graphql", async (route) => {
        const { query = "", variables } = route.request().postDataJSON();
        if (query.includes("mutation MoneyTransactionDelete")) {
          deletes.push(variables.id);
          await route.fulfill({ json: { data: { moneyTransactionDelete: { ok: true } } } });
        } else if (query.includes("query MoneyTransactionById")) {
          await route.fulfill({ json: { data: { moneyTransaction: deletes.length ? null : transaction } } });
        } else if (query.includes("query MoneyTransactions")) {
          const data = deletes.length ? [] : [transaction];
          await route.fulfill({ json: { data: {
            moneyTransactions: { data, total: data.length, hasMore: false, page: 1, pageSize: 40 },
          } } });
        } else if (/query Money(?:AnalyticsChart|Form)Lookups/.test(query)) {
          await route.fulfill({ json: { data: {
            moneyAccounts: [{ id: transaction.accountId, name: "Cash", type: "cash", currency: "VND", balanceMinor: 100_000 }],
            moneyCategories: [], moneyMerchants: [], moneyTags: [], moneyTopAmounts: [],
          } } });
        } else {
          await route.fallback();
        }
      });

      await gotoAppPath(page, `/money?view=transactions${openFromLink ? "&edit=" + transaction.id : ""}`);
      await expectMoneyWorkspaceReady(page);
      const row = page.getByRole("button", { name: /^Transaction to delete/ });
      const item = page.getByRole("listitem").filter({ has: row });
      if (!openFromLink) await row.click();
      const editor = item.getByRole("region", { name: "Edit transaction" });
      await expect(editor.getByRole("button", { name: "Save changes" })).toBeVisible();
      await page.evaluate(() => {
        const seen = document.body.dataset;
        const observer = new MutationObserver(() => {
          if (document.body.textContent?.includes("Couldn’t load transaction")) {
            seen.deleteLoadError = "true";
            observer.disconnect();
          }
        });
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
      });
      await item.getByRole("button", { name: "Delete", exact: true }).click();
      await page.getByRole("dialog", { name: "Delete transaction?" })
        .getByRole("button", { name: "Delete", exact: true }).click();

      await expect(page.getByText("Transaction removed.", { exact: true })).toBeVisible();
      await expect(page).toHaveURL((url) => url.searchParams.get("view") === "transactions" && !url.searchParams.has("edit"));
      await expect(editor).toHaveCount(0);
      await expect(row).toHaveCount(0);
      await expect(page.getByText("Couldn’t load transaction", { exact: true })).toHaveCount(0);
      expect(await page.evaluate(() => document.body.dataset.deleteLoadError)).toBeUndefined();
      expect(deletes).toEqual([transaction.id]);
    });
  }

  test("Clicking a transaction opens its editor in the original row", async ({ page }) => {
    test.setTimeout(180_000);
    // Let the mocked client queries replace any fresh server-prefetched records.
    await page.clock.setFixedTime(Date.now() + 10 * 60_000);
    await page.emulateMedia({ colorScheme: "light" });
    await page.addInitScript(() => localStorage.setItem("workspace_theme", "system"));
    const transaction = {
      id: "c77bff58-0bdf-4c4c-8efa-d2f8e897e776", accountId: "fixture-cash", kind: "expense",
      amountMinor: 48_000, occurredAt: "2026-12-01T12:00:00.000Z", categoryId: "food",
      merchantId: null, notes: "Full edit fixture", tagIds: [], excludeFromAnalyticsAndBudget: false,
    };
    const writes: string[] = [];
    const lookups = {
      moneyAccounts: [{ id: transaction.accountId, name: "Cash", currency: "VND", type: "cash", balanceMinor: 100_000 }],
      moneyCategories: [{ id: "food", name: "Food", parentId: null, kind: "expense" }],
      moneyMerchants: [], moneyTags: [], moneyTopAmounts: [],
    };
    await page.route("**/api/graphql", async (route) => {
      const { query = "" } = route.request().postDataJSON();
      if (query.includes("query MoneyBootstrap")) {
        const workspaceId = "00000000-0000-4000-8000-000000000003";
        await route.fulfill({ json: { data: { moneyBootstrap: {
          workspaceId, defaultWorkspaceId: workspaceId, defaultCurrency: "VND",
          tzName: "Asia/Ho_Chi_Minh", needsCurrencySetup: false,
          workspaces: [{
            id: workspaceId, name: "Test workspace", kind: "personal", ownedByUserSub: "test-user",
            defaultCurrency: "VND", role: "owner", isDefault: true,
          }],
          accounts: lookups.moneyAccounts, categories: lookups.moneyCategories, tags: [],
        } } } });
      } else if (/mutation MoneyTransaction(?:Create|Update|Delete)/.test(query)) {
        writes.push(query);
        await route.fulfill({ json: { errors: [{ message: "Unexpected transaction write" }] } });
      } else if (query.includes("query MoneyTransactions")) {
        await route.fulfill({ json: { data: {
          moneyTransactions: { data: [transaction], total: 1, hasMore: false, page: 1, pageSize: 40 },
        } } });
      } else if (query.includes("query MoneyTransactionById")) {
        await route.fulfill({ json: { data: { moneyTransaction: transaction } } });
      } else if (/query Money(?:AnalyticsChart|Form)Lookups/.test(query)) {
        await route.fulfill({ json: { data: lookups } });
      } else {
        await route.fallback();
      }
    });

    const row = page.getByRole("button", { name: /^Full edit fixture/ });
    const item = page.getByRole("listitem").filter({ has: row });
    const editor = item.getByRole("region", { name: "Edit transaction" });
    async function openEditor() {
      const original = await item.elementHandle();
      await row.click();
      const cancel = editor.getByRole("button", { name: "Cancel" });
      await expect(cancel).toBeVisible();
      const remove = editor.getByRole("button", { name: "Delete", exact: true });
      await expect(remove).toBeVisible();
      expect(await remove.evaluate((node) => node.nextElementSibling?.textContent?.trim())).toBe("Cancel");
      await expect(item.getByRole("group", { name: "Quick category" })).toHaveCount(0);
      await expect(item.getByRole("link", { name: "Full edit" })).toHaveCount(0);
      await expect(item.getByRole("heading", { name: "Quick add transaction" })).toHaveCount(0);
      expect(await original?.evaluate((node) => node.isConnected && !!node.querySelector('section[aria-label="Edit transaction"]'))).toBe(true);
      return original;
    }

    await gotoAppPath(page, "/money?view=transactions");
    const originalUrl = page.url();
    const original = await openEditor();
    await expect(page).toHaveURL((url) => url.searchParams.get("edit") === transaction.id);
    await page.goBack();
    await expect(page).toHaveURL(originalUrl);
    await expect(editor).toHaveCount(0);
    expect(await original?.evaluate((node) => node.isConnected)).toBe(true);
    await page.goForward();
    await expect(editor.getByRole("button", { name: "Cancel" })).toBeVisible();
    await editor.getByRole("button", { name: "Cancel" }).click();
    await expect(page).toHaveURL(originalUrl);
    await expect(editor).toHaveCount(0);

    await page.emulateMedia({ colorScheme: "dark" });
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await openEditor();
    await editor.getByRole("button", { name: "Cancel" }).click();
    await expect(editor).toHaveCount(0);
    await expect(page).toHaveURL(originalUrl);

    for (const [path, command] of [["/money", ""], ["/money", "a cash"], ["/money", "c food"], ["/money/bills", ""], ["/money/savings", ""]]) {
      await gotoAppPath(page, path);
      await expectMoneyWorkspaceReady(page);
      if (command) await page.getByRole("textbox", { name: "Money command bar" }).fill(command);
      const originalUrl = page.url();
      const historyLength = await page.evaluate(() => history.length);
      await openEditor();
      await expect(page).toHaveURL(originalUrl);
      await editor.getByRole("button", { name: "Cancel" }).click();
      await expect(editor).toHaveCount(0);
      await expect(page).toHaveURL(originalUrl);
      expect(await page.evaluate(() => history.length)).toBe(historyLength);
    }

    expect(writes).toEqual([]);
  });

  test("mobile command text stays beside the badge as the same input changes modes", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 820 });
    await gotoAppPath(page, "/money?view=transactions");
    const bar = page.getByRole("region", { name: "Money command bar" });
    const input = bar.getByRole("textbox", { name: "Money command bar" });
    const original = await input.elementHandle();
    for (const [value, mode] of [["", "Transactions"], ["a", "Accounts"], ["t", "Transactions"]]) {
      if (value) await input.fill(value);
      const badge = bar.getByTitle(mode, { exact: true });
      await expect(badge).toBeVisible();
      const badgeBox = (await badge.boundingBox())!;
      const inputBox = (await input.boundingBox())!;
      expect(inputBox.x + inputBox.width).toBeLessThanOrEqual(badgeBox.x);
      expect(inputBox.width).toBeGreaterThan(120);
      expect(await original?.evaluate((node) => node === document.getElementById("money-command-input"))).toBe(true);
    }
    await expect(input).toBeFocused();
    await expect(bar.getByRole("button", { name: "Clear command" })).toBeVisible();
  });

  test("detail Edit stays on the page and supports VND chips, save, cancel, and delete", async ({ page }) => {
    test.setTimeout(90_000);
    const id = "c77bff58-0bdf-4c4c-8efa-d2f8e897e776";
    let transaction = {
      id, kind: "expense", occurredAt: "2026-12-01T12:00:00.000Z",
      accountId: "fixture-cash", amountMinor: 48_000,
      notes: "Fixture groceries", categoryId: null, merchantId: null,
      tagIds: [], excludeFromAnalyticsAndBudget: false,
    };
    const edits: unknown[] = [];
    const deletes: unknown[] = [];
    await page.route("**/api/graphql", async (route) => {
      const { query = "", variables } = route.request().postDataJSON();
      if (query.includes("query MoneyBootstrap")) {
        const workspaceId = "00000000-0000-4000-8000-000000000003";
        const accounts = [{ id: transaction.accountId, name: "Cash", type: "cash", currency: "VND", balanceMinor: 250_000 }];
        await route.fulfill({ json: { data: { moneyBootstrap: {
          workspaceId, defaultWorkspaceId: workspaceId, defaultCurrency: "VND",
          tzName: "Asia/Ho_Chi_Minh", needsCurrencySetup: false,
          workspaces: [{
            id: workspaceId, name: "Test workspace", kind: "personal", ownedByUserSub: "test-user",
            defaultCurrency: "VND", role: "owner", isDefault: true,
          }],
          accounts, categories: [], tags: [],
        } } } });
      } else if (query.includes("query MoneyTransactionById")) {
        await route.fulfill({ json: { data: { moneyTransaction: variables.id === id && deletes.length === 0 ? transaction : null } } });
      } else if (query.includes("query MoneyAnalyticsChartLookups") || query.includes("query MoneyFormLookups")) {
        await route.fulfill({ json: { data: {
          moneyAccounts: [{ id: transaction.accountId, name: "Cash", type: "cash", currency: "VND", balanceMinor: 250_000 }],
          moneyCategories: [],
          moneyMerchants: [{ id: "fixture-merchant", name: "Corner shop" }],
          moneyTags: [{ id: "fixture-tag", name: "Groceries" }],
          moneyTopAmounts: [],
        } } });
      } else if (query.includes("mutation MoneyTransactionUpdate")) {
        edits.push(variables);
        transaction = { ...transaction, ...variables.input };
        await route.fulfill({ json: { data: { moneyTransactionUpdate: transaction } } });
      } else if (query.includes("mutation MoneyTransactionDelete")) {
        deletes.push(variables.id);
        await route.fulfill({ json: { data: { moneyTransactionDelete: { ok: true } } } });
      } else {
        await route.fallback();
      }
    });
    await gotoAppPath(page, `/money/transactions/${id}?returnTo=%2Fmoney%2Fbills`);
    await expect(page).toHaveURL((url) => url.pathname === `/money/transactions/${id}` && url.searchParams.get("returnTo") === "/money/bills");
    await expect(page.getByRole("region", { name: "Transaction details" })).toBeVisible();
    for (const theme of ["light", "dark"] as const) {
      await page.evaluate((preference) => localStorage.setItem("workspace_theme", preference), theme);
      await page.reload();
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await gotoAppPath(page, `/money/transactions/${id}?returnTo=%2Fmoney%2Fbills`);
        if (theme === "dark") await expect(page.locator("html")).toHaveClass(/(?:^|\s)dark(?:\s|$)/);
        else await expect(page.locator("html")).not.toHaveClass(/(?:^|\s)dark(?:\s|$)/);
        await page.getByRole("button", { name: "Edit", exact: true }).click();
        const visualEditor = page.getByRole("region", { name: "Edit transaction" });
        const shortcuts = visualEditor.getByRole("group", { name: "VND amount shortcuts" });
        const shortcut = shortcuts.getByRole("button", { name: "000", exact: true });
        await expect(shortcut).toBeVisible();
        expect(await shortcut.evaluate((button) => getComputedStyle(button, "::after").width)).toBe("44px");
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await visualEditor.getByRole("button", { name: "Cancel", exact: true }).click();
      }
    }
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `/money/transactions/${id}` && url.searchParams.get("returnTo") === "/money/bills");
    const editor = page.getByRole("region", { name: "Edit transaction" });
    await expect(editor.getByRole("button", { name: "Save changes" })).toBeVisible();
    const amount = editor.getByRole("textbox", { name: /^Amount/ });
    await expect(amount).toHaveValue("48.000");
    await editor.getByRole("group", { name: "VND amount shortcuts" }).getByRole("button", { name: "000", exact: true }).click();
    await expect(amount).toHaveValue("48.000.000");
    await editor.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(page.getByRole("region", { name: "Transaction details" })).toBeVisible();
    expect(edits).toEqual([]);

    await page.getByRole("button", { name: "Edit", exact: true }).click();
    const reopenedEditor = page.getByRole("region", { name: "Edit transaction" });
    await reopenedEditor.getByRole("button", { name: "More", exact: true }).click();
    const moreDetails = reopenedEditor.getByRole("group", { name: "More details" });
    await moreDetails.getByRole("button", { name: /^Merchant:/ }).click();
    const merchantPicker = moreDetails.getByRole("group", { name: "Merchant picker" });
    await merchantPicker.getByRole("combobox", { name: "Search merchants" }).fill("Corner shop");
    await merchantPicker.getByRole("option", { name: "Corner shop" }).click();
    await editor.getByText("Groceries", { exact: true }).click();
    await reopenedEditor.getByText("Exclude from Analytics and budget", { exact: true }).click();
    await expect(editor.getByRole("checkbox", { name: "Groceries" })).toBeChecked();
    await expect(reopenedEditor.getByRole("checkbox", { name: "Exclude from Analytics and budget" })).toBeChecked();
    await expect(reopenedEditor.getByLabel("Description")).toHaveValue("Fixture groceries");
    await reopenedEditor.getByLabel("Description").fill("Updated fixture groceries");
    await reopenedEditor.getByRole("button", { name: "Save changes" }).click();
    await expect.poll(() => edits).toEqual([expect.objectContaining({ id, input: expect.objectContaining({
      notes: "Updated fixture groceries",
      merchantId: "fixture-merchant",
      tagIds: ["fixture-tag"],
      excludeFromAnalyticsAndBudget: true,
    }) })]);
    await expect(page.getByRole("region", { name: "Transaction details" })).toBeVisible();
    await expect(page.getByText("Updated fixture groceries", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Edit", exact: true }).click();
    const deleteEditor = page.getByRole("region", { name: "Edit transaction" });
    await deleteEditor.getByRole("button", { name: "Delete", exact: true }).click();
    const confirm = page.getByRole("dialog", { name: "Delete transaction?" });
    await expect(confirm).toBeVisible();
    await confirm.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(confirm).toHaveCount(0);
    expect(deletes).toEqual([]);
    await deleteEditor.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("dialog", { name: "Delete transaction?" }).getByRole("button", { name: "Delete", exact: true }).click();
    await expect.poll(() => deletes).toEqual([id]);
    await expect(page).toHaveURL(/\/money\/bills$/, { timeout: 45_000 });
  });


  test("selection controls remain centered in both themes", async ({ page }, testInfo) => {
    for (const theme of ["light", "dark"]) {
      await gotoAppPath(page, "/settings");
      const appearance = page.getByRole("radiogroup", { name: "Appearance mode" });
      await appearance.getByRole("radio", { name: theme === "dark" ? "Dark" : "Light" }).click();
      await gotoAppPath(page, "/money?view=transactions");
      if (theme === "dark") await expect(page.locator("html")).toHaveClass(/(?:^|\s)dark(?:\s|$)/);
      else await expect(page.locator("html")).not.toHaveClass(/(?:^|\s)dark(?:\s|$)/);
      await page.getByRole("button", { name: "Filters & actions" }).click();

      for (const label of ["Select", "Done"]) {
        const button = page.getByRole("button", { name: label, exact: true });
        await expect(button).toBeVisible();
        const offset = await button.evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          const text = range.getBoundingClientRect();
          const box = element.getBoundingClientRect();
          return Math.abs(text.y + text.height / 2 - box.y - box.height / 2);
        });
        expect(offset).toBeLessThanOrEqual(2);
        await testInfo.attach(`${theme}-${label}`, { body: await button.screenshot(), contentType: "image/png" });
        await button.click();
      }
    }
  });

});
