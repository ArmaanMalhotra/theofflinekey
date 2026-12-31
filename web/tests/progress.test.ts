import { describe, expect, it } from "vitest";
import { initialState } from "../src/core/defaults";
import * as p from "../src/core/progress";
import type { SessionRecord } from "../src/core/types";

const min = 60_000;
let n = 0;
const record = (start: Date, minutes: number, patch: Partial<SessionRecord> = {}): SessionRecord => ({
  id: `r${n++}`, profileId: "focus", profileName: "Focus", icon: "key", intention: "", startedAt: start.getTime(),
  endedAt: start.getTime() + minutes * min, plannedMinutes: minutes, focusMs: minutes * min, breakMs: 0,
  distractedMs: 0, timesLeft: 0, stayed: 0, outcome: "completed", ...patch,
});
// Tuesday 10 March 2026. US clocks went forward on Sunday the 8th.
const now = new Date(2026, 2, 10, 20).getTime();

describe("weeks", () => {
  it("run Monday to Sunday, across a clock change", () => {
    expect(p.weekStart(now)).toEqual(new Date(2026, 2, 9));
    expect(p.weekStart(now, -1)).toEqual(new Date(2026, 2, 2));
    expect(p.weekStart(new Date(2026, 2, 8, 23).getTime())).toEqual(new Date(2026, 2, 2));
  });

  it("add up, and compare with the week before", () => {
    const history = [
      record(new Date(2026, 1, 25, 9), 50), record(new Date(2026, 2, 2, 0, 5), 25), record(new Date(2026, 2, 4, 9), 60),
      record(new Date(2026, 2, 4, 15), 30), record(new Date(2026, 2, 8, 12), 10), record(new Date(2026, 2, 9, 9), 45),
    ];
    const week = p.weekOf(history, p.weekStart(now, -1));
    expect(week).toMatchObject({ ms: 125 * min, previousMs: 50 * min, sessions: 4, activeDays: 3, best: { key: "2026-03-04", ms: 90 * min } });
    expect(p.weekOf([], p.weekStart(now))).toMatchObject({ ms: 0, sessions: 0, best: null });
  });

  it("offer last week once, and only if there's something in it", () => {
    const state = { ...initialState(), history: [record(new Date(2026, 2, 4, 9), 60)] };
    const start = p.weekToReview(state, now)!;
    expect(start).toEqual(new Date(2026, 2, 2));
    const seen = p.markReviewed(state, start);
    expect(p.weekToReview(seen, now)).toBeNull();
    expect(p.markReviewed(seen, new Date(2026, 1, 2))).toBe(seen);
    expect(p.weekToReview(initialState(), now)).toBeNull();
  });
});

describe("milestones", () => {
  it("come from the history, and are announced by the session that reached them", () => {
    const history = [7, 8, 9].map((d) => record(new Date(2026, 2, d, 12), 100, d === 8 ? { outcome: "ended" } : {}));
    const [hours, streak, finished] = p.tracks(history);
    expect(hours).toMatchObject({ value: 5, reached: [1, 5], next: 10 });
    expect(streak).toMatchObject({ value: 3, reached: [3], next: 7 });
    expect(finished).toMatchObject({ value: 2, reached: [1], next: 10 });
    expect(p.newMilestones(history, history[2]!.id)).toEqual([{ name: "hours", step: 5 }, { name: "streak", step: 3 }]);
    expect(p.newMilestones(history, history[1]!.id).some((m) => m.name === "finished")).toBe(false);
  });

  it("have an end", () => {
    expect(p.tracks([record(new Date(2026, 0, 1), 1001 * 60)])[0]!.next).toBeNull();
  });
});
