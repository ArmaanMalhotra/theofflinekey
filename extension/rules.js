// Pure decisions, shared by the background worker, the pages and the tests.

export const appUrl = "https://armaanmalhotra.github.io/theofflinekey/";

const minute = 60_000;
const day = 1440 * minute;
const maxOpenMs = 12 * 60 * minute;

/** Reduces the app's saved state to what blocking needs. */
export function readState(json) {
  let state;
  try {
    state = JSON.parse(json);
  } catch {
    // Treated as empty.
  }
  const items = (list) => (Array.isArray(list) ? list.filter((item) => item && typeof item === "object") : []);
  const profiles = items(state?.profiles);
  return {
    session: readSession(state?.session),
    // What access is worth asking for: every website on a list, and who needs more than a list.
    lists: {
      sites: [...new Set(profiles.filter((p) => p.siteMode !== "allow").flatMap((p) => named(p.sites)))].filter((s) => !coversApp(s)),
      allowOnly: profiles.filter((p) => p.siteMode === "allow").map((p) => String(p.name)),
    },
    plans: items(state?.plans).flatMap((plan) => readPlan(plan, profiles.find((p) => p.id === plan.profileId)) ?? []),
    pausedUntil: Number(state?.pausedUntil) || 0,
    ends: items(state?.history).map((r) => r.endedAt).filter(Number.isFinite).sort((a, b) => b - a).slice(0, 50),
  };
}

/** Only what the browser will accept as a website's name. */
const named = (list) => (Array.isArray(list) ? list : []).filter((s) => typeof s === "string" && /^[a-z0-9.-]+\.[a-z0-9-]+$/.test(s));

/** Works out the end times itself, so blocking stops on time even if the app's tab has been closed. */
export function readSession(session) {
  if (!session || !Number.isFinite(session.startedAt) || !Array.isArray(session.sites)) return null;
  const focus = focusSpans(session);
  if (!focus.every((s) => Number.isFinite(s.start) && Number.isFinite(s.end))) return null;
  const allowOnly = session.siteMode === "allow";
  const list = allowOnly ? session.allowed : session.sites;
  return {
    id: String(session.id ?? session.startedAt),
    name: String(session.profileName ?? "Focus"),
    message: String(session.intention || session.message || ""),
    allowOnly,
    sites: named(list).filter((s) => allowOnly || !coversApp(s)),
    keyLocked: session.lock === "key",
    focus,
    endsAt: focus.at(-1).end,
    timed: session.minutes !== null,
  };
}

// Sessions planned to start by themselves

/** Keeps what's needed to start the plan's session later. Without a timer it never starts by itself. */
function readPlan({ id, days, time, answeredAt, auto }, profile) {
  if (!auto || !profile || !Number.isFinite(profile.minutes) || profile.minutes <= 0) return null;
  if (!Array.isArray(days) || !days.some((d) => [0, 1, 2, 3, 4, 5, 6].includes(d)) || !/^\d\d:\d\d$/.test(time)) return null;
  const { name, message, lock, siteMode, sites, allowed, minutes, breakMinutes = 0 } = profile;
  const rounds = Math.max(1, Math.min(profile.rounds || 1, Math.floor(1440 / minutes)));
  return {
    id: String(id), days, time, answeredAt: Number(answeredAt) || 0,
    session: { profileName: name, message, lock, siteMode, sites, allowed, minutes, rounds, breakAllowanceMs: breakMinutes * minute },
    // A break allowance only makes a session longer once it's used. Breaks between rounds always do.
    lasts: (rounds * minutes + (rounds - 1) * breakMinutes) * minute,
  };
}

/** The first start at or after `from`, in local time. The same sum as `nextStart` in the app. */
function nextStart({ days, time }, from) {
  const [hour, minutes] = time.split(":").map(Number);
  const day = new Date(from);
  for (let i = 0; i <= 7; i++) {
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate() + i, hour, minutes);
    if (start.getTime() >= from && days.includes(start.getDay())) return start.getTime();
  }
  return Infinity;
}

