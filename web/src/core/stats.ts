import { MINUTE } from "./session";
import type { SessionRecord } from "./types";

/** A day counts towards the streak once it has this much focus. */
export const streakMinutes = 10;

export function dayKey(time: number | Date): string {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const dayStart = (time: number) => {
  const d = new Date(time);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

/** Calendar arithmetic, so days with a clock change still work. */
const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** Focus time per local day. A session that crosses midnight is shared between both days. */
export function focusByDay(history: SessionRecord[]): Map<string, number> {
  const days = new Map<string, number>();
  for (const r of history) {
    const span = r.endedAt - r.startedAt;
    if (span <= 0) continue;
    for (let day = dayStart(r.startedAt); day.getTime() < r.endedAt; day = addDays(day, 1)) {
      const overlap = Math.min(r.endedAt, addDays(day, 1).getTime()) - Math.max(r.startedAt, day.getTime());
      const key = dayKey(day);
      days.set(key, (days.get(key) ?? 0) + (r.focusMs * overlap) / span);
    }
  }
  return days;
}

export interface DayTotal {
  key: string;
  date: Date;
  ms: number;
}

/** The last `count` days, oldest first, ending today. */
export function lastDays(history: SessionRecord[], count: number, now: number): DayTotal[] {
  const byDay = focusByDay(history);
  const today = dayStart(now);
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(today, i - count + 1);
    const key = dayKey(date);
    return { key, date, ms: byDay.get(key) ?? 0 };
  });
}

/** Days in a row, up to today. Today doesn't break the streak until it's over. */
export function currentStreak(history: SessionRecord[], now: number): number {
  const byDay = focusByDay(history);
  const counts = (d: Date) => (byDay.get(dayKey(d)) ?? 0) >= streakMinutes * MINUTE;
  let day = dayStart(now);
  if (!counts(day)) day = addDays(day, -1);
  let streak = 0;
  for (; counts(day); day = addDays(day, -1)) streak++;
  return streak;
}

export function bestStreak(history: SessionRecord[]): number {
  const good = [...focusByDay(history)].filter(([, ms]) => ms >= streakMinutes * MINUTE).map(([key]) => key).sort();
  let best = 0;
  let run = 0;
  let expected = "";
  for (const key of good) {
    run = key === expected ? run + 1 : 1;
    best = Math.max(best, run);
    const [y, m, d] = key.split("-").map(Number) as [number, number, number];
    expected = dayKey(new Date(y, m - 1, d + 1));
  }
  return best;
}

export interface Totals {
  focusMs: number;
  sessions: number;
  /** Share of timed sessions that ran to the end, or null with none. */
  finishedShare: number | null;
  timesLeft: number;
  stayed: number;
}

export function totals(history: SessionRecord[]): Totals {
  const timed = history.filter((r) => r.plannedMinutes !== null);
  return {
    focusMs: history.reduce((sum, r) => sum + r.focusMs, 0),
    sessions: history.length,
    finishedShare: timed.length ? timed.filter((r) => r.outcome === "completed").length / timed.length : null,
    timesLeft: history.reduce((sum, r) => sum + r.timesLeft, 0),
    stayed: history.reduce((sum, r) => sum + r.stayed, 0),
  };
}

export function byProfile(history: SessionRecord[]): { name: string; ms: number; sessions: number }[] {
  const map = new Map<string, { name: string; ms: number; sessions: number }>();
  for (const r of history) {
    const entry = map.get(r.profileId) ?? { name: r.profileName, ms: 0, sessions: 0 };
    map.set(r.profileId, { name: r.profileName, ms: entry.ms + r.focusMs, sessions: entry.sessions + 1 });
  }
  return [...map.values()].sort((a, b) => b.ms - a.ms);
}

/** The hour of day with the most focus, or null until there are five sessions to go on. */
export function bestHour(history: SessionRecord[]): number | null {
  if (history.length < 5) return null;
  const hours = new Array<number>(24).fill(0);
  for (const r of history) hours[new Date(r.startedAt).getHours()]! += r.focusMs;
  return hours.indexOf(Math.max(...hours));
}

export function toCsv(history: SessionRecord[]): string {
  const cell = (v: string | number | null) => {
    let text = String(v ?? "");
    // A leading =, +, - or @ would run as a formula in a spreadsheet.
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const minutes = (ms: number) => Math.round(ms / 6000) / 10;
  const rows = history.map((r) => [
    new Date(r.startedAt).toISOString(), new Date(r.endedAt).toISOString(), r.profileName, r.intention,
    r.plannedMinutes, minutes(r.focusMs), minutes(r.breakMs), minutes(r.distractedMs), r.timesLeft, r.outcome,
  ].map(cell).join(","));
  return ["started,ended,profile,intention,planned_min,focus_min,break_min,distracted_min,times_left,outcome", ...rows].join("\r\n") + "\r\n";
}
