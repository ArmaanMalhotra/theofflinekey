import { defaultSettings, initialState } from "./defaults";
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
    timesLeft: Math.max(0, number(r.timesLeft)),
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
  return { id: text(p.id), profileId: text(p.profileId), days: days.sort(), time: text(p.time), answeredAt: number(p.answeredAt) };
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
    watch: v.watch === true, hiddenSince: timeOrNull(v.hiddenSince),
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
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isObject(raw) || !Array.isArray(raw.profiles) || !Array.isArray(raw.history)) return null;
  const fresh = initialState();
  const profiles = unique(list(raw.profiles).map(readProfile));
  const history = unique(list(raw.history).map(readRecord)).sort((a, b) => a.startedAt - b.startedAt);
  const state: AppState = {
    version: 1,
    profiles: profiles.length ? profiles : fresh.profiles,
    selectedProfileId: text(raw.selectedProfileId),
    keys: unique(list(raw.keys).map(readKeyItem)),
    plans: unique(list(raw.plans).map(readPlan)),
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

export function load(storage: Storage): AppState {
  const json = storage.getItem(storageKey);
  if (json === null) return initialState();
  const state = parseState(json);
  if (state) return state;
  // Never throw away what we can't read: set it aside so it can be recovered.
  storage.setItem(damagedKey, json);
  return initialState();
}

export const save = (storage: Storage, state: AppState) => storage.setItem(storageKey, JSON.stringify(state));

/**
 * Merges a backup into this device: adds what's missing, changes nothing that's already here.
 * A running session and used emergency unlocks can't be escaped by importing.
 */
export function mergeBackup(state: AppState, backup: AppState): AppState {
  return {
    ...state,
    profiles: unique([...state.profiles, ...backup.profiles]),
    keys: state.session ? state.keys : [...new Map([...backup.keys, ...state.keys].map((k) => [k.hash, k])).values()],
    plans: unique([...state.plans, ...backup.plans]),
    history: unique([...state.history, ...backup.history]).sort((a, b) => a.startedAt - b.startedAt),
    emergencies: [...new Set([...state.emergencies, ...backup.emergencies])],
  };
}
