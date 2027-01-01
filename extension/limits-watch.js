// Counts time and opens on websites that have a daily limit, and nothing else. It all stays in this browser.
import { addOpen, addTime, beatMs, limitFor, limitRules, nextMidnight, originOf, reached, readLimits, usageToday } from "./limits.js";

/** Limits that can work: each needs access to its own website. */
export async function loadLimits() {
  const { limits, usage } = await chrome.storage.local.get(["limits", "usage"]);
  const allowed = await Promise.all(readLimits(limits).map(async (l) => ((await chrome.permissions.contains({ origins: [originOf(l.site)] })) ? l : null)));
  return { limits: allowed.filter(Boolean), usage: usageToday(usage, Date.now()) };
}
// Forgotten when the browser closes: which tab is on which limited site, and what's in front since when.
const loadNow = async () => ({ tabs: {}, front: null, ...(await chrome.storage.session.get(["tabs", "front"])) });

/** The tab in front of the person, if the browser itself is. */
async function frontTab() {
  const window = await chrome.windows.getLastFocused().catch(() => null);
  if (!window?.focused) return null;
  return (await chrome.tabs.query({ active: true, windowId: window.id }))[0] ?? null;
}

/** Notes which tabs are on limited sites, without counting them as opened. */
export async function noteTabs() {
  const { limits } = await loadLimits();
  const tabs = {};
  for (const tab of limits.length ? await chrome.tabs.query({}) : []) {
    const limit = limitFor(limits, tab.url);
    if (limit) tabs[tab.id] = limit.site;
  }
  await chrome.storage.session.set({ tabs });
}

/** Counts an open when a tab arrives at a limited site from somewhere else. `isBlocked` says if a session hides it. */
export async function noteTab(id, url, isBlocked) {
  const { limits, usage } = await loadLimits();
  const { tabs } = await loadNow();
  const limit = url && !isBlocked(url) ? limitFor(limits, url) : null;
  if ((limit?.site ?? null) === (tabs[id] ?? null)) return;
  // A tab that arrives after the last open was used isn't noted, so it gets covered.
  if (limit && !reached(limit, usage)) {
    await chrome.storage.local.set({ usage: addOpen(usage, limit.site) });
    tabs[id] = limit.site;
  } else delete tabs[id];
  await chrome.storage.session.set({ tabs });
}

/** Adds up the time since last asked, then makes the browser match. Safe to call any time. */
export async function applyLimits(isBlocked) {
  const now = Date.now();
  const loaded = await loadLimits();
  const { limits } = loaded;
  let { usage } = loaded;
  const { tabs, front } = await loadNow();
  if (front && limits.some((l) => l.site === front.site)) {
    usage = addTime(usage, front.site, now - front.since);
    await chrome.storage.local.set({ usage });
  }
  const tab = limits.length ? await frontTab() : null;
  const limit = tab?.url && !isBlocked(tab.url) ? limitFor(limits, tab.url) : null;
  const counting = limit && reached(limit, usage) !== "time";
  await chrome.storage.session.set({ front: counting ? { site: limit.site, since: now } : null });
  const left = counting && limit.minutes ? limit.minutes * 60_000 - (usage.sites[limit.site]?.ms ?? 0) : beatMs;
  if (counting) await chrome.alarms.create("beat", { when: now + Math.max(1000, Math.min(beatMs, left)) });
  else await chrome.alarms.clear("beat");
  if (limits.length) await chrome.alarms.create("midnight", { when: nextMidnight(now) + 1000 });

  const old = await chrome.declarativeNetRequest.getSessionRules();
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: old.map((r) => r.id), addRules: limitRules(limits, usage, tabs, chrome.runtime.getURL("blocked.html")),
  });
  return { limits, usage, tabs };
}
