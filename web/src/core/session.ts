import type { AppState, Away, Outcome, Profile, Session, SessionRecord, Span } from "./types";

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** Open-ended sessions stop by themselves, so a lost key can't lock anyone out for days. */
export const maxOpenMs = 12 * HOUR;
/** Shorter trips away (a notification, a mis-tap) aren't worth asking about. */
export const awayGraceMs = 10_000;
export const waitStepMs = 30_000;
export const maxWaitMs = 5 * MINUTE;
/** After the wait, how long the "end" button stays available. */
export const stopWindowMs = 60_000;
export const emergencyWaitMs = 60_000;
export const emergencyLimit = 3;
export const emergencyPeriodMs = 28 * DAY;
export const keyTripMs = MINUTE;
export const minRecordedMs = MINUTE;

const total = (spans: Span[]) => spans.reduce((sum, s) => sum + Math.max(0, s.end - s.start), 0);

export function breakUsedMs(session: Session, now: number): number {
  const current = session.currentBreak
    ? Math.max(0, Math.min(now, session.currentBreak.end) - session.currentBreak.start)
    : 0;
  return total(session.breaks) + current;
}

/** Break time still to be used. With several rounds, breaks come by themselves instead. */
export const breakLeftMs = (session: Session, now: number) =>
  session.rounds > 1 ? 0 : Math.max(0, session.breakAllowanceMs - breakUsedMs(session, now));

/** The round being worked on, or just finished if on the break after it. Starts at 1. */
export const roundNumber = (session: Session) =>
  session.rounds > 1 ? Math.min(session.rounds, session.breaks.length + 1) : 1;

/** When the current round runs out. Breaks push it back. null for open-ended sessions. */
export function endsAt(session: Session, now: number): number | null {
  if (session.minutes === null) return null;
  return session.startedAt + roundNumber(session) * session.minutes * MINUTE + breakUsedMs(session, now);
}

/** Time spent in the session, not counting breaks. */
export const elapsedMs = (session: Session, now: number) =>
  Math.max(0, now - session.startedAt - breakUsedMs(session, now));

/** Time left in the current round. */
export function remainingMs(session: Session, now: number): number | null {
  if (session.minutes === null) return null;
  const round = session.minutes * MINUTE;
  return Math.min(round, Math.max(0, roundNumber(session) * round - elapsedMs(session, now)));
}

const maxTotalMinutes = 24 * 60;
/** Rounds only make sense with a timer, and a session is never planned for more than a day. */
export const possibleRounds = (rounds: number, minutes: number | null) =>
  minutes === null ? 1 : Math.max(1, Math.min(rounds, Math.floor(maxTotalMinutes / minutes)));

export type StartError = "busy" | "needs-key-or-timer";

export interface StartOptions {
  now: number;
  id: string;
  watch: boolean;
  intention?: string;
  /** Overrides the profile's length for this session only. */
  minutes?: number | null;
}

export function startSession(
  state: AppState, profile: Profile, options: StartOptions,
): { state: AppState; error?: StartError } {
  if (state.session) return { state, error: "busy" };
  const minutes = options.minutes === undefined ? profile.minutes : options.minutes;
  if (profile.lock === "key" && minutes === null && state.keys.length === 0) {
    return { state, error: "needs-key-or-timer" };
  }
  const session: Session = {
    id: options.id,
    profileId: profile.id,
    profileName: profile.name,
    icon: profile.icon,
    message: profile.message,
    intention: (options.intention ?? "").trim(),
    lock: profile.lock,
    siteMode: profile.siteMode,
    sites: profile.siteMode === "allow" ? [] : profile.sites,
    allowed: profile.siteMode === "allow" ? profile.allowed : [],
    startedAt: options.now,
    minutes,
    rounds: possibleRounds(profile.rounds, minutes),
    breakAllowanceMs: profile.breakMinutes * MINUTE,
    breaks: [],
    currentBreak: null,
    watch: options.watch,
    hiddenSince: null,
    missedMs: 0,
    aways: [],
    stopReadyAt: null,
    stopRequests: 0,
    emergencyReadyAt: null,
  };
  return { state: { ...state, session, summaryId: null, selectedProfileId: state.profiles.some((p) => p.id === profile.id) ? profile.id : state.selectedProfileId } };
}

