import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript, no types
import * as rules from "../../extension/rules.js";
import { initialState } from "../src/core/defaults";
import { endBreak, endsAt, startBreak, startSession } from "../src/core/session";
import type { AppState } from "../src/core/types";

const t0 = 1_800_000_000_000;
const min = 60_000;
const running = (minutes: number | null = 25, sites = ["youtube.com"]): AppState => {
  const state = initialState();
  return startSession(state, { ...state.profiles[0]!, minutes, sites }, { now: t0, id: "s", watch: false }).state;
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
    expect(rules.networkRules(null, t0, true)).toEqual([]);
  });

  it("uses the plain browser block without website access", () => {
    expect(rules.networkRules(read(running()), t0, false)[0].action.type).toBe("block");
    expect(rules.networkRules(read(running()), t0, true)[0].action.type).toBe("redirect");
  });
});
