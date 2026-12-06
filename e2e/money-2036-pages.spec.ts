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
    test(`${path} uses the dashboard surface in light and dark`, async ({ page }) => {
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
        expect(surface).toEqual({ framed: true, padded: true, distinct: true });
      }
    });
  }
});

async function controlStyle(locator: Locator) {
  await expect(locator).toBeVisible();
  return locator.evaluate((element) => {
    const css = getComputedStyle(element);
    return [css.backgroundColor, css.borderRadius, css.borderWidth, css.fontSize, css.paddingBlockStart];
  });
}

test("Money 2036 account and category pickers and text fields share dashboard styles", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires an authenticated Money workspace");
  test.setTimeout(180_000);
  await page.route("**/api/graphql", async (route) => {
    if (route.request().postDataJSON()?.query?.includes("query MoneyAnalyticsMerchantLookups")) {
      await route.fulfill({ json: { data: {
        moneyMerchants: [{ id: "style-shop", name: "Style shop", usageCount: 1 }],
      } } });
      return;
    }
    await route.fallback();
  });
  await gotoAppPath(page, "/money");
  await page.waitForLoadState("networkidle");
  await page.getByRole("textbox", { name: "Money command bar" }).fill("250");
  const quickAdd = page.getByRole("region", { name: "Quick add transaction" });
  await quickAdd.getByRole("button", { name: /^Category:/ }).click();
  const dashboardPicker = quickAdd.getByRole("group", { name: "Category picker" });
  await expect(dashboardPicker).toBeVisible();
  const option = dashboardPicker.getByRole("button").first();
  await option.click();
  await quickAdd.getByRole("button", { name: /^Category:/ }).click();
  const optionStyle = await controlStyle(dashboardPicker.getByRole("button", { pressed: true }).first());
  await quickAdd.getByRole("button", { name: /^Account:/ }).click();
  const accountOption = quickAdd.getByRole("group", { name: "Account picker" }).getByRole("button").first();
  const accountStyles = await controlStyle(accountOption);
  const quickButton = quickAdd.getByRole("button", { name: /^Account:/ });
  expect(accountStyles.slice(1)).toEqual((await controlStyle(quickButton)).slice(1));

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

  await quickAdd.getByRole("button", { name: "Details" }).click();
  for (const field of ["Merchant", "Repeat this transaction"]) {
    const option = quickAdd.getByRole("group", { name: field, exact: true }).getByRole("button").first();
    expect((await controlStyle(option)).slice(1)).toEqual(accountStyles.slice(1));
  }
  const inputStyle = await controlStyle(quickAdd.getByRole("textbox", { name: "Tags" }));

  await gotoAppPath(page, "/money/settings/categories");
  await page.waitForLoadState("networkidle");
  expect(await controlStyle(page.getByRole("textbox", { name: "Name", exact: true }).last())).toEqual(inputStyle);
  const settingsPicker = page.getByRole("group", { name: "Parent category" }).last();
  const topLevel = settingsPicker.getByRole("button", { name: "Top-level category" });
  expect(await controlStyle(topLevel)).toEqual(optionStyle);
  await topLevel.click();
  await expect(topLevel).toHaveAttribute("aria-pressed", "true");

  await gotoAppPath(page, "/money/settings/budgets");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Add budget", exact: true }).click();
  await page.getByRole("group", { name: "Scope", exact: true }).first()
    .getByRole("button", { name: "Account", exact: true }).click();
  const budgetAccount = page.getByRole("group", { name: "Account", exact: true }).first().getByRole("button").first();
  await expect(budgetAccount).toBeVisible();
  expect((await controlStyle(budgetAccount)).slice(1)).toEqual(accountStyles.slice(1));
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
    await page.getByRole("button", { name: /Filters & actions/ }).click();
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
  await page.getByRole("button", { name: "Details", exact: true }).click();
  await expect(page.getByRole("group", { name: "Details" })).toBeVisible();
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

test("Money Reports keeps actuals visible when a breakdown fails", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires local Money auth state");
  await page.route("**/api/graphql", async (route) => {
    const query = route.request().postDataJSON()?.query;
    if (typeof query === "string" && /query MoneyAnalyticsDistribution\b/.test(query)) {
      await route.fulfill({ json: { errors: [{ message: "Test report failure" }] } });
      return;
    }
    await route.continue();
  });
  await gotoAppPath(page, "/money?view=reports");
  await expect(page.getByRole("region", { name: "Actual cash flow" }).getByText("Net cash flow")).toBeVisible();
  await expect(page.getByText("Spending by category unavailable")).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry Spending by category" })).toBeVisible();
  await expect(page.getByText(/includes partial months/)).toBeVisible();
});

