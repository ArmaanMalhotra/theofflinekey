import { signal } from "@preact/signals";
import { useState } from "preact/hooks";

import { MINUTE, possibleRounds } from "../core/session";
import { upcoming } from "../core/plans";
import { currentStreak, lastDays } from "../core/stats";
import type { LockLevel, Profile } from "../core/types";
import { launch } from "../launch";
import { blockerOutdated, blockerVersion } from "../platform/device";
import { app, isTouch, now, profile, update } from "../store";
import { Icon, Mark } from "./icons";
import { PlanDialog, whenText } from "./plans";
import { WeekChip } from "./progress";
import { ProfileEditor } from "./profile-editor";
import { go } from "./route";
import { AddKeyDialog, KeyScanDialog } from "./key-dialogs";

const lengths = [15, 25, 45, 60, 90, null];
const locks: { value: LockLevel; label: string }[] = [
  { value: "easy", label: "Any time" }, { value: "wait", label: "After a wait" }, { value: "key", label: "With a key" },
];

/** The length picked for the next session, if it differs from the profile's. */
const override = signal<{ id: string; minutes: number | null } | null>(null);

export function Home() {
  const state = app.value;
  const chosen = profile.value;
  const minutes = override.value?.id === chosen.id ? override.value.minutes : chosen.minutes;
  const rounds = possibleRounds(chosen.rounds, minutes);
  const next = upcoming(state, now.value);
  const [planning, setPlanning] = useState(false);
  const [intention, setIntention] = useState("");
  const [editing, setEditing] = useState<Profile | "new" | null>(null);
  const [scanning, setScanning] = useState(false);
  const [needsKey, setNeedsKey] = useState(false);
  const [makingKey, setMakingKey] = useState(false);

  const today = lastDays(state.history, 1, now.value)[0]!.ms;
  const goal = state.settings.goalMinutes * MINUTE;
  const streak = currentStreak(state.history, now.value);

  const start = () => {
    setNeedsKey(!launch(chosen, { minutes, intention }));
  };
  const setLock = (lock: LockLevel) => {
    if (lock === "key" && state.keys.length === 0) return setMakingKey(true);
    update((s) => ({ ...s, profiles: s.profiles.map((p) => (p.id === chosen.id ? { ...p, lock } : p)) }));
    setNeedsKey(false);
  };
  const pick = (value: number | null) => {
    override.value = { id: chosen.id, minutes: value };
    setNeedsKey(false);
  };

  return (
    <main class="home">
      <h1 class="visually-hidden">Start a focus session</h1>
      <div class="home-top">
        <span class="brand"><Mark size={36} /><span>The Offline Key<small>A focus timer you lock with a real key</small></span></span>
        <span class="chips">
          <WeekChip />
          {streak > 0 && (
            <button class="chip" onClick={() => go("insights")} aria-label={`${streak} day streak. See insights`}>
              <Icon name="streak" size={18} />{streak}
            </button>
          )}
        </span>
      </div>

      <div class="profiles" role="group" aria-label="Profile">
        {state.profiles.map((p) => (
          <button key={p.id} class={p.id === chosen.id ? "profile on" : "profile"} aria-pressed={p.id === chosen.id}
            onClick={() => { update((s) => ({ ...s, selectedProfileId: p.id })); setNeedsKey(false); }}>
            <Icon name={p.icon} size={22} />{p.name}
          </button>
        ))}
        <button class="profile add" onClick={() => setEditing("new")} aria-label="New profile"><Icon name="plus" size={20} /></button>
      </div>

      <Dial share={goal ? today / goal : 0}>
        <strong>{minutes ?? "∞"}</strong>
        <span>{minutes === null ? "no timer" : rounds > 1 ? `min × ${rounds} rounds` : "minutes"}</span>
        <small>{Math.round(today / MINUTE)} of {goal / MINUTE} min</small>
      </Dial>

      <div class="lengths" role="group" aria-label="Length">
        {[...new Set([...lengths.slice(0, -1), chosen.minutes, null])].sort((a, b) => (a ?? 1e9) - (b ?? 1e9)).map((m) => (
          <button key={String(m)} class={m === minutes ? "on" : ""} aria-pressed={m === minutes} onClick={() => pick(m)}
            aria-label={m === null ? "No timer" : `${m} minutes`}>{m ?? "∞"}</button>
        ))}
      </div>

      <div class="ends" role="group" aria-label="How it ends early">
        <span aria-hidden="true">End it early</span>
        <div>
          {locks.map((l) => (
            <button key={l.value} class={l.value === chosen.lock ? "on" : ""} aria-pressed={l.value === chosen.lock} onClick={() => setLock(l.value)}>
              {l.value === "key" && <Icon name="key" size={18} />}{l.label}
            </button>
          ))}
        </div>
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

      <Limits />

      <div class="under-start">
        <button class="link" onClick={() => setEditing(chosen)}><Icon name="edit" size={18} />Edit {chosen.name}</button>
        <button class="link" onClick={() => setPlanning(true)}><Icon name="calendar" size={18} />{next ? `${next.profile.name}, ${whenText(next.at, now.value)}` : "Plan a time"}</button>
        {state.keys.length > 0 && <button class="link" onClick={() => setScanning(true)}><Icon name="scan" size={18} />Scan to start</button>}
      </div>

      {editing && <ProfileEditor profile={editing === "new" ? null : editing} onClose={() => { setEditing(null); override.value = null; }} />}
      {makingKey && <AddKeyDialog onClose={() => setMakingKey(false)} starting={{ minutes, intention }} />}
      {planning && <PlanDialog onClose={() => setPlanning(false)} />}
      {scanning && <KeyScanDialog onClose={() => setScanning(false)} />}
    </main>
  );
}

/** The limit, said where nobody can miss it. */
function Limits() {
  if (blockerOutdated.value) return <p class="limits">Your website blocker is out of date. <a href="#/blocker">Update it</a></p>;
  if (blockerVersion.value) return <p class="limits">Website blocker connected. {profile.value.siteMode === "allow" ? "Only your allowed sites open" : "Your list is blocked"} in this browser during a session.</p>;
  return (
    <p class="limits">
      This page can't block other apps.{" "}
      {isTouch() ? <a href="#/about">How it helps</a> : <a href="#/blocker">Add site blocking</a>}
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
