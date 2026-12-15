import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { hasAuthStorage } from "./helpers/auth";

test.skip(!process.env.E2E_LEDGER_DISPOSABLE || !hasAuthStorage(), "requires a designated disposable ledger server and authenticated session");

const accountPath = "/money/settings/accounts";

function fixtureOrigin() {
  const origin = process.env.E2E_BASE_URL;
  if (!origin || !/^http:\/\/localhost:(3302|3303)$/.test(origin)) {
    throw new Error("Use a dedicated local ledger server before making fixture writes");
  }
  return origin;
}

async function createWorkspace(page: Page, defaultCurrency?: string) {
  const origin = fixtureOrigin();
  const create = await page.request.post(`${origin}/api/workspace`, {
    headers: { origin },
    data: { name: `Ledger test ${randomUUID()}`, defaultCurrency },
  });
  expect(create.ok()).toBe(true);
  const { data } = await create.json();
  return data.id as string;
}

async function activateWorkspace(page: Page, workspaceId: string) {
  const origin = fixtureOrigin();
  const active = await page.request.post(`${origin}/api/workspace/active`, {
    headers: { origin },
    data: { app: "money", workspaceId },
  });
  expect(active.ok()).toBe(true);
}

async function graphql(page: Page, query: string, variables: object = {}) {
  const origin = fixtureOrigin();
  const response = await page.request.post(`${origin}/api/graphql`, {
    headers: { origin },
    data: { query, variables },
  });
  return response.json();
}

function watchMutation(page: Page, field: string) {
  return page.waitForResponse((response) => {
    const request = response.request();
    return new URL(response.url()).pathname === "/api/graphql" && request.method() === "POST" &&
      request.postDataJSON()?.query?.includes(field);
  });
}

async function createAccountOnPage(page: Page, name: string, amount: string) {
  await expect(page.getByPlaceholder("0", { exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Name", exact: true }).last().fill(name);
  await page.getByRole("textbox", { name: /^(Opening )?Balance/i }).last().fill(amount);
  const posted = watchMutation(page, "moneyAccountCreate");
  await page.getByRole("button", { name: "Add account", exact: true }).click();
  return (await posted).json();
}

async function createAccountFixture(page: Page, name: string, balanceMinor: number) {
  const result = await graphql(page, `mutation LedgerFixtureAccount($input: MoneyAccountCreateInput!) {
    moneyAccountCreate(input: $input)
  }`, { input: { name, balanceMinor } });
  expect(result.errors, JSON.stringify(result.errors)).toBeUndefined();
  return result.data.moneyAccountCreate.id as string;
}

test("U1-large saves a 3,000,000,000 VND opening balance", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("workspace_theme", "light"));
  const workspace = await createWorkspace(page, "VND");
  await activateWorkspace(page, workspace);
  await page.goto(accountPath);
  await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
  const result = await createAccountOnPage(page, "Large opening balance", "3000000000");
  expect(result.errors, JSON.stringify(result.errors)).toBeUndefined();
  expect(result.data.moneyAccountCreate.balanceMinor).toBe(3_000_000_000);
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: "Large opening balance" })).toContainText(/3[.,\s]000[.,\s]000[.,\s]000/);
});

