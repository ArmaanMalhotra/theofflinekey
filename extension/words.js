// The extension's pages in the app's language. Works like web/src/core/words.ts: the English is the key,
// and web/tests/words.test.ts fails if a translation is missing. docs/TRANSLATING.md explains how to change one.
import es from "./words/es.js";
import pt from "./words/pt.js";

const lists = { en: {}, es, pt };
let language = "en";
let region;

/** Follows the app if it has been open since the extension was added, or else the browser. */
export function useLanguage(chosen, browser = ["en"]) {
  const base = (tag) => String(tag).toLowerCase().split("-")[0];
  language = [chosen, ...browser].map(base).find((l) => Object.hasOwn(lists, l)) ?? "en";
  region = base(browser[0]) === language ? undefined : browser.find((tag) => base(tag) === language) ?? { en: "en", es: "es", pt: "pt-BR" }[language];
}

/** For dates and times. */
export const locale = () => region;

export const translate = (key) => lists[language][key] ?? key;
export const t = (parts, ...values) =>
  translate(parts.reduce((text, part, i) => `${text}{${i - 1}}${part}`)).replace(/\{(\d+)\}/g, (_, i) => String(values[i]));

export const loadLanguage = async () => useLanguage((await chrome.storage.local.get("language")).language, navigator.languages);

/** Puts a page's own text, marked data-t, into the language. Keeps the English beside it for the next change. */
function translatePage() {
  document.documentElement.lang = language === "pt" ? "pt-BR" : language;
  for (const element of document.querySelectorAll("[data-t]")) element.textContent = translate(element.dataset.t ||= element.textContent);
  for (const element of document.querySelectorAll("[data-t-placeholder]")) element.placeholder = translate(element.dataset.tPlaceholder ||= element.placeholder);
}

/** Shows a page in the language now and whenever the app changes it. */
export async function keepTranslated(show) {
  const translated = async () => { await loadLanguage(); translatePage(); show(); };
  chrome.storage.onChanged.addListener(({ language }) => { if (language) void translated(); });
  await translated();
}

// Chrome's own sentences, copied from Chrome 161, so people can match what they read here to what it asks.
// They follow the browser's language, which can differ from the app's.
const and = { en: ", and ", es: " y ", pt: " e " };
const chrome161 = {
  en: { all: "Read and change all your data on all websites", many: "Read and change your data on a number of websites", some: "Read and change your data on ", site: (s) => `all ${s} sites` },
  es: { all: "Leer y cambiar todos tus datos en todos los sitios web", many: "Leer y modificar tus datos en una serie de sitios web", some: "Leer y modificar tus datos en ", site: (s) => `todos los sitios de ${s}` },
  pt: { all: "Ler e mudar seus dados em qualquer site", many: "Ler e alterar seus dados em vários websites", some: "Ler e alterar seus dados em ", site: (s) => `todos os sites de ${s}` },
};

/** The sentence Chrome shows when asked for these websites, or null in a language we haven't checked. */
export function browserWords(browserLanguage, all, sites) {
  const code = browserLanguage === "pt-PT" ? "" : browserLanguage.split("-")[0];
  const words = Object.hasOwn(chrome161, code) ? chrome161[code] : null;
  if (!words) return null;
  if (all) return words.all;
  if (sites.length > 3) return words.many;
  const names = [...sites].sort().map(words.site);
  const last = names.length === 2 ? and[code].replace(",", "") : and[code];
  return words.some + [names.slice(0, -1).join(", "), names.at(-1)].filter(Boolean).join(last);
}
