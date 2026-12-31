import { signal } from "@preact/signals";
import { session } from "./store";

export const updateReady = signal(false);
let waiting: ServiceWorker | null = null;

export function registerWorker() {
  if (!("serviceWorker" in navigator) || import.meta.env.DEV) return;
  let refreshing = false;
  const hadWorker = navigator.serviceWorker.controller !== null;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadWorker || refreshing) return;
    refreshing = true;
    location.reload();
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
