import { expect, test, type Locator } from "@playwright/test";
import { gotoAppPath, hasAuthStorage } from "./helpers/shell";

const pages = [
  ...["accounts", "categories", "merchants", "tags", "budgets", "rules", "recurrence"].map(
    (page) => `/money/settings/${page}`,
  ),
  "/money/import",
  "/money/import/all",
];

test.describe("Money 2036 settings and imports", () => {
  test.skip(!hasAuthStorage(), "requires an authenticated Money workspace");

  for (const path of pages) {
    test(`${path} uses the flat Money page in light and dark`, async ({ page }) => {
      test.setTimeout(180_000);
      await gotoAppPath(page, path);
      const content = page.locator(".money-foldable-safe.max-w-4xl").filter({
        has: page.getByRole("heading"),
      }).first();
      await expect(content).toBeVisible();
      for (const theme of ["light", "dark"]) {
        await page.evaluate((value) => {
          document.documentElement.dataset.style = "2036";
          document.documentElement.classList.toggle("dark", value === "dark");
        }, theme);
        await expect(content).toBeVisible();
        await expect(content).toHaveCSS("container-type", "inline-size");
        const surface = await content.evaluate((element) => {
          const styles = getComputedStyle(element);
          const backdrop = getComputedStyle(document.body).backgroundColor;
          return {
            framed: styles.borderTopWidth === "1px" && parseFloat(styles.borderTopLeftRadius) > 0,
            padded: parseFloat(styles.paddingTop) >= 16,
            distinct: styles.backgroundColor !== "rgba(0, 0, 0, 0)" && styles.backgroundColor !== backdrop,
          };
        });
        expect(surface).toEqual({ framed: false, padded: false, distinct: false });
      }
    });
  }
});

for (const mobile of [false, true]) {
  test(`Money 2036 inline pickers can be used on ${mobile ? "mobile" : "desktop"}`, async ({ page }) => {
    test.skip(!hasAuthStorage(), "requires an authenticated Money workspace");
    test.setTimeout(75_000);
    page.setDefaultTimeout(15_000);
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1280, height: 850 });
    await page.route("**/api/graphql", async (route) => {
      if (route.request().postDataJSON()?.query?.includes("query MoneyAnalyticsMerchantLookups")) {
        await route.fulfill({ json: { data: {
          moneyMerchants: [{ id: "style-shop", name: "Style shop", usageCount: 1 }],
        } } });
        return;
      }
      await route.fallback();
    });
    const layoutStyle = (locator: Locator) => locator.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.minHeight, style.fontSize, style.padding, style.borderRadius];
    });
    await gotoAppPath(page, "/money?view=transactions");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Filters & actions" }).click();
    const filters = page.getByRole("region", { name: "Analytics filters" });
    const accountFilter = filters.getByRole("button", { name: "Accounts", exact: true });
    const expectedPillStyle = await layoutStyle(accountFilter);
    await accountFilter.click();
    const expectedChipStyle = await layoutStyle(
      filters.getByRole("group", { name: "Filter by accounts" }).getByRole("button").first(),
    );

    await gotoAppPath(page, "/money?view=quick-add");
    await page.waitForLoadState("networkidle");
    const quickAdd = page.getByRole("region", { name: "Quick add transaction" });
    for (const theme of ["light", "dark"]) {
      await page.evaluate((value) => {
        document.documentElement.dataset.style = "2036";
        document.documentElement.classList.toggle("dark", value === "dark");
      }, theme);

      const expenseButton = quickAdd.getByRole("button", { name: "Transaction kind: expense" });
      expect(await layoutStyle(expenseButton)).toEqual(expectedPillStyle);

      for (const name of ["Account", "Category"]) {
        expect(await layoutStyle(quickAdd.getByRole("button", { name: new RegExp(`^${name}:`) })))
          .toEqual(expectedPillStyle);
      }

      const category = quickAdd.getByRole("button", { name: /^Category:/ });
      await category.click();
      const categoryPicker = quickAdd.getByRole("group", { name: "Category picker" });
      const autoCategory = categoryPicker.getByRole("option", { name: "Auto", exact: true });
      await expect(autoCategory).toBeVisible();
      expect(await layoutStyle(autoCategory)).toEqual(expectedChipStyle);
      await expect(categoryPicker.getByRole("button", { name: "Done" })).toBeVisible();
      const date = quickAdd.getByRole("button", { name: /^Date:/ });
      expect((await categoryPicker.boundingBox())!.y).toBeGreaterThan((await date.boundingBox())!.y);
      await expect(quickAdd.getByRole("dialog")).toHaveCount(0);
      const search = categoryPicker.getByRole("combobox", { name: "Search categories" });
      await expect(search).toBeFocused();
      await search.fill("no-such-category-2036");
      await expect(categoryPicker.getByRole("status")).toHaveText("No matching choices.");
      await search.press("Escape");
      await expect(categoryPicker).toHaveCount(0);
      await expect(category).toBeFocused();

      const account = quickAdd.getByRole("button", { name: /^Account:/ });
      await account.click();
      const accountPicker = quickAdd.getByRole("group", { name: "Account picker" });
      const accountSearch = accountPicker.getByRole("combobox", { name: "Search accounts" });
      await expect(accountSearch).toBeFocused();
      const accountName = await account.getAttribute("aria-label");
      await accountSearch.fill("no-such-account-2036");
      await expect(accountPicker.getByRole("status")).toHaveText("No matching choices.");
      await expect(accountPicker.getByRole("option")).toHaveCount(0);
      await expect(account).toHaveAttribute("aria-label", accountName!);
      await accountSearch.clear();
      const choice = accountPicker.getByRole("option").first();
      await expect(choice).toBeVisible();
      expect(await layoutStyle(choice)).toEqual(expectedChipStyle);
      await choice.click();
      await expect(account).toBeFocused();

      await expect(quickAdd.getByRole("button", { name: /^Merchant:/ })).toHaveCount(0);
      await quickAdd.getByRole("button", { name: "More", exact: true }).click();
      const details = quickAdd.getByRole("group", { name: "More details", exact: true });
      expect(await layoutStyle(quickAdd.getByRole("button", { name: "More", exact: true }))).toEqual(expectedPillStyle);
      const merchant = details.getByRole("button", { name: /^Merchant:/ });
      expect(await layoutStyle(merchant)).toEqual(expectedPillStyle);
      await merchant.click();
      const merchantPicker = details.getByRole("group", { name: "Merchant picker" });
      const merchantSearch = merchantPicker.getByRole("combobox", { name: "Search merchants" });
      const shop = merchantPicker.getByRole("option", { name: "Style shop" });
      await expect(shop).toBeVisible();
      expect(await layoutStyle(shop)).toEqual(expectedChipStyle);
      await merchantSearch.fill("style");
      await merchantSearch.press("ArrowUp");
      await merchantSearch.press("ArrowDown");
      await merchantSearch.press("Enter");
      await expect(merchant).toHaveAccessibleName("Merchant: Style shop");
      await merchant.click();
      await expect(merchantPicker.getByRole("option", { name: "Style shop" }))
        .toHaveAttribute("aria-selected", "true");
      await quickAdd.getByRole("button", { name: "More", exact: true }).click();
      await expect(merchant).toHaveCount(0);
      await quickAdd.getByRole("button", { name: "More", exact: true }).click();
      await expect(merchant).toHaveAccessibleName("Merchant: Style shop");
      await expect(merchantPicker).toHaveCount(0);
      await merchant.click();
      await merchantPicker.getByRole("option", { name: "No merchant" }).click();
      await quickAdd.getByRole("button", { name: "More", exact: true }).click();
    }
  });
}

