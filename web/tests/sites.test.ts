import { expect, it } from "vitest";
import { parseSites, toDomain } from "../src/core/sites";

it("reads domains however they're pasted", () => {
  for (const text of ["youtube.com", "https://www.YouTube.com/feed?x=1", "*.youtube.com", "user@youtube.com:443", "youtube.com."]) {
    expect(toDomain(text)).toBe("youtube.com");
  }
  expect(toDomain("news.bbc.co.uk")).toBe("news.bbc.co.uk");
  for (const text of ["", "youtube", "com", "a..com", "1.2.3.4", "-bad.com", "x y"]) expect(toDomain(text)).toBeNull();
});

it("splits a list, drops repeats and says what it couldn't read", () => {
  expect(parseSites("youtube.com, www.youtube.com\nreddit.com nope")).toEqual({ sites: ["youtube.com", "reddit.com"], rejected: ["nope"] });
});
