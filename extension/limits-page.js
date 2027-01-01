import { originOf, reached, readLimit, readLimits, toDomain, usageToday, usedText } from "./limits.js";

const byId = (id) => document.getElementById(id);
const load = async () => {
  const { limits, usage } = await chrome.storage.local.get(["limits", "usage"]);
  return { limits: readLimits(limits), usage: usageToday(usage, Date.now()) };
};
const save = (limits) => chrome.storage.local.set({ limits });
const element = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });

async function show() {
  const { limits, usage } = await load();
  const rows = await Promise.all(limits.map(async (limit) => {
    const allowed = await chrome.permissions.contains({ origins: [originOf(limit.site)] });
    const row = document.createElement("li");
    const text = document.createElement("span");
    text.append(element("strong", limit.site), element("small", !allowed ? "Not counting: it needs access to this website."
      : `${usedText(limit, usage)}${reached(limit, usage) ? ". Blocked until midnight" : " today"}`));
    row.append(text);
    if (!allowed) row.append(element("button", "Allow", { className: "small", onclick: () => void chrome.permissions.request({ origins: [originOf(limit.site)] }).then(show) }));
    const remove = element("button", "Remove", { className: "small", onclick: async () => save((await load()).limits.filter((l) => l.site !== limit.site)) });
    remove.setAttribute("aria-label", `Remove the limit on ${limit.site}`);
    row.append(remove);
    return row;
  }));
  // Redrawing would take the keyboard focus away from a button in use.
  if (!byId("list").contains(document.activeElement)) byId("list").replaceChildren(...rows);
}

const problem = (text) => { byId("problem").textContent = text; byId("problem").hidden = !text; };
byId("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const site = toDomain(byId("site").value);
  const limit = readLimit({ site, minutes: byId("minutes").value, opens: byId("opens").value });
  if (!site) return problem("Type a website, like youtube.com.");
  if (!limit) return problem("Set minutes, times or both, in whole numbers.");
  problem("");
  // Browsers only show this question straight after a click, so nothing else comes first.
  const allowed = await chrome.permissions.request({ origins: [originOf(site)] }).catch(() => false);
  if (!allowed) return problem(`Without access to ${site}, its minutes can't be counted. Nothing else is read.`);
  await save([...(await load()).limits.filter((l) => l.site !== site), limit]);
  byId("site").value = "";
  void show();
});
chrome.storage.onChanged.addListener(() => { document.activeElement?.closest?.("#list") && document.activeElement.blur(); void show(); });
setInterval(() => void show(), 10_000);
void show();