async function controlStyle(locator: Locator) {
  await expect(locator).toBeVisible();
  return locator.evaluate((element) => {
    const css = getComputedStyle(element);
    return [css.backgroundColor, css.borderRadius, css.borderWidth, css.fontSize, css.paddingBlockStart];
  });
}

test("Money 2036 keypad, date, and details keep their dashboard styles", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires an authenticated Money workspace");
  test.setTimeout(180_000);
  await gotoAppPath(page, "/money");
  await page.getByRole("textbox", { name: "Money command bar" }).fill("250");
  const quickAdd = page.getByRole("region", { name: "Quick add transaction" });
  await quickAdd.getByRole("button", { name: /^Amount:/ }).click();
  const keypad = quickAdd.getByRole("group", { name: "Tactile numeric keypad" });
  const digitStyle = await controlStyle(keypad.getByRole("button", { name: "1", exact: true }));
  await quickAdd.getByRole("button", { name: /^Date:/ }).click();
  const datePicker = quickAdd.getByRole("group", { name: "Date picker" });
  const day = datePicker.getByRole("button", { name: /^\d{2}\/\d{2}\/\d{4}$/, pressed: false }).first();
  expect(await controlStyle(day)).toEqual(digitStyle);

  await page.evaluate(() => document.documentElement.classList.add("dark"));
  const darkDayStyle = await controlStyle(day);
  await quickAdd.getByRole("button", { name: /^Amount:/ }).click();
  expect(await controlStyle(keypad.getByRole("button", { name: "1", exact: true }))).toEqual(darkDayStyle);
  await page.evaluate(() => document.documentElement.classList.remove("dark"));

  await quickAdd.getByRole("button", { name: "More", exact: true }).click();
  const inputStyle = await controlStyle(quickAdd.getByRole("textbox", { name: "Tags" }));

  await gotoAppPath(page, "/money/settings/categories");
  await page.waitForLoadState("networkidle");
  expect(await controlStyle(page.getByRole("textbox", { name: "Name", exact: true }).last())).toEqual(inputStyle);
  const settingsPicker = page.getByRole("group", { name: "Parent category" }).last();
  const topLevel = settingsPicker.getByRole("button", { name: "Top-level category" });
  await expect(topLevel).toBeVisible();
  await topLevel.click();
  await expect(topLevel).toHaveAttribute("aria-pressed", "true");

  await gotoAppPath(page, "/money/settings/budgets");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Add budget", exact: true }).click();
  await page.getByRole("group", { name: "Scope", exact: true }).first()
    .getByRole("button", { name: "Account", exact: true }).click();
  const budgetAccount = page.getByRole("group", { name: "Account", exact: true }).first().getByRole("button").first();
  await expect(budgetAccount).toBeVisible();
});

