import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import es from "../src/words/es";
import pt from "../src/words/pt";
import { seed } from "./seed";

const languages = [{ tag: "es-MX", lang: "es", words: es as Record<string, string> }, { tag: "pt-BR", lang: "pt-BR", words: pt as Record<string, string> }];

/** Reads well, fits the screen and has no English left in it. */
async function check(page: Page, where: string, words: Record<string, string>) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
  expect.soft(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), where).toEqual([]);
  const { wide, texts } = await page.evaluate(() => {
    const texts: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) texts.push(walker.currentNode.textContent!.trim());
    document.querySelectorAll("[aria-label], [placeholder]").forEach((e) => texts.push(e.getAttribute("aria-label") ?? "", e.getAttribute("placeholder") ?? ""));
    return { texts, wide: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  expect.soft(wide, `${where} is too wide`).toBeLessThanOrEqual(0);
  const kept = new Set(Object.values(words));
  expect.soft(texts.filter((text) => text in words && !kept.has(text)), `${where} has English`).toEqual([]);
}

for (const { tag, lang, words } of languages) {
  test(`a ${tag} browser gets its own language`, async ({ browser }) => {
    test.setTimeout(60_000);
    const context = await browser.newContext({ locale: tag, viewport: { width: 360, height: 740 }, reducedMotion: "reduce", serviceWorkers: "block" });
    const page = await context.newPage();
    const button = (key: string, ...values: string[]) => page.getByRole("button", { name: words[key]!.replace(/\{(\d)\}/g, (_, i) => values[i]!), exact: true });
    const focus = words["Focus"]!;
    for (const name of ["focus", "insights", "keys", "settings", "about", "blocker"]) {
      await page.goto(`/#/${name}`);
      await expect(page.locator("h1")).toHaveCount(1);
      await check(page, name, words);
    }
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await page.goto("/#/focus");
    await seed(page, [{ days: 8, minutes: 50 }, { days: 7, minutes: 60 }, { days: 1, minutes: 90 }]);
    await button("Last week").click();
    await check(page, "week review", words);
    await button("Close").click();
    await page.goto("/#/insights");
    await check(page, "insights with history", words);
    await page.goto("/#/focus");
    await page.locator("details.more summary").click();
    await button("Plan a time").click();
    await check(page, "plan a time", words);
    await button("Save").click();
    await check(page, "planned", words);
    await button("Done").click();
    await button("With a key").click();
    await check(page, "choose a key", words);
    await page.getByRole("button", { name: words["Write it on paper"]! }).click();
    const code = (await page.locator(".big-code").innerText()).replace(/\s/g, "");
    await check(page, "paper key", words);
    await button("I've written it down").click();
    await page.getByLabel(words["Key code"]!).fill(code);
    await check(page, "key ready", words);
    await button("Not now").click();
    await page.locator(".profile-button").click();
    await check(page, "profiles", words);
    await button("Edit {0}", focus).click();
    await check(page, "edit profile", words);
    await button("Close").click();
    await button("Start {0}", focus).click();
    await check(page, "session", words);
    await button("Emergency unlock").click();
    await check(page, "emergency", words);
    await button("Start the minute").click();
    await check(page, "waiting", words);
    await context.close();
  });
}

test("the language can be changed in Settings, and is remembered", async ({ page }) => {
  await page.goto("/#/settings");
  await page.getByLabel("Language").selectOption("es");
  await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible();
  await page.getByLabel(/Language/).selectOption("");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
});

test("names the person gave or already had don't change with the language", async ({ page }) => {
  await page.goto("/#/settings");
  await page.getByLabel("Daily goal").selectOption("90");
  await page.getByLabel("Language").selectOption("pt");
  await expect(page.getByRole("heading", { name: "Ajustes" })).toBeVisible();
  await page.goto("/#/focus");
  await expect(page.locator(".profile-button")).toContainText("Focus");
});
