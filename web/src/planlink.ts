import { signal } from "@preact/signals";
import type { Profile } from "./core/types";
import { app, say } from "./store";
import { t } from "./core/words";

/** The profile a calendar link asked to start. */
export const linked = signal<Profile | null>(null);

/** Handles `#start=<profile>`, the link inside calendar reminders. It asks first, so a link alone never starts anything. */
export function handleStartLink() {
  const match = /^#start=(.+)$/.exec(location.hash);
  if (!match) return;
  history.replaceState(null, "", location.pathname + location.search);
  if (app.value.session) return;
  let id = "";
  try {
    id = decodeURIComponent(match[1]!);
  } catch {
    // A damaged link is the same as an unknown profile.
  }
  linked.value = app.value.profiles.find((p) => p.id === id) ?? null;
  if (!linked.value) say(t`That reminder's profile isn't in this browser. Pick one here, or open the app where you made it.`);
}