test.describe("Money 2036 page actions", () => {
  test.skip(!hasAuthStorage(), "requires an authenticated Money workspace");

  test("previews and confirms a CSV after an import error", async ({ page }) => {
    test.setTimeout(180_000);
    let importRequests = 0;
    await page.route("**/api/money/import/merchants", async (route) => {
      importRequests++;
      await route.fulfill(importRequests === 1
        ? { status: 422, json: { error: "Import failed" } }
        : { json: { data: { created: 1 } } });
    });

    await gotoAppPath(page, "/money/import");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Merchants", exact: true }).click();
    await page.getByLabel("CSV file").setInputFiles({
      name: "merchants.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("name\nTest merchant\n"),
    });
    const csvColumn = page.getByRole("columnheader", { name: "CSV column" });
    await expect(csvColumn).toHaveCSS("font-size", "14px");
    await expect(csvColumn).toHaveCSS("font-weight", "600");
    await expect(csvColumn).toHaveCSS("padding-top", "8px");
    await page.getByRole("button", { name: "Continue to review" }).click();
    await expect(page.getByRole("heading", { name: "Review import" })).toBeVisible();

    const confirm = page.getByRole("button", { name: "Import 1 merchants" });
    await confirm.click();
    await expect(page.getByText("Import failed", { exact: true })).toBeVisible();
    await confirm.click();
    await expect(page.getByText("Imported 1 row(s).", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Choose import type" })).toBeVisible();
    expect(importRequests).toBe(2);
  });

  test("previews and confirms a ZIP after a preview error", async ({ page }) => {
    test.setTimeout(180_000);
    let previewRequests = 0;
    await page.route("**/api/money/import/all/preview", async (route) => {
      previewRequests++;
      await route.fulfill(previewRequests === 1
        ? { status: 422, json: { error: "Preview failed" } }
        : { json: { previewId: "preview", presentKinds: ["accounts"], counts: { accounts: 2 } } });
    });
    await page.route("**/api/money/import/all/commit", async (route) => {
      expect(route.request().postDataJSON()).toEqual({ previewId: "preview" });
      await route.fulfill({ json: { committedKinds: ["accounts"] } });
    });

    await gotoAppPath(page, "/money/import/all");
    await page.waitForLoadState("networkidle");
    const preview = page.getByRole("button", { name: "Preview", exact: true });
    const confirm = page.getByRole("button", { name: "Confirm import" });
    await expect(preview).toBeDisabled();
    await expect(confirm).toBeDisabled();
    await page.getByLabel("ZIP file").setInputFiles({
      name: "money.zip",
      mimeType: "application/zip",
      buffer: Buffer.from("ZIP fixture for the mocked preview"),
    });
    await preview.click();
    await expect(page.getByText("Preview failed", { exact: true }).first()).toBeVisible();
    await expect(confirm).toBeDisabled();
    await preview.click();
    await expect(page.getByText("(2 rows)", { exact: true })).toBeVisible();
    await confirm.click();
    await expect(page.getByText("Import complete", { exact: true })).toBeVisible();
    await expect(confirm).toBeDisabled();
  });

  test("adds and edits a merchant through the settings form", async ({ page }) => {
    test.setTimeout(180_000);
    let name = "";
    await page.route("**/api/graphql", async (route) => {
      const { query, variables } = route.request().postDataJSON();
      if (/query MoneyListMerchants\b/.test(query)) {
        await route.fulfill({ json: { data: { moneyMerchants: name ? [{ id: "merchant", name }] : [] } } });
      } else if (/mutation MoneyMerchant(Create|Update)\b/.test(query)) {
        name = variables.input.name;
        const key = query.includes("MoneyMerchantCreate") ? "moneyMerchantCreate" : "moneyMerchantUpdate";
        await route.fulfill({ json: { data: { [key]: { id: "merchant", name } } } });
      } else {
        await route.continue();
      }
    });

    await gotoAppPath(page, "/money/settings/merchants");
    await page.waitForLoadState("networkidle");
    await page.getByRole("textbox", { name: "Name" }).fill("First merchant");
    await page.getByRole("button", { name: "Add merchant" }).click();
    const row = page.getByRole("listitem").filter({ hasText: "First merchant" });
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Edit" }).click();
    await page.getByRole("listitem").filter({ has: page.getByRole("button", { name: "Save", exact: true }) })
      .getByRole("textbox", { name: "Name" }).fill("Edited merchant");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Edited merchant", { exact: true })).toBeVisible();
  });
});

test("Money settings shows selectable chips instead of a scope menu", async ({ page }) => {
  test.setTimeout(120_000);
  test.skip(!hasAuthStorage(), "requires an authenticated Money workspace");
  await gotoAppPath(page, "/money/settings/budgets");
  await page.waitForLoadState("networkidle");
  const scope = page.getByRole("group", { name: "Scope", exact: true }).first();
  await scope.getByRole("button", { name: "Account", exact: true }).click();
  await expect(scope.getByRole("button", { name: "Account", pressed: true })).toBeVisible();
});

test("Money distribution returns data for the reported December range", async ({ request, baseURL }) => {
  test.skip(!hasAuthStorage(), "requires an authenticated Money workspace");
  const fields = ["moneyAnalyticsDistribution", "moneyAnalyticsInsights"];
  const response = await request.post("/api/graphql", {
    headers: { origin: new URL(baseURL ?? "http://localhost:3000").origin },
    data: {
      query: `query MoneyAnalyticsDecember($filters: AnalyticsFiltersInput!) {
        ${fields.map((field) => `${field}(filters: $filters)`).join("\n")}
      }`,
      variables: { filters: { from: "2026-11-30T17:00:00.000Z", to: "2026-12-31T16:59:59.999Z" } },
    },
  });
  expect(response.ok()).toBe(true);
  const result = await response.json();
  expect(result.errors).toBeUndefined();
  for (const field of fields) expect(result.data[field]).toBeTruthy();
});

for (const theme of ["light", "dark"]) {
  test(`Money category dot keeps its color after searching in ${theme}`, async ({ page }) => {
    test.skip(!hasAuthStorage(), "requires an authenticated Money workspace");
    await page.addInitScript((preference) => {
      localStorage.setItem("workspace_theme", preference);
    }, theme);
    const categories = ["Groceries", "Transport"].map((name, index) => ({
      id: `00000000-0000-4000-8000-00000000000${index + 1}`,
      name,
      kind: "expense",
      parentId: null,
      usageCount: 0,
    }));
    const workspaceId = "00000000-0000-4000-8000-000000000003";
    const tzName = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
    await page.route("**/api/graphql", async (route) => {
      const query = route.request().postDataJSON()?.query ?? "";
      if (/query MoneyBootstrap\b/.test(query)) {
        await route.fulfill({ json: { data: { moneyBootstrap: {
          workspaceId,
          defaultWorkspaceId: workspaceId,
          defaultCurrency: "VND",
          tzName,
          needsCurrencySetup: false,
          workspaces: [{
            id: workspaceId,
            name: "Test workspace",
            kind: "personal",
            ownedByUserSub: "test-user",
            defaultCurrency: "VND",
            role: "owner",
            isDefault: true,
          }],
          accounts: [],
          categories,
          tags: [],
        } } } });
      } else if (/query MoneyAnalyticsChartLookups\b/.test(query)) {
        await route.fulfill({ json: { data: {
          moneyAccounts: [],
          moneyCategories: categories,
          moneyTags: [],
        } } });
      } else {
        await route.fallback();
      }
    });

    await gotoAppPath(page, "/money?view=categories");
    if (theme === "dark") {
      await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    } else {
      await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    }
    const rows = page.getByRole("region", { name: "Expense", exact: true }).getByRole("listitem");
    await expect(rows).toHaveCount(2);
    const transport = rows.filter({ hasText: "Transport" });
    await expect(rows.last()).toHaveText(/Transport/);
    const dot = transport.locator("span[aria-hidden][style]");
    const color = await dot.evaluate((element) => getComputedStyle(element).backgroundColor);

    await page.getByRole("button", { name: "Filters & actions" }).click();
    await page.getByRole("searchbox", { name: "Search categories" }).fill("Transport");
    await expect(rows).toHaveCount(1);
    await expect(dot).toHaveCSS("background-color", color);
  });
}

test("Money categories keeps frequent choices above inline search", async ({ page }) => {
  test.setTimeout(120_000);
  test.skip(!hasAuthStorage(), "requires an authenticated Money workspace");
  const roots = [
    { name: "Rare root", usageCount: 1 },
    { name: "Common root", usageCount: 50 },
    { name: "Another root", usageCount: 40 },
    { name: "Food root", usageCount: 30 },
    { name: "Travel root", usageCount: 20 },
    { name: "Home root", usageCount: 10 },
  ].map((category, index) => ({
    ...category, id: `fixture-${index}`, kind: "expense", parentId: null,
  }));
  await page.route("**/api/graphql", async (route) => {
    if (/query MoneyListCategories\b/.test(route.request().postDataJSON()?.query ?? "")) {
      await route.fulfill({ json: { data: { moneyCategories: roots } } });
    } else {
      await route.fallback();
    }
  });
  await gotoAppPath(page, "/money/settings/categories");
  const choices = page.getByRole("group", { name: "Parent category", exact: true }).last();
  const search = choices.getByRole("searchbox");
  await expect(search).toBeVisible();
  await expect(choices.getByRole("button").first()).toHaveText("Common root");
  const rare = choices.getByRole("button", { name: "Rare root" });
  await expect(rare).toHaveCount(0);
  await search.focus();
  await search.press("Tab");
  await expect(rare).toBeFocused();
  await search.fill("missing");
  await expect(choices.getByRole("status")).toHaveText("No matching choices.");
  await search.fill("rare");
  await rare.focus();
  await rare.press("Enter");
  await expect(rare).toHaveAttribute("aria-pressed", "true");
  await expect(rare).toBeFocused();
});

test("Money ZIP keeps a partial import result visible", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires local Money auth state");
  await page.route("**/api/money/import/all/preview", (route) => route.fulfill({
    json: { previewId: "partial-preview", presentKinds: ["accounts", "categories", "transactions"] },
  }));
  await page.route("**/api/money/import/all/commit", (route) => route.fulfill({
    json: { committedKinds: ["accounts"], importedCounts: { accounts: 2 }, failedKind: "categories" },
  }));
  await gotoAppPath(page, "/money/import/all");
  await page.waitForLoadState("networkidle");
  await page.getByLabel("ZIP file").setInputFiles({
    name: "money.zip", mimeType: "application/zip", buffer: Buffer.from("mock ZIP"),
  });
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.getByText("Accounts", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Confirm import/i }).click();
  const result = page.getByRole("region", { name: "Import partially completed" });
  await expect(result).toBeVisible();
  await expect(result).toContainText("Accounts");
  await expect(result).toContainText("Categories");
  await expect(result).toContainText("Transactions");
});

