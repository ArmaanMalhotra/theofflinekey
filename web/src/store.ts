import { computed, signal } from "@preact/signals";
import { comeBack, reconcile, startSession } from "./core/session";
import { load, save, storageKey } from "./core/storage";
import type { AppState, Profile } from "./core/types";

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
export const app = signal<AppState>(load(storage));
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

/** Reads the latest saved state first, so two open tabs never overwrite each other. */
export function update(change: (state: AppState, now: number) => AppState) {
  const t = Date.now();
  now.value = t;
  const before = saveFailed.value ? app.value : load(storage);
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
  const current = app.value;
  if (!current.session) return;
  const visible = document.visibilityState === "visible";
  if (reconcile(current, t) !== current || (visible && current.session.hiddenSince !== null)) {
    update((state, at) => (visible ? comeBack(state, at) : state));
  }
}

window.addEventListener("storage", (event) => {
  if (event.key === storageKey || event.key === null) app.value = load(storage);
});

export const isTouch = () => matchMedia("(pointer: coarse)").matches;

/** Starts a session. Returns false if this profile needs a key or a timer first. */
export function begin(chosen: Profile, options: { minutes?: number | null; intention?: string } = {}): boolean {
  let ok = true;
  update((state, at) => {
    const { watch } = state.settings;
    const result = startSession(state, chosen, {
      now: at,
      id: crypto.randomUUID?.() ?? String(at) + Math.random(),
      watch: watch === "on" || (watch === "auto" && isTouch()),
      ...options,
    });
    ok = result.error !== "needs-key-or-timer";
    return result.state;
  });
  return ok;
}
