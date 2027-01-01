import { clock, limitFor, limitText, nextMidnight, originOf, reached, readLimits, usageToday } from "./limits.js";
import { browserWords, keepTranslated, locale, t } from "./words.js";
import { appUrl, breakEndsAt, current, focusEndsAt, isBlocking, isBlockedUrl, minReason, nextPlanned, openLimit, opensLeft, siteAccess, siteOf, usable } from "./rules.js";

const byId = (id) => document.getElementById(id);
const welcome = location.search === "?welcome";
/** What the Allow button asks the browser for. */
let wantedOrigins = [];
const blockedPage = document.body.classList.contains("blocked");
/** The address that was asked for. The network rule puts it after the #. */
const wanted = /^#https?:\/\//.test(location.hash) ? location.hash.slice(1) : null;
const time = (at) => new Date(at).toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" });
const load = async () => usable(await chrome.storage.local.get(["state", "session"]));
const isToday = (at) => new Date(at).toDateString() === new Date().toDateString();
const day = (at) => new Date(at).toLocaleDateString(locale(), { weekday: "long" });

async function show() {
  const state = await load();
  const now = Date.now();
  const session = current(state, now);
  const planned = nextPlanned(state, now);
  const running = session !== null && now < session.endsAt;
  const until = running && session.timed ? time(session.endsAt) : null;
  const blocking = isBlocking(session, now);
  const free = blockedPage && wanted && blocking && !isBlockedUrl(session, wanted, now);
  if (free) {
    byId("title").textContent = t`Open for now`;
    byId("text").textContent = t`This site is open for a few minutes.`;
  } else if (blocking) {
    byId("title").textContent = blockedPage ? t`Not right now` : until ? t`Blocking until ${until}` : t`Blocking`;
    byId("text").textContent = blockedPage
      ? [until ? t`Your ${session.name} session is running until ${until}.` : t`Your ${session.name} session is running.`, session.message].filter(Boolean).join(" ")
      : session.allowOnly ? t`${session.name} is running. Only these websites are open:` : t`${session.name} is running. These websites are blocked:`;
  } else if (running && breakEndsAt(session, now) !== null) {
    byId("title").textContent = t`You're on a break`;
    byId("text").textContent = t`Websites are open until ${time(breakEndsAt(session, now))}.`;
  } else if (running) {
    byId("title").textContent = t`Nothing to block`;
    byId("text").textContent = t`${session.name} has no websites on its list. Edit the profile to add some.`;
  } else {
    byId("title").textContent = blockedPage ? t`Your session is over` : welcome ? t`The website blocker is on` : t`Ready`;
    byId("text").textContent = blockedPage
      ? t`You can go back to the site now.`
      : !planned ? t`Start a session in The Offline Key and its websites are blocked here.`
      : isToday(planned.at) ? t`${planned.name} starts by itself today at ${time(planned.at)}.` : t`${planned.name} starts by itself ${day(planned.at)} at ${time(planned.at)}.`;
  }
  const limit = blockedPage && wanted && !blocking ? await limitOn(wanted, now) : null;
  if (limit) {
    byId("title").textContent = t`That's it for today`;
    byId("text").textContent = `${limit} ${t`It opens again at midnight.`}`;
  }
  if (byId("limits")) byId("limits").hidden = !limit;
  if (blockedPage) await showLook(limit ? nextMidnight(now) : blocking && !free ? focusEndsAt(session, now) : null, limit !== null || (blocking && !free));
  const back = byId("back");
  if (back) {
    back.hidden = !wanted || (blocking && !free) || limit !== null;
    if (!back.hidden) back.href = wanted;
  }
  byId("sites")?.replaceChildren(...(blocking ? session.sites : []).map((site) => {
    const item = document.createElement("li");
    const opened = session.opened.find((o) => o.site === site && now < o.until);
    item.textContent = opened ? t`${site} (open until ${time(opened.until)})` : site;
    return item;
  }));
  showOpen(blocking && !free ? session : null, now);
  if (byId("access")) await showAccess(state.lists);
}

