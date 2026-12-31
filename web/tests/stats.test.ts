import { describe, expect, it } from "vitest";
import * as stats from "../src/core/stats";
import type { SessionRecord } from "../src/core/types";

const min = 60_000;
let n = 0;
const record = (start: Date, minutes: number, patch: Partial<SessionRecord> = {}): SessionRecord => ({
  id: `r${n++}`, profileId: "focus", profileName: "Focus", icon: "key", intention: "", startedAt: start.getTime(),
  endedAt: start.getTime() + minutes * min, plannedMinutes: minutes, focusMs: minutes * min, breakMs: 0,
  distractedMs: 0, timesLeft: 0, stayed: 0, outcome: "completed", ...patch,
});
const now = new Date(2026, 2, 10, 20).getTime();

describe("stats", () => {
  it("splits a session that crosses midnight", () => {
    const days = stats.focusByDay([record(new Date(2026, 2, 9, 23, 30), 60)]);
    expect(days.get("2026-03-09")).toBe(30 * min);
    expect(days.get("2026-03-10")).toBe(30 * min);
  });

  it("counts a streak across a clock change, and today can't break it yet", () => {
    // US clocks go forward on 8 March 2026.
    const history = [6, 7, 8, 9].map((d) => record(new Date(2026, 2, d, 12), 25));
    expect(stats.currentStreak(history, now)).toBe(4);
    expect(stats.currentStreak([...history, record(new Date(2026, 2, 10, 9), 25)], now)).toBe(5);
    expect(stats.currentStreak(history.slice(0, 3), now)).toBe(0);
    expect(stats.bestStreak(history)).toBe(4);
  });

  it("ignores days with too little focus", () => {
    expect(stats.currentStreak([record(new Date(2026, 2, 10, 9), 9)], now)).toBe(0);
  });

  it("lists days oldest first, ending today", () => {
    const days = stats.lastDays([record(new Date(2026, 2, 10, 9), 30)], 7, now);
    expect(days).toHaveLength(7);
    expect(days[0]!.key).toBe("2026-03-04");
    expect(days[6]).toMatchObject({ key: "2026-03-10", ms: 30 * min });
  });

  it("counts finished sessions among timed ones only", () => {
    const at = new Date(2026, 2, 10, 9);
    const t = stats.totals([record(at, 25), record(at, 10, { outcome: "ended" }), record(at, 10, { plannedMinutes: null, outcome: "ended" })]);
    expect(t.finishedShare).toBe(0.5);
    expect(stats.totals([]).finishedShare).toBeNull();
  });

  it("exports safe CSV", () => {
    const csv = stats.toCsv([record(new Date(2026, 2, 10, 9), 25, { intention: '=HYPERLINK("x"), "hi"' })]);
    expect(csv).toContain(`"'=HYPERLINK(""x""), ""hi"""`);
    expect(csv.trim().split("\r\n")).toHaveLength(2);
  });
});