test.describe("Money mobile controls", () => {
  test.use({ viewport: { width: 320, height: 800 }, hasTouch: true, isMobile: true });
  test.skip(!hasAuthStorage(), "requires an authenticated Money workspace");

  test("long notes fit and transaction actions share a row", async ({ page }) => {
    const notes = "TCH HCM NGO THOI NHIEM HO CHI MINH VN";
    await page.route("**/api/graphql", async (route) => {
      if (!route.request().postDataJSON()?.query?.includes("query MoneyTransactions")) return route.fallback();
      await route.fulfill({ json: { data: { moneyTransactions: {
        data: [{
          id: "mobile-note", accountId: "fixture", kind: "expense",
          amountMinor: 48_000, occurredAt: "2026-12-06T12:00:00.000Z", notes,
          categoryId: null, merchantId: null, tagIds: [], excludeFromAnalyticsAndBudget: false,
        }],
        total: 1, hasMore: false, page: 1, pageSize: 40,
      } } } });
    });
    await gotoAppPath(page, "/money?view=transactions");
    await page.waitForLoadState("networkidle");
    const row = page.getByRole("button", { name: new RegExp(notes) });
    await expect(row).toBeVisible();
    await row.click();
    const item = page.getByRole("listitem").filter({ has: row });
    const edit = item.getByRole("link", { name: "Full edit" });
    const remove = item.getByRole("button", { name: "Delete", exact: true });
    await expect(edit).toBeVisible();
    await expect(remove).toBeVisible();
    await expect(page.locator("html")).toHaveJSProperty("scrollWidth", 320);
    const note = row.getByText(notes, { exact: true });
    await expect(note).toHaveCSS("overflow-wrap", "anywhere");
    expect(await note.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(Math.ceil((await note.boundingBox())!.width));
    const editBox = (await edit.boundingBox())!;
    const removeBox = (await remove.boundingBox())!;
    expect.soft(Math.abs(editBox.y + editBox.height / 2 - removeBox.y - removeBox.height / 2)).toBeLessThanOrEqual(1);
    await expect(item.getByRole("button", { name: "Duplicate" })).toHaveCount(0);
  });

  test("Quick Add uses three ranked choices and equal-height controls", async ({ page }) => {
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
    for (const field of ["Account", "Category"]) {
      const trigger = quickAdd.getByRole("button", { name: new RegExp(`^${field}:`) });
      await trigger.click();
      const picker = quickAdd.getByRole("group", { name: `${field} picker`, exact: true });
      await expect(picker.getByRole("button")).toHaveCount(3);
      const search = picker.getByRole("searchbox");
      await search.fill("not a matching choice");
      await expect(picker.getByRole("status")).toHaveText("No matching choices.");
      await trigger.click();
    }
    await quickAdd.getByRole("button", { name: "Details", exact: true }).click();
    const merchants = quickAdd.getByRole("group", { name: "Merchant", exact: true });
    await expect(merchants.getByRole("button")).toHaveText(["Shop 5", "Shop 4", "Shop 3"]);
    await expect(merchants.getByText("+2 more items available", { exact: true })).toBeVisible();
    const merchantSearch = merchants.getByRole("searchbox");
    await expect(merchantSearch).toHaveAccessibleDescription("+2 more items available");
    await merchantSearch.fill("Shop 1");
    await merchants.getByRole("button", { name: "Shop 1", exact: true }).click();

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
