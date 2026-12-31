import { HOUR } from "./session";
import { bestStreak, dayKey, focusByDay } from "./stats";
import type { DayTotal } from "./stats";
import type { AppState, SessionRecord } from "./types";

// Weeks, Monday to Sunday

/** The Monday that starts the week of `time`, or of a week `offset` weeks away. */
export function weekStart(time: number, offset = 0): Date {
  const d = new Date(time);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
}

export interface Week {
  days: DayTotal[];
  ms: number;
  previousMs: number;
  sessions: number;
  activeDays: number;
  best: DayTotal | null;
}

export function weekOf(history: SessionRecord[], start: Date): Week {
  const byDay = focusByDay(history);
  const day = (i: number) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
  const total = (from: number) => Array.from({ length: 7 }, (_, i): DayTotal => {
    const date = day(from + i);
    return { key: dayKey(date), date, ms: byDay.get(dayKey(date)) ?? 0 };
  });
  const sum = (days: DayTotal[]) => days.reduce((ms, d) => ms + d.ms, 0);
  const days = total(0);
  const best = days.reduce((a, b) => (b.ms > a.ms ? b : a));
  return {
    days, ms: sum(days), previousMs: sum(total(-7)),
    sessions: history.filter((r) => r.startedAt >= start.getTime() && r.startedAt < day(7).getTime()).length,
    activeDays: days.filter((d) => d.ms > 0).length,
    best: best.ms > 0 ? best : null,
  };
}

/** Last week, if there's something in it and it hasn't been looked at yet. */
export function weekToReview(state: AppState, now: number): Date | null {
  const start = weekStart(now, -1);
  return dayKey(start) > state.reviewedWeek && weekOf(state.history, start).ms > 0 ? start : null;
}

export const markReviewed = (state: AppState, start: Date): AppState =>
  dayKey(start) > state.reviewedWeek ? { ...state, reviewedWeek: dayKey(start) } : state;

// Milestones

export const trackNames = ["hours", "streak", "finished"] as const;
export type TrackName = (typeof trackNames)[number];

const steps: Record<TrackName, number[]> = {
  hours: [1, 5, 10, 25, 50, 100, 250, 500, 1000],
  streak: [3, 7, 14, 30, 60, 100, 200, 365],
  finished: [1, 10, 25, 50, 100, 250, 500, 1000],
};

export interface Track {
  name: TrackName;
  value: number;
  reached: number[];
  next: number | null;
}

/** Worked out from the history each time, so deleting or restoring sessions keeps it right. */
export function tracks(history: SessionRecord[]): Track[] {
  const values: Record<TrackName, number> = {
    hours: history.reduce((ms, r) => ms + r.focusMs, 0) / HOUR,
    streak: bestStreak(history),
    finished: history.filter((r) => r.outcome === "completed").length,
  };
  return trackNames.map((name) => ({
    name, value: values[name],
    reached: steps[name].filter((s) => s <= values[name]),
    next: steps[name].find((s) => s > values[name]) ?? null,
  }));
}

/** The milestones this session was the one to reach. */
export function newMilestones(history: SessionRecord[], id: string): { name: TrackName; step: number }[] {
  const before = tracks(history.filter((r) => r.id !== id));
  return tracks(history).flatMap((track, i) =>
    track.reached.filter((step) => !before[i]!.reached.includes(step)).slice(-1).map((step) => ({ name: track.name, step })));
}
