import { expect, test } from "@playwright/test";
import type { BrowserContext, Page } from "@playwright/test";
import { releases, useRelease } from "./old-build";
import { more, newProfile, pickProfile } from "./ui";

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("offlinekey.state")!));

async function open(context: BrowserContext, release?: string): Promise<Page> {
  const page = await context.newPage();
  if (release) await useRelease(page, release);
  await page.goto("/");
  return page;
}

async function planStudy(page: Page) {
  await pickProfile(page, "Study");
  await more(page);
  await button(page, "Plan a time").click();
  await button(page, "Save").click();
  await button(page, "Done").click();
}

test.beforeEach(async ({ context }) => {
  await context.clock.install({ time: new Date(2026, 0, 6, 9) });
});

for (const [name, commit] of Object.entries(releases)) {
  test(`a tab on the ${name} release can't drop newer data`, async ({ context }) => {
    const old = await open(context, commit);
    const now = await open(context);
    await planStudy(now);
    // The old tab rewrites everything with only the fields it knows.
    await old.getByRole("button", { name: "Deep work" }).click();
    await expect(now.locator(".dial strong")).toHaveText("90");
    await expect(button(now, /^Next: Study/)).toBeVisible();
    await pickProfile(now, "Study");
    await expect(now.getByText("min × 4 rounds")).toBeVisible();
    const state = await saved(now);
    expect(state.plans).toHaveLength(1);
    expect(state.profiles.find((p: { id: string }) => p.id === "study")).toMatchObject({ rounds: 4, siteMode: "block" });
  });

  test(`a tab on the ${name} release can't cut a running session short`, async ({ context }) => {
    const old = await open(context, commit);
    const now = await open(context);
    await pickProfile(now, "Study");
    await button(now, "Start Study").click();
    await expect(old.locator(".lock")).toBeVisible();
    await context.clock.runFor("26:00");
    await expect(now.getByText("Round 1 of 4 done")).toBeVisible();
    await context.clock.runFor("05:00");
    await expect(now.getByText("Round 2 of 4")).toBeVisible();
    // Here nothing can reload the old tab, so the person is asked to. The saved copy is whole again after that.
    // It takes two of the old tab's writes to know. They reach this tab in their own time, whatever the clock here says.
    if (name === "first") {
      await expect(async () => {
        await context.clock.runFor("00:06");
        await expect(now.getByText("Please close that tab")).toBeVisible({ timeout: 300 });
      }).toPass({ timeout: 12_000 });
    }
    await old.close();
    await context.clock.runFor("00:15");
    await expect.poll(async () => (await saved(now)).session?.rounds).toBe(4);
    expect((await saved(now)).history).toHaveLength(0);
  });
}

test("a tab that finds newer data stops writing and offers a reload", async ({ context }) => {
  const page = await open(context);
  await pickProfile(page, "Study");
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("offlinekey.state")!);
    localStorage.setItem("offlinekey.state", JSON.stringify({ ...state, format: 999, fromTheFuture: [1, 2, 3] }));
  });
  const before = await page.evaluate(() => localStorage.getItem("offlinekey.state"));
  await pickProfile(page, "Deep work");
  await expect(page.getByRole("heading", { name: "Reload to carry on" })).toBeVisible();
  await context.clock.runFor("01:00");
  expect(await page.evaluate(() => localStorage.getItem("offlinekey.state"))).toBe(before);
  await page.reload();
  // A minute on, the page reloads itself once more before it asks the person. Look again once it has.
  await expect(async () => {
    await expect(page.getByRole("heading", { name: "Reload to carry on" })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("offlinekey.state"))).toBe(before);
  }).toPass();
});

test("two tabs on this version share one session and keep each other's changes", async ({ context }) => {
  const a = await open(context);
  const b = await open(context);
  await planStudy(a);
  await newProfile(b);
  await b.getByLabel("Name").fill("Guitar");
  await button(b, "Save").click();
  await pickProfile(a, "Focus");
  expect(await saved(a)).toMatchObject({ plans: [{ profileId: "study" }], profiles: { length: 5 } });

  await button(a, "Start Focus").click();
  await expect(b.locator(".lock")).toBeVisible();
  await context.clock.runFor("02:00");
  await button(b, /^Break/).click();
  await expect(a.getByText("Take your break")).toBeVisible();
  await button(a, "Back to it").click();
  await expect(b.getByText("One thing at a time.")).toBeVisible();
  // Both notice the end at about the same moment. It must be recorded once.
  await context.clock.runFor("24:00");
  await expect(a.getByRole("dialog", { name: "Session finished" })).toBeVisible();
  await expect(b.getByRole("dialog", { name: "Session finished" })).toBeVisible();
  expect((await saved(a)).history).toHaveLength(1);
  await button(a, "Done").click();
  await expect(b.getByRole("dialog")).toHaveCount(0);
});
