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
  return {
    name: String(session.profileName ?? "Focus"),
    message: String(session.intention || session.message || ""),
    sites: session.sites.filter((s) => typeof s === "string" && /^[a-z0-9.-]+\.[a-z0-9-]+$/.test(s) && !coversApp(s)),
    focus,
    endsAt: focus.at(-1).end,
    timed: session.minutes !== null,
  };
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

/** Blocking the app's own address would leave no way to end the session. */
const coversApp = (site) => isOn(new URL(appUrl).hostname, site);

/** Whether a host is the site itself or one of its subdomains. */
export const isOn = (host, site) => host === site || host.endsWith(`.${site}`);

export function isBlocking(session, now) {
  return session !== null && session.sites.length > 0 && session.focus.some((s) => now < s.end && now >= s.start);
}

/** When the answer to isBlocking next changes, or null. */
export function nextChange(session, now) {
  if (session === null) return null;
  return session.focus.flatMap((s) => [s.start, s.end]).find((t) => t > now) ?? null;
}

/** When the break happening now ends, or null. */
export function breakEndsAt(session, now) {
  if (session === null || session.focus.some((s) => now < s.end && now >= s.start)) return null;
  return session.focus.find((s) => s.start > now)?.start ?? null;
}

export function isBlockedUrl(session, url, now) {
  if (!isBlocking(session, now)) return false;
  try {
    const { protocol, hostname } = new URL(url);
    return /^https?:$/.test(protocol) && session.sites.some((s) => isOn(hostname, s));
  } catch {
    return false;
  }
}

/** Our own page needs access to the site. Without it, the browser shows its plain "blocked" error. */
export function networkRules(session, now, hasAccess) {
  if (!isBlocking(session, now)) return [];
  const requestDomains = session.sites;
  return [
    {
      id: 1, priority: 1,
      action: hasAccess ? { type: "redirect", redirect: { extensionPath: "/blocked.html" } } : { type: "block" },
      condition: { requestDomains, resourceTypes: ["main_frame"] },
    },
    { id: 2, priority: 1, action: { type: "block" }, condition: { requestDomains, resourceTypes: ["sub_frame"] } },
  ];
}
