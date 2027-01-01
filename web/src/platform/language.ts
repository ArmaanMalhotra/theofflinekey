import { setWords } from "../core/words";
import type { Words } from "../core/words";

/** Each in its own words, so people can find theirs. */
export const languages = { en: "English", es: "Español", pt: "Português (Brasil)" };
type Language = keyof typeof languages;

const files: Record<Exclude<Language, "en">, () => Promise<{ default: Words }>> = {
  es: () => import("../words/es"),
  pt: () => import("../words/pt"),
};
const tags: Record<Language, string> = { en: "en", es: "es", pt: "pt-BR" };

// Kept apart from the saved data: a phone and a computer can differ, and a backup shouldn't change it.
const key = "offlinekey.language";
const base = (tag: string) => tag.toLowerCase().split("-")[0]!;
const supported = (code: string): code is Language => Object.hasOwn(languages, code);

/** What was picked in Settings, or "" for the browser's own. */
export function chosenLanguage(): Language | "" {
  try {
    const saved = localStorage.getItem(key) ?? "";
    return supported(saved) ? saved : "";
  } catch { return ""; }
}

/** Saves the choice and starts the page again in it. */
export function chooseLanguage(code: string) {
  try {
    if (supported(code)) localStorage.setItem(key, code);
    else localStorage.removeItem(key);
  } catch { return; }
  location.reload();
}

export async function loadLanguage() {
  let language = chosenLanguage() || navigator.languages.map(base).find(supported) || "en";
  let words: Words | undefined;
  if (language !== "en") {
    try { words = (await files[language]()).default; } catch { language = "en"; }
  }
  // Dates follow the person's own region where it goes with the language.
  const region = base(navigator.language) === language ? undefined : navigator.languages.find((tag) => base(tag) === language) ?? tags[language];
  setWords({ language, region, words });
  document.documentElement.lang = tags[language];
  // The website blocker uses the same language, and passes it on when told something changed.
  document.documentElement.dataset.offlineKeyLanguage = language;
  window.dispatchEvent(new Event("offlinekey:change"));
}
