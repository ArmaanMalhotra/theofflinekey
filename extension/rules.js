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
  const spans = [...(session.breaks ?? []), ...(session.currentBreak ? [session.currentBreak] : [])];
  const breakMs = spans.reduce((sum, s) => sum + Math.max(0, s.end - s.start), 0);
  const length = session.minutes === null ? maxOpenMs : session.minutes * minute;
  const endsAt = session.startedAt + length + breakMs;
  if (!Number.isFinite(endsAt)) return null;
  return {
    name: String(session.profileName ?? "Focus"),
    message: String(session.intention || session.message || ""),
    sites: session.sites.filter((s) => typeof s === "string" && /^[a-z0-9.-]+\.[a-z0-9-]+$/.test(s) && !coversApp(s)),
    endsAt,
    breakEndsAt: session.currentBreak ? session.currentBreak.end : null,
    timed: session.minutes !== null,
  };
}

/** Blocking the app's own address would leave no way to end the session. */
const coversApp = (site) => isOn(new URL(appUrl).hostname, site);

/** Whether a host is the site itself or one of its subdomains. */
export const isOn = (host, site) => host === site || host.endsWith(`.${site}`);

export function isBlocking(session, now) {
  return session !== null && session.sites.length > 0 && now < session.endsAt &&
    (session.breakEndsAt === null || now >= session.breakEndsAt);
}

/** When the answer to isBlocking next changes, or null. */
export function nextChange(session, now) {
  if (session === null || now >= session.endsAt) return null;
  return session.breakEndsAt !== null && now < session.breakEndsAt ? session.breakEndsAt : session.endsAt;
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
