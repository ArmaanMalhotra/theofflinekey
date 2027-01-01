import { signal } from "@preact/signals";
import { useState } from "preact/hooks";
import { MINUTE, possibleRounds } from "../core/session";
import { upcoming } from "../core/plans";
import { currentStreak, lastDays } from "../core/stats";
import type { LockLevel } from "../core/types";
import { launch } from "../launch";
import { blockerOutdated, blockerVersion } from "../platform/device";
import { app, isTouch, now, profile, update } from "../store";
import { Icon, Mark } from "./icons";
import { PlanDialog, whenText } from "./plans";
import { WeekChip } from "./progress";
import { ProfilePicker } from "./profile-picker";
import { TogetherDialog, Waiting } from "./share";
import { go } from "./route";
import { AddKeyDialog, KeyScanDialog } from "./key-dialogs";
import { t } from "../core/words";
import { tx } from "./tx";

const lengths = [15, 25, 45, 60];
const locks = (): { value: LockLevel; label: string }[] => [
  { value: "easy", label: t`Any time` }, { value: "wait", label: t`After a wait` }, { value: "key", label: t`With a key` },
];

/** People who use what's under "More" find it open next time. */
const moreKey = "offlinekey.more";
const moreOpen = () => {
  try { return localStorage.getItem(moreKey) === "1"; } catch { return false; }
};
const rememberMore = (open: boolean) => {
  try { localStorage.setItem(moreKey, open ? "1" : "0"); } catch { /* It just starts closed. */ }
};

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
  const [together, setTogether] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [startsOpen] = useState(moreOpen);
  const [scanning, setScanning] = useState(false);
  const [needsKey, setNeedsKey] = useState(false);
  const [makingKey, setMakingKey] = useState(false);

  const today = lastDays(state.history, 1, now.value)[0]!.ms;
  const goal = state.settings.goalMinutes * MINUTE;
  const streak = currentStreak(state.history, now.value);

  if (state.waiting) return <Waiting waiting={state.waiting} />;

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
      <h1 class="visually-hidden">{t`Start a focus session`}</h1>
      <div class="home-top">
        <span class="brand"><Mark size={36} /><span>{t`The Offline Key`}<small>{t`A focus timer you lock with a real key`}</small></span></span>
        <span class="chips">
          <WeekChip />
          {streak > 0 && (
            <button class="chip" onClick={() => go("insights")} aria-label={t`${streak} day streak. See insights`}>
              <Icon name="streak" size={18} />{streak}
            </button>
          )}
        </span>
      </div>

      <button class="profile-button" onClick={() => setChoosing(true)} aria-label={t`${chosen.name}, change profile`}>
        <Icon name={chosen.icon} size={22} />{chosen.name}<Icon name="down" size={18} />
      </button>

      <Dial share={goal ? today / goal : 0}>
        <strong>{minutes ?? "∞"}</strong>
        <span>{minutes === null ? t`no timer` : rounds > 1 ? t`min × ${rounds} rounds` : t`minutes`}</span>
        {state.history.length > 0 && <small>{t`${Math.round(today / MINUTE)} of ${goal / MINUTE} min`}</small>}
      </Dial>

      <div class="lengths" role="group" aria-label={t`Length`}>
        {[...new Set([...lengths, chosen.minutes])].sort((a, b) => (a ?? 1e9) - (b ?? 1e9)).map((m) => (
          <button key={String(m)} class={m === minutes ? "on" : ""} aria-pressed={m === minutes} onClick={() => pick(m)}
            aria-label={m === null ? t`No timer` : t`${m} minutes`}>{m ?? "∞"}</button>
        ))}
      </div>

      <div class="ends" role="group" aria-label={t`How it ends early`}>
        <span aria-hidden="true">{t`End it early`}</span>
        <div>
          {locks().map((l) => (
            <button key={l.value} class={l.value === chosen.lock ? "on" : ""} aria-pressed={l.value === chosen.lock} onClick={() => setLock(l.value)}>
              {l.value === "key" && <Icon name="key" size={18} />}{l.label}
            </button>
          ))}
        </div>
      </div>

      <button class="button start" onClick={start}>{t`Start ${chosen.name}`}</button>

      {needsKey && (
        <p class="notice" role="alert">
          {tx`With no timer and no key, nothing could end this session. Pick a length, or ${<a href="#/keys">make a key</a>}.`}
        </p>
      )}

      <Limits />

      {next && <button class="link center" onClick={() => setPlanning(true)}><Icon name="calendar" size={18} />{t`Next: ${next.profile.name}, ${whenText(next.at, now.value)}`}</button>}

      <details class="more" open={startsOpen}>
        <summary onClick={(e) => rememberMore(!e.currentTarget.parentElement!.hasAttribute("open"))}>{t`More`}</summary>
        <div class="stack">
          <input class="intention" value={intention} maxLength={140} onInput={(e) => setIntention(e.currentTarget.value)}
            onKeyDown={(e) => { if (e.key === "Enter") start(); }}
            placeholder={t`What are you working on? (optional)`} aria-label={t`What are you working on? Optional`} />
          <div class="under-start">
            {!next && <button class="link" onClick={() => setPlanning(true)}><Icon name="calendar" size={18} />{t`Plan a time`}</button>}
            <button class="link" onClick={() => setTogether(true)}><Icon name="people" size={18} />{t`Start together`}</button>
            {state.keys.length > 0 && <button class="link" onClick={() => setScanning(true)}><Icon name="scan" size={18} />{t`Scan to start`}</button>}
          </div>
        </div>
      </details>

      {choosing && <ProfilePicker onClose={() => { setChoosing(false); override.value = null; setNeedsKey(false); }} />}
      {makingKey && <AddKeyDialog onClose={() => setMakingKey(false)} starting={{ minutes, intention }} />}
      {planning && <PlanDialog onClose={() => setPlanning(false)} />}
      {together && <TogetherDialog minutes={minutes} onClose={() => setTogether(false)} />}
      {scanning && <KeyScanDialog onClose={() => setScanning(false)} />}
    </main>
  );
}

/** The limit, said where nobody can miss it. */
function Limits() {
  if (blockerOutdated.value) return <p class="limits">{tx`Your website blocker is out of date. ${<a href="#/blocker">Update it</a>}`}</p>;
  if (blockerVersion.value) return <p class="limits">{profile.value.siteMode === "allow"
    ? t`Website blocker connected. Only your allowed sites open in this browser during a session.`
    : t`Website blocker connected. Your list is blocked in this browser during a session.`}</p>;
  return (
    <p class="limits">
      {t`This page can't block other apps.`}{" "}
      {isTouch() ? <a href="#/about">{t`How it helps`}</a> : <a href="#/blocker">{t`Add site blocking`}</a>}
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
