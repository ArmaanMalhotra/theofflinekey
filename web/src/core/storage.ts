import { defaultProfiles, defaultSettings, initialState } from "./defaults";
import { toDomain } from "./sites";
import { possibleRounds } from "./session";
import { iconNames } from "./types";
import type { AppState, IconName, KeyItem, LockLevel, Plan, Profile, Session, SessionRecord, Settings } from "./types";

export const storageKey = "offlinekey.state";
const damagedKey = "offlinekey.damaged";
export const maxRounds = 12;

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isObject) : []);
const text = (v: unknown, fallback = "", max = 500) => (typeof v === "string" ? v.slice(0, max) : fallback);
const number = (v: unknown, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const oneOf = <T extends string>(v: unknown, options: readonly T[], fallback: T) =>
  options.includes(v as T) ? (v as T) : fallback;
const minutesOrNull = (v: unknown) =>
  typeof v === "number" && v >= 1 && v <= 1440 ? Math.round(v) : null;
const icon = (v: unknown): IconName => oneOf(v, iconNames, "key");
const locks: readonly LockLevel[] = ["easy", "wait", "key"];

const domains = (v: unknown) =>
  Array.isArray(v) ? v.flatMap((s) => (typeof s === "string" ? toDomain(s) ?? [] : [])) : [];

function readProfile(p: Raw): Profile | null {
  if (!text(p.id) || !text(p.name)) return null;
  return {
    id: text(p.id), name: text(p.name, "", 40), icon: icon(p.icon), minutes: minutesOrNull(p.minutes),
    rounds: Math.min(maxRounds, Math.max(1, Math.round(number(p.rounds, 1)))),
    lock: oneOf(p.lock, locks, "easy"), breakMinutes: Math.min(120, Math.max(0, number(p.breakMinutes))),
    message: text(p.message, "", 140),
    siteMode: oneOf(p.siteMode, ["block", "allow"] as const, "block"), sites: domains(p.sites), allowed: domains(p.allowed),
  };
}

function readRecord(r: Raw): SessionRecord | null {
  const startedAt = number(r.startedAt, NaN);
  const endedAt = number(r.endedAt, NaN);
  if (!text(r.id) || !(endedAt >= startedAt)) return null;
  const span = endedAt - startedAt;
  const within = (v: unknown) => Math.min(span, Math.max(0, number(v)));
  return {
    id: text(r.id), profileId: text(r.profileId), profileName: text(r.profileName, "Focus", 40), icon: icon(r.icon),
    intention: text(r.intention, "", 140), startedAt, endedAt, plannedMinutes: minutesOrNull(r.plannedMinutes),
    focusMs: within(r.focusMs), breakMs: within(r.breakMs), distractedMs: within(r.distractedMs),
    timesLeft: Math.max(0, number(r.timesLeft)), stayed: Math.max(0, number(r.stayed)),
    outcome: oneOf(r.outcome, ["completed", "ended", "key", "emergency", "limit"] as const, "ended"),
  };
}

function readKeyItem(k: Raw): KeyItem | null {
  if (!text(k.id) || !/^[0-9a-f]{64}$/.test(text(k.hash))) return null;
  return {
    id: text(k.id), name: text(k.name, "Key", 40), kind: oneOf(k.kind, ["card", "tag", "code", "paper"] as const, "code"),
    place: text(k.place, "", 40), hash: text(k.hash), createdAt: number(k.createdAt),
  };
}

function readPlan(p: Raw): Plan | null {
  const days = Array.isArray(p.days) ? [...new Set(p.days.filter((d) => [0, 1, 2, 3, 4, 5, 6].includes(d as number)))] as number[] : [];
  if (!text(p.id) || !text(p.profileId) || !days.length || !/^([01]\d|2[0-3]):[0-5]\d$/.test(text(p.time))) return null;
  return { id: text(p.id), profileId: text(p.profileId), days: days.sort(), time: text(p.time), answeredAt: number(p.answeredAt), auto: p.auto === true };
}

function readWaiting(v: unknown): AppState["waiting"] {
  const profile = isObject(v) && isObject(v.profile) ? readProfile(v.profile) : null;
  return profile && isObject(v) && typeof v.at === "number" ? { at: v.at, profile } : null;
}

const span = (v: unknown) =>
  isObject(v) && typeof v.start === "number" && typeof v.end === "number" ? { start: v.start, end: v.end } : null;
const timeOrNull = (v: unknown) => (typeof v === "number" ? v : null);

function readSession(v: unknown): Session | null {
  if (!isObject(v) || !text(v.id) || typeof v.startedAt !== "number") return null;
  const profile = readProfile({ ...v, id: v.profileId, name: v.profileName });
  if (!profile) return null;
  return {
    id: text(v.id), profileId: profile.id, profileName: profile.name, icon: profile.icon, message: profile.message,
    intention: text(v.intention, "", 140), lock: profile.lock, siteMode: profile.siteMode, sites: profile.sites, allowed: profile.allowed, startedAt: v.startedAt,
    minutes: profile.minutes, rounds: possibleRounds(profile.rounds, profile.minutes), breakAllowanceMs: Math.max(0, number(v.breakAllowanceMs)),
    breaks: list(v.breaks).flatMap((b) => span(b) ?? []), currentBreak: span(v.currentBreak),
    watch: v.watch === true, hiddenSince: timeOrNull(v.hiddenSince), missedMs: Math.max(0, number(v.missedMs)),
    aways: list(v.aways).flatMap((a) => {
      const s = span(a);
      return s ? { ...s, reason: a.reason === "offline" || a.reason === "distracted" ? a.reason : null } : [];
    }),
    stopReadyAt: timeOrNull(v.stopReadyAt), stopRequests: number(v.stopRequests),
    emergencyReadyAt: timeOrNull(v.emergencyReadyAt),
  };
}

function readSettings(v: unknown): Settings {
  const s = isObject(v) ? v : {};
  const flag = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);
  return {
    chime: flag(s.chime, defaultSettings.chime), notify: flag(s.notify, defaultSettings.notify),
    watch: oneOf(s.watch, ["auto", "on", "off"] as const, "auto"),
    sound: oneOf(s.sound, ["off", "brown", "rain", "waves"] as const, "off"),
    hideTime: flag(s.hideTime, defaultSettings.hideTime),
    goalMinutes: Math.min(720, Math.max(5, number(s.goalMinutes, defaultSettings.goalMinutes))),
  };
}

