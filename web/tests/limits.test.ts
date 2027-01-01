import { describe, expect, it } from "vitest";
// @ts-expect-error plain JavaScript, no types
import * as l from "../../extension/limits.js";
import { toDomain } from "../src/core/sites";

const min = 60_000;
const noon = new Date(2026, 0, 7, 12).getTime();
const page = "ext://blocked.html";
const youtube = { site: "youtube.com", minutes: 30, opens: 3 };
const used = (ms: number, opens: number, site = "youtube.com") => ({ day: "2026-01-07", sites: { [site]: { ms, opens } } });

describe("daily limits", () => {
  it("read only what makes sense", () => {
    expect(l.readLimit({ site: "https://www.YouTube.com/feed", minutes: "30", opens: "" })).toEqual({ site: "youtube.com", minutes: 30, opens: null });
    for (const bad of [null, {}, { site: "youtube.com" }, { site: "youtube", minutes: 5 }, { site: "x.com", minutes: 0 }, { site: "x.com", minutes: 1.5 }, { site: "x.com", minutes: -3, opens: "abc" }]) {
      expect(l.readLimit(bad)).toBeNull();
    }
    expect(l.readLimits("nonsense")).toEqual([]);
    for (const text of ["youtube.com", "https://www.YouTube.com/feed", "user@x.com:80/a", "*.reddit.com", "localhost", "a b", "", "-x.com"]) expect(l.toDomain(text), text).toBe(toDomain(text));
  });

  it("are reached by time or by opens, and start again at midnight", () => {
    expect(l.reached(youtube, used(29 * min, 2))).toBeNull();
    expect(l.reached(youtube, used(30 * min, 1))).toBe("time");
    expect(l.reached(youtube, used(0, 3))).toBe("opens");
    expect(l.reached({ ...youtube, opens: null }, used(0, 99))).toBeNull();
    const night = new Date(2026, 0, 7, 23, 59).getTime();
    expect(l.usageToday(used(30 * min, 3), night)).toEqual(used(30 * min, 3));
    expect(l.usageToday(used(30 * min, 3), night + min)).toEqual({ day: "2026-01-08", sites: {} });
    expect(l.nextMidnight(noon)).toBe(new Date(2026, 0, 8).getTime());
  });

  it("add up time, but not the hours a laptop was asleep", () => {
    let usage = l.addTime(l.usageToday(null, noon), "x.com", 20_000);
    usage = l.addTime(usage, "x.com", 30_000);
    usage = l.addTime(usage, "x.com", 8 * 60 * min);
    usage = l.addTime(usage, "x.com", -5000);
    usage = l.addOpen(usage, "x.com");
    expect(l.usedOn(usage, "x.com")).toEqual({ ms: 80_000, opens: 1 });
  });

  it("match a website and its subdomains, the most exact limit first, and never the app", () => {
    const music = { site: "music.youtube.com", minutes: 90, opens: null };
    expect(l.limitFor([youtube, music], "https://m.youtube.com/watch")).toBe(youtube);
    expect(l.limitFor([youtube, music], "https://music.youtube.com/")).toBe(music);
    for (const url of ["https://notyoutube.com/", "chrome://settings", undefined, "nonsense"]) expect(l.limitFor([youtube], url)).toBeNull();
    expect(l.limitFor([{ site: "github.io", minutes: 1, opens: null }], "https://armaanmalhotra.github.io/theofflinekey/")).toBeNull();
    const [rule] = l.limitRules([youtube, music], used(31 * min, 0), {}, page);
    expect(rule.condition.excludedRequestDomains).toEqual(["armaanmalhotra.github.io", "music.youtube.com"]);
  });

  it("let a tab stay on a site opened for the last time, but not once the minutes are gone", () => {
    const tabs = { 7: "youtube.com", 8: "x.com" };
    expect(l.limitRules([youtube], used(0, 2), tabs, page)).toEqual([]);
    expect(l.limitRules([youtube], used(0, 3), tabs, page)[0].condition.excludedTabIds).toEqual([7]);
    expect(l.limitRules([youtube], used(30 * min, 3), tabs, page)[0].condition.excludedTabIds).toBeUndefined();
  });

  it("say what was used", () => {
    expect(l.usedText(youtube, used(12.9 * min, 2))).toBe("12 of 30 min, opened 2 of 3 times");
    expect(l.limitText(youtube, "time")).toBe("You've had your 30 minutes on youtube.com today.");
    expect(l.limitText({ ...youtube, opens: 1 }, "opens")).toBe("You've opened youtube.com once today, which is your limit.");
  });
});