/** Brings a stored session up to date with the clock. Safe to call at any time, any number of times. */
export function reconcile(state: AppState, now: number): AppState {
  let session = state.session;
  if (!session) return state;
  let changed = false;

  // The app may have been closed for several rounds, so keep going until it has caught up.
  for (;;) {
    if (session.currentBreak) {
      if (now < session.currentBreak.end) break;
      session = { ...session, breaks: [...session.breaks, session.currentBreak], currentBreak: null };
      changed = true;
    }
    const end = endsAt(session, now);
    if (end === null || now < end) break;
    if (roundNumber(session) === session.rounds) return finish({ ...state, session }, "completed", end);
    session = { ...session, currentBreak: { start: end, end: end + session.breakAllowanceMs } };
    changed = true;
  }
  const limit = session.startedAt + maxOpenMs + breakUsedMs(session, now);
  if (session.minutes === null && now >= limit) return finish({ ...state, session }, "limit", limit);

  if (session.stopReadyAt !== null && now > session.stopReadyAt + stopWindowMs) {
    session = { ...session, stopReadyAt: null };
    changed = true;
  }
  if (session.emergencyReadyAt !== null && now > session.emergencyReadyAt + stopWindowMs) {
    session = { ...session, emergencyReadyAt: null };
    changed = true;
  }
  return changed ? { ...state, session } : state;
}

function finish(state: AppState, outcome: Outcome, endedAt: number): AppState {
  let session = state.session!;
  if (session.currentBreak) {
    const closed = { start: session.currentBreak.start, end: Math.min(endedAt, session.currentBreak.end) };
    session = { ...session, breaks: [...session.breaks, closed], currentBreak: null };
  }
  session = closeAway(session, endedAt);
  const span = Math.max(0, endedAt - session.startedAt);
  if (span - session.missedMs < minRecordedMs) return { ...state, session: null, summaryId: null };

  const breakMs = Math.min(span, total(session.breaks));
  const distractedMs = total(session.aways.filter((a) => a.reason === "distracted"));
  const record: SessionRecord = {
    id: session.id,
    profileId: session.profileId,
    profileName: session.profileName,
    icon: session.icon,
    intention: session.intention,
    startedAt: session.startedAt,
    endedAt,
    plannedMinutes: session.minutes === null ? null : session.minutes * session.rounds,
    focusMs: Math.max(0, span - breakMs - distractedMs - session.missedMs),
    breakMs,
    distractedMs,
    timesLeft: session.aways.filter((a) => a.reason !== "offline").length,
    // Ending early uses up the last one.
    stayed: Math.max(0, session.stopRequests - (outcome === "completed" || outcome === "limit" ? 0 : 1)),
    outcome,
  };
  return { ...state, session: null, history: [...state.history, record], summaryId: record.id };
}

// Breaks

export function startBreak(state: AppState, now: number): AppState {
  const session = state.session;
  if (!session || session.currentBreak) return state;
  const left = breakLeftMs(session, now);
  if (left < 1000) return state;
  return {
    ...state,
    session: { ...session, currentBreak: { start: now, end: now + left }, stopReadyAt: null, emergencyReadyAt: null },
  };
}

export function endBreak(state: AppState, now: number): AppState {
  const session = state.session;
  if (!session?.currentBreak) return state;
  const span = { start: session.currentBreak.start, end: Math.min(now, session.currentBreak.end) };
  return { ...state, session: { ...session, breaks: [...session.breaks, span], currentBreak: null } };
}

// Ending early

export type StopStatus = "ready" | "waiting" | "ask" | "key-only";

