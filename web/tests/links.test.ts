import { describe, expect, it } from "vitest";
import { initialState } from "../src/core/defaults";
import { addShared, fitsInLink, profileLink, readProfileLink, readTogetherLink, togetherLink } from "../src/core/links";
import { startSession } from "../src/core/session";
import { guestProfile, standing, startTogether, wait } from "../src/core/together";
import type { Profile } from "../src/core/types";

const app = "https://example.com/app/";
const hash = (link: string) => new URL(link).hash;
const start = initialState();
const study: Profile = { ...start.profiles[1]!, name: "Études & maths #1", message: 'Read "it" = close it', sites: ["youtube.com", "x.com"] };
const now = 1_800_000_000_000;

describe("profile links", () => {
  it("carry everything a profile does, and no id", () => {
    const { id, ...rest } = study;
    expect(profileLink(study, app)).not.toContain(id + "=");
    expect(readProfileLink(hash(profileLink(study, app)))).toEqual(rest);
    const allow = { ...study, minutes: null, rounds: 1, siteMode: "allow" as const, sites: [], allowed: ["wikipedia.org"] };
    const { id: _, ...open } = allow;
    expect(readProfileLink(hash(profileLink(allow, app)))).toEqual(open);
  });

  it("say when a profile has too much for one", () => {
    const many = (n: number, name = "site") => ({ ...study, sites: Array.from({ length: n }, (_, i) => `${name}${i}.com`) });
    expect(fitsInLink(study)).toBe(true);
    expect(fitsInLink(many(100))).toBe(true);
    expect(fitsInLink(many(101))).toBe(false);
    expect(fitsInLink(many(100, "a".repeat(60)))).toBe(false);
  });

  it("never trust what they're given", () => {
    const read = (query: string) => readProfileLink(`#profile=${query}`);
    expect(read("")).toBeNull();
    expect(read("name=%20%20&min=25")).toBeNull();
    for (const min of ["0", "-5", "1e9", "99999", "NaN", "", "25.5"]) expect(read(`name=A&min=${min}`), min).toBeNull();
    expect(readProfileLink(`#profile=name=A&message=${"x".repeat(9000)}`)).toBeNull();
    expect(read("name=<img src=x onerror=alert(1)>&min=25&icon=__proto__&lock=nuclear&rounds=999&break=-1&mode=evil&sites=javascript:alert(1),YOUTUBE.com/feed,youtube.com,,localhost")).toEqual({
      name: "<img src=x onerror=alert(1)>", icon: "people", minutes: 25, rounds: 1, breakMinutes: 0, lock: "easy", message: "", siteMode: "block", sites: ["youtube.com"], allowed: [],
    });
    const tidy = read(`name=${encodeURIComponent("A\u202Eevil\n\u0000B")}${"z".repeat(99)}&min=25`)!;
    expect(tidy.name).toMatch(/^A evil Bz+$/);
    expect(tidy.name).toHaveLength(40);
    expect(read(`name=A&min=5&sites=${Array.from({ length: 300 }, (_, i) => `s${i}.com`).join(",")}`)!.sites).toHaveLength(100);
    expect(() => readProfileLink("#profile=%E0%A4%A&name=A")).not.toThrow();
  });

  it("add beside what's there, and change nothing else", () => {
    const { id: _, ...shared } = { ...start.profiles[0]!, message: "Different", lock: "key" as const };
    const added = addShared(start, shared, "new");
    expect(added.profiles.slice(0, 4)).toEqual(start.profiles);
    expect(added.profiles[4]).toMatchObject({ id: "new", name: "Focus 2", message: "Different", lock: "wait" });
    expect(addShared(added, shared, "newer").profiles[5]!.name).toBe("Focus 3");
    const withKey = { ...start, keys: [{ id: "k", name: "K", kind: "card" as const, place: "", hash: "a".repeat(64), createdAt: 0 }] };
    expect(addShared(withKey, shared, "new").profiles[4]!.lock).toBe("key");
  });
});

describe("starting together", () => {
  const link = togetherLink(study, 25, now + 300_000, app);

  it("invitations carry the time and length, not personal settings", () => {
    const invitation = readTogetherLink(hash(link), now)!;
    expect(invitation).toMatchObject({ at: now + 300_000, profile: { name: study.name, minutes: 25, rounds: 4 } });
    for (const personal of ["youtube", "Read", "lock"]) expect(link).not.toContain(personal);
    expect(readTogetherLink(hash(link), now - 25 * 3_600_000)).toBeNull();
    expect(readTogetherLink("#together=name=A&at=5", now)).toBeNull();
    expect(readTogetherLink("#together=name=A&min=25&at=soon", now)).toBeNull();
  });

  it("starts both people on the agreed second", () => {
    const at = now + 300_000;
    const guest = guestProfile(readTogetherLink(hash(link), now)!, { ...start.profiles[0]!, sites: ["reddit.com"] });
    expect(guest).toMatchObject({ lock: "easy", sites: ["reddit.com"], minutes: 25 });
    const waiting = wait(start, at, guest);
    expect(startTogether(waiting, at - 1, false)).toBe(waiting);
    const started = startTogether(waiting, at + 700, false);
    expect(started).toMatchObject({ waiting: null, selectedProfileId: "focus", session: { startedAt: at, rounds: 4, id: `together-${at}` } });
    expect(started.profiles).toEqual(start.profiles);
    expect(startTogether(waiting, at + 60_000, false)).toBe(waiting);
  });

  it("never touches a running session", () => {
    const running = startSession(wait(start, now + 1000, study), start.profiles[0]!, { now, id: "mine", watch: false }).state;
    expect(startTogether(running, now + 1000, false)).toBe(running);
  });

  it("knows when it's too late", () => {
    expect(standing(now, study, now + 59_000)).toBe("waiting");
    expect(standing(now, study, now + 60_000)).toBe("missed");
    expect(standing(now, study, now + 115 * 60_000)).toBe("over");
  });
});
