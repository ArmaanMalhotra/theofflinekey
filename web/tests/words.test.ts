import { readdirSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { pieces, plural, setWords, t } from "../src/core/words";
import type { Words } from "../src/core/words";
import { messages } from "./messages";

const { found, problems } = messages();
const english = () => setWords({ language: "en" });
afterEach(english);

test("every sentence on screen can be translated", () => {
  expect(found.length).toBeGreaterThan(400);
  expect(problems).toEqual([]);
});

describe.each(readdirSync("src/words").map((f) => f.replace(".ts", "")))("%s", async (language) => {
  const words: Words = (await import(`../src/words/${language}.ts`)).default;
  const slots = (text: string) => (text.match(/\{\d+\}|<\/?\d+>/g) ?? []).sort();
  const counted = (key: string) => words[key]!.includes("|");

  test("has every sentence and nothing left over", () => {
    expect(found.filter((key) => !words[key]?.trim()), "missing").toEqual([]);
    expect(Object.keys(words).filter((key) => !found.includes(key)), "no longer used").toEqual([]);
  });
  test("keeps each number, name and link", () => {
    expect(Object.keys(words).filter((key) => slots(key).join() !== slots(words[key]!).join())).toEqual([]);
  });
  test("gives one and many for every counted word", () => {
    setWords({ language, words });
    for (const key of Object.keys(words).filter(counted)) {
      const [one, many] = words[key]!.split("|");
      expect([plural(1, key), plural(3, key)]).toEqual([`1 ${one}`, `3 ${many}`]);
    }
  });
});

describe("putting a sentence together", () => {
  const words = { "{0} of {1}": "{1} / {0}", "Tap <0>Share</0>, then {1}.": "{1}: <0>Teilen</0>", "on “{0}”": "« {0} »" };

  test("English needs no list", () => {
    expect(t`Start ${"Focus"}`).toBe("Start Focus");
    expect(plural(1, "day")).toBe("1 day");
    expect(plural(0, "day")).toBe("0 days");
  });
  test("a translation can change the order and keeps the spaces outside", () => {
    setWords({ language: "es", words });
    expect(t`${1} of ${2}`).toBe("2 / 1");
    expect(t` on “${"a"}”`).toBe(" « a »");
    expect(t`Not in the list ${3}`).toBe("Not in the list 3");
  });
  test("names that look like placeholders stay as typed", () => {
    setWords({ language: "es", words });
    expect(t`${"{1}"} of ${"$& {0}"}`).toBe("$& {0} / {1}");
  });
  test("links keep their place in the sentence", () => {
    setWords({ language: "es", words });
    expect(pieces(["Tap ", ", then ", "."], (i) => (i ? null : "Share"))).toEqual([{ slot: 1 }, ": ", { slot: 0, text: "Teilen" }]);
  });
});
