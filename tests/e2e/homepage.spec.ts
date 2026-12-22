import { expect, test } from "@playwright/test";

test("homepage renders its main content", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Navegación principal" })).toBeAttached();
});

test("homepage exposes the primary booking and business links", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /buscar negocios/i }).first()).toHaveAttribute("href", "/negocios");
  await expect(page.getByRole("link", { name: /planes/i }).first()).toHaveAttribute("href", "/planes");
});

test("homepage has no horizontal page overflow on mobile", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Mobile viewport check");
  await page.goto("/");
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth,
  }));
  expect(dimensions.page).toBeLessThanOrEqual(dimensions.viewport);
});
