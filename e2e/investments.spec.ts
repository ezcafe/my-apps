import { expect, test } from "@playwright/test";
import {
  expectInsightsAtfReady,
  expectMoneyWorkspaceReady,
  gotoAppPath,
  hasAuthStorage,
  openAppMenu,
} from "./helpers/shell";

/**
 * Investments smoke (home, Insights More, import/settings, open new form).
 * Needs E2E_STORAGE_STATE. Insights More requires non-empty ATF seed
 * (empty Insights has no More teaser buttons → hard fail).
 * Write-B exception: open /investments/new only — do not submit.
 */

const INVESTMENTS_MORE_TITLES = [
  "Realized vs unrealized",
  "P&L by symbol",
  "Risk metrics",
] as const;

test.describe("Investments e2e", () => {
  // gotoAppPath may wait through Next compile after a long baby suite.
  test.describe.configure({ timeout: 180_000 });

  test.skip(
    !hasAuthStorage(),
    "needs E2E_STORAGE_STATE — Investments routes redirect to /login without a session",
  );

  test("home shows Investments heading", async ({ page }) => {
    test.setTimeout(180_000);
    await gotoAppPath(page, "/investments");
    await expectMoneyWorkspaceReady(page);
    await expect(
      page.getByRole("heading", { level: 1, name: "Investments" }),
    ).toBeVisible();

    await openAppMenu(page);
    await expect(
      page.getByRole("link", { name: /^Investments$/i }).first(),
    ).toBeVisible();
  });

  test("insights More teasers expand", async ({ page }) => {
    test.setTimeout(240_000);
    await gotoAppPath(page, "/investments/insights");
    await expectMoneyWorkspaceReady(page);
    await expectInsightsAtfReady(page);
    await expect(
      page.getByRole("heading", { level: 1, name: "Insights" }),
    ).toBeVisible();

    // Wait for hydrated teasers (client mount) so click handlers are live.
    const teasersRoot = page.locator("[data-insights-more-teasers]");
    await expect(teasersRoot).toBeVisible({ timeout: 60_000 });

    // Seed must be non-empty ATF so More teasers render (hard-fail if empty).
    for (const title of INVESTMENTS_MORE_TITLES) {
      await expect(
        teasersRoot.getByRole("button", { name: new RegExp(title, "i") }),
        "Investments Insights empty — seed instruments/activity so More teasers appear",
      ).toBeVisible({ timeout: 60_000 });
    }

    const firstTeaser = teasersRoot.getByRole("button", {
      name: new RegExp(INVESTMENTS_MORE_TITLES[0], "i"),
    });
    await firstTeaser.click({ timeout: 30_000 });
    // Expand heading can lag under webpack after a long suite.
    const expanded = page.getByRole("heading", {
      name: INVESTMENTS_MORE_TITLES[0],
    });
    await expect(expanded).toBeVisible({ timeout: 45_000 });
  });

  test("portfolio accepts a bounded date range and rejects invalid calendar dates", async ({ page }) => {
    await gotoAppPath(page, "/investments/insights");
    await expectMoneyWorkspaceReady(page);
    const fetchSeries = (from: string) => page.evaluate(async (startDate) => {
      const response = await fetch("/api/graphql", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          query: "query Series($from: String!, $to: String!) { investmentPortfolioValueSeries(from: $from, to: $to) { date totalMinor } }",
          variables: { from: startDate, to: "2026-03-02" },
        }),
      });
      return response.json();
    }, from);
    await expect.poll(async () => {
      const valid = await fetchSeries("2026-03-01");
      return valid.data?.investmentPortfolioValueSeries?.map((row: { date: string }) => row.date);
    }).toEqual(["2026-03-01", "2026-03-02"]);
    const invalid = await fetchSeries("2026-02-29");
    expect(invalid.errors[0].extensions.code).toBe("BAD_REQUEST");
  });

  test("import entry shows Import statement", async ({ page }) => {
    test.setTimeout(180_000);
    await gotoAppPath(page, "/investments/import");
    await expectMoneyWorkspaceReady(page);
    await expect(
      page.getByRole("heading", { level: 1, name: "Import statement" }),
    ).toBeVisible();
  });

  test("settings entry shows Investments settings", async ({ page }) => {
    test.setTimeout(180_000);
    await gotoAppPath(page, "/investments/settings");
    await expectMoneyWorkspaceReady(page);
    await expect(
      page.getByRole("heading", { level: 1, name: "Investments settings" }),
    ).toBeVisible();
  });

  test("new form opens without submit", async ({ page }) => {
    test.setTimeout(180_000);
    await gotoAppPath(page, "/investments/new");
    await expectMoneyWorkspaceReady(page);
    await expect(
      page.getByRole("heading", { level: 1, name: "Record activity" }),
    ).toBeVisible();
    // Write-B exception: do not submit investment activity in v1.
  });
});
