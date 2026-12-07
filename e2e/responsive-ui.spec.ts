import { expect, test } from "@playwright/test";
import { hasAuthStorage } from "./helpers/auth";

test("current navigation stays identifiable while a different link is hovered", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/baby");
  await page.getByRole("button", { name: "Open Baby Care menu" }).click();
  const drawer = page.getByRole("navigation", { name: /baby.*sections/i });
  const drawerCurrent = drawer.locator('[aria-current="page"]');
  await expect(drawerCurrent).toHaveCount(1);
  await drawer.getByRole("link", { name: "Activities" }).hover();
  const markerWidth = await drawerCurrent.evaluate((link) =>
    getComputedStyle(link, "::before").borderInlineStartWidth,
  );
  expect(Number.parseFloat(markerWidth)).toBeGreaterThan(0);

  await page.setViewportSize({ width: 740, height: 320 });
  const activities = drawer.getByRole("link", { name: "Activities" });
  await activities.click();
  await expect(page).toHaveURL(/\/baby\/activities$/);
  await page.getByRole("button", { name: "Open Baby Care menu" }).click();
  await expect(activities).toHaveAttribute("aria-current", "page");
});

test("Help tabs expose the selected panel and visible keyboard focus", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires the local Help sign-in fixture");
  await page.goto("/help");
  await expect(page).not.toHaveURL(/\/login/);
  const group = page.getByRole("tablist", { name: "API reference category" });
  const queries = group.getByRole("tab", { name: "GraphQL Queries" });
  const rest = group.getByRole("tab", { name: "REST Endpoints" });
  await expect(queries).toHaveAttribute("aria-selected", "true");
  await expect(group.locator('[tabindex="0"]')).toHaveCount(1);

  await queries.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(rest).toBeFocused();
  await expect(rest).toHaveAttribute("aria-selected", "true");
  expect(await rest.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
  const restPanel = page.getByRole("tabpanel", { name: "REST Endpoints" });
  await expect(restPanel).toHaveAttribute("id", (await rest.getAttribute("aria-controls"))!);
  await expect(restPanel.getByRole("tablist", { name: "REST endpoint" })).toBeVisible();
  const queryPanel = page.getByRole("tabpanel", { name: "GraphQL Queries" });
  await expect(queryPanel).toBeHidden();
  await restPanel.getByRole("tab", { selected: true }).press("ArrowRight");
  await expect(rest).toHaveAttribute("aria-selected", "true");
});

test("Money only marks Spending current on the Spending view", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires an authenticated local Money test workspace");
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/money?view=transactions");
  await expect(page.getByRole("heading", { level: 1, name: "Transactions" })).toBeVisible();
  const menu = page.getByRole("button", { name: "Open Money menu" });
  const spending = page.getByRole("navigation", { name: "Money sections" })
    .getByRole("link", { name: "Spending" });
  await menu.click();
  await expect(spending).toBeVisible();
  await expect(spending).not.toHaveAttribute("aria-current", "page");
  await spending.click();
  await expect(page.getByRole("heading", { level: 1, name: "Spending" })).toBeVisible();
  await menu.click();
  await expect(spending).toHaveAttribute("aria-current", "page");
});

for (const style of ["quiet", "2036"]) {
  for (const theme of ["light", "dark"]) {
    test(`narrow headings wrap in the ${style} preset and ${theme} theme`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 740 });
      await page.addInitScript(({ style, theme }) => {
        localStorage.setItem("workspace_style", style);
        localStorage.setItem("workspace_theme", theme);
      }, { style, theme });
      const signedIn = hasAuthStorage();
      await page.goto(signedIn ? "/help" : "/baby");
      const root = page.locator("html");
      await expect(root).toHaveAttribute("data-style", style);
      if (theme === "dark") await expect(root).toHaveClass(/\bdark\b/);
      else await expect(root).not.toHaveClass(/\bdark\b/);

      const heading = page.getByRole("heading", {
        level: 1,
        name: signedIn ? "API help" : "Baby Care",
      });
      await expect(heading).toBeVisible();
      const headingLayout = await heading.evaluate((el) => {
        const oneLineHeight = el.getBoundingClientRect().height;
        el.textContent = "AReallyLongPageTitleWithNoSpacesShouldStayReadableOnANarrowViewport";
        return {
          oneLineHeight,
          wrappedHeight: el.getBoundingClientRect().height,
          scrollWidth: el.scrollWidth,
          width: el.getBoundingClientRect().width,
        };
      });
      expect(headingLayout.wrappedHeight).toBeGreaterThan(headingLayout.oneLineHeight);
      expect(headingLayout.scrollWidth).toBeLessThanOrEqual(headingLayout.width + 1);

      const action = signedIn
        ? page.getByRole("link", { name: "Device pairing", exact: true })
        : page.getByRole("button", { name: "Open Baby Care menu" });
      await expect(action).toBeVisible();
      const bounds = await action.boundingBox();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(320);
      await action.focus();
      await expect(action).toBeFocused();
    });
  }
}

test("transaction filter mode remains readable and selectable by keyboard on a phone", async ({ page }) => {
  test.skip(!hasAuthStorage(), "requires an authenticated local Money test workspace");
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/money?view=transactions");
  await expect(page).not.toHaveURL(/\/login/);
  await page.getByRole("button", { name: "Filters & actions" }).click();
  const mode = page.getByRole("radiogroup", { name: "Stream filter mode" });
  await mode.getByRole("radio", { name: "All" }).focus();
  await page.keyboard.press("ArrowRight");
  const selected = mode.getByRole("radio", { name: "Needs Review" });
  await expect(selected).toBeChecked();
  const label = selected.locator("..");
  await expect(label.locator("svg")).toBeVisible();
  expect((await label.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const summary = page.getByText(/^Showing.+Needs Review/);
  await expect(summary).toBeVisible();
  expect(await mode.evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual((await mode.boundingBox())!.width + 1);
});

for (const theme of ["light", "dark"]) {
  test(`Add transaction starts neutral and toggles on and off in ${theme} mode`, async ({ page }) => {
    test.skip(!hasAuthStorage(), "requires an authenticated local Money test workspace");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((theme) => localStorage.setItem("workspace_theme", theme), theme);
    await page.goto("/money?view=quick-add");
    await expect(page.locator("html")).toHaveClass(theme === "dark" ? /\bdark\b/ : /^(?!.*\bdark\b)/);
    await expect(page).not.toHaveURL(/\/login/);
    const commandBar = page.getByRole("region", { name: "Money command bar" });
    const toggle = commandBar.getByRole("button", { name: "Add transaction" });
    const form = page.getByRole("region", { name: "Quick add transaction" });

    await expect(form).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    const normalBackground = await toggle.evaluate((el) => getComputedStyle(el).backgroundColor);
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(toggle).not.toHaveCSS("background-color", normalBackground);
    await expect(form).toBeVisible();

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(toggle).toHaveCSS("background-color", normalBackground);
    await expect(form).toBeVisible();
  });
}
