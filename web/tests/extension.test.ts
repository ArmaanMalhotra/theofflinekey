import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript, no types
import * as rules from "../../extension/rules.js";
import { initialState } from "../src/core/defaults";
import { startPlanned } from "../src/core/plans";
import { endBreak, endsAt, reconcile, startBreak, startSession, stopSession } from "../src/core/session";
import type { AppState, Plan, Profile } from "../src/core/types";

const t0 = 1_800_000_000_000;
const min = 60_000;
const page = "ext://blocked.html";
const everywhere = rules.siteAccess(["*://*/*"]);
const nowhere = rules.siteAccess([]);
const running = (minutes: number | null = 25, sites = ["youtube.com"], patch: Partial<Profile> = {}): AppState => {
  const state = initialState();
  return startSession(state, { ...state.profiles[0]!, minutes, sites, ...patch }, { now: t0, id: "s", watch: false }).state;
};
const stored = (state: AppState) => rules.readState(JSON.stringify(state));
const read = (state: AppState) => rules.current(stored(state), t0);

describe("extension rules", () => {
  it("agrees with the app about when a session ends", () => {
    let state = startBreak(running(), t0 + 5 * min);
    expect(read(state).endsAt).toBe(t0 + 30 * min);
    state = endBreak(state, t0 + 7 * min);
    expect(read(state).endsAt).toBe(endsAt(state.session!, t0 + 8 * min));
    expect(read(running(null)).endsAt).toBe(t0 + 12 * 60 * min);
  });

  it("blocks during focus, not during a break or afterwards", () => {
    const session = read(startBreak(running(), t0 + 5 * min));
    expect(rules.isBlocking(session, t0 + 6 * min)).toBe(false);
    expect(rules.nextChange(session, t0 + 6 * min)).toBe(t0 + 10 * min);
    expect(rules.isBlocking(session, t0 + 10 * min)).toBe(true);
    expect(rules.nextChange(session, t0 + 10 * min)).toBe(t0 + 30 * min);
    expect(rules.isBlocking(session, t0 + 30 * min)).toBe(false);
    expect(rules.nextChange(session, t0 + 30 * min)).toBeNull();
  });

  it("follows rounds without hearing from the app again", () => {
    const start = initialState();
    const state = startSession(start, { ...start.profiles[0]!, minutes: 25, rounds: 3, breakMinutes: 5, sites: ["x.com"] }, { now: t0, id: "s", watch: false }).state;
    // Whatever the app knew when its tab was closed, the plan is the same as the app's own.
    for (const known of [0, 26, 31, 57]) {
      const session = read(reconcile(state, t0 + known * min));
      for (let m = 0.5; m < 100; m++) {
        const live = reconcile(state, t0 + m * min).session;
        expect(rules.isBlocking(session, t0 + m * min), `minute ${m}, known at ${known}`).toBe(live !== null && live.currentBreak === null);
      }
      expect(rules.breakEndsAt(session, t0 + 27 * min)).toBe(t0 + 30 * min);
      expect(rules.nextChange(session, t0 + 27 * min)).toBe(t0 + 30 * min);
    }
    const early = read(endBreak(reconcile(state, t0 + 26 * min), t0 + 27 * min));
    expect(early.endsAt).toBe(t0 + 82 * min);
  });

  it("matches subdomains but not lookalikes", () => {
    const session = read(running());
    expect(rules.isBlockedUrl(session, "https://m.youtube.com/watch", t0)).toBe(true);
    expect(rules.isBlockedUrl(session, "https://notyoutube.com/", t0)).toBe(false);
    expect(rules.isBlockedUrl(session, "chrome://settings", t0)).toBe(false);
  });

  it("never blocks the app itself", () => {
    expect(read(running(25, ["github.io", "armaanmalhotra.github.io", "x.com"])).sites).toEqual(["x.com"]);
  });

  it("treats missing or damaged data as no session", () => {
    for (const json of ["", "{", "null", "{}", '{"session":{"startedAt":"x"}}']) expect(rules.readState(json)).toEqual({ session: null, lists: { sites: [], allowOnly: [] }, plans: [], ends: [], pausedUntil: 0 });
    expect(rules.readState(null)).toMatchObject({ session: null });
    for (const plan of [null, 7, {}, { id: "p", profileId: "focus", auto: true, days: [9], time: "16:00" }, { id: "p", profileId: "focus", auto: true, days: [1], time: {} }]) {
      expect(stored({ ...initialState(), plans: [plan as Plan] }).plans).toEqual([]);
    }
    expect(rules.networkRules(null, t0, everywhere, page)).toEqual([]);
  });

  it("asks for access only to websites on someone's lists", () => {
    const start = initialState();
    const profiles = start.profiles.map((p, i) => (i === 0 ? { ...p, sites: ["x.com", "github.io"] } : i === 1 ? { ...p, sites: ["x.com", "chess.com"] } : i === 2 ? { ...p, name: "Exam", siteMode: "allow" as const, allowed: ["wikipedia.org"] } : { ...p, sites: [] }));
    expect(stored({ ...start, profiles }).lists).toEqual({ sites: ["x.com", "chess.com"], allowOnly: ["Exam"] });
  });

  it("shows its own page where it has access, and the plain browser block elsewhere", () => {
    const session = read(running(25, ["youtube.com", "x.com"]));
    expect(rules.networkRules(session, t0, nowhere, page)).toHaveLength(1);
    const [block, ours] = rules.networkRules(session, t0, rules.siteAccess(["*://*.youtube.com/*", rules.appUrl + "*"]), page);
    expect(block).toMatchObject({ action: { type: "block" }, condition: { requestDomains: ["youtube.com", "x.com"], resourceTypes: ["main_frame", "sub_frame"] } });
    expect(ours).toMatchObject({ priority: 2, action: { redirect: { regexSubstitution: "ext://blocked.html#\\0" } }, condition: { requestDomains: ["youtube.com"] } });
    expect(rules.networkRules(session, t0, everywhere, page)[1].condition.requestDomains).toEqual(["youtube.com", "x.com"]);
    // Everything but a list can't be named site by site.
    const allow = read(running(25, [], { siteMode: "allow", allowed: ["x.com"] }));
    expect(rules.networkRules(allow, t0, rules.siteAccess(["*://*.youtube.com/*"]), page)).toHaveLength(1);
    expect(rules.networkRules(allow, t0, everywhere, page)).toHaveLength(2);
  });

  it("can allow a few sites and block the rest, but never the app", () => {
    const state = running(25, ["youtube.com"], { siteMode: "allow", allowed: ["wikipedia.org", "github.io"] });
    expect(state.session!.sites).toEqual([]);
    const session = read(state);
    expect(rules.isBlockedUrl(session, "https://en.wikipedia.org/wiki/Key", t0)).toBe(false);
    expect(rules.isBlockedUrl(session, "https://news.example/", t0)).toBe(true);
    expect(rules.isBlockedUrl(session, rules.appUrl, t0)).toBe(false);
    const found = rules.networkRules(session, t0, nowhere, page);
    expect(found).toHaveLength(1);
    expect(found[0].condition).toEqual({ excludedRequestDomains: ["wikipedia.org", "github.io", "armaanmalhotra.github.io"], resourceTypes: ["main_frame"] });
    // An empty list still means "nothing but the app".
    expect(rules.isBlocking(read(running(25, [], { siteMode: "allow" })), t0)).toBe(true);
  });

  it("opens a site for five minutes, with a reason, three times", () => {
    const state = stored(running(60, ["youtube.com", "x.com"]));
    let session = rules.current(state, t0);
    const open = (site: string, why: string, now: number) => rules.current({ ...state, opened: rules.openSite(session, site, why, now) }, now);
    expect(rules.siteOf(session, "https://m.youtube.com/watch?v=1")).toBe("youtube.com");
    expect(rules.openSite(session, "youtube.com", "  a ", t0)).toBeNull();
    expect(rules.openSite(session, "example.com", "not even blocked", t0)).toBeNull();
    session = open("youtube.com", "lecture recording", t0);
    expect(rules.isBlockedUrl(session, "https://m.youtube.com/", t0 + 4 * min)).toBe(false);
    expect(rules.isBlockedUrl(session, "https://x.com/", t0 + 4 * min)).toBe(true);
    expect(rules.networkRules(session, t0, nowhere, page)[0].condition.excludedRequestDomains).toEqual(["youtube.com"]);
    expect(rules.nextChange(session, t0)).toBe(t0 + 5 * min);
    expect(rules.isBlockedUrl(session, "https://m.youtube.com/", t0 + 5 * min)).toBe(true);
    expect(rules.networkRules(session, t0 + 5 * min, nowhere, page)[0].condition.excludedRequestDomains).toBeUndefined();
    session = open("x.com", "reply to Sam", t0 + 6 * min);
    session = open("x.com", "and again", t0 + 12 * min);
    expect(rules.opensLeft(session)).toBe(0);
    expect(rules.openSite(session, "x.com", "once more", t0 + 20 * min)).toBeNull();
  });

  it("doesn't open anything in a session locked with a key", () => {
    const session = read(running(25, ["x.com"], { lock: "key" }));
    expect(rules.openSite(session, "x.com", "please please", t0)).toBeNull();
  });

  it("keeps a session that version 1.1 stored, and ignores what's older", () => {
    const old = { ...stored(running()).session, opened: [{ site: "youtube.com", reason: "lecture", until: t0 + 5 * min }] };
    const session = rules.current(rules.usable({ session: old }), t0 + min);
    expect(rules.isBlocking(session, t0 + min)).toBe(true);
    expect(rules.opensLeft(session)).toBe(2);
    expect(rules.usable({ session: { name: "Focus", sites: ["x.com"], endsAt: t0, breakEndsAt: null } })).toEqual(rules.empty);
    expect(rules.usable({})).toEqual(rules.empty);
  });
});