test("Money settings shows saved lists before creation forms", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires local Money auth state");
  await gotoAppPath(page, "/money/settings/budgets");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { name: "Active budgets" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save budget" })).toHaveCount(0);
  await page.getByRole("button", { name: "Add budget" }).click();
  await expect(page.getByRole("button", { name: "Save budget" })).toBeVisible();

  await gotoAppPath(page, "/money/settings/rules");
  await page.waitForLoadState("networkidle");
  for (const kind of ["expense", "income"]) {
    await expect(page.getByRole("button", { name: "Save rule" })).toHaveCount(0);
    await page.getByRole("button", { name: `Add ${kind} rule` }).click();
    await expect(page.getByRole("button", { name: "Save rule" })).toBeVisible();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
  }
});

test("Bills and Savings show summary metrics and explain the export scope", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires local Money auth state");
  for (const ledger of ["bills", "savings"]) {
    await gotoAppPath(page, `/money/${ledger}`);
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("region", { name: "Summary metrics" })).toBeVisible();
    const filterTrigger = page.getByRole("button", { name: /Filters & actions/ });
    const periodCaption = page.locator('main p[aria-live="polite"]').filter({ hasText: /^Showing / });
    await expect(periodCaption).toBeVisible();
    const filterBounds = await filterTrigger.boundingBox();
    const captionBounds = await periodCaption.boundingBox();
    expect(filterBounds).not.toBeNull();
    expect(captionBounds).not.toBeNull();
    expect(filterBounds!.y + filterBounds!.height).toBeLessThanOrEqual(captionBounds!.y);
    await filterTrigger.click();
    await expect(page.getByRole("button", { name: "Export all workspace transactions" })).toBeVisible();
  }
});

