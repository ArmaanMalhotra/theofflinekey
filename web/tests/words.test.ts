import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, test } from "vitest";
import { pieces, plural, setWords, t } from "../src/core/words";
import type { Words } from "../src/core/words";
import { messages } from "./messages";

const english = () => setWords({ language: "en" });
afterEach(english);

const places = [
  { name: "app", folder: "src", words: "src/words", atLeast: 400 },
  { name: "extension", folder: "../extension", words: "../extension/words", atLeast: 60 },
];

test.each(places)("every sentence in the $name can be translated", ({ folder, atLeast }) => {
  const { found, problems } = messages(folder);
  expect(found.length).toBeGreaterThan(atLeast);
  expect(problems).toEqual([]);
});

const files = places.flatMap((place) => readdirSync(place.words).map((file) => ({ ...place, file, language: file.slice(0, 2) })));
test("the app and the extension speak the same languages", () => {
  const spoken = (name: string) => files.filter((f) => f.name === name).map((f) => f.language).sort();
  expect(spoken("extension")).toEqual(spoken("app"));
});

describe.each(files)("$name $file", async ({ folder, words: path, file, language }) => {
  const { found } = messages(folder);
  const words: Words = (await import(/* @vite-ignore */ pathToFileURL(resolve(path, file)).href)).default;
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

describe("the extension", async () => {
  // @ts-expect-error plain JavaScript, no types
  const extension = await import("../../extension/words.js");
  afterEach(() => extension.useLanguage("en"));

  test("follows the app, then the browser, then English", () => {
    extension.useLanguage("pt", ["es-MX"]);
    expect(extension.t`Ready`).toBe("Tudo pronto");
    extension.useLanguage(undefined, ["de-DE", "es-MX"]);
    expect([extension.t`Ready`, extension.locale()]).toEqual(["Listo", "es-MX"]);
    extension.useLanguage("constructor", ["ja"]);
    expect(extension.t`Ready`).toBe("Ready");
  });
  test("quotes the question in the browser's language, whatever the app's is", () => {
    const { browserWords } = extension;
    expect(browserWords("en-GB", false, ["b.com", "a.com", "c.com"])).toBe("Read and change your data on all a.com sites, all b.com sites, and all c.com sites");
    expect(browserWords("en", false, ["a.com", "b.com"])).toBe("Read and change your data on all a.com sites and all b.com sites");
    expect(browserWords("es-419", false, ["a.com"])).toBe("Leer y modificar tus datos en todos los sitios de a.com");
    expect(browserWords("pt-BR", false, ["a", "b", "c", "d"])).toBe("Ler e alterar seus dados em vários websites");
    expect(browserWords("de", true, [])).toBeNull();
  });
});
