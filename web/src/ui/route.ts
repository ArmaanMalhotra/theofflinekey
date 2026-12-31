import { signal } from "@preact/signals";

export const pages = ["focus", "insights", "keys", "settings", "about", "blocker"] as const;
export type Page = (typeof pages)[number];

const read = (): Page => {
  const name = location.hash.replace(/^#\/?/, "") as Page;
  return pages.includes(name) ? name : "focus";
};
export const page = signal<Page>(read());
window.addEventListener("hashchange", () => {
  page.value = read();
  scrollTo(0, 0);
});
export const go = (name: Page) => (location.hash = `#/${name}`);
