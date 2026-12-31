import { describe, expect, it } from "vitest";
import { initialState } from "../src/core/defaults";
import { puzzleSize, shuffled } from "../src/core/puzzle";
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

describe("times you stayed", () => {
  it("counts each wait that didn't end the session", () => {
    let state = begin({ minutes: 25, lock: "wait" });
    state = s.cancelStop(s.requestStop(state, t0 + min));
    state = s.requestStop(state, t0 + 5 * min);
    expect(s.reconcile(state, t0 + 25 * min).history[0]!.stayed).toBe(2);
    expect(s.stopSession(state, t0 + 6 * min).history[0]!.stayed).toBe(1);
    expect(s.reconcile(begin(), t0 + 25 * min).history[0]!.stayed).toBe(0);
  });
});

describe("the waiting puzzle", () => {
  it("has every number once, and more of them each time", () => {
    for (const [asked, size] of [[1, 9], [2, 12], [3, 16], [8, 16]] as const) {
      expect(puzzleSize(asked)).toBe(size);
      expect(shuffled(size, Math.random).sort((a, b) => a - b)).toEqual(Array.from({ length: size }, (_, i) => i + 1));
    }
    expect(shuffled(9, () => 0)).not.toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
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

describe("rounds", () => {
  const rounds = (n = 4) => begin({ minutes: 25, rounds: n, breakMinutes: 5 });

  it("rests between rounds by itself, and the last round ends the session", () => {
    let state = s.reconcile(rounds(), t0 + 25 * min);
    expect(state.session!.currentBreak).toEqual({ start: t0 + 25 * min, end: t0 + 30 * min });
    expect(s.roundNumber(state.session!)).toBe(1);
    state = s.reconcile(state, t0 + 30 * min);
    expect(state.session!.currentBreak).toBeNull();
    expect(s.roundNumber(state.session!)).toBe(2);
    expect(s.remainingMs(state.session!, t0 + 31 * min)).toBe(24 * min);
    expect(s.reconcile(state, t0 + 115 * min - 1).session).not.toBeNull();
    expect(s.reconcile(state, t0 + 115 * min).history[0]).toMatchObject({
      endedAt: t0 + 115 * min, focusMs: 100 * min, breakMs: 15 * min, plannedMinutes: 100, outcome: "completed",
    });
  });

  it("gives the same answer however often it's checked", () => {
    let stepped = rounds();
    for (let t = t0; t < t0 + 58 * min; t += 7_000) stepped = s.reconcile(stepped, t);
    stepped = s.reconcile(stepped, t0 + 58 * min);
    expect(stepped).toEqual(s.reconcile(rounds(), t0 + 58 * min));
  });

  it("lets a break be cut short, and offers no other breaks", () => {
    let state = s.reconcile(rounds(2), t0 + 26 * min);
    state = s.endBreak(state, t0 + 27 * min);
    expect(s.endsAt(state.session!, t0 + 28 * min)).toBe(t0 + 52 * min);
    expect(s.startBreak(state, t0 + 28 * min)).toBe(state);
    expect(s.reconcile(state, t0 + 60 * min).history[0]).toMatchObject({ endedAt: t0 + 52 * min, focusMs: 50 * min });
  });

  it("works with no break at all, no timer, and silly numbers", () => {
    expect(s.reconcile(begin({ minutes: 10, rounds: 3, breakMinutes: 0 }), t0 + 30 * min).history[0]!.focusMs).toBe(30 * min);
    expect(begin({ minutes: null, rounds: 4 }).session!.rounds).toBe(1);
    expect(begin({ minutes: 1000, rounds: 12 }).session!.rounds).toBe(1);
  });

  it("only asks about time away during focus", () => {
    const state = s.reconcile(s.leave(rounds(), t0 + 20 * min), t0 + 33 * min);
    expect(s.comeBack(state, t0 + 33 * min).session!.aways).toEqual([
      { start: t0 + 20 * min, end: t0 + 25 * min, reason: null }, { start: t0 + 30 * min, end: t0 + 33 * min, reason: null },
    ]);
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