const unique = <T extends { id: string }>(items: (T | null)[]): T[] => {
  const map = new Map<string, T>();
  for (const item of items) if (item && !map.has(item.id)) map.set(item.id, item);
  return [...map.values()];
};

/** Reads saved or imported data, keeping every part that makes sense. null if it isn't ours. */
export function parseState(json: string): AppState | null {
  const raw = parseRaw(json);
  return raw && readState(raw);
}

function parseRaw(json: string | null): Raw | null {
  if (json === null) return null;
  try {
    const raw: unknown = JSON.parse(json);
    return isObject(raw) && Array.isArray(raw.profiles) && Array.isArray(raw.history) ? raw : null;
  } catch {
    return null;
  }
}

function readState(raw: Raw): AppState {
  const fresh = initialState();
  const profiles = unique(list(raw.profiles).map(readProfile));
  const history = unique(list(raw.history).map(readRecord)).sort((a, b) => a.startedAt - b.startedAt);
  const state: AppState = {
    version: 1,
    profiles: profiles.length ? profiles : fresh.profiles,
    selectedProfileId: text(raw.selectedProfileId),
    keys: unique(list(raw.keys).map(readKeyItem)),
    plans: unique(list(raw.plans).map(readPlan)),
    pausedUntil: number(raw.pausedUntil),
    waiting: readWaiting(raw.waiting),
    session: readSession(raw.session),
    history,
    emergencies: Array.isArray(raw.emergencies) ? raw.emergencies.filter((t) => typeof t === "number") : [],
    summaryId: typeof raw.summaryId === "string" ? raw.summaryId : null,
    reviewedWeek: /^\d{4}-\d\d-\d\d$/.test(text(raw.reviewedWeek)) ? text(raw.reviewedWeek) : "",
    settings: readSettings(raw.settings),
  };
  if (!state.profiles.some((p) => p.id === state.selectedProfileId)) state.selectedProfileId = state.profiles[0]!.id;
  return state;
}

// Tabs on different versions

/**
 * Goes up whenever the saved data gains or changes a field (`tests/versions.test.ts` checks).
 * A tab that finds a higher number than its own is out of date: it must not write.
 */
export const dataFormat = 8;
/** The last state this version wrote, without its history. Versions before 3 drop fields they don't know. */
export const keptKey = "offlinekey.kept";

