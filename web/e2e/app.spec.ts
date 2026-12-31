import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { seed } from "./seed";

const start = new Date(2026, 0, 6, 9, 0, 0);
const problems = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const list: string[] = [];
  problems.set(page, list);
  page.on("pageerror", (error) => list.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") list.push(message.text()); });
  await page.clock.install({ time: start });
  await page.goto("/");
});
test.afterEach(({ page }) => expect(problems.get(page)).toEqual([]));

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });

test("one tap starts a session, with nothing to set up", async ({ page }) => {
  await button(page, "Start Focus").click();
  await expect(button(page, /^25:00|^24:59/)).toBeVisible();
  await page.clock.runFor("05:00");
  await expect(button(page, /^20:00|^19:59/)).toBeVisible();
  await page.clock.runFor("20:01");
  await expect(page.getByRole("dialog", { name: "Session finished" })).toContainText("25 min");
  await button(page, "Done").click();
  await expect(page.getByText("25 of 60 min")).toBeVisible();
});

test("a session survives a reload, and finishes even while the page is closed", async ({ page }) => {
  await button(page, "Start Focus").click();
  await page.clock.runFor("02:00");
  await page.reload();
  await expect(button(page, /^23:0|^22:5/)).toBeVisible();
  await page.goto("about:blank");
  await page.clock.fastForward("03:00:00");
  await page.goto("/");
  await expect(page.getByRole("dialog", { name: "Session finished" })).toContainText("25 min");
});

