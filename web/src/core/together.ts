import type { Invitation } from "./links";
import { totalMinutes } from "./plans";
import { startSession } from "./session";
import type { AppState, Profile } from "./types";

const minute = 60_000;
/** Later than this and the two sessions wouldn't be in step, so the person is asked instead. */
export const onTimeMs = minute;

/** The profile for a session started from someone else's invitation: their timing, this person's websites, easy to end. */
export const guestProfile = (invitation: Invitation, own: Profile): Profile => ({
  ...invitation.profile, id: `together:${invitation.profile.name}`, lock: "easy", message: "", siteMode: own.siteMode, sites: own.sites, allowed: own.allowed,
});

export const wait = (state: AppState, at: number, profile: Profile): AppState => ({ ...state, waiting: { at, profile } });
export const stopWaiting = (state: AppState): AppState => (state.waiting ? { ...state, waiting: null } : state);

/** Starts on the agreed second, so everyone's timer matches. Also right if the page was asleep for a moment. */
export function startTogether(state: AppState, now: number, watch: boolean): AppState {
  const { waiting } = state;
  if (!waiting || state.session || now < waiting.at || now - waiting.at >= onTimeMs) return state;
  // The id comes from the time, so two open tabs start the same session, not two.
  const started = startSession(state, waiting.profile, { now: waiting.at, id: `together-${waiting.at}`, watch });
  return { ...started.state, waiting: null };
}

export type Standing = "waiting" | "missed" | "over";

export function standing(at: number, profile: Profile | Invitation["profile"], now: number): Standing {
  if (now - at < onTimeMs) return "waiting";
  return now < at + totalMinutes(profile) * minute ? "missed" : "over";
}
