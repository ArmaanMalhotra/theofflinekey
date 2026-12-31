import { possibleRounds } from "./session";
import { toDomain } from "./sites";
import { iconNames } from "./types";
import type { AppState, IconName, LockLevel, Profile } from "./types";

/**
 * Links that carry a profile, or an invitation to start one together. Everything is after the #, so no server
 * sees it. Anyone can write such a link, so reading one trusts nothing: each part is checked, or left out.
 */

const maxLength = 6000;
const maxSites = 100;
export const maxAheadMs = 24 * 60 * 60_000;

/** Only the parts worth sending: no ids, no history, and nothing about keys. */
export type SharedProfile = Omit<Profile, "id">;

export interface Invitation {
  at: number;
  profile: SharedProfile;
}

const pack = (kind: string, fields: Record<string, string | number | null>, appUrl: string) => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) if (value !== null && value !== "") query.set(key, String(value));
  return `${appUrl}#${kind}=${query}`;
};

const basics = (p: Profile, minutes: number | null) =>
  ({ name: p.name, icon: p.icon, min: minutes, rounds: possibleRounds(p.rounds, minutes), break: p.breakMinutes });

export const profileLink = (p: Profile, appUrl: string) => pack("profile", {
  ...basics(p, p.minutes), lock: p.lock, message: p.message, mode: p.siteMode, sites: (p.siteMode === "allow" ? p.allowed : p.sites).join(","),
}, appUrl);

/** False when the other person would get less than what's here: too many websites, or a link too long to accept. */
export function fitsInLink(p: Profile): boolean {
  const count = (p.siteMode === "allow" ? p.allowed : p.sites).length;
  return count <= maxSites && readProfileLink(new URL(profileLink(p, "https://example.com/")).hash) !== null;
}

/** An invitation leaves out the message, lock and websites: those are each person's own. */
export const togetherLink = (p: Profile, minutes: number, at: number, appUrl: string) =>
  pack("together", { at: Math.round(at / 1000), ...basics(p, minutes) }, appUrl);

/** Removes control characters and the invisible ones that reorder text. */
const clean = (text: string | null, max: number) =>
  (text ?? "").replace(/[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** A whole number within limits, null if it isn't one. */
const whole = (text: string | null, min: number, max: number) => {
  if (text === null || !/^\d{1,10}$/.test(text)) return null;
  const n = Number(text);
  return n >= min && n <= max ? n : null;
};

function readFields(hash: string, kind: string): URLSearchParams | null {
  const start = `#${kind}=`;
  if (hash.length > maxLength || !hash.startsWith(start)) return null;
  return new URLSearchParams(hash.slice(start.length));
}

function readProfile(q: URLSearchParams): SharedProfile | null {
  const name = clean(q.get("name"), 40);
  const minutes = q.has("min") ? whole(q.get("min"), 1, 1440) : null;
  if (!name || (q.has("min") && minutes === null)) return null;
  const sites = [...new Set((q.get("sites") ?? "").split(",").slice(0, maxSites).flatMap((s) => toDomain(s) ?? []))];
  const siteMode = q.get("mode") === "allow" ? "allow" : "block";
  return {
    name, minutes, siteMode,
    icon: iconNames.includes(q.get("icon") as IconName) ? (q.get("icon") as IconName) : "people",
    rounds: possibleRounds(whole(q.get("rounds"), 1, 12) ?? 1, minutes),
    breakMinutes: whole(q.get("break"), 0, 120) ?? 0,
    lock: (["wait", "key"] as LockLevel[]).includes(q.get("lock") as LockLevel) ? (q.get("lock") as LockLevel) : "easy",
    message: clean(q.get("message"), 140),
    sites: siteMode === "block" ? sites : [], allowed: siteMode === "allow" ? sites : [],
  };
}

export function readProfileLink(hash: string): SharedProfile | null {
  const query = readFields(hash, "profile");
  return query && readProfile(query);
}

export function readTogetherLink(hash: string, now: number): Invitation | null {
  const query = readFields(hash, "together");
  const profile = query && readProfile(query);
  const seconds = whole(query?.get("at") ?? null, 1, 9_999_999_999);
  if (!profile || profile.minutes === null || seconds === null || seconds * 1000 > now + maxAheadMs) return null;
  return { at: seconds * 1000, profile };
}

/** Adds it beside what's there. Nothing existing is ever changed. */
export function addShared(state: AppState, shared: SharedProfile, id: string): AppState {
  const taken = new Set(state.profiles.map((p) => p.name));
  let name = shared.name;
  for (let n = 2; taken.has(name); n++) name = `${shared.name.slice(0, 36)} ${n}`;
  // Without a key, a profile that needs one would leave only the timer or an emergency unlock.
  const lock = shared.lock === "key" && state.keys.length === 0 ? "wait" : shared.lock;
  return { ...state, profiles: [...state.profiles, { ...shared, id, name, lock }], selectedProfileId: id };
}
