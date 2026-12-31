import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, expect, test } from "@playwright/test";
import type { BrowserContext, Page } from "@playwright/test";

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

/** The real extension, pointed at the local app. `access` stands in for the permission prompt. */
async function open(access: boolean, use: (context: BrowserContext, app: Page) => Promise<void>) {
  const folder = mkdtempSync(join(tmpdir(), "offline-key-"));
  cpSync("../extension", folder, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(folder, "manifest.json"), "utf8"));
  manifest.content_scripts[0].matches = ["http://127.0.0.1/*"];
  if (access) manifest.host_permissions = manifest.optional_host_permissions;
  delete manifest.optional_host_permissions;
  writeFileSync(join(folder, "manifest.json"), JSON.stringify(manifest));
  const rules = readFileSync(join(folder, "rules.js"), "utf8");
  writeFileSync(join(folder, "rules.js"), rules.replace(liveUrl, localUrl));

  const context = await chromium.launchPersistentContext("", {
    channel: "chromium", serviceWorkers: "allow", args: [`--disable-extensions-except=${folder}`, `--load-extension=${folder}`],
  });
  try {
    if (!context.serviceWorkers().length) await context.waitForEvent("serviceworker");
    const app = await context.newPage();
    await app.goto(localUrl);
    await expect(app.getByText("Website blocker connected")).toBeVisible();
    await app.getByRole("button", { name: /^Edit / }).click();
    await app.getByText("Websites to block on a computer").click();
    await app.getByLabel("One per line").fill("fun.localhost");
    await app.getByRole("button", { name: "Save" }).click();
    await use(context, app);
  } finally {
    await context.close();
    rmSync(folder, { recursive: true, force: true });
  }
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
