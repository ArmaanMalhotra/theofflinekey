import { describe, expect, it } from "vitest";
import { initialState } from "../src/core/defaults";
import { startBreak, startSession } from "../src/core/session";
import { mergeBackup, parseState, read, save, storageKey } from "../src/core/storage";

function memory(initial: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(initial));
  return {
    get length() { return map.size; },
    clear: () => map.clear(), key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k),
  };
}

describe("storage", () => {
  it("round-trips a running session, including a break", () => {
    const start = initialState();
    const state = startBreak(startSession(start, start.profiles[1]!, { now: 1000, id: "s", watch: true, intention: "Essay" }).state, 90_000);
    const storage = memory();
    save(storage, state);
    expect(read(storage)).toEqual({ state, from: "this" });
  });

  it("sets damaged data aside instead of dropping it", () => {
    const storage = memory({ [storageKey]: "{oops" });
    expect(read(storage).state).toEqual(initialState());
    expect(storage.getItem("offlinekey.damaged")).toBe("{oops");
  });

  it("keeps the good parts of a partly broken file", () => {
    const good = initialState();
    const state = parseState(JSON.stringify({
      ...good, profiles: [...good.profiles, { id: "x" }, 7], keys: [{ id: "k", hash: "short" }],
      history: [{ id: "r", startedAt: 5, endedAt: 1 }, { id: "ok", startedAt: 1, endedAt: 5, focusMs: 999 }],
      settings: { goalMinutes: 99999, sound: "drums" }, selectedProfileId: "gone",
    }))!;
    expect(state.profiles).toEqual(good.profiles);
    expect(state.keys).toEqual([]);
    expect(state.history).toHaveLength(1);
    expect(state.history[0]!.focusMs).toBe(4);
    expect(state.settings).toMatchObject({ goalMinutes: 720, sound: "off" });
    expect(state.selectedProfileId).toBe("focus");
    expect(parseState("[]")).toBeNull();
    expect(parseState('{"other":"app"}')).toBeNull();
  });

  it("reads data saved before rounds and plans existed", () => {
    const old = JSON.parse(JSON.stringify(startSession(initialState(), initialState().profiles[0]!, { now: 1000, id: "s", watch: true }).state));
    delete old.plans;
    delete old.session.rounds;
    for (const profile of old.profiles) delete profile.rounds;
    old.profiles[1].minutes = 50;
    const state = parseState(JSON.stringify(old))!;
    expect(state.plans).toEqual([]);
    expect(state.session).toMatchObject({ rounds: 1, minutes: 25 });
    expect(state.profiles[1]).toMatchObject({ rounds: 1, minutes: 50 });
  });

  it("can't be used to slip a new key into a running session", () => {
    const base = initialState();
    const key = { id: "k", name: "K", kind: "card" as const, place: "", hash: "c".repeat(64), createdAt: 0 };
    const backup = { ...base, keys: [key], emergencies: [5] };
    const running = startSession(base, base.profiles[0]!, { now: 1, id: "s", watch: false }).state;
    expect(mergeBackup(running, backup, 0).keys).toEqual([]);
    expect(mergeBackup(base, backup, 0).keys).toEqual([key]);
    expect(mergeBackup({ ...base, emergencies: [5, 9] }, backup, 0).emergencies).toEqual([5, 9]);
  });
});
