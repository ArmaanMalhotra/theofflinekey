/**
 * Every sentence in the app is written in English where it's used, inside t`…` or tx`…`.
 * The English is also the key: src/words/<language>.ts holds the translations, and
 * tests/words.test.ts fails if one is missing. docs/TRANSLATING.md explains how to add one.
 */
export type Words = Record<string, string>;

let words: Words = {};
let language = "en";
/** Undefined means the browser's own, which keeps British and American dates apart. */
let region: string | undefined;

export function setWords(next: { language: string; region?: string | undefined; words?: Words }) {
  language = next.language;
  region = next.region;
  words = next.words ?? {};
}

/** The language the app is showing, such as "es". */
export const spoken = () => language;
/** For dates and times: the app's language, with the person's own region if it fits. */
export const locale = () => region;

/** Puts the pieces back together: "{0} of {1}". */
const keyOf = (parts: readonly string[], slot: (i: number) => string) =>
  parts.reduce((text, part, i) => text + (i ? slot(i - 1) : "") + part, "");

/** The translation of a key, or the English. Spaces at either end belong to the place, not the sentence. */
export function translate(key: string): string {
  const inner = key.trim();
  const found = words[inner];
  return found === undefined ? key : key.replace(inner, () => found);
}

/** A sentence in the chosen language. */
export function t(parts: TemplateStringsArray, ...values: (string | number)[]): string {
  return translate(keyOf(parts, (i) => `{${i}}`)).replace(/\{(\d+)\}/g, (_, i: string) => String(values[Number(i)]));
}

export type Piece = string | { slot: number; text?: string };

/** The same for a sentence with links or bold words in it. `inner` gives the words inside value i, if it has any. */
export function pieces(parts: readonly string[], inner: (i: number) => string | null): Piece[] {
  const text = translate(keyOf(parts, (i) => { const words = inner(i); return words === null ? `{${i}}` : `<${i}>${words}</${i}>`; }));
  const out: Piece[] = [];
  let at = 0;
  for (const m of text.matchAll(/\{(\d+)\}|<(\d+)>(.*?)<\/\2>/g)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    out.push(m[1] !== undefined ? { slot: Number(m[1]) } : { slot: Number(m[2]), text: m[3]! });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

let rules: { language: string; rules: Intl.PluralRules } | null = null;

/** "1 session", "3 sessions". A translation gives both forms: "sesión|sesiones". */
export function plural(n: number, word: string): string {
  if (rules?.language !== language) rules = { language, rules: new Intl.PluralRules(language) };
  const [one, many] = (words[word] ?? `${word}|${word}s`).split("|");
  return `${n} ${rules.rules.select(n) === "one" ? one : many}`;
}
