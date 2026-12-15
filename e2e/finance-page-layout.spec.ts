import { expect, test } from "@playwright/test";
import { gotoAppPath, hasAuthStorage } from "./helpers/shell";

for (const { width, theme } of [
  { width: 1440, theme: "light" },
  { width: 320, theme: "dark" },
] as const) {
  test(`Finance pages align with Money home at ${width}px in ${theme}`, async ({ page }) => {
    test.skip(!hasAuthStorage(), "requires a signed-in workspace");
    test.setTimeout(180_000);
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript((theme) => {
      localStorage.setItem("workspace_theme", theme);
      localStorage.setItem("workspace_style", "quiet");
    }, theme);

    const heading = page.getByRole("heading", { level: 1 }).locator("xpath=ancestor::header[1]");
    await gotoAppPath(page, "/money");
    await expect(heading).toBeVisible();
    const reference = (await heading.boundingBox())!;
    expect(reference.x + reference.width / 2).toBeCloseTo(width / 2, 0);
    if (width === 1440) expect(reference.width).toBe(896);

    for (const path of [
      "/money/new",
      "/money/transactions",
      "/money/settings",
      "/loans",
      "/loans/insights",
      "/loans/new",
      "/investments",
      "/investments/insights",
      "/investments/instruments",
    ]) {
      await gotoAppPath(page, path);
      await expect(heading).toBeVisible();
      const bounds = (await heading.boundingBox())!;
      expect(bounds.x, path).toBeCloseTo(reference.x, 0);
      expect(bounds.width, path).toBeCloseTo(reference.width, 0);
    }
  });
}