/** Offers access only to websites on someone's own lists, and says how the browser will put it. */
async function showAccess({ sites, allowOnly }) {
  const access = siteAccess((await chrome.permissions.getAll()).origins);
  const missing = sites.filter((s) => !access.to(s));
  const all = !missing.length && allowOnly.length > 0 && !access.all;
  byId("access").hidden = !missing.length && !all;
  if (byId("access").hidden) return;
  wantedOrigins = all ? ["*://*/*"] : missing.map(originOf);
  byId("access-title").textContent = welcome ? t`One more step, if you like` : t`Make blocking clearer`;
  byId("access-text").textContent = all
    ? t`${allowOnly.join(", ")}: everything is blocked except a list. To show a reminder page there, the extension needs access to every website.`
    : t`Blocking works already. With access, it also covers tabs you have open, and shows a reminder instead of the browser's error page.`;
  const words = browserWords(chrome.i18n.getUILanguage(), all, missing);
  byId("access-words").textContent = [
    words ? t`Your browser will ask: “${words}”. That's its standard wording.` : t`Your browser will ask you to let it read and change data on websites. That's its standard wording.`,
    all ? t`This extension never reads what's on a page.`
      : missing.length === 1 ? t`This extension never reads what's on a page, and asks only for the 1 website on your lists.`
      : t`This extension never reads what's on a page, and asks only for the ${missing.length} websites on your lists.`,
  ].join(" ");
  byId("allow").textContent = all ? t`Allow on all websites` : missing.length === 1 ? t`Allow on ${missing[0]}` : t`Allow on ${missing.length} websites`;
}

let opensAt = null;
const tick = () => { if (opensAt !== null) byId("clock").textContent = clock(opensAt - Date.now()); };
/** What the reminder page shows under its message. Chosen on the page itself. */
async function showLook(until, blocked) {
  const { look } = await chrome.storage.local.get("look");
  const chosen = ["time", "breath"].includes(look) ? look : "message";
  opensAt = until;
  tick();
  byId("countdown").hidden = chosen !== "time" || until === null;
  byId("breath").hidden = chosen !== "breath" || !blocked;
  byId("look-row").hidden = !blocked;
  byId("look").value = chosen;
}

/** Why a daily limit blocks this address, or null. */
async function limitOn(url, now) {
  const { limits, usage: stored } = await chrome.storage.local.get(["limits", "usage"]);
  const usage = usageToday(stored, now);
  const limit = limitFor(readLimits(limits), url);
  const why = limit && reached(limit, usage);
  return why ? limitText(limit, why) : null;
}

/** "Open for 5 minutes", if this session allows it. */
function showOpen(session, now) {
  const site = session && blockedPage && wanted ? siteOf(session, wanted) : null;
  // The panel offers the blocked list. With only some sites allowed there's no list to pick from.
  const choices = !session ? [] : site ? [site] : blockedPage || session.allowOnly ? [] : session.sites.filter((s) => isBlockedUrl(session, `https://${s}/`, now));
  const left = session ? opensLeft(session) : 0;
  byId("open-site").hidden = !choices.length || left === 0;
  const note = byId("open-note");
  note.hidden = !choices.length;
  if (session) {
    note.textContent = session.keyLocked ? t`This session is locked with a key, so sites stay blocked until your key ends it or the timer does.`
      : left === 0 ? t`You've opened a site ${openLimit} times this session. That's the limit.`
      : left === 1 ? t`You can do this once more this session.` : t`You can do this ${left} more times this session.`;
  }
  const select = byId("site");
  if ([...select.options].map((o) => o.value).join() !== choices.join()) {
    select.replaceChildren(...choices.map((s) => new Option(s, s)));
  }
  byId("site-row").hidden = choices.length < 2;
  byId("open-button").textContent = choices.length === 1 ? t`Open ${choices[0]} for 5 minutes` : t`Open for 5 minutes`;
}

byId("open-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const reason = byId("reason").value.trim();
  if (reason.length < minReason) return;
  const opened = await chrome.runtime.sendMessage({ type: "open", site: byId("site").value, reason });
  byId("reason").value = "";
  if (opened && blockedPage) location.replace(wanted);
  else void show();
});
byId("open").href = appUrl;
byId("allow")?.addEventListener("click", async () => {
  const allowed = await chrome.permissions.request({ origins: wantedOrigins });
  if (allowed && welcome) await backToApp();
  void show();
});
/** After installing, goes back to the app's own tab, so nobody has to find it again. */
async function backToApp() {
  const [tab] = await chrome.tabs.query({ url: `${appUrl}*` });
  if (!tab) return;
  await chrome.tabs.update(tab.id, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
}
if (welcome) byId("open").addEventListener("click", (event) => { event.preventDefault(); void chrome.tabs.query({ url: `${appUrl}*` }).then(([tab]) => (tab ? backToApp() : open(appUrl, "_blank"))); });
if (blockedPage) {
  byId("look").addEventListener("change", (event) => void chrome.storage.local.set({ look: event.target.value }));
  setInterval(tick, 1000);
}
chrome.storage.onChanged.addListener(() => void show());
setInterval(() => void show(), 5000);
await keepTranslated(() => void show());
