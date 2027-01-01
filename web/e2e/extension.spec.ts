import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { chromium, expect, test } from "@playwright/test";
import type { BrowserContext, Page } from "@playwright/test";
import { editProfile, more } from "./ui";

declare const chrome: { storage: { local: { set(items: object): Promise<void> } } };
const liveUrl = "https://armaanmalhotra.github.io/theofflinekey/";
const localUrl = "http://127.0.0.1:4719/";
let server: Server;
let site: string;

// A site that answers from its own service worker, as YouTube and others do.
test.beforeAll(async () => {
  server = createServer((request, response) => {
    const script = request.url === "/sw.js";
    response.setHeader("content-type", script ? "text/javascript" : "text/html");
    response.end(script
      ? `addEventListener("fetch", (e) => { if (e.request.mode === "navigate") e.respondWith(new Response("<h1>Saved copy</h1>", { headers: { "content-type": "text/html" } })); }); addEventListener("activate", (e) => e.waitUntil(clients.claim()));`
      : "<h1>Fun site</h1>");
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  site = `http://fun.localhost:${(server.address() as AddressInfo).port}/`;
});
test.afterAll(() => void server.close());

/** A copy of the real extension, pointed at the local app. `access` stands in for the permission prompt. */
function localCopy(access: boolean | string): string {
  const folder = mkdtempSync(join(tmpdir(), "offline-key-"));
  cpSync("../extension", folder, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(folder, "manifest.json"), "utf8"));
  manifest.content_scripts[0].matches = ["http://127.0.0.1/*"];
  manifest.host_permissions = access === true ? manifest.optional_host_permissions : ["http://127.0.0.1/*", ...(access ? [access] : [])];
  delete manifest.optional_host_permissions;
  writeFileSync(join(folder, "manifest.json"), JSON.stringify(manifest));
  const rules = readFileSync(join(folder, "rules.js"), "utf8");
  writeFileSync(join(folder, "rules.js"), rules.replace(liveUrl, localUrl));
  return folder;
}

async function open(access: boolean | string, use: (context: BrowserContext, app: Page) => Promise<void>) {
  const folder = localCopy(access);
  const context = await chromium.launchPersistentContext("", {
    channel: "chromium", serviceWorkers: "allow", args: [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`],
  });
  try {
    if (!context.serviceWorkers().length) await context.waitForEvent("serviceworker");
    const app = await context.newPage();
    await app.goto(localUrl);
    await expect(app.getByText("Website blocker connected")).toBeVisible();
    await editProfile(app, "Focus");
    await app.getByText("Websites on a computer").click();
    await app.getByLabel("One per line").fill("fun.localhost");
    await app.getByRole("button", { name: "Save" }).click();
    await use(context, app);
  } finally {
    await context.close();
    rmSync(folder, { recursive: true, force: true });
  }
}

async function scan(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), where).toEqual([]);
}

const reach = async (page: Page) => {
  await page.goto(site).catch(() => {});
  return page.locator("h1").first().innerText().catch(() => "");
};

test("blocks a site during a session, opens it on a break and afterwards", async () => {
  await open(false, async (context, app) => {
    const page = await context.newPage();
    expect(await reach(page)).toBe("Fun site");
    await app.getByRole("button", { name: "Start Focus" }).click();
    await expect.poll(() => reach(page)).not.toBe("Fun site");
    await app.getByRole("button", { name: /^Break/ }).click();
    await expect.poll(() => reach(page)).toBe("Fun site");
    await app.getByRole("button", { name: "Back to it" }).click();
    await expect.poll(() => reach(page)).not.toBe("Fun site");
    // Closing the app's tab doesn't lift the block.
    await app.close({ runBeforeUnload: false });
    expect(await reach(page)).not.toBe("Fun site");
    const again = await context.newPage();
    await again.goto(localUrl);
    await again.getByRole("button", { name: "End early" }).click();
    await again.getByRole("button", { name: "End session" }).click();
    await expect.poll(() => reach(page)).toBe("Fun site");
  });
});

test("a planned time blocks on the minute with the app closed, and the app joins in", async () => {
  test.setTimeout(150_000);
  await open(true, async (context, app) => {
    await more(app);
    await app.getByRole("button", { name: "Plan a time" }).click();
    await expect(app.getByLabel("Start by itself")).toBeChecked();
    for (const day of ["Sat", "Sun"]) await app.getByRole("button", { name: day, exact: true }).click();
    // The next minute, unless it's too close to fill the form in and close the page.
    const start = new Date(Math.ceil((Date.now() + 8000) / 60_000) * 60_000);
    await app.getByLabel("Time", { exact: true }).fill(start.toTimeString().slice(0, 5));
    await app.getByRole("button", { name: "Save" }).click();
    await expect(app.getByRole("dialog", { name: "Planned" })).toContainText("even with this page closed");
    const page = await context.newPage();
    expect(await reach(page)).toBe("Fun site");
    await app.close();
    const id = new URL(context.serviceWorkers()[0]!.url()).host;
    const panel = await context.newPage();
    await panel.goto(`chrome-extension://${id}/panel.html`);
    await expect(panel.getByText(/^Focus starts by itself/)).toBeVisible();
    // The tab that's already open is covered. Browsers may run an alarm up to half a minute late.
    await expect(page.locator("#offline-key-cover")).toBeAttached({ timeout: 95_000 });
    expect(Date.now()).toBeGreaterThanOrEqual(start.getTime());
    await expect.poll(() => reach(page)).toBe("Not right now");
    const again = await context.newPage();
    await again.goto(localUrl);
    await expect(again.getByRole("button", { name: /^24:\d\d/ })).toBeVisible();
    await again.getByRole("button", { name: "End early" }).click();
    await again.getByRole("button", { name: "End session" }).click();
    await expect.poll(() => reach(page)).toBe("Fun site");
  });
});

test("joining a planned session late counts only the time since blocking began", async () => {
  await open(false, async (context, app) => {
    await app.evaluate(() => {
      const state = JSON.parse(localStorage.getItem("offlinekey.state")!);
      const start = new Date(Date.now() - 10 * 60_000).toTimeString().slice(0, 5);
      state.plans = [{ id: "p", profileId: "focus", days: [0, 1, 2, 3, 4, 5, 6], time: start, answeredAt: 0, auto: true }];
      localStorage.setItem("offlinekey.state", JSON.stringify(state));
    });
    await app.reload();
    await expect(app.getByRole("button", { name: "End early" })).toBeVisible();
    const session = await app.evaluate(() => JSON.parse(localStorage.getItem("offlinekey.state")!).session);
    expect(session.missedMs).toBeGreaterThan(9 * 60_000);
    expect(await app.evaluate(() => document.documentElement.dataset.offlineKeySince)).toContain(session.id);
    const page = await context.newPage();
    await expect.poll(() => reach(page)).not.toBe("Fun site");
  });
});

test("two tabs of the app and the extension stay in step", async () => {
  await open(false, async (context, app) => {
    const second = await context.newPage();
    await second.goto(localUrl);
    const page = await context.newPage();
    await app.getByRole("button", { name: "Start Focus" }).click();
    await expect.poll(() => reach(page)).not.toBe("Fun site");
    await second.getByRole("button", { name: /^Break/ }).click();
    await expect.poll(() => reach(page)).toBe("Fun site");
    await app.getByRole("button", { name: "Back to it" }).click();
    await expect.poll(() => reach(page)).not.toBe("Fun site");
    await app.close();
    expect(await reach(page)).not.toBe("Fun site");
    await second.getByRole("button", { name: "End early" }).click();
    await second.getByRole("button", { name: "End session" }).click();
    await expect.poll(() => reach(page)).toBe("Fun site");
  });
});

test("opens a site for five minutes when asked, from the reminder page or the toolbar", async () => {
  await open(true, async (context, app) => {
    await app.getByRole("button", { name: "Start Focus" }).click();
    const page = await context.newPage();
    const address = `${site}watch?v=1&t=2#part`;
    await expect.poll(async () => { await page.goto(address).catch(() => {}); return page.url(); }).toContain("blocked.html#http://fun.localhost");
    // What the page shows can be changed on the page, and is remembered.
    await page.getByLabel("This page shows").selectOption("time");
    await expect(page.getByRole("timer")).toHaveText(/^2[45]:\d\d$/);
    await scan(page, "reminder with the time left");
    await page.getByLabel("This page shows").selectOption("breath");
    await expect(page.getByText("Breathe in slowly")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Breathe in slowly")).toBeVisible();
    await expect(page.getByRole("timer")).toBeHidden();
    await scan(page, "reminder with a slow breath");
    await page.getByText("I need a site for a moment").click();
    await scan(page, "reminder page");
    await page.getByLabel("What for?").fill("Lecture notes");
    await page.getByRole("button", { name: "Open fun.localhost for 5 minutes" }).click();
    await expect(page.getByRole("heading", { name: "Fun site" })).toBeVisible();
    expect(page.url()).toContain("/watch?v=1&t=2");

    const id = new URL(context.serviceWorkers()[0]!.url()).host;
    const panel = await context.newPage();
    await panel.goto(`chrome-extension://${id}/panel.html`);
    await expect(panel.getByText(/fun\.localhost \(open until/)).toBeVisible();
    await expect(panel.getByText("I need a site for a moment")).toBeHidden();
    await scan(panel, "toolbar panel");
  });
});

const extensionPage = async (context: BrowserContext, name: string) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${new URL(context.serviceWorkers()[0]!.url()).host}/${name}`);
  return page;
};

test("a website can be opened so many times a day", async () => {
  await open("*://*.fun.localhost/*", async (context) => {
    const limits = await extensionPage(context, "limits.html");
    await limits.getByLabel("Website").fill("nonsense");
    await limits.getByRole("button", { name: "Set the limit" }).click();
    await expect(limits.getByText("Type a website, like youtube.com.")).toBeVisible();
    await limits.getByLabel("Website").fill("https://fun.localhost/feed");
    await limits.getByLabel("Minutes a day").fill("");
    await limits.getByLabel("Times a day").fill("2");
    await limits.getByRole("button", { name: "Set the limit" }).click();
    await expect(limits.getByText("opened 0 of 2 times today")).toBeVisible();
    await scan(limits, "daily limits");
    const first = await context.newPage();
    expect(await reach(first)).toBe("Fun site");
    await first.reload();
    await expect(limits.getByText("opened 1 of 2 times today")).toBeVisible();
    const second = await context.newPage();
    expect(await reach(second)).toBe("Fun site");
    await expect(limits.getByText("opened 2 of 2 times. Blocked until midnight")).toBeVisible();
    // Arriving by a link from a website the extension can't see still gives our own page.
    const third = await context.newPage();
    await third.goto(site.replace("fun.", "other."));
    await third.evaluate((href) => { const a = document.createElement("a"); a.href = href; a.textContent = "link"; document.body.append(a); }, site);
    await third.getByRole("link", { name: "link" }).click();
    await expect(third.getByRole("heading", { name: "That's it for today" })).toBeVisible();
    await expect(third.getByText("You've opened fun.localhost twice today")).toBeVisible();
    await scan(third, "limit reached");
    // Whoever is already there can finish what they're doing.
    expect(await reach(first)).toBe("Fun site");
    await limits.bringToFront();
    await limits.getByRole("button", { name: "Remove the limit on fun.localhost" }).click();
    await expect.poll(() => reach(third)).toBe("Fun site");
  });
});

test("a website is covered once its minutes are used", async () => {
  await open("*://*.fun.localhost/*", async (context) => {
    const limits = await extensionPage(context, "limits.html");
    await limits.getByLabel("Website").fill("fun.localhost");
    await limits.getByLabel("Minutes a day").fill("1");
    await limits.getByRole("button", { name: "Set the limit" }).click();
    await expect(limits.getByText("0 of 1 min today")).toBeVisible();
    // Most of the minute has gone already.
    await limits.evaluate(() => chrome.storage.local.set({ usage: { day: new Date().toLocaleDateString("sv"), sites: { "fun.localhost": { ms: 55_000, opens: 0 } } } }));
    const page = await context.newPage();
    expect(await reach(page)).toBe("Fun site");
    await expect(page.locator("#offline-key-cover")).toHaveCount(0);
    await expect(page.locator("#offline-key-cover")).toBeAttached({ timeout: 20_000 });
    await expect.poll(() => reach(page)).toBe("That's it for today");
    await expect(limits.getByText("1 of 1 min. Blocked until midnight")).toBeVisible();
  });
});

test("can open only the sites on the list", async () => {
  await open(true, async (context, app) => {
    await editProfile(app, "Focus");
    await app.getByText("Websites on a computer").click();
    await app.getByLabel("During a session").selectOption("allow");
    await app.getByLabel("One per line").fill("work.localhost");
    await app.getByRole("button", { name: "Save" }).click();
    await app.getByRole("button", { name: "Start Focus" }).click();
    const page = await context.newPage();
    await expect.poll(async () => { await page.goto(site).catch(() => {}); return page.url(); }).toContain("blocked.html");
    await page.goto(site.replace("fun.", "work."));
    await expect(page.getByRole("heading", { name: "Fun site" })).toBeVisible();
    await page.goto(localUrl);
    await expect(page.getByRole("button", { name: "End early" })).toBeVisible();
  });
});

test("with access, shows its own page and covers tabs that were already open", async () => {
  await open(true, async (context, app) => {
    const page = await context.newPage();
    const saved = await context.newPage();
    await page.goto(site);
    await saved.goto(site);
    await saved.evaluate(() => navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).then(() => {}));
    await app.getByRole("button", { name: "Start Focus" }).click();
    await expect(page.locator("#offline-key-cover")).toBeAttached();
    // A page the site serves from its own saved copy never reaches the network rules.
    await saved.goto(site).catch(() => {});
    await expect(saved.locator("#offline-key-cover, body.blocked")).toBeAttached();
    const fresh = await context.newPage();
    await fresh.goto(site.replace("fun.", "www.fun.")).catch(() => {});
    await expect(fresh.getByRole("heading", { name: "Not right now" })).toBeVisible();
    await expect(fresh.getByText("Your Focus session is running")).toBeVisible();
    await app.getByRole("button", { name: "End early" }).click();
    await app.getByRole("button", { name: "End session" }).click();
    await expect(page.locator("#offline-key-cover")).toHaveCount(0);
    await expect(fresh.getByRole("heading", { name: "Your session is over" })).toBeVisible();
  });
});

test("connects to the app's open tab as soon as it's added", async () => {
  const folder = localCopy(false);
  const context = await chromium.launchPersistentContext("", {
    channel: "chromium", serviceWorkers: "allow", args: ["--enable-unsafe-extension-debugging"], ignoreDefaultArgs: ["--disable-extensions"],
  });
  try {
    const app = await context.newPage();
    await app.goto(`${localUrl}#/blocker`);
    await expect(app.getByRole("link", { name: "Download" })).toBeVisible();
    const browser = await context.browser()!.newBrowserCDPSession();
    await browser.send("Extensions.loadUnpacked" as never, { path: folder } as never);
    await expect(app.getByText("Connected. Start a session")).toBeVisible();
    // The welcome page says what works already, and asks only for the websites on the lists.
    const page = context.pages().find((p) => p.url().endsWith("panel.html?welcome")) ?? await context.waitForEvent("page");
    await expect(page.getByRole("heading", { name: "The website blocker is on" })).toBeVisible();
    await expect(page.getByText("Blocking works already.")).toBeVisible();
    await expect(page.getByText("“Read and change your data on a number of websites”")).toBeVisible();
    await expect(page.getByRole("button", { name: "Allow on 8 websites" })).toBeVisible();
    await scan(page, "welcome");
    await page.getByRole("link", { name: "Open The Offline Key" }).click();
    await expect.poll(() => app.evaluate(() => document.visibilityState)).toBe("visible");
    expect(context.pages()).toHaveLength(3);
  } finally {
    await context.close();
    rmSync(folder, { recursive: true, force: true });
  }
});

