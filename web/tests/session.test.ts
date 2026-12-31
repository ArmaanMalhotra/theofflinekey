import { describe, expect, it } from "vitest";
import { initialState } from "../src/core/defaults";
import * as s from "../src/core/session";
import type { AppState, Profile } from "../src/core/types";

const t0 = Date.UTC(2026, 0, 5, 9, 0, 0);
const min = s.MINUTE;
const hash = "a".repeat(64);

function begin(patch: Partial<Profile> = {}, watch = true, base = initialState()): AppState {
  const result = s.startSession(base, { ...base.profiles[0]!, ...patch }, { now: t0, id: "s1", watch });
  expect(result.error).toBeUndefined();
  return result.state;
}
const withKey = (): AppState => ({
  ...initialState(), keys: [{ id: "k", name: "Door", kind: "card", place: "", hash, createdAt: t0 }],
});

describe("timer", () => {
  it("finishes at the planned time even if the app was closed for hours", () => {
    const state = s.reconcile(begin(), t0 + 5 * s.HOUR);
    expect(state.session).toBeNull();
    expect(state.history[0]).toMatchObject({ endedAt: t0 + 25 * min, focusMs: 25 * min, outcome: "completed" });
    expect(state.summaryId).toBe("s1");
  });

  it("keeps running until the last millisecond", () => {
    expect(s.reconcile(begin(), t0 + 25 * min - 1).session).not.toBeNull();
  });

  it("stops an open-ended session after 12 hours", () => {
    const state = s.reconcile(begin({ minutes: null }), t0 + 40 * s.HOUR);
    expect(state.history[0]).toMatchObject({ outcome: "limit", endedAt: t0 + s.maxOpenMs });
  });

  it("never shows more time than planned if the clock is set back", () => {
    expect(s.remainingMs(begin().session!, t0 - s.HOUR)).toBe(25 * min);
  });

  it("won't start a second session", () => {
    const state = begin();
    expect(s.startSession(state, state.profiles[1]!, { now: t0, id: "s2", watch: true }).error).toBe("busy");
  });

  it("won't start a key-locked, open-ended session with no key to end it", () => {
    const state = initialState();
    const profile = { ...state.profiles[0]!, lock: "key" as const, minutes: null };
    expect(s.startSession(state, profile, { now: t0, id: "x", watch: true }).error).toBe("needs-key-or-timer");
    expect(s.startSession(withKey(), profile, { now: t0, id: "x", watch: true }).error).toBeUndefined();
  });

  it("doesn't record a session under a minute", () => {
    const state = s.stopSession(begin(), t0 + 59_000);
    expect(state.session).toBeNull();
    expect(state.history).toEqual([]);
    expect(state.summaryId).toBeNull();
  });
});

describe("breaks", () => {
  it("push the end back and share one allowance", () => {
    let state = s.startBreak(begin(), t0 + 5 * min);
    state = s.endBreak(state, t0 + 7 * min);
    expect(s.breakLeftMs(state.session!, t0 + 8 * min)).toBe(3 * min);
    expect(s.endsAt(state.session!, t0 + 8 * min)).toBe(t0 + 27 * min);
    state = s.startBreak(state, t0 + 10 * min);
    state = s.reconcile(state, t0 + 13 * min);
    expect(state.session!.currentBreak).toBeNull();
    expect(s.startBreak(state, t0 + 14 * min)).toBe(state);
    expect(s.reconcile(state, t0 + 30 * min).history[0]).toMatchObject({ focusMs: 25 * min, breakMs: 5 * min });
  });

  it("end by themselves when the app is closed, then the timer still finishes", () => {
    const state = s.reconcile(s.startBreak(begin(), t0 + 10 * min), t0 + 3 * s.HOUR);
    expect(state.history[0]).toMatchObject({ endedAt: t0 + 30 * min, focusMs: 25 * min, breakMs: 5 * min });
  });

  it("freeze the timer", () => {
    const state = s.startBreak(begin(), t0 + 10 * min);
    expect(s.remainingMs(state.session!, t0 + 12 * min)).toBe(15 * min);
  });
});

