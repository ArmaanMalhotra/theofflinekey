import type { Page } from "@playwright/test";

/** Gives the page some past sessions: `days` counts back from the page's own today. */
export async function seed(page: Page, sessions: { days: number; minutes: number }[]) {
  await page.evaluate((list) => {
    const at = (days: number) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - days, 8).getTime(); };
    const history = list.map((s, i) => ({
      id: `seed${i}`, profileId: "focus", profileName: "Focus", icon: "key", intention: "Secret plan", startedAt: at(s.days), endedAt: at(s.days) + s.minutes * 60_000,
      plannedMinutes: s.minutes, focusMs: s.minutes * 60_000, breakMs: 0, distractedMs: 0, timesLeft: 0, outcome: "completed",
    }));
    const saved = JSON.parse(localStorage.getItem("offlinekey.state") ?? '{"profiles":[]}');
    localStorage.setItem("offlinekey.state", JSON.stringify({ ...saved, history }));
  }, sessions);
  await page.reload();
}