describe("sessions planned to start by themselves", () => {
  const four = new Date(2026, 0, 7, 16).getTime();
  const plan: Plan = { id: "p", profileId: "study", days: [1, 3], time: "16:00", answeredAt: 0, auto: true };
  const planned = (patch: Partial<Profile> = {}, plans = [plan]): AppState => {
    const start = initialState();
    return { ...start, plans, profiles: start.profiles.map((p) => (p.id === "study" ? { ...p, sites: ["x.com"], ...patch } : p)) };
  };

  it("are the same in the app and the extension, minute by minute", () => {
    for (const patch of [{}, { rounds: 1, minutes: 50 }, { rounds: 12, minutes: 300 }]) {
      const state = planned(patch);
      const known = stored(state);
      for (let m = -5; m < 130; m += 0.5) {
        const now = four + m * min;
        const app = startPlanned(state, now, false, () => 0).session;
        const session = rules.current(known, now);
        expect(session?.id, `minute ${m}`).toBe(app?.id);
        expect(rules.isBlocking(session, now), `minute ${m}`).toBe(!!app && !app.currentBreak);
      }
    }
  });

  it("wake the extension at the right moment", () => {
    const known = stored(planned());
    expect(rules.nextPlanned(known, four - 60 * min)).toEqual({ at: four, name: "Study" });
    expect(rules.nextPlanned(known, four).at).toBe(new Date(2026, 0, 12, 16).getTime());
    expect(rules.nextPlanned(stored(planned({}, [{ ...plan, auto: false }])), four)).toBeNull();
    expect(rules.nextPlanned(stored(planned({ minutes: null })), four)).toBeNull();
  });

  it("stay over once they've been ended, and don't follow a session that ran past the start", () => {
    const running = startPlanned(planned({ lock: "easy" }), four + 5 * min, false, () => 0);
    const ended = stopSession(running, four + 10 * min);
    expect(ended.session).toBeNull();
    expect(rules.isBlocking(rules.current(stored(ended), four + 11 * min), four + 11 * min)).toBe(false);
    const own = startSession(planned(), initialState().profiles[0]!, { now: four - 10 * min, id: "own", watch: false }).state;
    expect(rules.current(stored(own), four + min).id).toBe("own");
    expect(rules.isBlocking(rules.current(stored(own), four + 20 * min), four + 20 * min)).toBe(false);
  });

  it("keep count of opened sites when the app takes over", () => {
    const known = stored(planned());
    const session = rules.current(known, four + min);
    const opened = rules.openSite(session, "x.com", "one message", four + min);
    const joined = startPlanned(planned(), four + 2 * min, false, () => 0);
    expect(rules.opensLeft(rules.current({ ...stored(joined), opened }, four + 2 * min))).toBe(2);
  });
});

describe("the time left on the reminder page", () => {
  const session = (patch = {}) => rules.readSession({ id: "a", profileName: "Study", startedAt: 0, minutes: 25, rounds: 2, breakAllowanceMs: 5 * 60_000, breaks: [], currentBreak: null, sites: ["x.com"], ...patch });
  it("counts to the next break, which is when sites open", () => {
    expect(rules.focusEndsAt(session(), 60_000)).toBe(25 * 60_000);
    expect(rules.focusEndsAt(session(), 31 * 60_000)).toBe(55 * 60_000);
  });
  it("has nothing to count on a break, without a timer or without a session", () => {
    expect(rules.focusEndsAt(session(), 26 * 60_000)).toBeNull();
    expect(rules.focusEndsAt(session({ minutes: null, rounds: 1 }), 60_000)).toBeNull();
    expect(rules.focusEndsAt(null, 0)).toBeNull();
  });
});
