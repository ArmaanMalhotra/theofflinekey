import { appUrl, isBlockedUrl, isBlocking, networkRules, nextChange, readSession } from "./rules.js";

const everywhere = { origins: ["*://*/*"] };
const load = async () => (await chrome.storage.local.get("session")).session ?? null;

/** Makes the browser match the session. Always works from saved state, so it's safe to call any time. */
async function apply() {
  const [session, hasAccess, old] = await Promise.all([
    load(), chrome.permissions.contains(everywhere), chrome.declarativeNetRequest.getDynamicRules(),
  ]);
  const now = Date.now();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: old.map((r) => r.id), addRules: networkRules(session, now, hasAccess),
  });
  const next = nextChange(session, now);
  if (next === null) await chrome.alarms.clear("next");
  else await chrome.alarms.create("next", { when: next });
  await chrome.action.setBadgeBackgroundColor({ color: "#fca311" });
  await chrome.action.setBadgeText({ text: isBlocking(session, now) ? "on" : "" });
  if (hasAccess) {
    const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
    await Promise.all(tabs.map((tab) => coverTab(tab, session)));
  }
}

// One change at a time, in order. Overlapping rule updates would fail on repeated ids.
let queue = Promise.resolve();
const refresh = () => (queue = queue.then(apply).catch((error) => console.error("Offline Key:", error)));

/** Covers a tab that was already open. Nothing in it is closed or lost. */
async function coverTab(tab, session) {
  if (!tab.id || !tab.url || tab.url.startsWith(appUrl)) return;
  const cover = isBlockedUrl(session, tab.url, Date.now());
  await chrome.scripting.executeScript({
    target: { tabId: tab.id }, func: setCover, args: [cover, session?.name ?? ""],
  }).catch(() => {});
}

/** Runs inside the page. */
function setCover(on, name) {
  const id = "offline-key-cover";
  const existing = document.getElementById(id);
  if (!on) return void existing?.remove();
  for (const media of document.querySelectorAll("video, audio")) media.pause();
  if (existing) return;
  const host = document.createElement("div");
  host.id = id;
  host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647";
  const box = document.createElement("div");
  box.style.cssText = "height:100%;display:grid;place-content:center;text-align:center;gap:12px;padding:24px;" +
    "background:#14213d;color:#f7f3e8;font:600 20px/1.4 system-ui,sans-serif";
  const title = document.createElement("div");
  title.style.cssText = "font-size:32px;color:#fca311";
  title.textContent = "Not right now";
  const text = document.createElement("div");
  text.textContent = `Your ${name} session is running. This tab will be as you left it when it ends.`;
  box.append(title, text);
  host.attachShadow({ mode: "closed" }).append(box);
  document.documentElement.append(host);
}

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== "state" || sender.id !== chrome.runtime.id || !sender.url?.startsWith(appUrl)) return;
  const session = typeof message.json === "string" ? readSession(message.json) : null;
  void chrome.storage.local.set({ session }).then(refresh);
});
chrome.alarms.onAlarm.addListener(() => void refresh());
chrome.runtime.onStartup.addListener(() => void refresh());
chrome.permissions.onAdded.addListener(() => void refresh());
chrome.permissions.onRemoved.addListener(() => void refresh());
// Some sites load from their own offline copy, or change address without loading. Rules don't see that.
chrome.tabs.onUpdated.addListener((_id, change, tab) => {
  if (change.url || change.status === "complete") void load().then((session) => coverTab(tab, session));
});
chrome.runtime.onInstalled.addListener(({ reason }) => {
  void refresh();
  if (reason === "install") void chrome.tabs.create({ url: chrome.runtime.getURL("panel.html?welcome") });
});
