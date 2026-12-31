import { appUrl, breakEndsAt, isBlocking } from "./rules.js";

const byId = (id) => document.getElementById(id);
const everywhere = { origins: ["*://*/*"] };
const blockedPage = document.body.classList.contains("blocked");
const time = (t) => new Date(t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

async function show() {
  const session = (await chrome.storage.local.get("session")).session ?? null;
  const now = Date.now();
  const running = session !== null && now < session.endsAt;
  const until = running && session.timed ? ` until ${time(session.endsAt)}` : "";
  if (isBlocking(session, now)) {
    byId("title").textContent = blockedPage ? "Not right now" : `Blocking${until}`;
    byId("text").textContent = blockedPage
      ? `Your ${session.name} session is running${until}.${session.message ? ` ${session.message}` : ""}`
      : `${session.name} is running.`;
  } else if (running && breakEndsAt(session, now) !== null) {
    byId("title").textContent = "You're on a break";
    byId("text").textContent = `Websites are open until ${time(breakEndsAt(session, now))}.`;
  } else if (running) {
    byId("title").textContent = "Nothing to block";
    byId("text").textContent = `${session.name} has no websites on its list. Edit the profile to add some.`;
  } else {
    byId("title").textContent = blockedPage ? "Your session is over" : "Ready";
    byId("text").textContent = blockedPage
      ? "You can go back to the site now." : "Start a session in The Offline Key and its websites are blocked here.";
  }
  byId("sites")?.replaceChildren(...(isBlocking(session, now) ? session.sites : []).map((site) => {
    const item = document.createElement("li");
    item.textContent = site;
    return item;
  }));
  const access = byId("access");
  if (access) access.hidden = await chrome.permissions.contains(everywhere);
}

byId("open").href = appUrl;
byId("allow")?.addEventListener("click", () => void chrome.permissions.request(everywhere).then(show));
chrome.storage.onChanged.addListener(() => void show());
setInterval(() => void show(), 5000);
void show();
