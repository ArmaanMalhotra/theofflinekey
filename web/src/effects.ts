import { effect } from "@preact/signals";
import { clock } from "./core/format";
import { autoLateMs, duePlan } from "./core/plans";
import { elapsedMs, leave, remainingMs, roundNumber } from "./core/session";
import { chime, playSound } from "./platform/sound";
import { blockerStarts, blockerVersion, exitFullscreen, keepAwake, notify } from "./platform/device";
import { app, now, saveStart, session, tick, update } from "./store";
import { reloading } from "./sw-client";
import { t } from "./core/words";

/** Everything that happens around a session but isn't part of its state. */
export function runEffects() {
  let previous = session.value;
  effect(() => {
    const current = session.value;
    const { settings } = app.value;
    const ended = previous !== null && current === null;
    const startedItself = previous === null && current && /^(together|plan)-/.test(current.id) && Date.now() - current.startedAt < autoLateMs;
    const breakOver = previous?.currentBreak && current && !current.currentBreak;
    if (ended) {
      const record = app.value.history.at(-1);
      exitFullscreen();
      if (record?.id === previous!.id && (record.outcome === "completed" || record.outcome === "limit")) {
        if (settings.chime) chime();
        if (settings.notify) void notify(t`Session finished`, t`${record.profileName} is done. Nice work.`);
      }
    }
    if (startedItself) {
      if (settings.chime) chime();
      if (settings.notify) void notify(t`${current.profileName} has started`, t`It started by itself, as planned.`);
    }
    if (breakOver) {
      if (settings.chime) chime();
      if (settings.notify) void notify(t`Break's over`, current.rounds > 1 ? t`${current.profileName}, round ${roundNumber(current)} of ${current.rounds}.` : t`Back to ${current.profileName}.`);
    }
    if (current && current.rounds > 1 && current.currentBreak && !previous?.currentBreak) {
      if (settings.chime) chime();
      if (settings.notify) void notify(t`Round ${roundNumber(current)} done`, t`Take your break.`);
    }
    previous = current;
    keepAwake(app.value.waiting !== null || (current !== null && !current.currentBreak));
    playSound(current && !current.currentBreak ? settings.sound : "off");
  });

  let asked = "";
  effect(() => {
    const due = duePlan(app.value, now.value, blockerStarts.value);
    const id = due ? due.plan.id + due.at : "";
    if (due && id !== asked) {
      const { settings } = app.peek();
      if (settings.chime) chime();
      if (settings.notify) void notify(t`Time for ${due.profile.name}`, t`Open The Offline Key to start.`);
    }
    asked = id;
  });

  effect(() => {
    const current = session.value;
    if (!current) return void (document.title = t`The Offline Key`);
    const left = remainingMs(current, now.value);
    const time = clock(left ?? elapsedMs(current, now.value), left === null ? "down" : "up");
    document.title = `${current.currentBreak ? t`Break` : time} · ${current.profileName}`;
  });

  effect(() => { if (blockerVersion.value !== null) saveStart(); });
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
    if (!reloading && session.value && session.value.lock !== "easy") event.preventDefault();
  });
}
