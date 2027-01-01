import { afterAll, describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript, no types
import * as rules from "../../extension/rules.js";
import { initialState } from "../src/core/defaults";
import { addShared, readProfileLink } from "../src/core/links";
import { dayStart, duePlan, overlaps, startPlanned, upcoming } from "../src/core/plans";
import { reconcile, startSession, stopSession } from "../src/core/session";
import { dataFormat, mergeBackup, parseState } from "../src/core/storage";
import { wait } from "../src/core/together";
import type { AppState, Plan, Profile } from "../src/core/types";

// Ways things went wrong, or could have, where the app, the extension and the clock meet.

const min = 60_000;
const day = 1440 * min;
const at = (d: number, h: number, m = 0) => new Date(2026, 0, d, h, m).getTime(); // 7 January 2026 is a Wednesday.
const plan = (patch: Partial<Plan> = {}): Plan => ({ id: "a", profileId: "focus", days: [0, 1, 2, 3, 4, 5, 6], time: "16:00", answeredAt: 0, auto: true, ...patch });
const withPlans = (plans: Plan[], patch: Partial<Profile> = {}): AppState => {
  const start = initialState();
  return { ...start, plans, profiles: start.profiles.map((p) => ({ ...p, lock: "easy" as const, rounds: 1, minutes: 60, sites: ["x.com"], ...patch })) };
};
/** The blocker has been at work since the planned time. */
const working = () => 0;
const app = (state: AppState, now: number) => startPlanned(state, now, false, working).session;
const extension = (state: AppState, now: number) => {
  const found = rules.current(rules.readState(JSON.stringify(state)), now);
  return rules.isBlocking(found, now) ? found : null;
};

describe("planned times and the clock", () => {
  const home = process.env.TZ;
  afterAll(() => { if (home === undefined) delete process.env.TZ; else process.env.TZ = home; });

  // Nights when clocks change, including times that don't exist or happen twice.
  for (const [zone, year, month, date] of [
    ["America/New_York", 2026, 2, 8], ["America/New_York", 2026, 10, 1], ["Europe/London", 2026, 2, 29], ["Europe/London", 2026, 9, 25],
    ["Australia/Lord_Howe", 2026, 9, 4], ["America/Santiago", 2026, 8, 6], ["Asia/Kolkata", 2026, 5, 1],
  ] as const) {
    it(`starts once a day, whatever the clocks do: ${zone} ${month + 1}/${date}`, () => {
      process.env.TZ = zone;
      for (const time of ["00:00", "00:30", "01:30", "02:30", "03:00", "23:45"]) {
        const state = withPlans([plan({ time })], { minutes: 30 });
        const starts = new Set<string>();
        const first = new Date(year, month, date - 1, 12).getTime();
        for (let t = first; t < first + 2 * day; t += 5 * min) {
          const mine = app(state, t);
          expect(extension(state, t)?.id, `${time} at ${new Date(t)}`).toBe(mine?.id);
          if (mine) starts.add(mine.id);
        }
        expect(starts.size, time).toBe(2);
      }
    });
  }

  it("still starts after the clock was wrongly set far ahead and back", () => {
    const wrong = at(7, 12) + 400 * day;
    const record = reconcile(startSession(initialState(), initialState().profiles[0]!, { now: wrong, id: "s", watch: false }).state, wrong + day).history[0]!;
    const state = { ...withPlans([plan({ answeredAt: wrong })]), history: [record] };
    expect(app(state, at(7, 16, 1))?.startedAt).toBe(at(7, 16));
    expect(extension(state, at(7, 16, 1))).not.toBeNull();
  });
});

describe("plans that overlap", () => {
  const early = plan({ id: "early" });
  const late = plan({ id: "late", time: "16:30" });
  const third = plan({ id: "third", time: "17:15" });

  it("run first come, first served, the same in the app and the extension, in any order", () => {
    for (const plans of [[early, late, third], [third, late, early], [late, third, early]]) {
      const state = withPlans(plans);
      for (let m = -10; m < 180; m++) {
        const now = at(7, 16) + m * min;
        const expected = m < 0 ? undefined : m < 60 ? "early" : m < 75 ? undefined : m < 135 ? "third" : undefined;
        expect(extension(state, now)?.id.split("-")[1], `extension, minute ${m}`).toBe(expected);
        expect(app(state, now)?.id.split("-")[1], `app, minute ${m}`).toBe(expected);
      }
    }
  });

  it("agree when the app was open all along", () => {
    let state = withPlans([late, third, early]);
    for (let m = 0; m < 180; m++) {
      const now = at(7, 16) + m * min;
      state = startPlanned(reconcile(state, now), now, false, working);
      expect(extension(state, now)?.id, `minute ${m}`).toBe(state.session?.id);
    }
    expect(state.history.map((r) => r.id.split("-")[1])).toEqual(["early", "third"]);
  });

  it("are pointed out when planning", () => {
    const state = withPlans([early]);
    expect(overlaps(state, late)?.id).toBe("early");
    expect(overlaps(state, { ...late, time: "17:00" })).toBeNull();
    expect(overlaps(withPlans([{ ...early, auto: false }]), late)).toBeNull();
    // Across midnight, and from Saturday into Sunday.
    expect(overlaps(withPlans([plan({ id: "night", days: [6], time: "23:30" })]), plan({ id: "b", days: [0], time: "00:15" }))?.id).toBe("night");
    expect(overlaps(withPlans([plan({ id: "b", days: [0], time: "00:15" })]), plan({ id: "night", days: [6], time: "23:30" }))?.id).toBe("b");
    expect(overlaps(withPlans([plan({ id: "b", days: [1], time: "00:15" })]), plan({ id: "night", days: [6], time: "23:30" }))).toBeNull();
  });
});

describe("a planned start that nobody was there for", () => {
  const state = withPlans([plan()]);
  const sleptUntil = at(7, 16, 40);

  it("doesn't count the time a laptop was asleep as focus", () => {
    const joined = startPlanned(state, at(7, 16, 45), false, () => sleptUntil);
    expect(joined.session).toMatchObject({ startedAt: at(7, 16) });
    const done = reconcile(joined, at(7, 18)).history[0]!;
    expect(done).toMatchObject({ endedAt: at(7, 17), focusMs: 20 * min });
  });

  it("takes breaks between rounds into account", () => {
    const rounds = withPlans([plan()], { minutes: 25, rounds: 2, breakMinutes: 5 });
    const joined = startPlanned(rounds, at(7, 16, 45), false, () => sleptUntil);
    expect(reconcile(joined, at(7, 18)).history[0]!.focusMs).toBe(15 * min);
  });

  it("waits for the blocker to say when it began, and keeps nothing if it's ended at once", () => {
    expect(startPlanned(state, at(7, 16, 45), false, () => null)).toBe(state);
    const joined = startPlanned(state, at(7, 16, 45), false, () => at(7, 16, 45));
    const ended = stopSession(joined, at(7, 16, 45) + 20_000);
    expect(ended).toMatchObject({ session: null, history: [] });
    expect(app(ended, at(7, 16, 46))).toBeNull();
    expect(extension(ended, at(7, 16, 46))).toBeNull();
  });

  it("isn't held up by an old invitation that was never answered", () => {
    const waiting = wait(state, at(5, 9), state.profiles[1]!);
    expect(startPlanned(waiting, at(7, 16, 1), false, null)).toMatchObject({ session: { startedAt: at(7, 16) }, waiting: null });
    // But one that's about to begin comes first.
    expect(app(wait(state, at(7, 16, 3), state.profiles[1]!), at(7, 16, 1))).toBeNull();
  });

  it("gives way to a session that's already running, in both places", () => {
    const own = startSession(state, state.profiles[3]!, { now: at(7, 15, 50), id: "own", watch: false }).state;
    expect(extension(own, at(7, 16, 5))?.id).toBe("own");
    const over = reconcile(own, at(7, 16, 51));
    expect(app(over, at(7, 16, 51))).toBeNull();
    expect(extension(over, at(7, 16, 51))).toBeNull();
    expect(extension(own, at(7, 16, 51))).toBeNull();
  });
});

describe("a holiday", () => {
  it("pauses every plan until the day they're back, in the app and the extension", () => {
    const back = dayStart("2026-01-09")!;
    const state = { ...withPlans([plan()]), pausedUntil: back };
    const asking = { ...withPlans([plan({ auto: false })]), pausedUntil: back };
    for (const [d, on] of [[7, false], [8, false], [9, true], [10, true]] as const) {
      expect(app(state, at(d, 16, 1)) !== null, `app, day ${d}`).toBe(on);
      expect(extension(state, at(d, 16, 1)) !== null, `extension, day ${d}`).toBe(on);
      expect(duePlan(asking, at(d, 16, 1)) !== null, `asked, day ${d}`).toBe(on);
    }
    expect(upcoming(state, at(7, 9))!.at.getTime()).toBe(at(9, 16));
    expect(rules.nextPlanned(rules.readState(JSON.stringify(state)), at(7, 9)).at).toBe(at(9, 16));
    for (const bad of ["", "2026", "x-y-z", "2026-1-9"]) expect(dayStart(bad)).toBeNull();
  });
});

describe("restoring a backup", () => {
  const now = at(7, 16, 10);
  const mine: AppState = { ...initialState(), settings: { ...initialState().settings, goalMinutes: 120, hideTime: true } };
  mine.profiles = mine.profiles.map((p) => (p.id === "study" ? { ...p, name: "Chemistry", minutes: 40, sites: ["chess.com"] } : p));
  mine.plans = [plan({ profileId: "study", answeredAt: at(6, 16) })];

  it("brings back changed profiles and settings on a new device", () => {
    const restored = mergeBackup(initialState(), mine, now);
    expect(restored.profiles).toEqual(mine.profiles);
    expect(restored.settings).toEqual(mine.settings);
  });

  it("doesn't start a session by itself the moment it's restored", () => {
    const restored = mergeBackup(initialState(), mine, now);
    expect(restored.plans).toHaveLength(1);
    expect(app(restored, now + min)).toBeNull();
    expect(app(restored, at(8, 16))).not.toBeNull();
  });

  it("keeps both when a profile was changed in two places, once", () => {
    const here = initialState();
    here.profiles = here.profiles.map((p) => (p.id === "study" ? { ...p, minutes: 50 } : p));
    here.settings = { ...here.settings, goalMinutes: 30 };
    const once = mergeBackup(here, mine, now);
    expect(once.profiles.slice(0, 4)).toEqual(here.profiles);
    expect(once.profiles[4]).toMatchObject({ name: "Chemistry", minutes: 40 });
    expect(once.plans[0]!.profileId).toBe(once.profiles[4]!.id);
    expect(once.settings.goalMinutes).toBe(30);
    expect(mergeBackup(once, mine, now)).toEqual(once);
  });

  it("reads backups from every format since 4", () => {
    for (const format of [4, 5, 6, dataFormat]) {
      const raw = JSON.parse(JSON.stringify({ ...mine, format, history: [{ id: "r", startedAt: 1000, endedAt: 1000 + 30 * min, focusMs: 30 * min, outcome: "completed" }] }));
      if (format < 6) delete raw.history[0].stayed;
      if (format < 5) for (const p of raw.plans) delete p.auto;
      const restored = mergeBackup(initialState(), parseState(JSON.stringify(raw))!, now);
      expect(restored.profiles[1]).toMatchObject({ name: "Chemistry" });
      expect(restored.history[0]).toMatchObject({ focusMs: 30 * min, stayed: 0 });
      expect(restored.plans[0]!.auto).toBe(format >= 5);
    }
  });
});

describe("links made to mislead", () => {
  const name = (text: string) => readProfileLink(`#profile=${new URLSearchParams({ name: text, min: "25" })}`)?.name ?? null;
  it("can't have a name that looks empty", () => {
    for (const blank of ["\u200b", "\u200d\u200c", "\u3164", "\u2800\u2800", "\u2060\ufeff", "\u00ad", "\u{e0041}"]) expect(name(blank), escape(blank)).toBeNull();
  });
  it("can't hide or reorder text, and keep real names whole", () => {
    expect(name("Fo\u200bcus\u061c\u202e")).toBe("Focus");
    expect(name("\u{1f469}\u200d\u{1f393} Études")).toBe("\u{1f469}\u200d\u{1f393} Études");
    expect(name("x".repeat(39) + "\u{1f600}")).toBe("x".repeat(39));
  });
  it("survive being saved and read back unchanged", () => {
    const shared = readProfileLink(`#profile=${new URLSearchParams({ name: "\u{1f600}".repeat(30), message: "é".repeat(300), min: "25", sites: "xn--80ak6aa92e.com,аррӏе.com" })}`)!;
    const state = addShared(initialState(), shared, "new");
    expect(parseState(JSON.stringify(state))).toEqual(state);
    expect(shared.sites).toEqual(["xn--80ak6aa92e.com"]);
  });
});
