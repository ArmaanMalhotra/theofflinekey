import { MINUTE, possibleRounds, reconcile, startSession } from "./session";
import type { AppState, Plan, Profile } from "./types";

/** How long after the planned time the app still asks. */
export const planWindowMs = 15 * MINUTE;
/** How late a session may start by itself. Browsers wake hidden tabs only once a minute. */
export const autoLateMs = 2 * MINUTE;

/** The first start time at or after `from`. Local calendar arithmetic, so clock changes don't shift it. */
export function nextStart(plan: Plan, from: number): Date {
  const [hour, minute] = plan.time.split(":").map(Number) as [number, number];
  const day = new Date(from);
  for (let i = 0; i <= 7; i++) {
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate() + i, hour, minute);
    if (start.getTime() >= from && plan.days.includes(start.getDay())) return start;
  }
  throw new Error("A plan needs at least one day");
}

interface Due { plan: Plan; profile: Profile; at: number }

/** Plans that came due within their window, with nothing started or answered since. */
function due(state: AppState, now: number, windowMs: (plan: Plan, profile: Profile) => number): Due | null {
  if (state.session || state.waiting) return null;
  const lastEnd = state.history.at(-1)?.endedAt ?? 0;
  for (const plan of state.plans) {
    const profile = state.profiles.find((p) => p.id === plan.profileId);
    const from = profile ? now - windowMs(plan, profile) : now;
    const at = nextStart(plan, from + 1).getTime();
    if (profile && at <= now && at > plan.answeredAt && lastEnd <= at) return { plan, profile, at };
  }
  return null;
}

/** Without a timer, a session nobody was there to start could run for hours. */
export const startsItself = (plan: Plan, profile: Profile) => plan.auto && profile.minutes !== null;

/**
 * The plan to ask about now. `blocker` is whether the website blocker starts sessions too.
 * Those that start by themselves are only asked about if they were missed.
 */
export function duePlan(state: AppState, now: number, blocker = false): Due | null {
  const found = due(state, now, (plan, profile) => (blocker && startsItself(plan, profile) ? 0 : planWindowMs));
  return found && startsItself(found.plan, found.profile) && now - found.at < autoLateMs ? null : found;
}

/**
 * Starts a session planned to start by itself. With the website blocker, websites have been blocked since the
 * planned time even if this page was closed, so opening it later joins that session. `extension/rules.js` works
 * out the same session, with the same id.
 */
export function startPlanned(state: AppState, now: number, blocker: boolean, watch: boolean): AppState {
  const found = due(state, now, (plan, profile) =>
    !startsItself(plan, profile) ? 0 : blocker ? totalMinutes(profile) * MINUTE : autoLateMs);
  if (!found) return state;
  const { plan, profile, at } = found;
  const started = startSession(state, profile, { now: at, id: `plan-${plan.id}-${at}`, watch });
  return started.error ? state : reconcile(answerPlan(started.state, plan.id, at), now);
}

export const answerPlan = (state: AppState, id: string, at: number): AppState =>
  ({ ...state, plans: state.plans.map((p) => (p.id === id ? { ...p, answeredAt: at } : p)) });

/** The next planned start across every plan. */
export function upcoming(state: AppState, now: number): { profile: Profile; at: Date } | null {
  const starts = state.plans.flatMap((plan) => {
    const profile = state.profiles.find((p) => p.id === plan.profileId);
    return profile ? [{ profile, at: nextStart(plan, now) }] : [];
  });
  return starts.sort((a, b) => a.at.getTime() - b.at.getTime())[0] ?? null;
}

/** From the first minute to the last, breaks between rounds included. 30 for open-ended sessions. */
export function totalMinutes(profile: Pick<Profile, "minutes" | "rounds" | "breakMinutes">): number {
  if (profile.minutes === null) return 30;
  const rounds = possibleRounds(profile.rounds, profile.minutes);
  return rounds * profile.minutes + (rounds - 1) * profile.breakMinutes;
}

// Calendars

const dayCodes = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const two = (n: number) => String(n).padStart(2, "0");
const localStamp = (d: Date) =>
  `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}T${two(d.getHours())}${two(d.getMinutes())}00`;
const rule = (plan: Plan) => `RRULE:FREQ=WEEKLY;BYDAY=${plan.days.map((d) => dayCodes[d]).join(",")}`;

/** Opens the app ready to start this profile. */
export const startLink = (profileId: string, appUrl: string) => `${appUrl}#start=${encodeURIComponent(profileId)}`;

const details = (profile: Profile, link: string) => `Start ${profile.name}: ${link}\nIf you use the Home Screen app, open that instead.`;

/** Lines can be 75 bytes at most; longer ones continue after a line break and a space. */
function fold(line: string): string {
  const parts: string[] = [];
  let part = "";
  let bytes = 0;
  for (const char of line) {
    const size = new TextEncoder().encode(char).length;
    if (bytes + size > 73) {
      parts.push(part);
      part = "";
      bytes = 0;
    }
    part += char;
    bytes += size;
  }
  return [...parts, part].join("\r\n ");
}

/** A weekly event with an alert at the start. No time zone is given, so it follows the calendar's own. */
export function calendarFile(plan: Plan, profile: Profile, appUrl: string, now: number): string {
  const link = startLink(profile.id, appUrl);
  const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//The Offline Key//Web app//EN", "BEGIN:VEVENT",
    `UID:${plan.id}@offline-key`, `DTSTAMP:${new Date(now).toISOString().replace(/[-:]|\.\d+/g, "")}`,
    `DTSTART:${localStamp(nextStart(plan, now))}`, `DURATION:PT${totalMinutes(profile)}M`, rule(plan),
    `SUMMARY:${escape(profile.name)}`, `DESCRIPTION:${escape(details(profile, link))}`, `URL:${link}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escape(`Time for ${profile.name}`)}`, "TRIGGER:PT0M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].map(fold).join("\r\n") + "\r\n";
}

export function googleCalendarLink(plan: Plan, profile: Profile, appUrl: string, now: number, timeZone: string): string {
  const start = nextStart(plan, now);
  const end = new Date(start.getTime() + totalMinutes(profile) * 60_000);
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: "TEMPLATE", text: profile.name, dates: `${localStamp(start)}/${localStamp(end)}`, ctz: timeZone,
    recur: rule(plan), details: details(profile, startLink(profile.id, appUrl)),
  })}`;
}
