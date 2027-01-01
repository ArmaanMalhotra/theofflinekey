import { DAY, elapsedMs, MINUTE, possibleRounds, reconcile, startSession } from "./session";
import type { AppState, Plan, Profile } from "./types";
import { t } from "./words";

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

/** Every start time after `from`, up to and including `to`. */
function startsBetween(plan: Plan, from: number, to: number): number[] {
  const starts: number[] = [];
  for (let next = nextStart(plan, from + 1).getTime(); next <= to; next = nextStart(plan, next + 1).getTime()) starts.push(next);
  return starts;
}

/** When the last session ended. A time in the future means the clock was wrong then, so it says nothing. */
const lastEnded = (state: AppState, now: number) =>
  state.history.reduce((last, r) => (r.endedAt > last && r.endedAt <= now ? r.endedAt : last), 0);
const answered = (plan: Plan, at: number, now: number) => plan.answeredAt <= now && at <= plan.answeredAt;

/** Without a timer, a session nobody was there to start could run for hours. */
export const startsItself = (plan: Plan, profile: Profile) => plan.auto && profile.minutes !== null;

/** Longer than any session, breaks included. */
const longestMs = 2 * DAY;

/**
 * The session that should have started by itself by now. Where plans overlap, the first to start runs and the
 * others are skipped. `extension/rules.js` has the same rule, so the two always agree.
 */
function autoDue(state: AppState, now: number, blocker: boolean): Due | null {
  const ended = lastEnded(state, now);
  const starts = state.plans.flatMap((plan): Due[] => {
    const profile = state.profiles.find((p) => p.id === plan.profileId);
    return profile && startsItself(plan, profile) ? startsBetween(plan, Math.max(now - longestMs, state.pausedUntil - 1), now).map((at) => ({ plan, profile, at })) : [];
  }).sort((a, b) => a.at - b.at);
  let busyUntil = ended;
  for (const start of starts) {
    if (answered(start.plan, start.at, now) || start.at < busyUntil) continue;
    // Without the blocker, a start that nobody was here for never happened.
    if (!blocker && now - start.at >= autoLateMs) continue;
    busyUntil = start.at + totalMinutes(start.profile) * MINUTE;
    if (now < busyUntil) return start;
  }
  return null;
}

/**
 * The plan to ask about now. `blocker` is whether the website blocker starts sessions too.
 * Those that start by themselves are only asked about if they were missed.
 */
export function duePlan(state: AppState, now: number, blocker = false): Due | null {
  if (state.session || state.waiting) return null;
  const ended = lastEnded(state, now);
  for (const plan of state.plans) {
    const profile = state.profiles.find((p) => p.id === plan.profileId);
    const at = startsBetween(plan, Math.max(now - planWindowMs, state.pausedUntil - 1), now).at(-1);
    if (!profile || at === undefined || answered(plan, at, now) || at < ended) continue;
    if (startsItself(plan, profile) && (blocker || now - at < autoLateMs)) continue;
    return { plan, profile, at };
  }
  return null;
}

/** When the website blocker began blocking for a session, or null while it hasn't said. */
export type BlockedSince = (sessionId: string) => number | null;

/**
 * Starts a session planned to start by itself. With the website blocker, websites have been blocked since the
 * planned time even if this page was closed, so opening it later joins that session. Time before the blocker
 * began, such as while a laptop was asleep, doesn't count as focus.
 */
export function startPlanned(state: AppState, now: number, watch: boolean, blockedSince: BlockedSince | null): AppState {
  if (state.session || (state.waiting && now < state.waiting.at + MINUTE)) return state;
  const found = autoDue(state, now, blockedSince !== null);
  if (!found) return state;
  const { plan, profile, at } = found;
  const id = `plan-${plan.id}-${at}`;
  const since = blockedSince && now - at >= autoLateMs ? blockedSince(id) : at;
  if (since === null) return state;
  const started = startSession({ ...state, waiting: null }, profile, { now: at, id, watch });
  if (started.error) return state;
  const then = reconcile(started.state, Math.min(now, Math.max(at, since)));
  const session = { ...then.session!, missedMs: elapsedMs(then.session!, Math.min(now, Math.max(at, since))) };
  return reconcile(answerPlan({ ...then, session }, plan.id, at), now);
}

/** Midnight at the start of a day written as "2026-01-12", or null. */
export function dayStart(date: string): number | null {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const start = new Date(year, month - 1, day).getTime();
  return /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(start) ? start : null;
}

/** A plan whose sessions would run into this one's, when both start by themselves. */
export function overlaps(state: AppState, plan: Plan): Plan | null {
  const week = 7 * 1440;
  const spans = (p: Plan) => {
    const profile = state.profiles.find((x) => x.id === p.profileId);
    if (!profile || !startsItself(p, profile)) return [];
    const [hour, minute] = p.time.split(":").map(Number) as [number, number];
    return p.days.map((d) => ({ start: d * 1440 + hour * 60 + minute, length: totalMinutes(profile) }));
  };
  const mine = spans(plan);
  const after = (from: number, to: number) => (to - from + week) % week;
  return state.plans.find((other) => other.id !== plan.id && spans(other).some((b) =>
    mine.some((a) => after(a.start, b.start) < a.length || after(b.start, a.start) < b.length))) ?? null;
}

export const answerPlan = (state: AppState, id: string, at: number): AppState =>
  ({ ...state, plans: state.plans.map((p) => (p.id === id ? { ...p, answeredAt: at } : p)) });

/** The next planned start across every plan. */
export function upcoming(state: AppState, now: number): { profile: Profile; at: Date } | null {
  const starts = state.plans.flatMap((plan) => {
    const profile = state.profiles.find((p) => p.id === plan.profileId);
    return profile ? [{ profile, at: nextStart(plan, Math.max(now, state.pausedUntil)) }] : [];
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

const details = (profile: Profile, link: string) => `${t`Start ${profile.name}`}: ${link}\n${t`If you use the Home Screen app, open that instead.`}`;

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
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escape(t`Time for ${profile.name}`)}`, "TRIGGER:PT0M", "END:VALARM",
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
