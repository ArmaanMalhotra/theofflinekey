import { effect } from "@preact/signals";
import { clock } from "./core/format";
import { elapsedMs, leave, remainingMs } from "./core/session";
import { chime, playSound } from "./platform/sound";
import { exitFullscreen, keepAwake, notify } from "./platform/device";
import { app, now, session, tick, update } from "./store";

/** Everything that happens around a session but isn't part of its state. */
export function runEffects() {
  let previous = session.value;
  effect(() => {
    const current = session.value;
    const { settings } = app.value;
    const ended = previous !== null && current === null;
    const breakOver = previous?.currentBreak && current && !current.currentBreak;
    if (ended) {
      const record = app.value.history.at(-1);
      exitFullscreen();
      if (record?.id === previous!.id && (record.outcome === "completed" || record.outcome === "limit")) {
        if (settings.chime) chime();
        if (settings.notify) void notify("Session finished", `${record.profileName} is done. Nice work.`);
      }
    }
    if (breakOver) {
      if (settings.chime) chime();
      if (settings.notify) void notify("Break's over", `Back to ${current.profileName}.`);
    }
    previous = current;
    keepAwake(current !== null && !current.currentBreak);
    playSound(current && !current.currentBreak ? settings.sound : "off");
  });

  effect(() => {
    const current = session.value;
    if (!current) return void (document.title = "The Offline Key");
    const left = remainingMs(current, now.value);
    const time = clock(left ?? elapsedMs(current, now.value), left === null ? "down" : "up");
    document.title = `${current.currentBreak ? "Break" : time} · ${current.profileName}`;
  });

  setInterval(tick, 500);
  tick();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      if (session.value) update(leave);
    } else tick();
  });
  window.addEventListener("pagehide", () => { if (session.value) update(leave); });
  // A speed bump before closing the tab on a locked session.
  window.addEventListener("beforeunload", (event) => {
    if (session.value && session.value.lock !== "easy") event.preventDefault();
  });
}