describe("ending early", () => {
  it("easy ends at once", () => {
    expect(s.stopSession(begin(), t0 + 2 * min).history[0]!.outcome).toBe("ended");
  });

  it("wait makes each request slower, and the offer to end runs out", () => {
    let state = begin({ lock: "wait" });
    const at = t0 + 2 * min;
    expect(s.stopSession(state, at)).toBe(state);
    state = s.requestStop(state, at);
    expect(s.stopStatus(state.session!, at + 29_999)).toBe("waiting");
    expect(s.stopSession(state, at + 29_999)).toBe(state);
    expect(s.stopSession(state, at + 30_000).session).toBeNull();
    const later = at + 30_000 + s.stopWindowMs + 1;
    state = s.requestStop(s.reconcile(state, later), later);
    expect(state.session!.stopReadyAt).toBe(later + 60_000);
  });

  it("key can't be ended by asking, only by a known key", () => {
    const state = begin({ lock: "key" }, true, withKey());
    const at = t0 + 2 * min;
    expect(s.requestStop(state, at)).toBe(state);
    expect(s.stopSession(state, at)).toBe(state);
    expect(s.stopWithKey(state, "b".repeat(64), at)).toBe(state);
    expect(s.stopWithKey(state, hash, at).history[0]!.outcome).toBe("key");
  });

  it("allows three emergency unlocks in four weeks, each after a minute", () => {
    let state = begin({ lock: "key" }, true, withKey());
    const at = t0 + 2 * min;
    expect(s.useEmergency(state, at)).toBe(state);
    state = s.requestEmergency(state, at);
    expect(s.useEmergency(state, at + 59_999)).toBe(state);
    state = s.useEmergency(state, at + 60_000);
    expect(state.history[0]!.outcome).toBe("emergency");
    expect(s.emergenciesLeft(state, at + 60_000)).toBe(2);
    expect(s.emergenciesLeft(state, at + 60_000 + s.emergencyPeriodMs)).toBe(3);

    const spent = { ...begin({ lock: "key" }, true, withKey()), emergencies: [t0 - 3, t0 - 2, t0 - 1] };
    expect(s.requestEmergency(spent, at)).toBe(spent);
  });
});

describe("leaving the screen", () => {
  it("asks about trips over ten seconds and only takes off distracted time", () => {
    let state = s.leave(begin(), t0 + 2 * min);
    expect(s.comeBack(state, t0 + 2 * min + 9_999).session!.aways).toEqual([]);
    state = s.comeBack(state, t0 + 5 * min);
    expect(state.session!.aways).toHaveLength(1);
    const offline = s.reconcile(s.explainAway(state, "offline"), t0 + 25 * min).history[0]!;
    expect(offline).toMatchObject({ focusMs: 25 * min, timesLeft: 0 });
    const distracted = s.reconcile(s.explainAway(state, "distracted"), t0 + 25 * min).history[0]!;
    expect(distracted).toMatchObject({ focusMs: 22 * min, distractedMs: 3 * min, timesLeft: 1 });
  });

  it("ignores time away during a break", () => {
    let state = s.leave(s.startBreak(begin(), t0 + min), t0 + 2 * min);
    expect(s.comeBack(state, t0 + 3 * min).session!.aways).toEqual([]);
    state = s.comeBack(s.reconcile(state, t0 + 8 * min), t0 + 8 * min);
    expect(state.session!.aways).toEqual([{ start: t0 + 6 * min, end: t0 + 8 * min, reason: null }]);
  });

  it("doesn't count leaving to scan the key with the phone's camera", () => {
    const away = s.leave(begin({ lock: "key" }, true, withKey()), t0 + 10 * min);
    const back = t0 + 11 * min;
    for (const state of [away, s.comeBack(away, back)]) {
      expect(s.stopWithKey(state, hash, back).history[0]).toMatchObject({ timesLeft: 0, focusMs: 11 * min });
    }
    const earlier = s.comeBack(s.leave(begin({}, true, withKey()), t0 + min), t0 + 3 * min);
    expect(s.stopWithKey(earlier, hash, t0 + 9 * min).history[0]!.timesLeft).toBe(1);
  });

  it("isn't noticed when watching is off", () => {
    const state = begin({}, false);
    expect(s.leave(state, t0 + min)).toBe(state);
  });
});
