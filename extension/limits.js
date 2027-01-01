// Daily limits for a website: pure decisions, shared by the background worker, the pages and the tests.
import { appUrl, isOn } from "./rules.js";
import { t } from "./words.js";

const minute = 60_000;
/** How often time is added up while a limited site is in front. Browsers don't run alarms more often. */
export const beatMs = minute / 2;
const appHost = new URL(appUrl).hostname;
const two = (n) => String(n).padStart(2, "0");

/** The local date. Limits start again at midnight. */
export const dayOf = (now) => {
  const d = new Date(now);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};
export const nextMidnight = (now) => {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
};

/** Turns what someone types ("https://www.YouTube.com/feed") into a bare domain, or null. The same as the app's. */
export function toDomain(text) {
  const host = String(text).trim().toLowerCase()
    .replace(/^[a-z]+:\/\//, "").replace(/^[^/]*@/, "").split(/[/?#:]/)[0]
    .replace(/^\*?\./, "").replace(/^www\./, "").replace(/\.$/, "");
  return /^(?=.{3,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(host) ? host : null;
}
/** What the browser calls access to one website and its subdomains. */
export const originOf = (site) => `*://*.${site}/*`;

const whole = (value, max) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
};
/** A limit from a form or from storage, or null if it limits nothing. */
export function readLimit(raw) {
  const site = toDomain(raw?.site ?? "");
  const minutes = whole(raw?.minutes, 1439);
  const opens = whole(raw?.opens, 999);
  return site && (minutes || opens) ? { site, minutes, opens } : null;
}
export const readLimits = (raw) => (Array.isArray(raw) ? raw.flatMap((l) => readLimit(l) ?? []) : []);

/** Today's use. Yesterday's is forgotten. */
export const usageToday = (usage, now) => (usage?.day === dayOf(now) && usage.sites ? usage : { day: dayOf(now), sites: {} });
export const usedOn = (usage, site) => ({ ms: 0, opens: 0, ...usage.sites[site] });

const add = (usage, site, more) => {
  const used = usedOn(usage, site);
  return { ...usage, sites: { ...usage.sites, [site]: { ms: used.ms + (more.ms ?? 0), opens: used.opens + (more.opens ?? 0) } } };
};
export const addOpen = (usage, site) => add(usage, site, { opens: 1 });
/** A long gap between beats means the computer was asleep, so only one beat of it counts. */
export const addTime = (usage, site, ms) => add(usage, site, { ms: ms > 2.5 * beatMs ? beatMs : Math.max(0, ms) });

/** The limit that covers an address. The most exact one, if several do. */
export function limitFor(limits, url) {
  try {
    const { protocol, hostname } = new URL(url);
    if (!/^https?:$/.test(protocol) || hostname === appHost) return null;
    return limits.filter((l) => isOn(hostname, l.site)).sort((a, b) => b.site.length - a.site.length)[0] ?? null;
  } catch {
    return null;
  }
}

/** "time" once the minutes are used, "opens" once it has been opened as often as allowed, or null. */
export function reached(limit, usage) {
  const used = usedOn(usage, limit.site);
  if (limit.minutes && used.ms >= limit.minutes * minute) return "time";
  return limit.opens && used.opens >= limit.opens ? "opens" : null;
}

/** When opens run out, a tab that's already on the site can stay there. `tabs` is which tab is on which site. */
export function limitRules(limits, usage, tabs, blockedPage) {
  return limits.flatMap((limit, i) => {
    const why = reached(limit, usage);
    if (!why) return [];
    const staying = why === "opens" ? Object.keys(tabs).filter((id) => tabs[id] === limit.site).map(Number) : [];
    // A more exact limit has its own count.
    const others = limits.filter((l) => l.site !== limit.site && isOn(l.site, limit.site)).map((l) => l.site);
    return [{
      id: 100 + i, priority: 1, action: { type: "redirect", redirect: { regexSubstitution: `${blockedPage}#\\0` } },
      condition: {
        requestDomains: [limit.site], excludedRequestDomains: [appHost, ...others], regexFilter: "^https?://.+", resourceTypes: ["main_frame"],
        ...(staying.length && { excludedTabIds: staying }),
      },
    }];
  });
}

/** 24:59, or 1:04:59 past an hour. Rounds up, like the app. */
export function clock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60);
  return `${h ? `${h}:${two(m)}` : m}:${two(total % 60)}`;
}

export function limitText({ site, minutes, opens }, why) {
  if (why === "time") return minutes === 1 ? t`You've had your 1 minute on ${site} today.` : t`You've had your ${minutes} minutes on ${site} today.`;
  return opens === 1 ? t`You've opened ${site} once today, which is your limit.`
    : opens === 2 ? t`You've opened ${site} twice today, which is your limit.` : t`You've opened ${site} ${opens} times today, which is your limit.`;
}
export function usedText(limit, usage) {
  const used = usedOn(usage, limit.site);
  return [
    limit.minutes && t`${Math.min(limit.minutes, Math.floor(used.ms / minute))} of ${limit.minutes} min`,
    limit.opens && t`opened ${used.opens} of ${limit.opens} times`,
  ].filter(Boolean).join(", ");
}