for (const [theme, viewport] of [
  ["light", { width: 1280, height: 900 }],
  ["dark", { width: 390, height: 844 }],
] as const) {
  test(`U1-slow keeps the account form in place during a slow refresh in ${theme}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript((theme) => localStorage.setItem("workspace_theme", theme), theme);
    const workspace = await createWorkspace(page, "VND");
    await activateWorkspace(page, workspace);
    await createAccountFixture(page, "Slow account list fixture", 1000);

    let releaseAccounts!: () => void;
    const delayAccounts = new Promise<void>((resolve) => { releaseAccounts = resolve; });
    await page.route("**/api/graphql", async (route) => {
      if (route.request().postDataJSON()?.query?.includes("query MoneyListAccounts")) {
        await delayAccounts;
      }
      await route.continue();
    });

    const name = page.getByPlaceholder("Checking", { exact: true });
    const account = page.getByRole("listitem").filter({ hasText: "Slow account list fixture" });
    try {
      await page.goto(accountPath, { waitUntil: "domcontentloaded" });
      if (theme === "dark") {
        await expect(page.locator("html")).toHaveClass(/\bdark\b/);
      } else {
        await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);
      }
      await expect(name).toBeVisible();
      const refreshed = page.waitForResponse((response) => {
        const request = response.request();
        return new URL(response.url()).pathname === "/api/graphql" && request.method() === "POST" &&
          request.postDataJSON()?.query?.includes("query MoneyListAccounts");
      });
      await expect.soft(account).toBeVisible({ timeout: 3500 });
      const firstY = await name.evaluate((input) => input.getBoundingClientRect().top);
      releaseAccounts();
      expect((await refreshed).ok()).toBe(true);
      await expect(account).toBeVisible();
      const loadedY = await name.evaluate((input) => input.getBoundingClientRect().top);
      expect(loadedY).toBeCloseTo(firstY, 0);
    } finally {
      releaseAccounts();
    }
  });
}

test("U1 preserves current money during a rename and validates an explicit adjustment", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem("workspace_theme", "dark"));
  const workspace = await createWorkspace(page, "VND");
  await activateWorkspace(page, workspace);
  await page.goto(accountPath);
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  const created = await createAccountOnPage(page, "Rename fixture", "100");
  expect(created.errors).toBeUndefined();
  const accountId = created.data.moneyAccountCreate.id;
  await page.getByRole("listitem").filter({ hasText: "Rename fixture" }).getByRole("button", { name: "Edit", exact: true }).click();
  const deposit = await graphql(page, `mutation FixtureDeposit($id: ID!) {
    moneyTransactionCreate(input: { accountId: $id, kind: "income", amountMinor: 30, occurredAt: "2026-12-14T10:00:00Z" })
  }`, { id: accountId });
  expect(deposit.errors, JSON.stringify(deposit.errors)).toBeUndefined();
  await page.getByRole("textbox", { name: "Name", exact: true }).first().fill("Renamed fixture");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Renamed fixture" });
  await expect(row).toContainText(/130\s*₫/);
  await row.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("textbox", { name: /^(New |Current )?Balance/i }).first().fill("x");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Enter a valid balance.", { exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: /^(New |Current )?Balance/i }).first().fill("125");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(row).toContainText(/125\s*₫/);
  await page.reload();
  await expect(row).toContainText(/125\s*₫/);
});

test("U1 sets currency through the first-use dialog and blocks a later change after funding", async ({ page }) => {
  const workspaceId = await createWorkspace(page);
  await activateWorkspace(page, workspaceId);
  await page.goto(accountPath);
  const dialog = page.getByRole("dialog", { name: "Set workspace currency" });
  await expect(dialog).toBeVisible();
  await dialog.getByText("VND", { exact: true }).click();
  await dialog.getByRole("button", { name: "Save currency" }).click();
  await expect(dialog).toBeHidden();
  const created = await createAccountOnPage(page, "Funded currency fixture", "100");
  expect(created.errors).toBeUndefined();
  const origin = fixtureOrigin();
  const change = await page.request.patch(`${origin}/api/workspace/currency`, {
    headers: { origin }, data: { workspaceId, defaultCurrency: "USD" },
  });
  expect(change.status()).toBe(409);
  expect(await change.json()).toMatchObject({ code: "conflict", details: { reason: "CURRENCY_LOCKED" } });
  await page.reload();
  await expect(page.getByRole("listitem").filter({ hasText: "Funded currency fixture" })).toContainText(/100\s*₫/);
});

test("U1-review confirms the currency of a funded legacy workspace before adding an account", async ({ page }) => {
  const ownerUrl = process.env.MONEY_LEDGER_TEST_ADMIN_URL ?? process.env.DATABASE_MIGRATION_URL;
  test.skip(!ownerUrl, "requires the isolated fixture owner connection to set up legacy currency");
  const origin = fixtureOrigin();
  const url = new URL(ownerUrl!);
  expect(["localhost", "127.0.0.1", "[::1]"]).toContain(url.hostname);
  expect(origin.endsWith(":3302")).toBe(true);
  expect(url.pathname).toBe("/money_ledger_test");
  const workspaceId = await createWorkspace(page);
  await activateWorkspace(page, workspaceId);
  const postgres = (await import("postgres")).default;
  const owner = postgres(url.href, { max: 1 });
  try {
    await owner`INSERT INTO money_account (workspace_id, name, currency, balance_minor, archived)
      VALUES (${workspaceId}, 'Archived legacy account', 'VND', 400, true)`;
    const rejected = await graphql(page, `mutation LegacyCurrencyAccount($input: MoneyAccountCreateInput!) {
      moneyAccountCreate(input: $input)
    }`, { input: { name: "Premature account", balanceMinor: 700 } });
    expect(rejected.errors?.[0]?.extensions).toMatchObject({ code: "CONFLICT", reason: "MIXED_CURRENCY" });
    await page.goto(accountPath);
    const dialog = page.getByRole("dialog", { name: "Set workspace currency" });
    await expect(dialog).toBeVisible();
    await dialog.getByText("USD", { exact: true }).click();
    const rejectedCurrency = watchMutation(page, "moneyWorkspaceCurrency");
    await dialog.getByRole("button", { name: "Save currency" }).click();
    expect((await (await rejectedCurrency).json()).errors?.[0]?.extensions).toMatchObject({ code: "CONFLICT", reason: "MIXED_CURRENCY" });
    await expect(dialog).toBeVisible();
    await dialog.getByText("VND", { exact: true }).click();
    await dialog.getByRole("button", { name: "Save currency" }).click();
    await expect(dialog).toBeHidden();
    const saved = await createAccountOnPage(page, "Confirmed currency account", "700");
    expect(saved.errors, JSON.stringify(saved.errors)).toBeUndefined();
    expect(saved.data.moneyAccountCreate).toMatchObject({ currency: "VND", balanceMinor: 700 });
    await expect(page.getByRole("listitem").filter({ hasText: "Confirmed currency account" })).toContainText(/700\s*₫/);
  } finally {
    await owner`DELETE FROM workspace WHERE id = ${workspaceId}`;
    await owner.end();
  }
});

test("U2 edits and deletes a transfer opened from its incoming leg", async ({ page }) => {
  const workspace = await createWorkspace(page, "VND");
  await activateWorkspace(page, workspace);
  const source = await createAccountFixture(page, "Transfer source fixture", 500000);
  const destination = await createAccountFixture(page, "Transfer destination fixture", 0);
  await createAccountFixture(page, "Third transfer fixture", 0);
  const created = await graphql(page, `mutation FixtureTransfer($input: MoneyTransactionCreateInput!) {
    moneyTransactionCreate(input: $input)
  }`, { input: { accountId: source, toAccountId: destination, kind: "transfer", amountMinor: 100000 } });
  expect(created.errors, JSON.stringify(created.errors)).toBeUndefined();
  const listed = await graphql(page, `query IncomingLeg($query: JSONObject!) {
    moneyTransactions(query: $query) { data }
  }`, { query: { accountIds: [destination], pageSize: 1 } });
  expect(listed.errors, JSON.stringify(listed.errors)).toBeUndefined();
  const [incoming] = listed.data.moneyTransactions.data;
  await page.goto(`/money/transactions/${incoming.id}`);
  const editHref = await page.getByRole("link", { name: "Edit", exact: true }).getAttribute("href");
  expect(editHref).toBeTruthy();
  await page.goto(editHref!, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: /From account: Transfer source fixture/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /To account: Transfer destination fixture/ })).toBeVisible();
  const updated = await graphql(page, `mutation EditIncoming($id: ID!) {
    moneyTransactionUpdate(id: $id, input: { amountMinor: 120000 })
  }`, { id: incoming.id });
  expect(updated.errors, JSON.stringify(updated.errors)).toBeUndefined();
  await page.goto(accountPath);
  const sourceRow = page.getByRole("listitem").filter({ hasText: "Transfer source fixture" });
  const destRow = page.getByRole("listitem").filter({ hasText: "Transfer destination fixture" });
  await expect(sourceRow).toContainText(/380[.,\s]000/);
  await expect(destRow).toContainText(/120[.,\s]000/);
  const deleted = await graphql(page, `mutation DeleteIncoming($id: ID!) { moneyTransactionDelete(id: $id) { ok } }`, { id: incoming.id });
  expect(deleted.errors, JSON.stringify(deleted.errors)).toBeUndefined();
  await page.reload();
  await expect(sourceRow).toContainText(/500[.,\s]000/);
  await expect(destRow).toContainText(/0\s*₫/);
});

test("U2 selecting both transfer legs across pages deletes the pair once", async ({ page }) => {
  test.setTimeout(120000);
  const workspace = await createWorkspace(page, "VND");
  await activateWorkspace(page, workspace);
  const source = await createAccountFixture(page, "Paged source fixture", 5000);
  const destination = await createAccountFixture(page, "Paged destination fixture", 0);
  const other = await createAccountFixture(page, "Paged ordinary fixture", 0);
  const pair = await graphql(page, `mutation PagePair($input: MoneyTransactionCreateInput!) { moneyTransactionCreate(input: $input) }`, {
    input: { accountId: source, toAccountId: destination, kind: "transfer", amountMinor: 100, notes: "Paged pair fixture", occurredAt: "2026-12-14T10:00:00Z" },
  });
  expect(pair.errors).toBeUndefined();
  for (let index = 0; index < 39; index += 1) {
    const ordinary = await graphql(page, `mutation PageOrdinary($input: MoneyTransactionCreateInput!) { moneyTransactionCreate(input: $input) }`, {
      input: { accountId: other, kind: "income", amountMinor: 1, notes: `Page filler ${index}`, occurredAt: "2026-12-14T11:00:00Z" },
    });
    expect(ordinary.errors).toBeUndefined();
  }
  const deleted: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "POST" || new URL(request.url()).pathname !== "/api/graphql") return;
    const body = request.postDataJSON();
    if (body?.query?.includes("moneyTransactionDelete")) deleted.push(body.variables.id);
  });
  await page.goto("/money/transactions", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Filters & actions" }).click();
  await page.getByRole("button", { name: "Select", exact: true }).click();
  const pairCheckbox = page.getByRole("checkbox", { name: "Select Paged pair fixture", exact: true });
  await expect(pairCheckbox).toHaveCount(1);
  await pairCheckbox.press("Space", { timeout: 8000 });
  await expect(pairCheckbox).toBeChecked();
  await page.getByRole("button", { name: "Older", exact: true }).click({ timeout: 8000 });
  await expect(page.getByText("Page 2", { exact: true })).toBeVisible();
  await expect(pairCheckbox).toHaveCount(1);
  await expect(pairCheckbox).not.toBeChecked();
  await pairCheckbox.press("Space", { timeout: 8000 });
  await expect(pairCheckbox).toBeChecked();
  const actions = page.getByRole("toolbar", { name: "Transaction actions" });
  await expect(actions).toContainText("1 transaction selected");
  await actions.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(actions).toHaveCount(0);
  expect(deleted).toHaveLength(1);
  await page.goto(accountPath, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("listitem").filter({ hasText: "Paged source fixture" })).toContainText(/5[.,\s]000/);
  await expect(page.getByRole("listitem").filter({ hasText: "Paged destination fixture" })).toContainText(/0\s*₫/);
});

test("U4-zip restores both account balances from an Export all download", async ({ page }) => {
  test.setTimeout(120000);
  const source = await createWorkspace(page, "VND");
  const target = await createWorkspace(page, "VND");
  await activateWorkspace(page, source);
  const a = await createAccountFixture(page, "ZIP account A", 1000);
  const b = await createAccountFixture(page, "ZIP account B", 200);
  await page.goto(accountPath);
  const rowA = page.getByRole("listitem").filter({ hasText: "ZIP account A" });
  const rowB = page.getByRole("listitem").filter({ hasText: "ZIP account B" });
  await rowA.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("textbox", { name: /^(New |Current )?Balance/i }).first().fill("1130");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(rowA).toContainText(/1[.,\s]130/);
  const transfer = await graphql(page, `mutation ZipTransfer($input: MoneyTransactionCreateInput!) {
    moneyTransactionCreate(input: $input)
  }`, { input: { accountId: a, toAccountId: b, kind: "transfer", amountMinor: 250 } });
  expect(transfer.errors, JSON.stringify(transfer.errors)).toBeUndefined();
  await page.reload();
  await expect.soft(rowA).toContainText(/880\s*₫/);
  await expect.soft(rowB).toContainText(/450\s*₫/);
  await page.goto("/money/settings");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export all", exact: true }).first().click();
  const zip = await (await download).path();
  expect(zip).toBeTruthy();
  await activateWorkspace(page, target);
  await page.reload();
  const importHref = await page.getByRole("link", { name: "Import all", exact: true }).first().getAttribute("href");
  expect(importHref).toBeTruthy();
  await page.goto(importHref!);
  const archive = {
    name: "money-export-all.zip",
    mimeType: "application/zip",
    buffer: await import("node:fs/promises").then((fs) => fs.readFile(zip!)),
  };
  const previewZip = page.getByRole("button", { name: "Preview", exact: true });
  // The server renders the file input before React attaches its change handler.
  await expect(async () => {
    await page.locator('input[type="file"][accept*=".zip"]').setInputFiles(archive);
    await expect(previewZip).toBeEnabled({ timeout: 1500 });
  }).toPass({ timeout: 20000 });
  await previewZip.click();
  await expect(page.getByText("Review import", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Confirm import" }).click();
  await expect(page.getByText(/Import (complete|partially completed|stopped)/).first()).toBeVisible();
  await page.goto(accountPath);
  await expect.soft(rowA).toContainText(/880\s*₫/);
  await expect.soft(rowB).toContainText(/450\s*₫/);
  await activateWorkspace(page, source);
  await page.reload();
  await expect(rowA).toContainText(/880\s*₫/);
  await expect(rowB).toContainText(/450\s*₫/);
});

async function createInvestmentFixture(page: Page, accountId: string) {
  const createCategory = async (kind: "income" | "expense") => {
    const result = await graphql(page, `mutation CashCategory($input: MoneyCategoryCreateInput!) {
      moneyCategoryCreate(input: $input)
    }`, { input: { name: `Cash fixture ${kind}`, kind } });
    expect(result.errors, JSON.stringify(result.errors)).toBeUndefined();
    return result.data.moneyCategoryCreate.id as string;
  };
  const income = await createCategory("income");
  const expense = await createCategory("expense");
  const created = await graphql(page, `mutation FixtureInstrument($input: InvestmentInstrumentCreateInput!) {
    investmentInstrumentCreate(input: $input) { id }
  }`, { input: { kind: "fx", symbol: "EURUSD", contractSize: "1", currency: "USD", moneyAccountId: accountId, incomeCategoryId: income, expenseCategoryId: expense } });
  expect(created.errors, JSON.stringify(created.errors)).toBeUndefined();
  return created.data.investmentInstrumentCreate.id as string;
}

test("U5-cash applies deposits and withdrawals once to Money", async ({ page }) => {
  test.setTimeout(120000);
  const workspace = await createWorkspace(page, "USD");
  await activateWorkspace(page, workspace);
  const manual = await createAccountFixture(page, "Manual cash fixture", 10000);
  const statement = await createAccountFixture(page, "Statement cash fixture", 10000);
  await page.goto(accountPath);
  const instrument = await createInvestmentFixture(page, manual);
  const manualRow = page.getByRole("listitem").filter({ hasText: "Manual cash fixture" });
  for (const [type, amount, displayed] of [["deposit", 3000, "$130.00"], ["withdraw", 1200, "$118.00"]] as const) {
    const result = await graphql(page, `mutation FixtureCash($input: InvestmentActivityCashMoveInput!) {
      investmentActivityCashMove(input: $input) { id }
    }`, { input: { instrumentId: instrument, moneyAccountId: manual, type, amountMinor: amount, feeMinor: 0, activityDate: "2026-12-14" } });
    expect(result.errors, JSON.stringify(result.errors)).toBeUndefined();
    await page.reload();
    await expect.soft(manualRow).toContainText(displayed);
  }
  const file = `<!doctype html><html><body>
    <div class="caption-style">Account Statement</div><div class="company-name-style">Fixture Broker</div>
    <table><tr><td>Account : <strong>1177001</strong></td><td>Currency : <strong>USD</strong></td></tr></table>
    <table class="dataTable"><tr><td class="title-style">Transactions</td></tr>
      <tr><td>ID</td><td>Time (UTC+0)</td><td>Type</td><td>Amount USD</td></tr>
      <tr><td>DID123</td><td>14/12/2026 10:00:00</td><td>Deposit</td><td>25.00</td></tr>
      <tr><td>DID124</td><td>14/12/2026 11:00:00</td><td>Withdrawal</td><td>-7.00</td></tr>
    </table></body></html>`;
  await page.goto("/investments/import");
  const upload = page.getByLabel("Statement file");
  await expect(async () => {
    if (!(await upload.count())) await page.getByRole("button", { name: /^cTrader/ }).click();
    await expect(upload).toBeAttached({ timeout: 1500 });
    await upload.setInputFiles({ name: "cash-statement.html", mimeType: "text/html", buffer: Buffer.from(file) });
    await expect(page.getByRole("button", { name: "Preview statement" })).toBeEnabled({ timeout: 1500 });
  }).toPass({ timeout: 20000 });
  await page.getByRole("button", { name: "Preview statement" }).click();
  await expect(page.getByRole("tab", { name: "Cash Moves (2)" })).toBeVisible();
  await page.getByLabel("Post activities to Money account").selectOption(statement);
  await page.getByRole("button", { name: "Confirm & Import Activities" }).click();
  await expect(page.getByText("Statement imported successfully")).toBeVisible();
  await page.goto(accountPath);
  await expect(page.getByRole("listitem").filter({ hasText: "Statement cash fixture" })).toContainText("$118.00");
});

test("U6 command retry after a lost response posts once", async ({ page }) => {
  test.setTimeout(240000);
  const workspace = await createWorkspace(page, "VND");
  await activateWorkspace(page, workspace);
  await createAccountFixture(page, "Retry fixture account", 5000);
  const requests: Array<Record<string, unknown>> = [];
  await page.route("**/api/graphql", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const body = route.request().postDataJSON();
    if (!body?.query?.includes("moneyTransactionCreate")) return route.continue();
    requests.push(body.variables.input);
    if (requests.length !== 1) return route.continue();
    const saved = await route.fetch();
    expect((await saved.json()).errors).toBeUndefined();
    await route.abort("failed");
  });
  await page.goto("/money?view=quick-add", { waitUntil: "domcontentloaded" });
  const accountPicker = page.getByRole("group", { name: "Account picker" });
  await expect(async () => {
    if (!(await accountPicker.count())) await page.getByRole("button", { name: /^Account:/ }).click();
    await expect(accountPicker).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 20000 });
  await accountPicker.getByRole("combobox", { name: "Search accounts" }).fill("Retry fixture account");
  await accountPicker.getByRole("option", { name: "Retry fixture account" }).click();
  await expect(page.getByRole("button", { name: "Account: Retry fixture account" })).toBeVisible();
  const amount = page.getByRole("textbox", { name: /^Amount/ });
  const submit = page.getByRole("button", { name: "Save transaction", exact: true });
  await amount.fill("100");
  await page.getByPlaceholder("Lunch").fill("Retry fixture description");
  await submit.click();
  await expect.poll(() => requests.length).toBe(1);
  await expect(submit).toBeEnabled({ timeout: 90000 });
  await submit.click();
  await expect.poll(() => requests.length).toBe(2);
  await expect(page).toHaveURL(/\/money\/transactions/);
  await page.reload({ waitUntil: "domcontentloaded" });
  // Quick-add uses local noon, which can be later than the default list end time.
  const occurrenceMs = Date.parse(String(requests[0].occurredAt));
  expect(Number.isFinite(occurrenceMs)).toBe(true);
  const dayMs = 24 * 60 * 60 * 1000;
  const loaded = await graphql(page, `query RetryTransactions($query: JSONObject!) {
    moneyTransactions(query: $query) { data }
  }`, {
    query: {
      from: new Date(occurrenceMs - dayMs).toISOString(),
      to: new Date(occurrenceMs + dayMs).toISOString(),
    },
  });
  expect(loaded.errors).toBeUndefined();
  const matching = loaded.data.moneyTransactions.data.filter((row: { notes?: string }) => row.notes === "Retry fixture description");
  expect.soft(matching).toHaveLength(1);
  expect(requests[0].clientRequestId).toBeTruthy();
  expect(requests[1]).toEqual(requests[0]);
});

test("U7 statement repeats after a note edit and a lost response", async ({ page }) => {
  test.setTimeout(240000);
  const workspace = await createWorkspace(page, "USD");
  await activateWorkspace(page, workspace);
  const accountId = await createAccountFixture(page, "Source-key cash fixture", 10000);
  const statement = (id: string) => `<!doctype html><html><div class="caption-style">cTrader Account Statement</div>
    <div class="company-name-style">Fixture Broker</div>
    <table><tr><td>Account : <strong>001217</strong></td><td>Currency : <strong>USD</strong></td></tr></table>
    <table class="dataTable"><tr><td class="title-style">Transactions</td></tr>
      <tr><td>ID</td><td>Time (UTC+0)</td><td>Type</td><td>Amount USD</td><td>Note</td></tr>
      <tr><td>${id}</td><td>14/12/2026 10:00:00</td><td>Deposit</td><td>25.00</td><td>Statement cash key fixture</td></tr>
    </table></html>`;
  const preview = async (contents: string) => {
    await page.goto("/investments/import", { waitUntil: "domcontentloaded" });
    const file = page.getByLabel("Statement file");
    await expect(async () => {
      if (!(await file.count())) await page.getByRole("button", { name: /^cTrader/ }).click();
      await expect(file).toBeAttached({ timeout: 1500 });
    }).toPass({ timeout: 20000 });
    await expect(async () => {
      await file.setInputFiles({ name: "source-cash.html", mimeType: "text/html", buffer: Buffer.from(contents) });
      await expect(page.getByRole("button", { name: "Preview statement" })).toBeEnabled({ timeout: 1500 });
    }).toPass({ timeout: 20000 });
    await page.getByRole("button", { name: "Preview statement" }).click();
    await expect(page.getByRole("tab", { name: "Cash Moves (1)" })).toBeVisible({ timeout: 45000 });
    await page.getByLabel("Post activities to Money account").selectOption(accountId);
  };
  const commit = page.getByRole("button", { name: "Confirm & Import Activities" });
  const completed = page.getByText("Statement imported successfully");
  await preview(statement("DID3001"));
  await commit.click();
  await expect(completed).toBeVisible();
  const listed = await graphql(page, `query CashForNote($query: JSONObject!) { moneyTransactions(query: $query) { data } }`, {
    query: { accountIds: [accountId], from: "2026-12-13T00:00:00Z", to: "2026-12-16T00:00:00Z" },
  });
  expect(listed.errors).toBeUndefined();
  const [row] = listed.data.moneyTransactions.data;
  const update = await graphql(page, `mutation StatementNote($id: ID!) {
    moneyTransactionUpdate(id: $id, input: { notes: "Edited imported statement note" })
  }`, { id: row.id });
  expect(update.errors).toBeUndefined();
  await preview(statement("DID3001"));
  await expect.soft(page.getByText(/1 cash move already imported/i)).toBeVisible();
  await expect.soft(page.getByRole("checkbox", { name: "Skip existing duplicates" })).toHaveCount(0);
  await commit.click();
  await expect(completed).toBeVisible();
  await page.goto(accountPath, { waitUntil: "domcontentloaded" });
  const cashAccount = page.getByRole("listitem").filter({ hasText: "Source-key cash fixture" });
  await expect.soft(cashAccount).toContainText("$125.00");

  const requests: Array<{ key: string | undefined; body: string | null }> = [];
  await page.route("**/api/investment/import/commit", async (route) => {
    requests.push({ key: route.request().headers()["idempotency-key"], body: route.request().postData() });
    if (requests.length > 1) return route.continue();
    const posted = await route.fetch();
    expect(posted.ok()).toBe(true);
    await route.abort("failed");
  });
  await preview(statement(""));
  await commit.click();
  await expect.poll(() => requests.length).toBe(1);
  await expect(commit).toBeEnabled({ timeout: 90000 });
  await commit.click();
  await expect(completed).toBeVisible();
  expect(requests[0].key).toBeTruthy();
  expect(requests[1]).toEqual(requests[0]);
  await page.goto(accountPath, { waitUntil: "domcontentloaded" });
  await expect(cashAccount).toContainText("$150.00");
});

test("U3 unclear transfer history and schedules remain visible without edit controls", async ({ page }) => {
  const ownerUrl = process.env.E2E_LEDGER_TEST_OWNER_URL;
  test.skip(!ownerUrl, "requires the isolated fixture owner connection to create incomplete history");
  test.setTimeout(240000);
  const url = new URL(ownerUrl!);
  expect(url.hostname).toBe("127.0.0.1");
  expect(url.port).toBe("55491");
  expect(url.pathname).toBe(fixtureOrigin().endsWith(":3303") ? "/money_ledger_test_legacy" : "/money_ledger_test");
  const workspace = await createWorkspace(page, "VND");
  await activateWorkspace(page, workspace);
  const accountId = await createAccountFixture(page, "Unclear history fixture", 1000);
  const postgres = (await import("postgres")).default;
  const owner = postgres(url.href, { max: 1 });
  const transactionId = randomUUID();
  const pairId = randomUUID();
  try {
    if (url.pathname.endsWith("_legacy")) {
      await owner`INSERT INTO money_transaction (id, workspace_id, account_id, kind, amount_minor, occurred_at, created_by_sub, transfer_pair_id)
        VALUES (${transactionId}, ${workspace}, ${accountId}, 'transfer', 10, now(), 'fixture', ${pairId})`;
    } else {
      await owner`INSERT INTO money_transaction (id, workspace_id, account_id, kind, amount_minor, occurred_at, created_by_sub, transfer_pair_id, transfer_direction, balance_applied)
        VALUES (${transactionId}, ${workspace}, ${accountId}, 'transfer', 10, now(), 'fixture', ${pairId}, 'out', true)`;
    }
    await owner`INSERT INTO money_recurrent_template (workspace_id, name, cadence, next_run_at, template)
      VALUES (${workspace}, 'Unclear schedule fixture', 'monthly', now(),
        ${owner.json({ accountId, kind: "transfer", amountMinor: 10 })})`;
    await page.goto(`/money/transactions?edit=${transactionId}`, { waitUntil: "domcontentloaded" });
    await expect.soft(page.getByText("Transaction needs review", { exact: true })).toBeVisible({ timeout: 20000 });
    await expect.soft(page.getByRole("button", { name: "Save changes", exact: true })).toHaveCount(0);
    await page.goto("/money/settings/recurrence", { waitUntil: "domcontentloaded" });
    const schedule = page.getByRole("listitem").filter({ hasText: "Unclear schedule fixture" });
    await expect(schedule).toContainText("Review required for this transfer schedule", { timeout: 20000 });
    await expect(schedule.getByRole("button", { name: "Generate now" })).toBeDisabled();
  } finally {
    await owner`DELETE FROM money_transaction WHERE workspace_id = ${workspace} AND id = ${transactionId}`;
    await owner`DELETE FROM money_recurrent_template WHERE workspace_id = ${workspace} AND name = 'Unclear schedule fixture'`;
    await owner.end();
  }
});

test("U4-csv accepts a complete transfer and prevents an incomplete transfer", async ({ page }) => {
  test.setTimeout(240000);
  const workspace = await createWorkspace(page, "VND");
  await activateWorkspace(page, workspace);
  await createAccountFixture(page, "CSV source fixture", 1000);
  await createAccountFixture(page, "CSV destination fixture", 0);
  const header = "accountId,kind,amountMinor,transferGroupId,transferDirection,notes";
  async function openCsv(lines: string[]) {
    await page.goto("/money/import/transactions", { waitUntil: "domcontentloaded" });
    const parsed = watchMutation(page, "moneyParseCsv");
    await page.getByLabel("CSV file").setInputFiles({
      name: "transfers.csv", mimeType: "text/csv", buffer: Buffer.from([header, ...lines].join("\n")),
    });
    const parseResponse = await (await parsed).json();
    expect(parseResponse.errors, JSON.stringify(parseResponse.errors)).toBeUndefined();
    const review = page.getByRole("button", { name: "Continue to review" });
    await expect(review).toBeEnabled({ timeout: 45000 });
    await review.click();
    await expect(page.getByText("Review import", { exact: true })).toBeVisible();
  }
  await openCsv(["CSV source fixture,transfer,250,paired,out,CSV transfer", "CSV destination fixture,transfer,250,paired,in,CSV transfer"]);
  const importButton = page.getByRole("button", { name: "Import 2 transactions" });
  await expect(importButton).toBeEnabled();
  const posted = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/money/import/transactions" && response.request().method() === "POST",
  );
  await importButton.click();
  expect((await posted).ok()).toBe(true);
  await page.goto(accountPath, { waitUntil: "domcontentloaded" });
  const aRow = page.getByRole("listitem").filter({ hasText: "CSV source fixture" });
  const bRow = page.getByRole("listitem").filter({ hasText: "CSV destination fixture" });
  await expect(aRow).toContainText(/750\s*₫/);
  await expect(bRow).toContainText(/250\s*₫/);
  await openCsv(["CSV source fixture,transfer,125,unpaired,out,Invalid CSV transfer"]);
  await expect(page.getByRole("button", { name: "Import 0 transactions" })).toBeDisabled();
  await page.goto(accountPath, { waitUntil: "domcontentloaded" });
  await expect(aRow).toContainText(/750\s*₫/);
  await expect(bRow).toContainText(/250\s*₫/);
});

test("U5 closing a position changes Money only after realization", async ({ page }) => {
  test.setTimeout(240000);
  const workspace = await createWorkspace(page, "USD");
  await activateWorkspace(page, workspace);
  const accountId = await createAccountFixture(page, "Position opening fixture", 10000);
  const instrumentId = await createInvestmentFixture(page, accountId);
  const opened = await graphql(page, `mutation FixtureOpen($input: InvestmentActivityCreateInput!) {
    investmentActivityCreate(input: $input) { id status }
  }`, { input: { instrumentId, moneyAccountId: accountId, type: "buy", quantity: "2", openPrice: "100", activityDate: "2026-12-14" } });
  expect(opened.errors, JSON.stringify(opened.errors)).toBeUndefined();
  expect(opened.data.investmentActivityCreate.status).toBe("open");
  await page.goto(accountPath, { waitUntil: "domcontentloaded" });
  const account = page.getByRole("listitem").filter({ hasText: "Position opening fixture" });
  await expect(account).toContainText("$100.00");
  const closed = await graphql(page, `mutation FixtureClose($input: InvestmentActivityCloseInput!) {
    investmentActivityClose(input: $input) { id status }
  }`, { input: { id: opened.data.investmentActivityCreate.id, closePrice: "130", feeMinor: 0, activityDate: "2026-12-14" } });
  expect(closed.errors, JSON.stringify(closed.errors)).toBeUndefined();
  expect(closed.data.investmentActivityClose.status).toBe("closed");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(account).toContainText("$160.00");
});

test("U6 transaction form retry posts one row and accepts a new intention", async ({ page }) => {
  test.setTimeout(240000);
  const workspace = await createWorkspace(page, "VND");
  await activateWorkspace(page, workspace);
  const accountId = await createAccountFixture(page, "Form replay fixture", 5000);
  const requests: Array<Record<string, unknown>> = [];
  await page.route("**/api/graphql", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const body = route.request().postDataJSON();
    if (!body?.query?.includes("moneyTransactionCreate")) return route.continue();
    requests.push(body.variables.input);
    if (requests.length !== 1) return route.continue();
    const saved = await route.fetch();
    expect((await saved.json()).errors).toBeUndefined();
    await route.abort("failed");
  });
  const fill = async () => {
    await page.goto(`/money?view=quick-add&kind=expense&instrumentId=${randomUUID()}`, { waitUntil: "domcontentloaded" });
    const form = page.getByRole("region", { name: "Quick add transaction" });
    const amount = form.getByRole("textbox", { name: "Amount", exact: true });
    await expect(amount).toBeVisible({ timeout: 45000 });
    await amount.fill("100");
    if (!(await form.getByRole("textbox", { name: "Notes", exact: true }).count())) {
      await form.getByRole("button", { name: "Show more information" }).click();
    }
    await form.getByRole("textbox", { name: "Notes", exact: true }).fill("Explicit replay fixture");
    return form.getByRole("button", { name: "Save transaction" });
  };
  const submit = await fill();
  await submit.click();
  await expect.poll(() => requests.length).toBe(1);
  await expect(submit).toBeEnabled({ timeout: 90000 });
  await submit.click();
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[0].clientRequestId).toBeTruthy();
  expect(requests[1]).toEqual(requests[0]);
  const savedCount = async () => {
    const listed = await graphql(page, `{ moneyTransactions(query: {}) { data } moneyAccounts }`);
    expect(listed.errors).toBeUndefined();
    expect(listed.data, JSON.stringify(listed)).toBeTruthy();
    return {
      count: listed.data.moneyTransactions.data.filter((row: { notes?: string }) => row.notes === "Explicit replay fixture").length,
      balance: listed.data.moneyAccounts.find((row: { id: string }) => row.id === accountId).balanceMinor,
    };
  };
  await page.reload({ waitUntil: "domcontentloaded" });
  expect(await savedCount()).toEqual({ count: 1, balance: 4900 });
  const newlySaved = watchMutation(page, "moneyTransactionCreate");
  await (await fill()).click();
  expect((await (await newlySaved).json()).errors).toBeUndefined();
  await expect.poll(() => requests.length).toBe(3);
  expect(requests[2].clientRequestId).not.toBe(requests[0].clientRequestId);
  await expect.poll(savedCount).toEqual({ count: 2, balance: 4800 });
});

test("G1 HTTP statement replay returns the original status and exact counts", async ({ page }) => {
  test.setTimeout(240000);
  const workspaceId = await createWorkspace(page, "USD");
  await activateWorkspace(page, workspaceId);
  const accountId = await createAccountFixture(page, "HTTP replay account", 10000);
  const content = `<!doctype html><html><div class="caption-style">cTrader Account Statement</div>
    <div class="company-name-style">Fixture Broker</div>
    <table><tr><td>Account : <strong>002417</strong></td><td>Currency : <strong>USD</strong></td></tr></table>
    <table class="dataTable"><tr><td class="title-style">Transactions</td></tr>
    <tr><td>ID</td><td>Time (UTC+0)</td><td>Type</td><td>Amount USD</td></tr>
    <tr><td></td><td>14/12/2026 10:00:00</td><td>Deposit</td><td>12.00</td></tr></table></html>`;
  const origin = fixtureOrigin();
  const route = `${origin}/api/investment/import/commit`;
  const body = JSON.stringify({ moneyAccountId: accountId, platform: "ctrader", content });
  const headers = { origin, "content-type": "application/json" };
  const noKey = await page.request.post(route, { data: body, headers, timeout: 90000 });
  expect(noKey.status()).toBe(400);
  const keyed = { ...headers, "idempotency-key": randomUUID() };
  const send = (data: string) => page.request.post(route, { data, headers: keyed, timeout: 90000 });
  const first = await send(body);
  const firstBody = await first.json();
  expect(first.status(), JSON.stringify(firstBody)).toBe(200);
  expect(firstBody.data.importedCashMovesCount).toBe(1);
  const replay = await send(body);
  expect(replay.status()).toBe(200);
  expect(replay.headers()["idempotency-replayed"]).toBe("true");
  expect(await replay.json()).toEqual(firstBody);
  const different = await send(`${body} `);
  expect(different.status()).toBe(409);
  expect(await different.json()).toMatchObject({ code: "idempotency_body_mismatch" });
  const money = await graphql(page, "{ moneyAccounts }");
  expect(money.data.moneyAccounts.find((account: { id: string }) => account.id === accountId).balanceMinor).toBe(11200);
});