function startsBetween(plan, from, to) {
  const starts = [];
  for (let next = nextStart(plan, from + 1); next <= to; next = nextStart(plan, next + 1)) starts.push(next);
  return starts;
}

/**
 * The session to act on now: the app's own, or one that a plan has started since.
 * The app makes the same planned session, with the same id, when it's next open.
 */
export function current({ session, plans, ends = [], pausedUntil = 0, opened }, now) {
  const withOpened = (s) => s && { ...s, opened: opened?.id === s.id ? opened.list : [] };
  if (session && now < session.endsAt) return withOpened(session);
  // A time in the future means the clock was wrong then, so it says nothing.
  let busyUntil = Math.max(session?.endsAt ?? 0, ends.find((t) => t <= now) ?? 0);
  const starts = plans.flatMap((plan) => startsBetween(plan, Math.max(now - 2 * day, pausedUntil - 1), now).map((at) => ({ plan, at }))).sort((a, b) => a.at - b.at);
  // Where plans overlap, the first to start runs and the others are skipped.
  for (const { plan, at } of starts) {
    if ((plan.answeredAt <= now && at <= plan.answeredAt) || at < busyUntil) continue;
    busyUntil = at + plan.lasts;
    if (now < busyUntil) return withOpened(readSession({ ...plan.session, id: `plan-${plan.id}-${at}`, startedAt: at }));
  }
  return withOpened(session);
}

/** The next session that starts by itself, or null. */
export function nextPlanned({ plans, pausedUntil = 0 }, now) {
  const starts = plans.map((plan) => ({ at: nextStart(plan, Math.max(now + 1, pausedUntil)), name: String(plan.session.profileName) }));
  return starts.sort((a, b) => a.at - b.at)[0] ?? null;
}

export const empty = { session: null, lists: { sites: [], allowOnly: [] }, plans: [], ends: [], pausedUntil: 0, opened: null };

/** What was stored, also by version 1.1, which kept only the session. */
export function usable({ state, session }) {
  if (state?.plans) return { ...empty, ...state };
  return session?.focus && session.opened ? { ...empty, session, opened: { id: session.id, list: session.opened } } : empty;
}

/** When focus happens: between the breaks so far, then in rounds with a break after each. */
function focusSpans({ startedAt, minutes, rounds = 1, breakAllowanceMs = 0, breaks = [], currentBreak }) {
  const spans = [];
  const round = minutes === null ? maxOpenMs : minutes * minute;
  let left = round * (minutes === null ? 1 : rounds);
  let from = startedAt;
  for (const rest of currentBreak ? [...breaks, currentBreak] : breaks) {
    spans.push({ start: from, end: rest.start });
    left -= rest.start - from;
    from = rest.end;
  }
  // Several rounds only ever stop at the end of one, so what's left is whole rounds.
  while (left > 0 && spans.length < 1000) {
    const length = rounds > 1 ? Math.min(left, round) : left;
    spans.push({ start: from, end: from + length });
    left -= length;
    from += length + breakAllowanceMs;
  }
  return spans.length ? spans : [{ start: startedAt, end: startedAt }];
}

const appHost = new URL(appUrl).hostname;
/** Blocking the app's own address would leave no way to end the session. */
const coversApp = (site) => isOn(appHost, site);

/** Whether a host is the site itself or one of its subdomains. */
export const isOn = (host, site) => host === site || host.endsWith(`.${site}`);

const inFocus = (session, now) => session.focus.some((s) => now < s.end && now >= s.start);

export function isBlocking(session, now) {
  return session !== null && (session.allowOnly || session.sites.length > 0) && inFocus(session, now);
}

