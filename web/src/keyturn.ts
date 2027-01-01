import { signal } from "@preact/signals";
import { keyHashes } from "./core/keys";
import { stopWithKey } from "./core/session";
import { app, begin, profile, say, update } from "./store";
import { t } from "./core/words";

/** A key that was opened as a link but isn't saved on this device yet. */
export const newKey = signal<{ raw: string } | null>(null);

let startedByKeyAt = 0;

export type Turn = "ended" | "started" | "unknown" | "ignored";

/** What a key does: ends the running session, or starts the selected profile. */
export async function turnKey(raw: string): Promise<Turn> {
  const hashes = await keyHashes(raw);
  const known = app.value.keys.find((k) => hashes.includes(k.hash));
  if (app.value.session) {
    if (!known) return "unknown";
    // One tap can arrive twice. Don't let the echo end the session it just started.
    if (Date.now() - startedByKeyAt < 5000) return "ignored";
    update((state, now) => stopWithKey(state, known.hash, now));
    return "ended";
  }
  if (!known) return "unknown";
  startedByKeyAt = Date.now();
  begin(profile.value);
  return "started";
}

/** "Cereal box (Kitchen) or Paper key" */
export const keyNames = () =>
  app.value.keys.map((k) => (k.place ? `${k.name} (${k.place})` : k.name)).join(` ${t`or`} `) || t`a key you add beforehand`;

/** Handles a key opened as a link, then takes the code out of the address bar and history. */
export async function handleKeyLink() {
  if (!/^#key=/i.test(location.hash)) return;
  const raw = location.hash;
  history.replaceState(null, "", location.pathname + location.search);
  const running = app.value.session !== null;
  const turn = await turnKey(raw);
  if (turn === "ended") say(t`Unlocked with your key.`, "good");
  if (turn === "started") say(t`Session started. Use the same key to end it.`, "good");
  if (turn === "unknown" && running) say(t`That's not one of your keys. This session opens with ${keyNames()}.`, "bad");
  if (turn === "unknown" && !running) newKey.value = { raw };
}