test("Money overview links directly to Quick Add and the full ledger", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires local Money auth state");
  await gotoAppPath(page, "/money");
  await expect(page.getByRole("heading", { name: "Recent transactions" })).toBeVisible();
  await page.getByRole("link", { name: "View all transactions" }).click();
  await expect(page).toHaveURL(/view=transactions/);
  await page.getByRole("region", { name: "Money command bar" }).getByRole("link", { name: "Add transaction" }).click();
  await expect(page.getByRole("heading", { name: "Quick add transaction" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  const quickAdd = page.getByRole("region", { name: "Quick add transaction" });
  const more = quickAdd.getByRole("button", { name: "More", exact: true });
  const details = quickAdd.getByRole("group", { name: "More details" });
  await expect(quickAdd.getByRole("button", { name: /^Date:/ }).locator("+ button")).toHaveText("More");
  await more.click();
  await expect(details).toBeVisible();
  await details.getByLabel("Notes").fill("Keep this draft");
  await quickAdd.getByRole("button", { name: /^Amount:/ }).click();
  await expect(details).toBeHidden();
  await expect(quickAdd.getByRole("group", { name: "Tactile numeric keypad" })).toBeVisible();
  await more.click();
  await expect(details.getByLabel("Notes")).toHaveValue("Keep this draft");
  await expect(quickAdd.getByRole("group", { name: "Tactile numeric keypad" })).toBeHidden();
});

test("Money transaction filters stay visible when collapsed and can be cleared from empty results", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires local Money auth state");
  await gotoAppPath(page, "/money?view=transactions");
  await page.waitForLoadState("networkidle");
  const disclosure = page.getByRole("button", { name: /Filters & actions/ });
  await disclosure.click();
  const query = "unlikely-transaction-23814293";
  await page.getByRole("searchbox", { name: "Search transactions" }).fill(query);
  await expect(page.getByText(/No matching transactions/)).toBeVisible();
  await disclosure.click();
  await expect(page.getByText(`Search · ${query}`, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText(`Search · ${query}`, { exact: true })).toHaveCount(0);
});

for (const theme of ["light", "dark"]) {
  test(`Money Reports loads one request and keeps actuals visible when a breakdown fails in ${theme}`, async ({ page }) => {
    test.skip(!hasAuthStorage(), "requires local Money auth state");
    await page.addInitScript((preference) => {
      localStorage.setItem("workspace_theme", preference);
    }, theme);
    let reportRequests = 0;
    let standaloneRequests = 0;
    await page.route("**/api/graphql", async (route) => {
      const query = route.request().postDataJSON()?.query;
      if (typeof query === "string" && /query MoneyCommandReports\b/.test(query)) {
        reportRequests += 1;
        const response = await route.fetch();
        const result = await response.json();
        result.data.moneyCommandReports.distribution = null;
        result.errors = [
          ...(result.errors ?? []),
          { message: "Test report failure", path: ["moneyCommandReports", "distribution"] },
        ];
        await route.fulfill({ response, json: result });
        return;
      }
      if (typeof query === "string" && /query MoneyAnalytics(?:Summary|Overview|Distribution|Budgets|Sankey)\b/.test(query)) {
        standaloneRequests += 1;
      }
      await route.continue();
    });
    await gotoAppPath(page, "/money?view=reports");
    await expect(page.getByRole("region", { name: "Actual cash flow" }).getByText("Net cash flow")).toBeVisible();
    await expect(page.getByText("Spending by category unavailable")).toBeVisible();
    await expect(page.getByRole("button", { name: "Retry Spending by category" })).toBeVisible();
    await expect(page.getByText(/includes partial months/)).toBeVisible();
    if (theme === "dark") {
      await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    } else {
      await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
    }
    expect(reportRequests).toBe(1);
    expect(standaloneRequests).toBe(0);
  });
}

test("Money multipart preview accepts a normal file and rejects an oversized file", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires local Money auth state");
  await gotoAppPath(page, "/money/import");

  const result = await page.evaluate(async () => {
    async function preview(contents: BlobPart) {
      const form = new FormData();
      form.set("type", "accounts");
      form.set("file", new File([contents], "accounts.csv", { type: "text/csv" }));
      const response = await fetch("/api/money/import/preview", { method: "POST", body: form });
      return { status: response.status, body: await response.json() };
    }

    const valid = await preview("name,type,currency\nPreview account,cash,VND\n");
    const previewId = valid.body.data?.previewId;
    if (previewId) {
      await fetch("/api/money/import/abandon", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ previewId }),
      });
    }
    const oversized = await preview(new Uint8Array(6 * 1024 * 1024));
    return { valid, oversized };
  });

  expect(result.valid.status).toBe(200);
  expect(result.valid.body.data.previewId).toBeTruthy();
  expect(result.oversized.status).toBe(400);
  expect(result.oversized.body.code).toBe("bad_request");
  expect(result.oversized.body.error).toMatch(/too large/);
});

