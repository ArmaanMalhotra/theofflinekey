// Pure decisions, shared by the background worker, the pages and the tests.

export const appUrl = "https://armaanmalhotra.github.io/theofflinekey/";

const minute = 60_000;
const maxOpenMs = 12 * 60 * minute;

/**
 * Reduces the app's saved state to what blocking needs. Works out the end times itself,
 * so blocking stops on time even if the app's tab has been closed.
 */
export function readSession(json) {
  let session;
  try {
    session = JSON.parse(json)?.session;
  } catch {
    return null;
  }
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
    sites: (Array.isArray(list) ? list : []).filter((s) => typeof s === "string" && /^[a-z0-9.-]+\.[a-z0-9-]+$/.test(s) && (allowOnly || !coversApp(s))),
    keyLocked: session.lock === "key",
    focus,
    endsAt: focus.at(-1).end,
    timed: session.minutes !== null,
    opened: [],
  };
}

/** What was stored, unless an older version of the extension wrote it. The app sends it again when it's next open. */
export const usable = (stored) => (stored?.focus && stored.opened ? stored : null);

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

/**
 * Our own page needs access to the site. Without it, the browser shows its plain "blocked" error.
 * `blockedPage` is that page's full address; it's told which address was asked for.
 */
export function networkRules(session, now, hasAccess, blockedPage) {
  if (!isBlocking(session, now)) return [];
  const open = openNow(session, now);
  const where = session.allowOnly
    ? { excludedRequestDomains: [...session.sites, appHost, ...open] }
    : { requestDomains: session.sites, ...(open.length && { excludedRequestDomains: open }) };
  const page = {
    id: 1, priority: 1,
    action: hasAccess ? { type: "redirect", redirect: { regexSubstitution: `${blockedPage}#\\0` } } : { type: "block" },
    condition: { ...where, ...(hasAccess && { regexFilter: "^https?://.+" }), resourceTypes: ["main_frame"] },
  };
  // An allowed page keeps the frames it needs. A blocked site is blocked inside other pages too.
  return session.allowOnly ? [page]
    : [page, { id: 2, priority: 1, action: { type: "block" }, condition: { ...where, resourceTypes: ["sub_frame"] } }];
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

/** Returns the session with the site open, or null if that isn't allowed. */
export function openSite(session, site, reason, now) {
  const why = String(reason ?? "").trim().slice(0, 140);
  if (!isBlocking(session, now) || !opensLeft(session) || why.length < minReason) return null;
  if (typeof site !== "string" || !isBlockedUrl(session, `https://${site}/`, now)) return null;
  return { ...session, opened: [...session.opened, { site, reason: why, until: now + openMs }] };
}

/** The app sends the session again after every change. Sites already opened in it stay counted. */
export const keepOpened = (next, previous) =>
  next && previous?.id === next.id ? { ...next, opened: previous.opened ?? [] } : next;
