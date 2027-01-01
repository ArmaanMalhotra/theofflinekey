import { computed, signal } from "@preact/signals";
import { comeBack, reconcile, startSession } from "./core/session";
import { startPlanned } from "./core/plans";
import { read, save, storageKey } from "./core/storage";
import { onTimeMs, startTogether } from "./core/together";
import type { AppState, Profile } from "./core/types";
import { blockedSince, blockerStarts } from "./platform/device";

function openStorage(): Storage {
  try {
    localStorage.setItem("offlinekey.probe", "1");
    localStorage.removeItem("offlinekey.probe");
    return localStorage;
  } catch {
    // Storage is blocked (some private windows). The app still works until the tab closes.
    const map = new Map<string, string>();
    return {
      get length() { return map.size; },
      clear: () => map.clear(),
      key: (i) => [...map.keys()][i] ?? null,
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => void map.set(k, v),
      removeItem: (k) => void map.delete(k),
    };
  }
}

const storage = openStorage();
const first = read(storage);
export const app = signal<AppState>(first.state);
/** A newer version has saved data this one doesn't fully understand. From here on this tab only reads. */
export const outdated = signal(first.from === "newer");
/** When an older version last wrote. The fields it dropped have been put back. */
export const olderTabAt = signal(first.from === "repaired" ? Date.now() : 0);

function current(): AppState {
  const saved = read(storage);
  if (saved.from === "newer") outdated.value = true;
  if (saved.from === "repaired") olderTabAt.value = Date.now();
  return saved.state;
}
export const now = signal(Date.now());
export const saveFailed = signal(storage !== globalThis.localStorage);
export const session = computed(() => app.value.session);
export const profile = computed(
  () => app.value.profiles.find((p) => p.id === app.value.selectedProfileId) ?? app.value.profiles[0]!,
);

export interface Toast {
  text: string;
  tone: "good" | "bad" | "plain";
}
export const toast = signal<Toast | null>(null);
let toastTimer = 0;
export function say(text: string, tone: Toast["tone"] = "plain") {
  toast.value = { text, tone };
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (toast.value = null), 5000);
}

/**
 * Reads the latest saved state first, so two open tabs never overwrite each other.
 * Writes nothing if a newer version has been here.
 */
export function update(change: (state: AppState, now: number) => AppState) {
  const t = Date.now();
  now.value = t;
  const before = saveFailed.value ? app.value : current();
  if (outdated.value) return void (app.value = before);
  const next = change(reconcile(before, t), t);
  if (next !== before) {
    try {
      save(storage, next);
      saveFailed.value = storage !== globalThis.localStorage;
    } catch {
      saveFailed.value = true;
    }
  }
  app.value = next;
  // The website blocker extension listens for this.
  if (next !== before) window.dispatchEvent(new Event("offlinekey:change"));
}

export function tick() {
  const t = Date.now();
  now.value = t;
  const { session: running, waiting } = app.value;
  if (outdated.value) return;
  if (waiting && !running && t >= waiting.at && t - waiting.at < onTimeMs) update((state, at) => startTogether(state, at, watching(state)));
  if (!running) {
    const start = (state: AppState, at: number) => startPlanned(state, at, watching(state), blockerStarts.value ? blockedSince : null);
    if (start(app.value, t) !== app.value) update(start);
    return;
  }
  const visible = document.visibilityState === "visible";
  if (reconcile(app.value, t) !== app.value || (visible && running.hiddenSince !== null)) {
    update((state, at) => (visible ? comeBack(state, at) : state));
  }
}

window.addEventListener("storage", (event) => {
  if (event.key === storageKey || event.key === null) app.value = current();
});
// A page brought back by the Back button missed whatever other tabs did meanwhile.
window.addEventListener("pageshow", (event) => {
  if (event.persisted && !saveFailed.value) app.value = current();
});

let repairedAt = 0;
let repairTimer = 0;
/** Saves the repaired state, so everything that reads it sees it whole. Not often, in case the older tab writes straight back. */
export function saveRepair() {
  const wait = repairedAt + 10_000 - Date.now();
  clearTimeout(repairTimer);
  if (wait > 0) return void (repairTimer = window.setTimeout(saveRepair, wait));
  if (outdated.value || read(storage).from !== "repaired") return;
  repairedAt = Date.now();
  update((state) => ({ ...state }));
}

export const isTouch = () => matchMedia("(pointer: coarse)").matches;

const watching = ({ settings: { watch } }: AppState) => watch === "on" || (watch === "auto" && isTouch());

/** On a first visit nothing is saved yet, and then the website blocker can't see which sites are on the lists. */
export function saveStart() {
  if (!saveFailed.value && storage.getItem(storageKey) === null) update((state) => ({ ...state }));
}

/** Starts a session. Returns false if this profile needs a key or a timer first. */
export function begin(chosen: Profile, options: { minutes?: number | null; intention?: string } = {}): boolean {
  let ok = true;
  update((state, at) => {
    const result = startSession(state, chosen, {
      now: at,
      id: crypto.randomUUID?.() ?? String(at) + Math.random(),
      watch: watching(state),
      ...options,
    });
    ok = result.error !== "needs-key-or-timer";
    return result.state;
  });
  return ok;
}
