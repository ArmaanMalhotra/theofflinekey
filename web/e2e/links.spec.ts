import { expect, test } from "@playwright/test";
import type { Browser, Page } from "@playwright/test";
import { editProfile, more, pickProfile } from "./ui";

const start = new Date(2026, 0, 6, 9, 0, 20);
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
const saved = (page: Page) => page.evaluate(() => localStorage.getItem("offlinekey.state"));

/** Someone else's browser, with nothing in common but the time. */
async function person(browser: Browser, options: object): Promise<Page> {
  const context = await browser.newContext({ ...options, serviceWorkers: "block" });
  await context.addInitScript(() => {
    navigator.clipboard.writeText = (text) => { (window as { copied?: string }).copied = text; return Promise.resolve(); };
  });
  const page = await context.newPage();
  await page.clock.install({ time: start });
  await page.goto("/");
  return page;
}
const copyLink = async (page: Page) => {
  await button(page, "Copy the link").click();
  return page.evaluate(() => new URL((window as { copied?: string }).copied!).hash);
};
const visit = async (page: Page, hash: string) => { await page.goto("about:blank"); await page.goto(`/${hash}`); };

test("two people start on the same second from a link", async ({ browser, contextOptions }) => {
  const [ana, ben] = [await person(browser, contextOptions), await person(browser, contextOptions)];
  await pickProfile(ana, "Study");
  await more(ana);
  await button(ana, "Start together").click();
  await button(ana, "2 min").click();
  await button(ana, "Make the invitation").click();
  await expect(ana.getByRole("heading", { name: /Starting together at 0?9:03/ })).toBeVisible();
  const hash = await copyLink(ana);

  const before = await saved(ben);
  await visit(ben, hash);
  await expect(ben.getByRole("dialog", { name: "Focus together?" })).toContainText("4 rounds of 25 min");
  expect(await saved(ben)).toBe(before);
  await button(ben, "Join").click();
  await ben.reload();
  await expect(ben.getByRole("heading", { name: /Starting together/ })).toBeVisible();

  for (const page of [ana, ben]) {
    await page.clock.pauseAt(new Date(2026, 0, 6, 9, 3, 5));
    await expect(button(page, /^24:55/)).toBeVisible();
    await expect(page.getByText("Round 1 of 4")).toBeVisible();
    await page.context().close();
  }
});

test("an invitation can be late, missed or declined", async ({ browser, contextOptions }) => {
  const page = await person(browser, contextOptions);
  const link = (minutes: number) => `#together=at=${Math.round(start.getTime() / 1000) + minutes * 60}&name=Maths&min=50`;
  await visit(page, link(-10));
  await expect(page.getByRole("dialog", { name: "This one has started" })).toBeVisible();
  await button(page, "Not now").click();
  await expect(button(page, "Start Focus")).toBeVisible();
  await visit(page, link(5));
  await button(page, "Join").click();
  await page.clock.fastForward("20:00");
  await expect(page.getByRole("heading", { name: "You missed the start" })).toBeVisible();
  await button(page, "Start Maths now").click();
  await expect(button(page, /^50:00|^49:/)).toBeVisible();
  // A link can't disturb a running session.
  await visit(page, link(5));
  await expect(page.getByText("You're in a session")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button(page, "End early")).toBeVisible();
  await page.context().close();
});

test("a shared profile is shown in full and added only when you say so", async ({ browser, contextOptions }) => {
  const [ana, ben] = [await person(browser, contextOptions), await person(browser, contextOptions)];
  await editProfile(ana, "Study");
  await button(ana, "Share this profile").click();
  const hash = await copyLink(ana);
  await visit(ben, hash);
  const dialog = ben.getByRole("dialog", { name: "Add this profile?" });
  await expect(dialog).toContainText("4 rounds of 25 min");
  await expect(dialog).toContainText("instagram.com");
  await button(ben, "No thanks").click();
  await visit(ben, hash);
  await button(ben, "Add it").click();
  await expect(button(ben, "Start Study 2")).toBeVisible();
  const state = JSON.parse((await saved(ben))!);
  expect(state.profiles.map((p: { name: string }) => p.name)).toEqual(["Focus", "Study", "Deep work", "Phone down", "Study 2"]);
  await ana.context().close();
  await ben.context().close();
});

test("a hostile link is only ever text", async ({ page }) => {
  const errors: string[] = [];
  page.on("dialog", (d) => { errors.push(d.message()); void d.dismiss(); });
  await page.goto(`/#profile=${new URLSearchParams({ name: "<img src=x onerror=alert(1)>", min: "25", message: "<script>alert(2)</script>", sites: "javascript:alert(3),ok.com" })}`);
  await expect(page.getByRole("dialog")).toContainText("<img src=x onerror=alert(1)>");
  await expect(page.getByRole("dialog")).toContainText("ok.com");
  await expect(page.getByRole("dialog")).not.toContainText("javascript");
  expect(page.url()).not.toContain("profile=");
  await button(page, "Add it").click();
  await visit(page, "#profile=name=&min=banana");
  await expect(page.getByText("That link is damaged or incomplete")).toBeVisible();
  expect(errors).toEqual([]);
});
