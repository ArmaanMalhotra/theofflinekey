import { expect, test } from "@playwright/test";
import { releases, useRelease } from "./old-build";
import { pickProfile } from "./ui";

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

test("an old tab from someone's first visit is brought up to date", async ({ page, context }) => {
  // That release never reloaded a page that had started without a service worker.
  await useRelease(page, releases.first);
  await page.goto("/");
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await expect(page.getByText("A focus timer you lock")).toHaveCount(0);
  const now = await context.newPage();
  await now.goto("/");
  await pickProfile(now, "Study");
  await page.getByRole("button", { name: "Deep work" }).click();
  await expect(page.getByText("A focus timer you lock with a real key")).toBeVisible();
  await expect(now.getByText("An older version of this app is open")).toHaveCount(0);
});
