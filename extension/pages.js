import { limitFor, limitText, originOf, reached, readLimits, usageToday } from "./limits.js";
import { appUrl, breakEndsAt, current, isBlocking, isBlockedUrl, minReason, nextPlanned, openLimit, opensLeft, siteAccess, siteOf, usable } from "./rules.js";

const byId = (id) => document.getElementById(id);
const welcome = location.search === "?welcome";
/** What the Allow button asks the browser for. */
let wantedOrigins = [];
const blockedPage = document.body.classList.contains("blocked");
/** The address that was asked for. The network rule puts it after the #. */
const wanted = /^#https?:\/\//.test(location.hash) ? location.hash.slice(1) : null;
const time = (t) => new Date(t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const load = async () => usable(await chrome.storage.local.get(["state", "session"]));
const day = (t) => (new Date(t).toDateString() === new Date().toDateString() ? "today" : new Date(t).toLocaleDateString(undefined, { weekday: "long" }));

async function show() {
  const state = await load();
  const now = Date.now();
  const session = current(state, now);
  const planned = nextPlanned(state, now);
  const running = session !== null && now < session.endsAt;
  const until = running && session.timed ? ` until ${time(session.endsAt)}` : "";
  const blocking = isBlocking(session, now);
  const free = blockedPage && wanted && blocking && !isBlockedUrl(session, wanted, now);
  if (free) {
    byId("title").textContent = "Open for now";
    byId("text").textContent = "This site is open for a few minutes.";
  } else if (blocking) {
    byId("title").textContent = blockedPage ? "Not right now" : `Blocking${until}`;
    byId("text").textContent = blockedPage
      ? `Your ${session.name} session is running${until}.${session.message ? ` ${session.message}` : ""}`
      : session.allowOnly ? `${session.name} is running. Only these websites are open:` : `${session.name} is running. These websites are blocked:`;
  } else if (running && breakEndsAt(session, now) !== null) {
    byId("title").textContent = "You're on a break";
    byId("text").textContent = `Websites are open until ${time(breakEndsAt(session, now))}.`;
  } else if (running) {
    byId("title").textContent = "Nothing to block";
    byId("text").textContent = `${session.name} has no websites on its list. Edit the profile to add some.`;
  } else {
    byId("title").textContent = blockedPage ? "Your session is over" : welcome ? "The website blocker is on" : "Ready";
    byId("text").textContent = blockedPage
      ? "You can go back to the site now." : planned ? `${planned.name} starts by itself ${day(planned.at)} at ${time(planned.at)}.` : "Start a session in The Offline Key and its websites are blocked here.";
  }
  const limit = blockedPage && wanted && !blocking ? await limitOn(wanted, now) : null;
  if (limit) {
    byId("title").textContent = "That's it for today";
    byId("text").textContent = `${limit} It opens again at midnight.`;
  }
  if (byId("limits")) byId("limits").hidden = !limit;
  const back = byId("back");
  if (back) {
    back.hidden = !wanted || (blocking && !free) || limit !== null;
    if (!back.hidden) back.href = wanted;
  }
  byId("sites")?.replaceChildren(...(blocking ? session.sites : []).map((site) => {
    const item = document.createElement("li");
    const opened = session.opened.find((o) => o.site === site && now < o.until);
    item.textContent = opened ? `${site} (open until ${time(opened.until)})` : site;
    return item;
  }));
  showOpen(blocking && !free ? session : null, now);
  if (byId("access")) await showAccess(state.lists);
}

const count = (n) => (n === 1 ? "1 website" : `${n} websites`);

/** The sentence Chrome shows for this request. */
function browserWords(all, sites) {
  if (all) return "Read and change all your data on all websites";
  if (sites.length > 3) return "Read and change your data on a number of websites";
  const names = [...sites].sort().map((s) => `all ${s} sites`);
  return `Read and change your data on ${[names.slice(0, -1).join(", "), names.at(-1)].filter(Boolean).join(" and ")}`;
}

/** Offers access only to websites on someone's own lists, and says how the browser will put it. */
async function showAccess({ sites, allowOnly }) {
  const access = siteAccess((await chrome.permissions.getAll()).origins);
  const missing = sites.filter((s) => !access.to(s));
  const all = !missing.length && allowOnly.length > 0 && !access.all;
  byId("access").hidden = !missing.length && !all;
  if (byId("access").hidden) return;
  wantedOrigins = all ? ["*://*/*"] : missing.map(originOf);
  byId("access-title").textContent = welcome ? "One more step, if you like" : "Make blocking clearer";
  byId("access-text").textContent = all
    ? `${allowOnly.join(" and ")} blocks everything except a list. To show a reminder page there, the extension needs access to every website.`
    : "Blocking works already. With access, it also covers tabs you have open, and shows a reminder instead of the browser's error page.";
  byId("access-words").textContent = `Your browser will ask: “${browserWords(all, missing)}”. That's its standard wording. This extension never reads what's on a page${all ? "" : `, and asks only for the ${count(missing.length)} on your lists`}.`;
  byId("allow").textContent = all ? "Allow on all websites" : `Allow on ${missing.length === 1 ? missing[0] : count(missing.length)}`;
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
    note.textContent = session.keyLocked ? "This session is locked with a key, so sites stay blocked until your key ends it or the timer does."
      : left === 0 ? `You've opened a site ${openLimit} times this session. That's the limit.`
      : `You can do this ${left === 1 ? "once more" : `${left} more times`} this session.`;
  }
  const select = byId("site");
  if ([...select.options].map((o) => o.value).join() !== choices.join()) {
    select.replaceChildren(...choices.map((s) => new Option(s, s)));
  }
  byId("site-row").hidden = choices.length < 2;
  byId("open-button").textContent = choices.length === 1 ? `Open ${choices[0]} for 5 minutes` : "Open for 5 minutes";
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
chrome.storage.onChanged.addListener(() => void show());
setInterval(() => void show(), 5000);
void show();
