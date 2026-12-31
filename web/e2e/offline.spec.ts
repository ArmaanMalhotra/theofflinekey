import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "allow" });

test("works with no connection after one visit", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "Start Focus" }).click();
  await expect(page.locator(".lock")).toBeVisible();
  await page.reload();
  await expect(page.locator(".lock")).toBeVisible();
});