for (const language of ["es", "pt"]) {
  test(`its pages follow the app into another language (${language})`, async () => {
    // Playwright turns this file into CommonJS, which adds a second "default".
    const file = (await import(pathToFileURL(resolve(`../extension/words/${language}.js`)).href)).default;
    const words: Record<string, string> = file.default ?? file;
    await open(true, async (context, app) => {
      const settled = async (page: Page, where: string) => {
        await page.setViewportSize({ width: where === "toolbar" ? 340 : 390, height: 700 });
        await scan(page, where);
        const { texts, wide } = await page.evaluate(() => ({
          texts: [...document.querySelectorAll("title, body *")].flatMap((e) => [...e.childNodes]).filter((n) => n.nodeType === 3).map((n) => n.textContent!.trim()),
          wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }));
        expect(texts.filter((text) => text in words && !Object.values(words).includes(text)), where).toEqual([]);
        expect(wide, where).toBeLessThanOrEqual(0);
      };
      const id = new URL(context.serviceWorkers()[0]!.url()).host;
      const panel = await context.newPage();
      await panel.goto(`chrome-extension://${id}/panel.html`);
      await expect(panel.getByRole("heading", { name: "Ready" })).toBeVisible();
      await app.goto("/#/settings");
      await app.getByLabel("Language").selectOption(language);
      // An open page of the extension changes too.
      await expect(panel.getByRole("heading", { name: words["Ready"] })).toBeVisible();
      await settled(panel, "toolbar");
      await app.goto("/#/focus");
      await app.locator(".button.start").click();
      const page = await context.newPage();
      await expect.poll(() => reach(page)).toBe(words["Not right now"]);
      await settled(page, "blocked");
      await expect(page.locator("#text")).toContainText("Focus");
      await expect(panel.locator("#open-button")).toHaveText(words["Open {0} for 5 minutes"]!.replace("{0}", "fun.localhost"));
      await settled(panel, "toolbar in a session");
      await page.goto(`chrome-extension://${id}/limits.html`);
      await expect(page.getByRole("heading", { name: words["Daily limits"] })).toBeVisible();
      await settled(page, "limits");
    });
  });
}