export function stopStatus(session: Session, now: number): StopStatus {
  if (session.lock === "easy") return "ready";
  if (session.lock === "key") return "key-only";
  if (session.stopReadyAt === null || now > session.stopReadyAt + stopWindowMs) return "ask";
  return now >= session.stopReadyAt ? "ready" : "waiting";
}

/** "Wait" lock: each request in a session waits longer than the last. */
export function requestStop(state: AppState, now: number): AppState {
  const session = state.session;
  if (!session || stopStatus(session, now) !== "ask") return state;
  const wait = Math.min(maxWaitMs, waitStepMs * (session.stopRequests + 1));
  return {
    ...state,
    session: { ...session, stopReadyAt: now + wait, stopRequests: session.stopRequests + 1 },
  };
}

export const cancelStop = (state: AppState): AppState =>
  state.session
    ? { ...state, session: { ...state.session, stopReadyAt: null, emergencyReadyAt: null } }
    : state;

export function stopSession(state: AppState, now: number): AppState {
  if (!state.session || stopStatus(state.session, now) !== "ready") return state;
  return finish(state, "ended", now);
}

/** A key ends any session at once, whatever its lock. */
export function stopWithKey(state: AppState, hash: string, now: number): AppState {
  if (!state.session || !state.keys.some((k) => k.hash === hash)) return state;
  // Scanning with the phone's own camera means leaving this page. That trip isn't drifting off.
  const aways = state.session.aways.filter((a) => a.reason !== null || a.end < now - keyTripMs);
  return finish({ ...state, session: { ...state.session, aways, hiddenSince: null } }, "key", now);
}

export function emergenciesLeft(state: AppState, now: number): number {
  const recent = state.emergencies.filter((t) => t > now - emergencyPeriodMs);
  return Math.max(0, emergencyLimit - recent.length);
}

/** When the next emergency unlock comes back, if any have been used. */
export function nextEmergencyAt(state: AppState, now: number): number | null {
  const recent = state.emergencies.filter((t) => t > now - emergencyPeriodMs).sort((a, b) => a - b);
  return recent[0] === undefined ? null : recent[0] + emergencyPeriodMs;
}

export function requestEmergency(state: AppState, now: number): AppState {
  if (!state.session || emergenciesLeft(state, now) === 0) return state;
  return { ...state, session: { ...state.session, emergencyReadyAt: now + emergencyWaitMs } };
}

export function useEmergency(state: AppState, now: number): AppState {
  const readyAt = state.session?.emergencyReadyAt;
  if (readyAt == null || now < readyAt || now > readyAt + stopWindowMs) return state;
  if (emergenciesLeft(state, now) === 0) return state;
  return finish({ ...state, emergencies: [...state.emergencies, now] }, "emergency", now);
}

// Leaving the screen

export function leave(state: AppState, now: number): AppState {
  const session = state.session;
  if (!session?.watch || session.hiddenSince !== null) return state;
  return { ...state, session: { ...session, hiddenSince: now } };
}

function closeAway(session: Session, now: number): Session {
  if (session.hiddenSince === null) return session;
  // Being away during a break is fine, so take the breaks out of the trip.
  const aways: Away[] = [];
  let from = session.hiddenSince;
  const breaks = session.currentBreak ? [...session.breaks, session.currentBreak] : session.breaks;
  for (const rest of [...breaks, { start: now, end: now }]) {
    if (rest.end < from) continue;
    if (Math.min(rest.start, now) - from >= awayGraceMs) aways.push({ start: from, end: Math.min(rest.start, now), reason: null });
    from = Math.max(from, rest.end);
  }
  return { ...session, hiddenSince: null, aways: [...session.aways, ...aways] };
}

export function comeBack(state: AppState, now: number): AppState {
  if (!state.session || state.session.hiddenSince === null) return state;
  return { ...state, session: closeAway(state.session, now) };
}

export function explainAway(state: AppState, reason: "offline" | "distracted"): AppState {
  if (!state.session) return state;
  const aways = state.session.aways.map((a) => (a.reason === null ? { ...a, reason } : a));
  return { ...state, session: { ...state.session, aways } };
}
