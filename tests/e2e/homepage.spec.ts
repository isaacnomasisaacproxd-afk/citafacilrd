import { expect, test } from "@playwright/test";

test("homepage renders its main content and responsive navigation", async ({ page }, testInfo) => {
  await page.goto("/");
  await expect(page.locator("main")).toBeVisible();

  if (testInfo.project.name.includes("mobile")) {
    await expect(page.getByRole("link", { name: "Negocios", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Planes", exact: true }).first()).toBeVisible();
  } else {
    await expect(page.getByRole("navigation", { name: "Navegación principal" })).toBeVisible();
  }
});

test("homepage exposes the primary booking and plans links", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Buscar negocios" }).first()).toHaveAttribute("href", "/negocios");
  await expect(page.getByRole("link", { name: "Planes", exact: true }).first()).toHaveAttribute("href", "/planes");
});

test("homepage has no horizontal page overflow on mobile", async ({ page }, testInfo) => {
  test.skip(!testInfo.project.name.includes("mobile"), "Mobile viewport check");
  await page.goto("/");
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    page: document.documentElement.scrollWidth,
  }));
  expect(dimensions.page).toBeLessThanOrEqual(dimensions.viewport);
});
