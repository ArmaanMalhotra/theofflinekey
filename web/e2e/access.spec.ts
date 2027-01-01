import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { seed } from "./seed";
import { more, pickProfile } from "./ui";

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });

async function check(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
  expect.soft(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), where).toEqual([]);
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`every page and step passes the accessibility scan (${colorScheme})`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const name of ["focus", "insights", "keys", "settings", "about", "blocker"]) {
      await page.goto(`/#/${name}`);
      await expect(page.locator("h1")).toHaveCount(1);
      await check(page, name);
    }
    await page.goto("/#/focus");
    await seed(page, [{ days: 8, minutes: 50 }, { days: 7, minutes: 60 }, { days: 1, minutes: 90 }]);
    await button(page, "Last week").click();
    await check(page, "week review");
    await button(page, "Make a picture").click();
    await check(page, "picture");
    await button(page, "Close").click();
    await page.goto("/#/insights");
    await check(page, "insights with history");
    await page.goto("/#/focus");
    await pickProfile(page, "Focus");
    await more(page);
    await check(page, "focus, more open");
    await button(page, "Plan a time").click();
    await check(page, "plan a time");
    await button(page, "Save").click();
    await check(page, "add to a calendar");
    await button(page, "Done").click();
    await button(page, /^Next: Focus/).click();
    await page.getByText("Going away?").click();
    await check(page, "planned times");
    await button(page, "Close").click();
    await page.goto("/#start=study");
    await check(page, "time to start");
    await button(page, "Not now").click();
    await page.goto("/#profile=name=Maths&min=25&rounds=2&break=5&lock=key&message=Hi&sites=x.com,youtube.com");
    await check(page, "shared profile");
    await button(page, "No thanks").click();
    await page.goto(`/#together=name=Maths&min=25&at=${Math.round(Date.now() / 1000) + 600}`);
    await check(page, "invitation");
    await button(page, "Not now").click();
    await button(page, "Start together").click();
    await check(page, "start together");
    await button(page, "Make the invitation").click();
    await page.getByText("Show a code to scan").click();
    await check(page, "waiting to start together");
    await button(page, "Cancel").click();
    await button(page, "With a key").click();
    await check(page, "choose a key");
    await button(page, /Write it on paper/).click();
    await check(page, "paper key");
    const code = (await page.locator(".big-code").innerText()).replace(/\s/g, "");
    await button(page, "I've written it down").click();
    await page.getByLabel("Key code").fill(code);
    await page.getByText("Name it or note where it is").click();
    await check(page, "key ready");
    await button(page, "Not now").click();
    await page.goto("/#/keys");
    await button(page, "Edit Paper key").click();
    await check(page, "edit key");
    await button(page, "Done").click();
    await page.goto("/#/focus");
    await page.getByRole("button", { name: "Focus, change profile" }).click();
    await check(page, "profiles");
    await button(page, "Edit Focus").click();
    await check(page, "edit profile");
    await button(page, "Close").click();
    await button(page, "Start Focus").click();
    await check(page, "session");
    await button(page, "Unlock with key").click();
    await check(page, "unlock");
    await button(page, "I can't get to my key").click();
    await check(page, "emergency");
    await button(page, "Start the minute").click();
    await page.getByRole("button", { name: "1", exact: true }).click();
    await check(page, "waiting puzzle");
    await button(page, "Keep going").click();
    await button(page, /^Break/).click();
    await check(page, "break");
    await page.evaluate(() => localStorage.setItem("offlinekey.state", JSON.stringify({ profiles: [], history: [], format: 999 })));
    await page.reload();
    await expect(page.getByRole("heading", { name: "Reload to carry on" })).toBeVisible();
    await page.waitForLoadState();
    await check(page, "newer version elsewhere");
  });
}