test.describe("Money mobile controls", () => {
  test.use({ viewport: { width: 320, height: 800 }, hasTouch: true, isMobile: true });
  test.skip(!hasAuthStorage(), "requires an authenticated Money workspace");

  test("long notes and the transaction editor fit on mobile", async ({ page }) => {
    const notes = "TCH HCM NGO THOI NHIEM HO CHI MINH VN";
    const transaction = {
      id: "00000000-0000-4000-8000-000000000004",
      accountId: "fixture", kind: "expense",
      amountMinor: 48_000, occurredAt: "2026-12-06T12:00:00.000Z", notes,
      categoryId: null, merchantId: null, tagIds: [], excludeFromAnalyticsAndBudget: false,
    };
    await page.route("**/api/graphql", async (route) => {
      const query = route.request().postDataJSON()?.query ?? "";
      if (query.includes("query MoneyTransactionById")) {
        await route.fulfill({ json: { data: { moneyTransaction: transaction } } });
      } else if (query.includes("query MoneyTransactions")) {
        await route.fulfill({ json: { data: { moneyTransactions: {
          data: [transaction], total: 1, hasMore: false, page: 1, pageSize: 40,
        } } } });
      } else {
        await route.fallback();
      }
    });
    await gotoAppPath(page, "/money?view=transactions");
    await page.waitForLoadState("networkidle");
    const row = page.getByRole("button", { name: new RegExp(notes) });
    await expect(row).toBeVisible();
    await row.click();
    const item = page.getByRole("listitem").filter({ has: row });
    const editor = item.getByRole("region", { name: "Edit transaction" });
    const remove = editor.getByRole("button", { name: "Delete", exact: true });
    await expect(editor).toBeVisible();
    await expect(remove).toBeVisible();
    await expect(page.locator("html")).toHaveJSProperty("scrollWidth", 320);
    const note = row.getByText(notes, { exact: true });
    await expect(note).toHaveCSS("overflow-wrap", "anywhere");
    expect(await note.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(Math.ceil((await note.boundingBox())!.width));
    await expect(item.getByRole("button", { name: "Duplicate" })).toHaveCount(0);
  });

  test("Quick Add ranks merchant choices and keeps equal-height keypad and calendar controls", async ({ page }) => {
    const items = (label: string) => [1, 5, 2, 4, 3].map((usageCount) => ({
      id: `${label}-${usageCount}`, name: `${label} ${usageCount}`, usageCount,
    }));
    await page.route("**/api/graphql", async (route) => {
      const query = route.request().postDataJSON()?.query ?? "";
      if (query.includes("query MoneyAnalyticsMerchantLookups")) {
        return route.fulfill({ json: { data: { moneyMerchants: items("Shop") } } });
      }
      await route.fallback();
    });
    await gotoAppPath(page, "/money?view=quick-add");
    await page.waitForLoadState("networkidle");
    const quickAdd = page.getByRole("region", { name: "Quick add transaction" });
    await quickAdd.getByRole("button", { name: "More", exact: true }).click();
    const merchant = quickAdd.getByRole("group", { name: "More details", exact: true })
      .getByRole("button", { name: /^Merchant:/ });
    await merchant.click();
    const merchants = quickAdd.getByRole("group", { name: "Merchant picker", exact: true });
    await expect.poll(async () => (await merchants.getByRole("option").allTextContents())
      .slice(0, 4)).toEqual(["No merchant", "Shop 5", "Shop 4", "Shop 3"]);
    const merchantSearch = merchants.getByRole("combobox", { name: "Search merchants" });
    await merchantSearch.fill("Shop 1");
    await merchants.getByRole("option", { name: "Shop 1", exact: true }).click();
    await expect(merchant).toHaveAccessibleName("Merchant: Shop 1");

    const heights = (group: Locator, labels: string[]) =>
      Promise.all(labels.map(async (name) => (await group.getByRole("button", { name, exact: true }).boundingBox())!.height));
    await quickAdd.getByRole("button", { name: /^Amount:/ }).click();
    const keypad = quickAdd.getByRole("group", { name: "Tactile numeric keypad" });
    expect.soft(new Set(await heights(keypad, ["Backspace", "Clear"])).size).toBe(1);
    await quickAdd.getByRole("button", { name: /^Date:/ }).click();
    const date = quickAdd.getByRole("group", { name: "Date picker" });
    expect(new Set(await heights(date, ["Today", "Yesterday", "Previous month", "Next month"])).size).toBe(1);
  });
});

test("Edit transaction uses filter pill and chip styles and keeps choices single-select", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires an authenticated Money workspace");
  await page.clock.setFixedTime(Date.now() + 10 * 60_000);
  const transaction = {
    id: "33085213-c228-4df4-8df7-2912ca3b510a",
    accountId: "edit-cash",
    kind: "expense",
    amountMinor: 48_000,
    occurredAt: new Date().toISOString(),
    categoryId: "edit-food",
    merchantId: null,
    notes: "Picker styling fixture",
    tagIds: [],
    excludeFromAnalyticsAndBudget: false,
  };
  const lookups = {
    moneyAccounts: [
      { id: "edit-cash", name: "Cash", currency: "VND", type: "cash", balanceMinor: 100_000 },
      { id: "edit-bank", name: "Bank", currency: "VND", type: "checking", balanceMinor: 200_000 },
    ],
    moneyCategories: [
      { id: "edit-necessities", name: "Necessities", parentId: null, kind: "expense" },
      { id: "edit-food", name: "Food", parentId: "edit-necessities", kind: "expense" },
    ],
    moneyMerchants: [{ id: "edit-shop", name: "Coffee shop", usageCount: 1 }],
    moneyTags: [],
    moneyTopAmounts: [],
  };
  const writes: string[] = [];
  await page.route("**/api/graphql", async (route) => {
    const { query = "" } = route.request().postDataJSON();
    if (/mutation MoneyTransaction(?:Create|Update|Delete)/.test(query)) {
      writes.push(query);
      return route.fulfill({ json: { errors: [{ message: "Unexpected transaction write" }] } });
    }
    if (query.includes("query MoneyTransactions")) {
      return route.fulfill({ json: { data: { moneyTransactions: {
        data: [transaction], total: 1, hasMore: false, page: 1, pageSize: 40,
      } } } });
    }
    if (query.includes("query MoneyTransactionById")) {
      return route.fulfill({ json: { data: { moneyTransaction: transaction } } });
    }
    if (/query Money(?:AnalyticsChart|Form)Lookups/.test(query)) {
      return route.fulfill({ json: { data: lookups } });
    }
    return route.fallback();
  });

  await gotoAppPath(page, "/money?view=transactions");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Filters & actions" }).click();
  const filters = page.getByRole("region", { name: "Analytics filters" });
  await filters.getByRole("button", { name: "Categories", exact: true }).click();
  const categoryFilter = filters.getByRole("group", { name: "Filter by categories" });
  const search = categoryFilter.getByRole("searchbox", { name: "Search categories…" });
  await expect(search).toBeVisible();
  await search.fill("no-such-category-2036");
  await expect(categoryFilter.getByRole("status")).toHaveText("No matching choices.");
  await expect(categoryFilter.getByRole("button")).toHaveCount(0);
  await search.fill("Food");
  const matchingCategory = categoryFilter.getByRole("button", { name: "Food · Necessities" });
  await expect(matchingCategory).toBeVisible();
  await expect(matchingCategory.getByText("Food", { exact: true })).toHaveCSS("font-size", "12px");
  await expect(matchingCategory.getByText(/Necessities/)).toHaveCSS("font-size", "10.5px");
  await matchingCategory.click();
  await expect(matchingCategory).toHaveAttribute("aria-pressed", "true");
  await matchingCategory.click();
  await expect(matchingCategory).toHaveAttribute("aria-pressed", "false");
  await filters.getByRole("button", { name: "Done", exact: true }).click();
  const accountFilter = filters.getByRole("button", { name: "Accounts", exact: true });
  await accountFilter.click();
  const filterChip = filters.getByRole("group", { name: "Filter by accounts" })
    .getByRole("button").first();

  const row = page.getByRole("button", { name: /^Picker styling fixture/ });
  await row.click();
  const item = page.getByRole("listitem").filter({ has: row });
  const editor = item.getByRole("region", { name: "Edit transaction" });
  const layoutStyle = (locator: Locator) => locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.minHeight, style.fontSize, style.padding, style.borderRadius];
  });

  const more = editor.getByRole("button", { name: "More", exact: true });
  const details = editor.getByRole("group", { name: "More details" });
  const amount = editor.getByRole("button", { name: /^Amount:/ });
  await expect(editor.getByRole("button", { name: /^Date:/ }).locator("+ button")).toHaveText("More");
  await amount.click();
  await expect(editor.getByRole("group", { name: "Tactile numeric keypad" })).toBeVisible();
  await more.click();
  await expect(details).toBeVisible();
  await expect(editor.getByRole("group", { name: "Tactile numeric keypad" })).toBeHidden();
  await expect(details.getByLabel("Notes")).toHaveValue("Picker styling fixture");
  await expect(details.getByRole("group", { name: "Tags" })).toBeVisible();
  await expect(details.getByRole("checkbox", { name: "Exclude from Analytics and budget" })).toBeVisible();

  for (const theme of ["light", "dark"]) {
    await page.evaluate((value) => {
      document.documentElement.dataset.style = "2036";
      document.documentElement.classList.toggle("dark", value === "dark");
    }, theme);

    const expectedPillStyle = await layoutStyle(accountFilter);
    for (const [name, choice, next] of [
      ["Account", "Bank", "Bank"],
      ["Category", "No category", "No category"],
      ["Merchant", "Coffee shop", "Coffee shop"],
    ]) {
      if (name === "Merchant") await more.click();
      const trigger = (name === "Merchant" ? details : editor).getByRole("button", { name: new RegExp(`^${name}:`) });
      await expect(trigger).toBeVisible();
      expect(await layoutStyle(trigger)).toEqual(expectedPillStyle);
      await trigger.click();
      const picker = editor.getByRole("group", { name: `${name} picker` });
      await expect(picker.getByRole("button", { name: "Done" })).toBeVisible();
      if (name === "Category") {
        const food = picker.getByRole("option", { name: "Food · Necessities" });
        await expect(food.getByText("Food", { exact: true })).toHaveCSS("font-size", "12px");
        await expect(food.getByText(/Necessities/)).toHaveCSS("font-size", "10.5px");
      }
      const option = picker.getByRole("option", { name: new RegExp(`^${choice}`) });
      expect(await layoutStyle(option)).toEqual(await layoutStyle(filterChip));
      if (name === "Account") {
        await expect(option.getByText("Bank", { exact: true })).toHaveCSS("font-size", "12px");
        await expect(option.getByText(/200/)).toHaveCSS("font-size", "10.5px");
      }
      await option.click();
      await expect(trigger).toHaveAccessibleName(`${name}: ${next}`);
      await expect(picker).toHaveCount(0);
    }
  }

  await editor.getByRole("button", { name: "Cancel" }).click();
  expect(writes).toEqual([]);
});

test("Money keeps the filter trigger and Quick Add labels readable on mobile", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires an authenticated Money workspace");
  await page.setViewportSize({ width: 390, height: 844 });

  await gotoAppPath(page, "/money?view=quick-add");
  const safeToSpend = page.getByText("Daily Safe-to-Spend", { exact: true });
  await expect(safeToSpend).toHaveCSS("font-size", "14px");

  await gotoAppPath(page, "/money?view=transactions");
  const filters = page.getByRole("button", { name: /Filters & actions/ });
  for (const dark of [false, true]) {
    await page.evaluate((isDark) => {
      document.documentElement.dataset.style = "quiet";
      document.documentElement.classList.toggle("dark", isDark);
    }, dark);
    await expect(filters).toHaveCSS("min-height", "44px");
    await expect(filters).toHaveCSS("font-size", "16px");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
});
