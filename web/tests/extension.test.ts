import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript, no types
import * as rules from "../../extension/rules.js";
import { initialState } from "../src/core/defaults";
import { endBreak, endsAt, reconcile, startBreak, startSession } from "../src/core/session";
import type { AppState, Profile } from "../src/core/types";

const t0 = 1_800_000_000_000;
const min = 60_000;
const page = "ext://blocked.html";
const running = (minutes: number | null = 25, sites = ["youtube.com"], patch: Partial<Profile> = {}): AppState => {
  const state = initialState();
  return startSession(state, { ...state.profiles[0]!, minutes, sites, ...patch }, { now: t0, id: "s", watch: false }).state;
};
const read = (state: AppState) => rules.readSession(JSON.stringify(state));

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
    for (const json of ["", "{", "null", "{}", '{"session":{"startedAt":"x"}}']) expect(rules.readSession(json)).toBeNull();
    expect(rules.networkRules(null, t0, true, page)).toEqual([]);
  });

  it("uses the plain browser block without website access", () => {
    expect(rules.networkRules(read(running()), t0, false, page)[0].action.type).toBe("block");
    expect(rules.networkRules(read(running()), t0, true, page)[0].action.redirect.regexSubstitution).toBe("ext://blocked.html#\\0");
  });

  it("can allow a few sites and block the rest, but never the app", () => {
    const state = running(25, ["youtube.com"], { siteMode: "allow", allowed: ["wikipedia.org", "github.io"] });
    expect(state.session!.sites).toEqual([]);
    const session = read(state);
    expect(rules.isBlockedUrl(session, "https://en.wikipedia.org/wiki/Key", t0)).toBe(false);
    expect(rules.isBlockedUrl(session, "https://news.example/", t0)).toBe(true);
    expect(rules.isBlockedUrl(session, rules.appUrl, t0)).toBe(false);
    const found = rules.networkRules(session, t0, false, page);
    expect(found).toHaveLength(1);
    expect(found[0].condition).toEqual({ excludedRequestDomains: ["wikipedia.org", "github.io", "armaanmalhotra.github.io"], resourceTypes: ["main_frame"] });
    // An empty list still means "nothing but the app".
    expect(rules.isBlocking(read(running(25, [], { siteMode: "allow" })), t0)).toBe(true);
  });

  it("opens a site for five minutes, with a reason, three times", () => {
    let session = read(running(60, ["youtube.com", "x.com"]));
    expect(rules.siteOf(session, "https://m.youtube.com/watch?v=1")).toBe("youtube.com");
    expect(rules.openSite(session, "youtube.com", "  a ", t0)).toBeNull();
    expect(rules.openSite(session, "example.com", "not even blocked", t0)).toBeNull();
    session = rules.openSite(session, "youtube.com", "lecture recording", t0);
    expect(rules.isBlockedUrl(session, "https://m.youtube.com/", t0 + 4 * min)).toBe(false);
    expect(rules.isBlockedUrl(session, "https://x.com/", t0 + 4 * min)).toBe(true);
    expect(rules.networkRules(session, t0, false, page)[0].condition.excludedRequestDomains).toEqual(["youtube.com"]);
    expect(rules.nextChange(session, t0)).toBe(t0 + 5 * min);
    expect(rules.isBlockedUrl(session, "https://m.youtube.com/", t0 + 5 * min)).toBe(true);
    expect(rules.networkRules(session, t0 + 5 * min, false, page)[0].condition.excludedRequestDomains).toBeUndefined();
    // The app sending its state again doesn't hand the chances back.
    session = rules.keepOpened(read(running(60, ["youtube.com", "x.com"])), session);
    session = rules.openSite(session, "x.com", "reply to Sam", t0 + 6 * min);
    session = rules.openSite(session, "x.com", "and again", t0 + 12 * min);
    expect(rules.opensLeft(session)).toBe(0);
    expect(rules.openSite(session, "x.com", "once more", t0 + 20 * min)).toBeNull();
  });

  it("doesn't open anything in a session locked with a key", () => {
    const session = read(running(25, ["x.com"], { lock: "key" }));
    expect(rules.openSite(session, "x.com", "please please", t0)).toBeNull();
  });

  it("ignores what an older version stored", () => {
    expect(rules.usable({ name: "Focus", sites: ["x.com"], endsAt: t0, breakEndsAt: null })).toBeNull();
    expect(rules.usable(read(running()))).not.toBeNull();
    expect(rules.usable(undefined)).toBeNull();
  });
});
