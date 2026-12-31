import { effect, signal } from "@preact/signals";
import { olderTabAt, outdated, saveRepair, session } from "./store";

export const updateReady = signal(false);
/** An older version is still open somewhere, and couldn't be reloaded from here. */
export const olderTabOpen = signal(false);
/** Set while this page reloads itself, which shouldn't ask "are you sure?". */
export let reloading = false;
let waiting: ServiceWorker | null = null;
const canRun = "serviceWorker" in navigator && !import.meta.env.DEV;

export function reload() {
  if (reloading) return;
  reloading = true;
  location.reload();
}

export function registerWorker() {
  if (!canRun) return;
  // The first worker to take over a new visitor's page is this same version. Any later one is an update.
  let had = navigator.serviceWorker.controller !== null;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (had) reload();
    had = true;
  });
  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data === "who") event.source?.postMessage("current");
  });
  void navigator.serviceWorker.register("sw.js").then((registration) => {
    const found = (worker: ServiceWorker | null) => {
      if (!worker || !navigator.serviceWorker.controller) return;
      waiting = worker;
      updateReady.value = true;
    };
    // Waiting since last time, and nothing is running: switch now, before anyone starts.
    if (registration.waiting && !session.value) registration.waiting.postMessage("update");
    else found(registration.waiting);
    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      worker?.addEventListener("statechange", () => { if (worker.state === "installed") found(worker); });
    });
  }).catch(() => {});
}

export const applyUpdate = () => waiting?.postMessage("update");

/** Gets the newest version, past anything saved for offline use. The person's data isn't touched. */
export async function getLatest() {
  if (canRun) {
    const registration = await navigator.serviceWorker.getRegistration().catch(() => undefined);
    await registration?.unregister().catch(() => {});
  }
  reload();
}

/** Deals with tabs on other versions: this one if it's old, or the others if they are. */
export function watchVersions() {
  const triedKey = "offlinekey.tried-latest";
  effect(() => {
    if (!outdated.value) return;
    // Once by itself. If that didn't help, the page explains and leaves it to the person.
    try {
      if (Date.now() - Number(sessionStorage.getItem(triedKey)) < 60_000) return;
      sessionStorage.setItem(triedKey, String(Date.now()));
    } catch {
      return;
    }
    void getLatest();
  });

  let asked = 0;
  effect(() => {
    const at = olderTabAt.value;
    if (!at) return;
    setTimeout(saveRepair);
    if (asked && at - asked > 5000) olderTabOpen.value = true;
    if (asked) return;
    asked = at;
    if (canRun) void navigator.serviceWorker.ready.then((r) => r.active?.postMessage("reload old tabs"));
  });
}
