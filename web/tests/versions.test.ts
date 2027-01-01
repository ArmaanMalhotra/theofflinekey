import { describe, expect, it } from "vitest";
import { initialState } from "../src/core/defaults";
import { reconcile, startSession } from "../src/core/session";
import { dataFormat, keptKey, read, save, storageKey } from "../src/core/storage";
import type { AppState } from "../src/core/types";

const t0 = 1_800_000_000_000;
const min = 60_000;

function memory(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear: () => map.clear(), key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k),
  };
}

const full = (): AppState => {
  const start = initialState();
  const base: AppState = {
    ...start, reviewedWeek: "2026-01-05",
    profiles: start.profiles.map((p) => (p.id === "study" ? { ...p, siteMode: "allow" as const, allowed: ["wikipedia.org"] } : p)),
    plans: [{ id: "p", profileId: "study", days: [1], time: "16:00", answeredAt: 0, auto: false }],
    keys: [{ id: "k", name: "Paper key", kind: "paper", place: "Kitchen", hash: "a".repeat(64), createdAt: t0 }],
  };
  return startSession(base, base.profiles[1]!, { now: t0, id: "s", watch: false }).state;
};

/** Saves the way the first released version did: only the fields it knew. */
function saveOld(storage: Storage, change: (state: any) => void) {
  const raw = JSON.parse(storage.getItem(storageKey)!);
  for (const field of ["format", "plans", "reviewedWeek"]) delete raw[field];
  for (const p of [...raw.profiles, ...(raw.session ? [raw.session] : [])]) for (const field of ["rounds", "siteMode", "allowed"]) delete p[field];
  for (const k of raw.keys) { delete k.place; if (k.kind === "paper") k.kind = "code"; }
  change(raw);
  storage.setItem(storageKey, JSON.stringify(raw));
}

describe("tabs on different versions", () => {
  it("puts back everything an older tab dropped, and keeps what it changed", () => {
    const storage = memory();
    save(storage, full());
    saveOld(storage, (raw) => {
      raw.profiles[1].minutes = 40;
      raw.profiles.splice(3, 1);
      raw.settings.goalMinutes = 90;
    });
    const { state, from } = read(storage);
    expect(from).toBe("repaired");
    const expected = full();
    expected.profiles[1]!.minutes = 40;
    expected.profiles.splice(3, 1);
    expected.settings.goalMinutes = 90;
    expect(state).toEqual(expected);
    save(storage, state);
    expect(read(storage)).toEqual({ state: expected, from: "this" });
  });

  it("brings back a session of several rounds that an older tab ended after one", () => {
    const storage = memory();
    save(storage, full());
    saveOld(storage, (raw) => {
      raw.history.push({ id: "s", profileId: "study", profileName: "Study", icon: "book", intention: "", startedAt: t0, endedAt: t0 + 25 * min, plannedMinutes: 25, focusMs: 25 * min, breakMs: 0, distractedMs: 0, timesLeft: 0, outcome: "completed" });
      raw.session = null;
      raw.summaryId = "s";
    });
    const { state } = read(storage);
    expect(state).toMatchObject({ history: [], summaryId: null, session: { id: "s", rounds: 4 } });
    expect(reconcile(state, t0 + 115 * min).history[0]!.focusMs).toBe(100 * min);
  });

  it("lets an older tab end that session for real", () => {
    const storage = memory();
    save(storage, full());
    saveOld(storage, (raw) => {
      raw.history.push({ id: "s", profileId: "study", profileName: "Study", icon: "book", intention: "", startedAt: t0, endedAt: t0 + 9 * min, plannedMinutes: 25, focusMs: 9 * min, outcome: "ended" });
      raw.session = null;
    });
    expect(read(storage).state).toMatchObject({ session: null, history: [{ outcome: "ended" }] });
  });

  it("treats data from before any of this as normal", () => {
    const storage = memory();
    save(storage, full());
    storage.removeItem(keptKey);
    saveOld(storage, () => {});
    expect(read(storage)).toMatchObject({ from: "this", state: { plans: [] } });
  });

  it("recognises data from a newer version", () => {
    const storage = memory();
    save(storage, full());
    storage.setItem(storageKey, JSON.stringify({ ...full(), format: dataFormat + 1, somethingNew: true }));
    expect(read(storage)).toMatchObject({ from: "newer", state: { session: { id: "s" } } });
  });

  it("has a new format number whenever the saved fields change", () => {
    const state = reconcile(full(), t0 + 26 * min);
    const record = reconcile(full(), t0 + 200 * min).history[0]!;
    const keys = (o: object) => Object.keys(o).sort().join(" ");
    // If this fails, raise dataFormat, so older open tabs know not to write, then update this list.
    expect({ format: dataFormat, state: keys(state), profile: keys(state.profiles[0]!), session: keys(state.session!), record: keys(record), key: keys(state.keys[0]!), plan: keys(state.plans[0]!), settings: keys(state.settings) }).toEqual({
      format: 8,
      state: "emergencies history keys pausedUntil plans profiles reviewedWeek selectedProfileId session settings summaryId version waiting",
      profile: "allowed breakMinutes icon id lock message minutes name rounds siteMode sites",
      session: "allowed aways breakAllowanceMs breaks currentBreak emergencyReadyAt hiddenSince icon id intention lock message minutes missedMs profileId profileName rounds siteMode sites startedAt stopReadyAt stopRequests watch",
      record: "breakMs distractedMs endedAt focusMs icon id intention outcome plannedMinutes profileId profileName startedAt stayed timesLeft",
      key: "createdAt hash id kind name place",
      plan: "answeredAt auto days id profileId time",
      settings: "chime goalMinutes hideTime notify sound watch",
    });
  });
});