test("breaks pause the timer and share one allowance", async ({ page }) => {
  await button(page, "Start Focus").click();
  await page.clock.runFor("01:00");
  await button(page, /^Break/).click();
  await expect(page.getByText("Take your break")).toBeVisible();
  await page.clock.runFor("02:00");
  await button(page, "Back to it").click();
  await expect(button(page, /^24:0|^23:5/)).toBeVisible();
  await expect(button(page, /Break \((3:0|2:5)/)).toBeVisible();
});

test("Study runs in rounds, with breaks that start by themselves", async ({ page }) => {
  await button(page, "Study").click();
  await expect(page.getByText("min × 4 rounds")).toBeVisible();
  await button(page, "Start Study").click();
  await expect(page.getByText("Round 1 of 4")).toBeVisible();
  await page.clock.runFor("25:01");
  await expect(page.getByText("Round 1 of 4 done")).toBeVisible();
  await button(page, "Start round 2 now").click();
  await expect(button(page, /^25:00|^24:5/)).toBeVisible();
  await page.clock.fastForward("30:01");
  await expect(page.getByText("Round 3 of 4")).toBeVisible();
  await page.clock.fastForward("01:00:00");
  await expect(page.getByRole("dialog", { name: "Session finished" })).toContainText("1 h 40 min");
});

test("a planned time goes in a calendar, and asks to start when it comes", async ({ page }) => {
  await button(page, "Study").click();
  await button(page, "Plan a time").click();
  await page.getByLabel("Time", { exact: true }).fill("09:30");
  await button(page, "Save").click();
  await expect(page.getByText(/Study, weekdays at 0?9:30/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Google Calendar" })).toHaveAttribute("href", /dates=20260106T093000/);
  const [file] = await Promise.all([page.waitForEvent("download"), button(page, /^Apple, Outlook/).click()]);
  expect(readFileSync(await file.path(), "utf8")).toContain("RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR");
  await button(page, "Done").click();
  await expect(button(page, /Study, today 0?9:30/)).toBeVisible();
  await page.clock.runFor("30:01");
  await expect(page.getByRole("dialog", { name: "Time for Study" })).toBeVisible();
  await button(page, "Not now").click();
  await page.reload();
  await expect(button(page, "Start Study")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goto("/#start=study");
  await page.getByRole("dialog", { name: "Time for Study" }).getByRole("button", { name: "Start Study" }).click();
  await expect(page.getByText("Round 1 of 4")).toBeVisible();
});

test("a reminder for a profile that isn't here says so", async ({ page }) => {
  await page.goto("/#start=%E0%A4%A");
  await expect(page.getByText("That reminder's profile isn't in this browser")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("last week is offered once, and becomes a picture made on the device", async ({ page }) => {
  // Today is Tuesday 6 January, so last week ran from 29 December to 4 January.
  await seed(page, [{ days: 12, minutes: 30 }, { days: 6, minutes: 60 }, { days: 4, minutes: 90 }]);
  const usual = page.viewportSize()!;
  for (const size of [{ width: 320, height: 568 }, { width: 390, height: 664 }, usual]) {
    await page.setViewportSize(size);
    await expect(button(page, "Start Focus")).toBeInViewport({ ratio: 1 });
    expect((await page.locator(".home-top").boundingBox())!.height).toBeLessThan(56);
  }
  await button(page, "Last week").click();
  const dialog = page.getByRole("dialog", { name: "Last week" });
  await expect(dialog).toContainText("2 h 30 min");
  await expect(dialog).toContainText("2 h more than the week before");
  await button(page, "Make a picture").click();
  await expect(page.getByRole("img", { name: /2 h 30 min of focus\. 2 sessions on 2 days/ })).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent("download"), button(page, "Save the picture").click()]);
  const png = readFileSync(await file.path());
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
  await button(page, "Close").click();
  await expect(button(page, "Start Focus")).toBeVisible();
  await expect(button(page, "Last week")).toHaveCount(0);
});

test("reaching a milestone is part of the summary", async ({ page }) => {
  await seed(page, [{ days: 2, minutes: 20 }, { days: 1, minutes: 20 }]);
  await button(page, "Start Focus").click();
  await page.clock.runFor("25:01");
  const summary = page.getByRole("dialog", { name: "Session finished" });
  await expect(summary).toContainText("Milestone: 1 hour of focus");
  await expect(summary).toContainText("Milestone: 3 days in a row");
  await button(page, "Make a picture").click();
  await expect(page.getByRole("img", { name: /3 days in a row/ })).toBeVisible();
  await button(page, "Close").click();
  await page.goto("/#/insights");
  await expect(page.getByRole("progressbar", { name: "5 hours of focus" })).toBeVisible();
});

test("the wait lock makes ending take thirty seconds", async ({ page }) => {
  await button(page, "Study").click();
  await button(page, "Start Study").click();
  await page.clock.runFor("02:00");
  await button(page, "End early").click();
  await button(page, "Start the wait").click();
  await expect(button(page, "End session")).toHaveCount(0);
  await page.clock.runFor("00:31");
  await button(page, "End session").click();
  await expect(page.getByRole("dialog", { name: "Session ended" })).toBeVisible();
});

test("a key link adds the key, starts a session and ends it", async ({ page }) => {
  await page.goto("/#key=7F3K9Q2M1ABC");
  await expect(page.getByRole("dialog", { name: "This key is new here" })).toBeVisible();
  expect(page.url()).not.toContain("7F3K");
  await button(page, "Add and start Focus").click();
  await page.clock.runFor("02:00");
  await page.evaluate(() => (location.hash = "#key=ZZZZZZZZZZZZ"));
  await expect(page.getByText("That's not one of your keys")).toBeVisible();
  await page.evaluate(() => (location.hash = "#key=7f3k-9q2m-1abc"));
  await expect(page.getByRole("dialog", { name: "Session ended" })).toContainText("You walked to your key");
  const saved = await page.evaluate(() => JSON.stringify(localStorage));
  expect(saved).not.toContain("7F3K9Q2M1ABC");
});

test("a key-locked session offers only the key or an emergency unlock", async ({ page }) => {
  await button(page, /^Edit /).click();
  await page.getByLabel(/Only with a key/).check();
  await button(page, "Save").click();
  await button(page, "No timer").click();
  await button(page, "Start Focus").click();
  await expect(page.getByRole("alert")).toContainText("nothing could end this session");
  await button(page, "25 minutes").click();
  await button(page, "Start Focus").click();
  await expect(button(page, "End early")).toHaveCount(0);
  await page.clock.runFor("02:00");
  await button(page, "Emergency unlock").click();
  await button(page, "Start the minute").click();
  await expect(button(page, "Unlock now")).toHaveCount(0);
  await page.clock.runFor("01:01");
  await button(page, "Unlock now").click();
  await button(page, "Done").click();
  await page.goto("/#/keys");
  await expect(page.getByText("You have 2 of 3 emergency unlocks")).toBeVisible();
});

test("making a key card shows it once and checks it by typing the code", async ({ page }) => {
  await page.goto("/#/keys");
  await button(page, "Make a key").click();
  await button(page, /Print a key card/).click();
  const code = await page.locator(".key-preview code").innerText();
  expect(code).toMatch(/^\w{4}-\w{4}-\w{4}$/);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".key-card")).toHaveCount(4);
  await expect(page.locator(".key-card").first()).toBeVisible();
  await expect(page.locator("#app")).toBeHidden();
  await page.emulateMedia({ media: null });
  await button(page, "Next: check it works").click();
  await page.getByLabel("Key code").fill("AAAA-BBBB-CCCC");
  await button(page, "Use").click();
  await expect(page.getByText("That's a different code")).toBeVisible();
  await page.getByLabel("Key code").fill(code.toLowerCase());
  await button(page, "Use").click();
  await expect(page.getByText("It works, and it's saved")).toBeVisible();
  await button(page, "Upstairs").click();
  await button(page, "Next").click();
  await button(page, "Not yet").click();
  await expect(page.locator(".list li")).toHaveCount(1);
  await expect(page.locator(".list")).toContainText("Upstairs");
});

test("a newcomer with one device and no printer locks a session and unlocks it", async ({ page }) => {
  await button(page, "With a key").click();
  await button(page, /Write it on paper/).click();
  const code = (await page.locator(".big-code").innerText()).replace(/\s/g, "");
  await button(page, "I've written it down").click();
  await expect(page.getByText(code.slice(0, 4))).toHaveCount(0);
  await page.getByLabel("Key code").fill("0000-0000-0000");
  await button(page, "Check it").click();
  await expect(page.getByText("That doesn't match")).toBeVisible();
  await page.getByLabel("Key code").fill(code);
  await button(page, "Check it").click();
  await button(page, "Kitchen").click();
  await button(page, "Next").click();
  await button(page, "Lock Focus with it").click();
  await expect(button(page, "With a key")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Start Focus").click();
  await expect(page.getByText("Paper key (Kitchen)")).toBeVisible();
  await page.clock.runFor("03:00");
  await button(page, "Unlock with key").click();
  await page.getByLabel("Key code").fill("9780201379624");
  await button(page, "Use").click();
  await expect(page.getByText("This session opens with Paper key (Kitchen)")).toBeVisible();
  await page.getByLabel("Key code").fill(code.toLowerCase());
  await button(page, "Use").click();
  await expect(page.getByRole("dialog", { name: "Session ended" })).toBeVisible();
});

test("a lost key leads to the emergency unlock", async ({ page }) => {
  await page.goto("/#key=7F3K9Q2M1ABC");
  await button(page, "Just add it").click();
  await button(page, "With a key").click();
  await button(page, "Start Focus").click();
  await button(page, "Unlock with key").click();
  await button(page, "I can't get to my key").click();
  await expect(button(page, "Start the minute")).toBeVisible();
});

test("a key opened in the wrong browser can be carried to the right one", async ({ page, context, browserName }) => {
  test.skip(browserName === "webkit", "Playwright can't grant clipboard access in WebKit");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/#key=7F3K9Q2M1ABC");
  await page.getByText("I'm trying to end a session").click();
  await button(page, "Copy the key").click();
  await expect(button(page, /^Copied/)).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/#key=7F3K9Q2M1ABC$/);
});

test("profiles can be made, edited and deleted", async ({ page }) => {
  await button(page, "New profile").click();
  await page.getByLabel("Name").fill("Guitar");
  await page.getByLabel("Length in minutes").fill("20");
  await page.getByText("Websites to block on a computer").click();
  await page.getByLabel("One per line").fill("https://www.youtube.com/watch\nnonsense");
  await expect(page.getByText("they'll be left out: nonsense")).toBeVisible();
  await button(page, "Save").click();
  await expect(button(page, "Start Guitar")).toBeVisible();
  await expect(page.locator(".dial strong")).toHaveText("20");
  await button(page, /^Edit /).click();
  await button(page, "Delete profile").click();
  await button(page, "Delete Guitar for good").click();
  await expect(button(page, "Start Focus")).toBeVisible();
});

test("a backup restores history", async ({ page }) => {
  await button(page, "Start Focus").click();
  await page.clock.runFor("25:01");
  await button(page, "Done").click();
  await page.goto("/#/settings");
  const [file] = await Promise.all([page.waitForEvent("download"), button(page, "Save a backup").click()]);
  const path = await file.path();
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByLabel("Backup file").setInputFiles(path);
  await expect(page.getByText("1 session added")).toBeVisible();
  await page.goto("/#/insights");
  await expect(page.locator(".list li")).toHaveCount(1);
  await expect(page.locator(".tile").first()).toContainText("25 min");
});

test("starting and stopping never need a scroll, even on small or sideways phones", async ({ page }) => {
  for (const [width, height] of [[320, 568], [375, 553], [667, 375], [390, 664], [390, 844], [1280, 720]] as const) {
    await page.setViewportSize({ width, height });
    const start = button(page, "Start Focus");
    const tabs = (await page.getByRole("navigation", { name: "Main" }).boundingBox())!;
    const box = (await start.boundingBox())!;
    expect(box.y + box.height, `Start at ${width}x${height}`).toBeLessThanOrEqual(width >= 800 ? height : tabs.y);
    if (height >= 664) {
      for (const part of [button(page, "With a key"), page.getByText("This page can't block other apps")]) {
        const seen = (await part.boundingBox())!;
        expect(seen.y + seen.height, `first screen at ${width}x${height}`).toBeLessThanOrEqual(width >= 800 ? height : tabs.y);
      }
      if (width >= 800) await expect(button(page, "New profile")).toBeInViewport({ ratio: 1 });
    }
    await start.click();
    await expect(button(page, "End early")).toBeInViewport({ ratio: 1 });
    await button(page, "End early").click();
    await expect(button(page, "End session")).toBeInViewport({ ratio: 1 });
    await button(page, "End session").click();
  }
});

test("nothing overflows and every control has a name", async ({ page }) => {
  for (const name of ["focus", "insights", "keys", "settings", "about", "blocker"]) {
    await page.goto(`/#/${name}`);
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const unnamed = await page.evaluate(() => [...document.querySelectorAll("button, a, input:not([hidden]), select")]
      .filter((el) => !(el.textContent!.trim() || el.getAttribute("aria-label") || el.closest("label"))).map((el) => el.outerHTML));
    expect(unnamed).toEqual([]);
  }
});
