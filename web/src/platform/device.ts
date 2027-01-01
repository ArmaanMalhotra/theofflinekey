import { computed, signal } from "@preact/signals";

export const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const isInstalled = () =>
  matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/** The app's own address, used in key links. */
export const appUrl = () => location.origin + location.pathname.replace(/index\.html$/, "");

// Keep the screen on

let lock: WakeLockSentinel | null = null;
let wanted = false;

async function acquire() {
  if (!wanted || lock || document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
  try {
    const sentinel = await navigator.wakeLock.request("screen");
    if (!wanted) return void sentinel.release();
    lock = sentinel;
    sentinel.addEventListener("release", () => (lock = null));
  } catch {
    // Refused, for example on low battery. The session doesn't depend on it.
  }
}

export function keepAwake(on: boolean) {
  wanted = on;
  if (on) void acquire();
  else void lock?.release();
}
document.addEventListener("visibilitychange", () => void acquire());

// Full screen

export const canFullscreen = () => document.fullscreenEnabled === true && !isInstalled();
export async function enterFullscreen() {
  try {
    if (canFullscreen() && !document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: "hide" });
  } catch {
    // Not allowed here. The lock view still fills the page.
  }
}
export function exitFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
}

// Install

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
}
export const installPrompt = signal<InstallPrompt | null>(null);
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt.value = event as InstallPrompt;
});
window.addEventListener("appinstalled", () => (installPrompt.value = null));

// Notifications

export async function allowNotifications(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  return (await Notification.requestPermission()) === "granted";
}

export async function notify(title: string, body: string) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const options = { body, icon: "icons/icon-192.png", tag: "session" };
  try {
    const worker = await navigator.serviceWorker?.getRegistration();
    if (worker) await worker.showNotification(title, options);
    else new Notification(title, options);
  } catch {
    // Some browsers only allow notifications from an installed app.
  }
}

// Website blocker extension

declare const __VERSION__: string;
/** This version of the app and of the extension that comes with it, from extension/manifest.json. */
export const version = __VERSION__;

/** The extension marks the page with its version when it's running. */
export const blockerVersion = signal<string | null>(document.documentElement.dataset.offlineKeyBlocker ?? null);
/** The first version that understands rounds and allowed-only lists. */
const neededBlocker = [1, 1];
const blockerOlderThan = ([needMajor, needMinor]: number[]) => {
  const [major = 0, minor = 0] = blockerVersion.value!.split(".").map(Number);
  return major < needMajor! || (major === needMajor && minor < needMinor!);
};
export const blockerOutdated = computed(() => blockerVersion.value !== null && blockerOlderThan(neededBlocker));
/** It works, but a newer one comes with this version of the app. */
export const blockerBehind = computed(() => blockerVersion.value !== null && blockerOlderThan(version.split(".").map(Number)));
/** Whether it blocks at a planned time with this page closed. Added in 1.2. */
export const blockerStarts = computed(() => blockerVersion.value !== null && !blockerOlderThan([1, 2]));
/** "<session id> <time>": when the extension began blocking for a planned session. */
const began = signal(document.documentElement.dataset.offlineKeySince ?? "");
new MutationObserver(() => {
  blockerVersion.value = document.documentElement.dataset.offlineKeyBlocker ?? null;
  began.value = document.documentElement.dataset.offlineKeySince ?? "";
}).observe(document.documentElement, { attributes: true, attributeFilter: ["data-offline-key-blocker", "data-offline-key-since"] });

let asked = { id: "", at: 0 };
/** Waits a moment for the extension's answer. Version 1.2 never gives one, so then only time from now on counts. */
export function blockedSince(id: string): number | null {
  const [theirs, time] = began.value.split(" ");
  if (theirs === id && Number(time) > 0) return Number(time);
  if (asked.id !== id) asked = { id, at: Date.now() };
  return Date.now() - asked.at >= 3000 ? Date.now() : null;
}

/** Downloads a file, or offers the share sheet inside an installed iPhone app, where downloads don't reliably open. */
export async function saveOrShare(name: string, content: Blob) {
  const file = new File([content], name, { type: content.type });
  if (isIOS && isInstalled() && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => {});
  } else download(name, content);
}

export function download(name: string, content: Blob) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(content);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
