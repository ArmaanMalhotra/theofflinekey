import { signal } from "@preact/signals";
import { useState } from "preact/hooks";
import { duration } from "../core/format";
import { MINUTE } from "../core/session";
import { currentStreak, lastDays } from "../core/stats";
import type { Profile } from "../core/types";
import { blockerVersion, enterFullscreen } from "../platform/device";
import { unlockAudio } from "../platform/sound";
import { app, begin, isTouch, now, profile, update } from "../store";
import { Icon, Mark } from "./icons";
import { ProfileEditor } from "./profile-editor";
import { go } from "./route";
import { KeyScanDialog } from "./key-dialogs";

const lengths = [15, 25, 45, 60, 90, null];
const lockText = {
  easy: "Ends any time",
  wait: "Ends after a wait",
  key: "Ends with my key",
};

/** The length picked for the next session, if it differs from the profile's. */
const override = signal<{ id: string; minutes: number | null } | null>(null);

export function Home() {
  const state = app.value;
  const chosen = profile.value;
  const minutes = override.value?.id === chosen.id ? override.value.minutes : chosen.minutes;
  const [intention, setIntention] = useState("");
  const [editing, setEditing] = useState<Profile | "new" | null>(null);
  const [scanning, setScanning] = useState(false);
  const [needsKey, setNeedsKey] = useState(false);

  const today = lastDays(state.history, 1, now.value)[0]!.ms;
  const goal = state.settings.goalMinutes * MINUTE;
  const streak = currentStreak(state.history, now.value);

  const start = () => {
    unlockAudio();
    const ok = begin(chosen, { minutes, intention });
    setNeedsKey(!ok);
    if (ok && isTouch()) void enterFullscreen();
  };
  const pick = (value: number | null) => {
    override.value = { id: chosen.id, minutes: value };
    setNeedsKey(false);
  };

  return (
    <main class="home">
      <h1 class="visually-hidden">Start a focus session</h1>
      <div class="home-top">
        <span class="brand"><Mark size={30} />The Offline Key</span>
        {streak > 0 && (
          <button class="chip" onClick={() => go("insights")} aria-label={`${streak} day streak. See insights`}>
            <Icon name="streak" size={18} />{streak}
          </button>
        )}
      </div>

      <div class="profiles" role="group" aria-label="Profile">
        {state.profiles.map((p) => (
          <button key={p.id} class={p.id === chosen.id ? "profile on" : "profile"} aria-pressed={p.id === chosen.id}
            onClick={() => { update((s) => ({ ...s, selectedProfileId: p.id })); setNeedsKey(false); }}>
            <Icon name={p.icon} size={22} />{p.name}
          </button>
        ))}
        <button class="profile add" onClick={() => setEditing("new")}><Icon name="plus" size={20} />New</button>
      </div>

      <Dial share={goal ? today / goal : 0}>
        <strong>{minutes ?? "∞"}</strong>
        <span>{minutes === null ? "no timer" : "minutes"}</span>
        <small>{duration(today)} of {duration(goal)} today</small>
      </Dial>

      <div class="lengths" role="group" aria-label="Length">
        {[...new Set([...lengths.slice(0, -1), chosen.minutes, null])].sort((a, b) => (a ?? 1e9) - (b ?? 1e9)).map((m) => (
          <button key={String(m)} class={m === minutes ? "on" : ""} aria-pressed={m === minutes} onClick={() => pick(m)}
            aria-label={m === null ? "No timer" : `${m} minutes`}>{m ?? "∞"}</button>
        ))}
      </div>

      <input class="intention" value={intention} maxLength={140} onInput={(e) => setIntention(e.currentTarget.value)}
        onKeyDown={(e) => { if (e.key === "Enter") start(); }}
        placeholder="What are you working on? (optional)" aria-label="What are you working on? Optional" />

      <button class="button start" onClick={start}>Start {chosen.name}</button>

      {needsKey && (
        <p class="notice" role="alert">
          With no timer and no key, nothing could end this session. Pick a length, or <a href="#/keys">make a key</a>.
        </p>
      )}

      <div class="under-start">
        <button class="link" onClick={() => setEditing(chosen)} aria-label={`Edit ${chosen.name}. ${lockText[chosen.lock]}`}><Icon name="edit" size={18} />{lockText[chosen.lock]}</button>
        {state.keys.length > 0
          ? <button class="link" onClick={() => setScanning(true)}><Icon name="scan" size={18} />Start with a key</button>
          : <a class="link" href="#/keys"><Icon name="key" size={18} />Make a key</a>}
      </div>

      <Limits />

      {editing && <ProfileEditor profile={editing === "new" ? null : editing} onClose={() => { setEditing(null); override.value = null; }} />}
      {scanning && <KeyScanDialog onClose={() => setScanning(false)} />}
    </main>
  );
}

function Limits() {
  if (blockerVersion.value) {
    return <p class="limits good"><Icon name="shield" size={20} /><span>Website blocker connected. This profile's sites are blocked in this browser while a session runs.</span></p>;
  }
  return (
    <p class="limits">
      <Icon name="shield" size={20} />
      <span>
        A web page can't block your other apps. This one keeps a timer in front of you and notices when you leave.{" "}
        {isTouch() ? <a href="#/about">What it can and can't do</a> : <a href="#/blocker">Block websites on this computer</a>}
      </span>
    </p>
  );
}

export function Dial({ share, children }: { share: number; children: preact.ComponentChildren }) {
  const length = 2 * Math.PI * 108;
  const filled = Math.max(0, Math.min(1, share)) * length;
  return (
    <div class="dial">
      <svg viewBox="0 0 240 240" aria-hidden="true">
        <circle class="track" cx="120" cy="120" r="108" />
        {filled > 0 && <circle class="fill" cx="120" cy="120" r="108" stroke-dasharray={`${filled} ${length}`} transform="rotate(-90 120 120)" />}
      </svg>
      <div class="dial-text">{children}</div>
    </div>
  );
}
