import { describe, expect, it } from "vitest";
import { initialState } from "../src/core/defaults";
import * as plans from "../src/core/plans";
import { reconcile, startSession, stopSession } from "../src/core/session";
import type { AppState, Plan } from "../src/core/types";

const min = 60_000;
const url = "https://example.com/app/";
const plan: Plan = { id: "p1", profileId: "study", days: [1, 3], time: "16:00", answeredAt: 0, auto: false };
// Tuesday 6 January 2026.
const tuesday = new Date(2026, 0, 6, 9).getTime();
const wednesday = new Date(2026, 0, 7, 16).getTime();
const state: AppState = { ...initialState(), plans: [plan] };
const study = state.profiles[1]!;

describe("plans", () => {
  it("finds the next start, including later today and a week away", () => {
    expect(plans.nextStart(plan, tuesday).getTime()).toBe(wednesday);
    expect(plans.nextStart(plan, wednesday).getTime()).toBe(wednesday);
    expect(plans.nextStart({ ...plan, days: [3] }, wednesday + 1)).toEqual(new Date(2026, 0, 14, 16));
    expect(plans.upcoming(state, tuesday)).toMatchObject({ profile: { id: "study" }, at: new Date(wednesday) });
  });

  it("asks once, for fifteen minutes, and not if you've already started", () => {
    expect(plans.duePlan(state, wednesday - 1)).toBeNull();
    expect(plans.duePlan(state, wednesday + min)).toMatchObject({ at: wednesday });
    expect(plans.duePlan(state, wednesday + 16 * min)).toBeNull();
    expect(plans.duePlan(plans.answerPlan(state, "p1", wednesday), wednesday + min)).toBeNull();
    const started = startSession(state, study, { now: wednesday - min, id: "s", watch: false }).state;
    expect(plans.duePlan(started, wednesday + min)).toBeNull();
    const ended = stopSession(reconcile({ ...started, session: { ...started.session!, lock: "easy" } }, wednesday + min), wednesday + min);
    expect(ended.session).toBeNull();
    expect(plans.duePlan(ended, wednesday + 2 * min)).toBeNull();
  });

  it("starts by itself on time, and only asks if that was missed", () => {
    const auto = { ...state, plans: [{ ...plan, auto: true }] };
    const go = (now: number, blocker = false, from = auto) => plans.startPlanned(from, now, false, blocker ? () => 0 : null);
    expect(go(wednesday - 1)).toBe(auto);
    expect(plans.duePlan(auto, wednesday + min)).toBeNull();
    const started = go(wednesday + min);
    expect(started.session).toMatchObject({ id: `plan-p1-${wednesday}`, startedAt: wednesday, rounds: 4 });
    expect(started.plans[0]!.answeredAt).toBe(wednesday);
    // Nobody was here, and nothing was blocked: ask.
    expect(go(wednesday + 3 * min)).toBe(auto);
    expect(plans.duePlan(auto, wednesday + 3 * min)).toMatchObject({ at: wednesday });
    // The blocker has been at work since the start, so join in: 25 minutes, then a break until 30.
    expect(plans.duePlan(auto, wednesday + 3 * min, true)).toBeNull();
    expect(go(wednesday + 27 * min, true).session).toMatchObject({ startedAt: wednesday, currentBreak: { end: wednesday + 30 * min } });
    expect(go(wednesday + 115 * min, true)).toBe(auto);
    // Never without a timer, and never on top of something else.
    const open = { ...auto, profiles: auto.profiles.map((p) => ({ ...p, minutes: null })) };
    expect(go(wednesday, true, open)).toBe(open);
    expect(plans.duePlan(open, wednesday)).toMatchObject({ at: wednesday });
    const busy = startSession(auto, study, { now: wednesday - min, id: "s", watch: false }).state;
    expect(go(wednesday, true, busy)).toBe(busy);
  });

  it("counts breaks between rounds in the length", () => {
    expect(plans.totalMinutes(study)).toBe(115);
    expect(plans.totalMinutes({ ...study, minutes: null })).toBe(30);
  });

  it("writes a calendar file other apps can read", () => {
    const file = plans.calendarFile(plan, { ...study, name: "Maths, physics; études \\ ".repeat(3).slice(0, 40) }, url, tuesday);
    const lines = file.split("\r\n");
    expect(lines.every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    const whole = file.replace(/\r\n /g, "").split("\r\n");
    expect(whole).toContain("DTSTART:20260107T160000");
    expect(whole).toContain("DURATION:PT115M");
    expect(whole).toContain("RRULE:FREQ=WEEKLY;BYDAY=MO,WE");
    expect(whole).toContain("URL:https://example.com/app/#start=study");
    expect(whole.find((l) => l.startsWith("SUMMARY:"))).toMatch(/^SUMMARY:Maths\\, physics\\; études \\\\ /);
    expect(whole).toContain("TRIGGER:PT0M");
    expect(whole.at(-1)).toBe("");
  });

  it("makes a matching Google Calendar link", () => {
    const query = new URL(plans.googleCalendarLink(plan, study, url, tuesday, "Europe/London")).searchParams;
    expect(query.get("dates")).toBe("20260107T160000/20260107T175500");
    expect(query.get("recur")).toBe("RRULE:FREQ=WEEKLY;BYDAY=MO,WE");
    expect(query.get("details")).toContain("#start=study");
  });
});