/** When the answer to isBlocking or isBlockedUrl next changes, or null. */
export function nextChange(session, now) {
  if (session === null) return null;
  const times = [...session.focus.flatMap((s) => [s.start, s.end]), ...session.opened.map((o) => o.until)];
  return times.filter((t) => t > now).sort((a, b) => a - b)[0] ?? null;
}

/** When the break happening now ends, or null. */
export function breakEndsAt(session, now) {
  if (session === null || inFocus(session, now)) return null;
  return session.focus.find((s) => s.start > now)?.start ?? null;
}

/** When the focus time happening now ends, or null if only the person can end it. */
export const focusEndsAt = (session, now) => (session?.timed ? session.focus.find((s) => now >= s.start && now < s.end)?.end ?? null : null);

const openNow = (session, now) => session.opened.filter((o) => now < o.until).map((o) => o.site);

export function isBlockedUrl(session, url, now) {
  if (!isBlocking(session, now)) return false;
  try {
    const { protocol, hostname } = new URL(url);
    if (!/^https?:$/.test(protocol) || hostname === appHost || openNow(session, now).some((s) => isOn(hostname, s))) return false;
    return session.sites.some((s) => isOn(hostname, s)) !== session.allowOnly;
  } catch {
    return false;
  }
}

/** Which websites someone has given access to: a check for one website, and whether it's all of them. */
export function siteAccess(origins = []) {
  const all = origins.some((o) => o === "<all_urls>" || /^\*:\/\/\*\/\*$/.test(o));
  const sites = origins.flatMap((o) => /^\*:\/\/\*\.([^/*]+)\/\*$/.exec(o)?.[1] ?? []);
  return { all, to: (site) => all || sites.some((s) => isOn(site, s)) };
}

/**
 * Our own page needs access to the site. Without it, the browser shows its plain "blocked" error.
 * `blockedPage` is that page's full address; it's told which address was asked for.
 */
export function networkRules(session, now, access, blockedPage) {
  if (!isBlocking(session, now)) return [];
  const open = openNow(session, now);
  const where = session.allowOnly
    ? { excludedRequestDomains: [...session.sites, appHost, ...open] }
    : { requestDomains: session.sites, ...(open.length && { excludedRequestDomains: open }) };
  // An allowed page keeps the frames it needs. A blocked site is blocked inside other pages too.
  const block = { id: 1, priority: 1, action: { type: "block" }, condition: { ...where, resourceTypes: session.allowOnly ? ["main_frame"] : ["main_frame", "sub_frame"] } };
  const ours = session.allowOnly ? (access.all ? where : null) : { ...where, requestDomains: session.sites.filter(access.to) };
  if (!ours || ours.requestDomains?.length === 0) return [block];
  return [block, {
    id: 2, priority: 2, action: { type: "redirect", redirect: { regexSubstitution: `${blockedPage}#\\0` } },
    condition: { ...ours, regexFilter: "^https?://.+", resourceTypes: ["main_frame"] },
  }];
}

// Opening a site for five minutes

export const openMs = 5 * minute;
export const openLimit = 3;
export const minReason = 3;

/** What opening a page would open: its entry on the list, or its own host when only some sites are allowed. */
export function siteOf(session, url) {
  try {
    const { hostname } = new URL(url);
    return session.sites.find((s) => !session.allowOnly && isOn(hostname, s)) ?? hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** How many times a site can still be opened. A key lock means what it says, so none. */
export const opensLeft = (session) => (session.keyLocked ? 0 : Math.max(0, openLimit - session.opened.length));

/** Returns what's open in this session with the site added, or null if that isn't allowed. */
export function openSite(session, site, reason, now) {
  const why = String(reason ?? "").trim().slice(0, 140);
  if (!isBlocking(session, now) || !opensLeft(session) || why.length < minReason) return null;
  if (typeof site !== "string" || !isBlockedUrl(session, `https://${site}/`, now)) return null;
  return { id: session.id, list: [...session.opened, { site, reason: why, until: now + openMs }] };
}