/** Puts back what an older tab left out: whatever is missing from an item both sides have. */
function fill(raw: Raw, kept: Raw): Raw {
  const whole = { ...raw };
  for (const [key, value] of Object.entries(kept)) {
    const now = raw[key];
    if (!(key in raw)) whole[key] = value;
    else if (Array.isArray(now) && Array.isArray(value)) {
      const byId = new Map(list(value).map((item) => [item.id, item]));
      whole[key] = now.map((item: unknown) => {
        const match = isObject(item) && item.id !== undefined ? byId.get(item.id) : undefined;
        return match ? fill(item as Raw, match) : item;
      });
    } else if (isObject(now) && isObject(value) && now.id === value.id) whole[key] = fill(now, value);
  }
  // A key without a place was written by a version that also didn't know paper keys.
  if ("hash" in raw && !("place" in raw)) whole.kind = kept.kind;
  return whole;
}

function repair(raw: Raw, kept: Raw): Raw {
  const whole = fill(raw, kept);
  const session = kept.session;
  if (isObject(session) && number(session.rounds, 1) > 1 && raw.session === null) {
    // Versions without rounds end a session after its first one.
    const early = (r: Raw) => r.id === session.id && r.outcome === "completed" && r.plannedMinutes === session.minutes;
    const history = list(raw.history);
    if (history.some(early)) return { ...whole, session, summaryId: null, history: history.filter((r) => !early(r)) };
  }
  return whole;
}

export interface Saved {
  state: AppState;
  /** "repaired": an older tab wrote last. "newer": a newer one did, so this tab has to be reloaded. */
  from: "this" | "repaired" | "newer";
}

export function read(storage: Storage): Saved {
  const json = storage.getItem(storageKey);
  if (json === null) return { state: initialState(), from: "this" };
  const raw = parseRaw(json);
  if (!raw) {
    // Never throw away what we can't read: set it aside so it can be recovered.
    storage.setItem(damagedKey, json);
    return { state: initialState(), from: "this" };
  }
  const format = number(raw.format);
  if (format > dataFormat) return { state: readState(raw), from: "newer" };
  const kept = parseRaw(storage.getItem(keptKey));
  return kept && number(kept.format) > format ? { state: readState(repair(raw, kept)), from: "repaired" } : { state: readState(raw), from: "this" };
}

export function save(storage: Storage, state: AppState) {
  storage.setItem(storageKey, JSON.stringify({ ...state, format: dataFormat }));
  storage.setItem(keptKey, JSON.stringify({ ...state, history: [], format: dataFormat }));
}

const same = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);
const isDefault = (profile: Profile) => defaultProfiles().some((d) => same(d, profile));

/**
 * Merges a backup into this device: adds what's missing, and changes nothing that someone has set here.
 * A running session and used emergency unlocks can't be escaped by importing.
 */
export function mergeBackup(state: AppState, backup: AppState, now: number): AppState {
  const profiles = [...state.profiles];
  // Where a backup's profile ended up, if its id was already taken by a different one.
  const moved = new Map<string, string>();
  for (const theirs of backup.profiles) {
    const index = profiles.findIndex((p) => p.id === theirs.id);
    if (index < 0) profiles.push(theirs);
    else if (isDefault(profiles[index]!)) profiles[index] = theirs;
    else if (!isDefault(theirs) && !same(profiles[index]!, theirs)) {
      const copy = profiles.find((p) => same({ ...p, id: theirs.id }, theirs));
      let n = 2;
      while (profiles.some((p) => p.id === `${theirs.id}-${n}`)) n++;
      moved.set(theirs.id, copy?.id ?? `${theirs.id}-${n}`);
      if (!copy) profiles.push({ ...theirs, id: `${theirs.id}-${n}` });
    }
  }
  return {
    ...state,
    profiles,
    keys: state.session ? state.keys : [...new Map([...backup.keys, ...state.keys].map((k) => [k.hash, k])).values()],
    // Counted as answered until now, so restoring never starts a session.
    plans: unique([...state.plans, ...backup.plans.map((p) => ({ ...p, profileId: moved.get(p.profileId) ?? p.profileId, answeredAt: now }))]),
    settings: same(state.settings, defaultSettings) ? backup.settings : state.settings,
    history: unique([...state.history, ...backup.history]).sort((a, b) => a.startedAt - b.startedAt),
    emergencies: [...new Set([...state.emergencies, ...backup.emergencies])],
  };
}

/** What a backup file holds. */
export const backupFile = (state: AppState) => JSON.stringify({ ...state, format: dataFormat }, null, 1);

/** Reads a backup file. Restoring one from a newer version would quietly lose what this one doesn't know. */
export function readBackup(json: string): AppState | "newer" | null {
  const raw = parseRaw(json);
  return raw && (number(raw.format) > dataFormat ? "newer" : readState(raw));
}
