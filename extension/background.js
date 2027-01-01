import { appUrl, current, isBlockedUrl, isBlocking, networkRules, nextChange, nextPlanned, openSite, readState, usable } from "./rules.js";

const everywhere = { origins: ["*://*/*"] };
const load = async () => usable(await chrome.storage.local.get(["state", "session"]));

/** Makes the browser match the session. Always works from saved state, so it's safe to call any time. */
async function apply() {
  const [state, hasAccess, old] = await Promise.all([
    load(), chrome.permissions.contains(everywhere), chrome.declarativeNetRequest.getDynamicRules(),
  ]);
  const now = Date.now();
  const session = current(state, now);
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: old.map((r) => r.id), addRules: networkRules(session, now, hasAccess, chrome.runtime.getURL("blocked.html")),
  });
  await noteStart(session, now);
  // Travel and clock changes move a planned time, so it's looked at again every 15 minutes.
  const next = Math.min(nextChange(session, now) ?? Infinity, state.plans.length ? now + 15 * 60_000 : Infinity, nextPlanned(state, now)?.at ?? Infinity);
  if (next === Infinity) await chrome.alarms.clear("next");
  else await chrome.alarms.create("next", { when: next });
  await chrome.action.setBadgeBackgroundColor({ color: "#fca311" });
  await chrome.action.setBadgeText({ text: isBlocking(session, now) ? "on" : "" });
  if (hasAccess) {
    const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
    await Promise.all(tabs.map((tab) => coverTab(tab, session)));
  }
}

/** Remembers when blocking really began for a planned session: late, if the computer was asleep. The app asks. */
async function noteStart(session, now) {
  if (!session?.id.startsWith("plan-") || !isBlocking(session, now)) return;
  const { since } = await chrome.storage.local.get("since");
  if (since?.split(" ")[0] !== session.id) await chrome.storage.local.set({ since: `${session.id} ${now}` });
}

// One change at a time, in order. Overlapping rule updates would fail on repeated ids.
let queue = Promise.resolve();
const inOrder = (job) => (queue = queue.then(job).catch((error) => console.error("Offline Key:", error)));
const refresh = () => inOrder(apply);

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

chrome.runtime.onMessage.addListener((message, sender, answer) => {
  // A private window has its own empty copy of the app, which would end the real session.
  if (sender.id !== chrome.runtime.id || sender.tab?.incognito) return;
  if (message?.type === "state" && sender.url?.startsWith(appUrl)) {
    void inOrder(async () => {
      // Sites already opened in a session stay counted.
      const { opened } = await load();
      await chrome.storage.local.set({ state: { ...readState(message.json), opened } });
      await chrome.storage.local.remove("session");
      await apply();
    });
  }
  if (message?.type === "open" && sender.url?.startsWith(chrome.runtime.getURL(""))) {
    void inOrder(async () => {
      const state = await load();
      const now = Date.now();
      const opened = openSite(current(state, now), message.site, message.reason, now);
      if (opened) {
        await chrome.storage.local.set({ state: { ...state, opened } });
        await apply();
      }
      answer(opened !== null);
    });
    return true;
  }
});
chrome.alarms.onAlarm.addListener(() => void refresh());
chrome.runtime.onStartup.addListener(() => void refresh());
chrome.permissions.onAdded.addListener(() => void refresh());
chrome.permissions.onRemoved.addListener(() => void refresh());
// Some sites load from their own offline copy, or change address without loading. Rules don't see that.
chrome.tabs.onUpdated.addListener((_id, change, tab) => {
  if (change.url || change.status === "complete") void load().then((state) => coverTab(tab, current(state, Date.now())));
});
chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  void refresh();
  // Connects the app's open tabs straight away, so nobody has to reload them.
  const tabs = await chrome.tabs.query({ url: `${appUrl}*` });
  await Promise.all(tabs.map((tab) => chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["app-page.js"] }).catch(() => {})));
  if (reason === "install") void chrome.tabs.create({ url: chrome.runtime.getURL("panel.html?welcome") });
});
