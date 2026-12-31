import { signal } from "@preact/signals";
import { hashKey } from "./core/keys";
import { stopWithKey } from "./core/session";
import { app, begin, profile, say, update } from "./store";

/** A key that was opened as a link but isn't saved on this device yet. */
export const newKey = signal<{ hash: string } | null>(null);

let startedByKeyAt = 0;

export type Turn = "ended" | "started" | "unknown" | "ignored";

/** What a key does: ends the running session, or starts the selected profile. */
export async function turnKey(raw: string): Promise<Turn> {
  const hash = await hashKey(raw);
  const known = app.value.keys.some((k) => k.hash === hash);
  if (app.value.session) {
    if (!known) {
      say("That key doesn't fit. Use one you added before this session.", "bad");
      return "unknown";
    }
    // One tap can arrive twice. Don't let the echo end the session it just started.
    if (Date.now() - startedByKeyAt < 5000) return "ignored";
    update((state, now) => stopWithKey(state, hash, now));
    return "ended";
  }
  if (!known) return "unknown";
  startedByKeyAt = Date.now();
  begin(profile.value);
  return "started";
}

/** Handles a key opened as a link, then takes the code out of the address bar and history. */
export async function handleKeyLink() {
  if (!/^#key=/i.test(location.hash)) return;
  const raw = location.hash;
  history.replaceState(null, "", location.pathname + location.search);
  const running = app.value.session !== null;
  const turn = await turnKey(raw);
  if (turn === "ended") say("Unlocked with your key.", "good");
  if (turn === "unknown" && !running) newKey.value = { hash: await hashKey(raw) };
}
