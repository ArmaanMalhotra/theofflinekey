import { useState } from "preact/hooks";
import { clock, duration, plural } from "../core/format";
import * as s from "../core/session";
import type { Session, SoundName } from "../core/types";
import { canFullscreen, enterFullscreen } from "../platform/device";
import { keyNames } from "../keyturn";
import { app, now, update } from "../store";
import { olderTabOpen } from "../sw-client";
import { Dial } from "./home";
import { Icon } from "./icons";
import { KeyScanDialog } from "./key-dialogs";
import { WaitPuzzle } from "./wait-puzzle";

const sounds: { value: SoundName; label: string }[] = [
  { value: "off", label: "No sound" }, { value: "brown", label: "Low hum" },
  { value: "rain", label: "Rain" }, { value: "waves", label: "Waves" },
];

export function LockView({ session }: { session: Session }) {
  const t = now.value;
  const { settings } = app.value;
  const [panel, setPanel] = useState<"none" | "end" | "key" | "emergency">("none");
  const onBreak = session.currentBreak;
  const left = s.remainingMs(session, t);
  const elapsed = s.elapsedMs(session, t);
  const breakLeft = s.breakLeftMs(session, t);
  const unexplained = session.aways.filter((a) => a.reason === null);
  const time = onBreak ? clock(onBreak.end - t) : left === null ? clock(elapsed, "down") : clock(left);
  const share = onBreak
    ? (onBreak.end - t) / Math.max(1, onBreak.end - onBreak.start)
    : left === null ? 1 : 1 - left / (session.minutes! * s.MINUTE);
  const round = s.roundNumber(session);
  const hasKeys = app.value.keys.length > 0;

  const toggleTime = () => update((state) => ({ ...state, settings: { ...state.settings, hideTime: !state.settings.hideTime } }));
  const setSound = (sound: SoundName) => update((state) => ({ ...state, settings: { ...state.settings, sound } }));

  return (
    <main class={onBreak ? "lock on-break" : "lock"}>
      <header>
        <span class="lock-name"><Icon name={session.icon} size={20} />{session.profileName}</span>
        <span class="lock-tools">
          <label class="sound"><Icon name="sound" size={20} /><span class="visually-hidden">Background sound</span>
            <select value={settings.sound} onChange={(e) => setSound(e.currentTarget.value as SoundName)}>
              {sounds.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          {canFullscreen() && <button class="round" onClick={() => void enterFullscreen()} aria-label="Full screen"><Icon name="expand" /></button>}
        </span>
      </header>

      <div class="lock-middle">
        <Dial share={share}>
          <button class="time" onClick={toggleTime} aria-label={settings.hideTime ? "Show the time" : `${time}. Hide the time`}>
            {settings.hideTime && !onBreak ? <Icon name="key" size={72} /> : time}
          </button>
          <span>{onBreak ? "break left" : left === null ? "so far" : "left"}</span>
        </Dial>
        {session.rounds > 1 && (
          <p class="rounds">{onBreak ? `Round ${round} of ${session.rounds} done` : `Round ${round} of ${session.rounds}`}
            <span aria-hidden="true">{Array.from({ length: session.rounds }, (_, i) => <i key={i} class={i < round - (onBreak ? 0 : 1) ? "done" : i === round - 1 ? "now" : ""} />)}</span>
          </p>
        )}
        <h1>{onBreak ? "Take your break" : session.intention || session.message || "Stay with it."}</h1>
        {!onBreak && session.intention && session.message && <p class="message">{session.message}</p>}
        {!onBreak && session.lock === "key" && (
          <p class="message key-line"><Icon name="key" size={18} />{hasKeys ? keyNames() : "Ends when the timer does"}</p>
        )}
        <OlderTabNotice />
      </div>

      {unexplained.length > 0 && !onBreak && panel === "none" ? (
        <section class="panel" role="alertdialog" aria-label="Welcome back">
          <h2>Welcome back</h2>
          <p>You were away for {duration(Math.max(s.MINUTE, unexplained.reduce((sum, a) => sum + a.end - a.start, 0)))}. What happened?</p>
          <div class="pair">
            <button class="button" onClick={() => update((state) => s.explainAway(state, "offline"))}>I stayed focused</button>
            <button class="button quiet" onClick={() => update((state) => s.explainAway(state, "distracted"))}>I got distracted</button>
          </div>
        </section>
      ) : panel === "end" ? (
        <EndPanel session={session} t={t} onBack={() => { update(s.cancelStop); setPanel("none"); }} />
      ) : panel === "emergency" ? (
        <EmergencyPanel session={session} t={t} onBack={() => { update(s.cancelStop); setPanel("none"); }} />
      ) : (
        <div class="lock-actions">
          {onBreak ? (
            <button class="button" onClick={() => update(s.endBreak)}>{session.rounds > 1 ? `Start round ${round + 1} now` : "Back to it"}</button>
          ) : session.breakAllowanceMs > 0 && session.rounds === 1 && (
            <button class="button quiet" disabled={breakLeft < 1000} onClick={() => update(s.startBreak)}>
              <Icon name="cup" size={20} />{breakLeft < 1000 ? "No break time left" : `Break (${clock(breakLeft)} left)`}
            </button>
          )}
          {hasKeys && <button class={session.lock === "key" && !onBreak ? "button" : "button quiet"} onClick={() => setPanel("key")}><Icon name="scan" size={20} />Unlock with key</button>}
          {session.lock !== "key" && <button class="link center" onClick={() => setPanel("end")}>End early</button>}
          {session.lock === "key" && <button class="link center" onClick={() => setPanel("emergency")}>Emergency unlock</button>}
        </div>
      )}
      {panel === "key" && <KeyScanDialog onClose={() => setPanel("none")} onLost={session.lock === "key" ? () => setPanel("emergency") : undefined} />}
    </main>
  );
}

export const OlderTabNotice = () => olderTabOpen.value
  ? <p class="notice" role="alert">An older version of this app is open in another tab. Please close that tab. Your data here is safe.</p> : null;

function EndPanel({ session, t, onBack }: { session: Session; t: number; onBack: () => void }) {
  const status = s.stopStatus(session, t);
  const wait = Math.min(s.maxWaitMs, s.waitStepMs * (session.stopRequests + 1));
  const short = t - session.startedAt - session.missedMs < s.minRecordedMs;
  return (
    <section class="panel" aria-label="End early">
      {status === "ask" && (
        <>
          <h2>End early?</h2>
          <p>You set this profile to make you wait first: {duration(wait) === "1 min" ? "1 minute" : clock(wait)} this time.</p>
          <div class="pair">
            <button class="button" onClick={onBack}>Keep going</button>
            <button class="button quiet" onClick={() => update(s.requestStop)}>Start the wait</button>
          </div>
        </>
      )}
      {status === "waiting" && (
        <>
          <h2>{clock(session.stopReadyAt! - t)}</h2>
          <p>Take a slow breath. Do you still want to stop?</p>
          <button class="button" onClick={onBack}>I'll keep going</button>
          <WaitPuzzle key={session.stopRequests} requests={session.stopRequests} />
        </>
      )}
      {status === "ready" && (
        <>
          <h2>End {session.profileName}?</h2>
          <p>{short ? "It's been under a minute, so this won't be saved." : `You've done ${duration(Math.max(0, s.elapsedMs(session, t) - session.missedMs))}. It still counts.`}</p>
          <div class="pair">
            <button class="button" onClick={onBack}>Keep going</button>
            <button class="button quiet" onClick={() => update(s.stopSession)}>End session</button>
          </div>
        </>
      )}
    </section>
  );
}

function EmergencyPanel({ session, t, onBack }: { session: Session; t: number; onBack: () => void }) {
  const left = s.emergenciesLeft(app.value, t);
  const readyAt = session.emergencyReadyAt;
  const next = s.nextEmergencyAt(app.value, t);
  return (
    <section class="panel" aria-label="Emergency unlock">
      <h2>Emergency unlock</h2>
      {left === 0 ? (
        <p>You've used all three. The next one comes back on {new Date(next!).toLocaleDateString(undefined, { day: "numeric", month: "long" })}.
          {session.minutes === null ? " This session ends by itself after 12 hours." : " The timer will still end this session."}</p>
      ) : readyAt === null ? (
        <p>For when you've lost your key or really need to stop. You have {plural(left, "unlock")} left in this four-week period. It takes one minute.</p>
      ) : t < readyAt ? (
        <p>You can unlock in <strong>{clock(readyAt - t)}</strong>. Keep this page open.</p>
      ) : (
        <p>Ready. This uses one of your {plural(left, "unlock")}.</p>
      )}
      <div class="pair">
        <button class="button" onClick={onBack}>Keep going</button>
        {left > 0 && readyAt === null && <button class="button quiet" onClick={() => update(s.requestEmergency)}>Start the minute</button>}
        {left > 0 && readyAt !== null && t >= readyAt && <button class="button danger" onClick={() => update(s.useEmergency)}>Unlock now</button>}
      </div>
      {left > 0 && readyAt !== null && t < readyAt && <WaitPuzzle requests={1} />}
    </section>
  );
}
