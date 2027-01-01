import { useState } from "preact/hooks";
import { clock, duration } from "../core/format";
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
import { locale, plural, t } from "../core/words";
import { tx } from "./tx";

const sounds = (): { value: SoundName; label: string }[] => [
  { value: "off", label: t`No sound` }, { value: "brown", label: t`Low hum` },
  { value: "rain", label: t`Rain` }, { value: "waves", label: t`Waves` },
];

export function LockView({ session }: { session: Session }) {
  const at = now.value;
  const { settings } = app.value;
  const [panel, setPanel] = useState<"none" | "end" | "key" | "emergency">("none");
  const onBreak = session.currentBreak;
  const left = s.remainingMs(session, at);
  const elapsed = s.elapsedMs(session, at);
  const breakLeft = s.breakLeftMs(session, at);
  const unexplained = session.aways.filter((a) => a.reason === null);
  const time = onBreak ? clock(onBreak.end - at) : left === null ? clock(elapsed, "down") : clock(left);
  const share = onBreak
    ? (onBreak.end - at) / Math.max(1, onBreak.end - onBreak.start)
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
          <label class="sound"><Icon name="sound" size={20} /><span class="visually-hidden">{t`Background sound`}</span>
            <select value={settings.sound} onChange={(e) => setSound(e.currentTarget.value as SoundName)}>
              {sounds().map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          {canFullscreen() && <button class="round" onClick={() => void enterFullscreen()} aria-label={t`Full screen`}><Icon name="expand" /></button>}
        </span>
      </header>

      <div class="lock-middle">
        <Dial share={share}>
          <button class="time" onClick={toggleTime} aria-label={settings.hideTime ? t`Show the time` : t`${time}. Hide the time`}>
            {settings.hideTime && !onBreak ? <Icon name="key" size={72} /> : time}
          </button>
          <span>{onBreak ? t`break left` : left === null ? t`so far` : t`left`}</span>
        </Dial>
        {session.rounds > 1 && (
          <p class="rounds">{onBreak ? t`Round ${round} of ${session.rounds} done` : t`Round ${round} of ${session.rounds}`}
            <span aria-hidden="true">{Array.from({ length: session.rounds }, (_, i) => <i key={i} class={i < round - (onBreak ? 0 : 1) ? "done" : i === round - 1 ? "now" : ""} />)}</span>
          </p>
        )}
        <h1>{onBreak ? t`Take your break` : session.intention || session.message || t`Stay with it.`}</h1>
        {!onBreak && session.intention && session.message && <p class="message">{session.message}</p>}
        {!onBreak && session.lock === "key" && (
          <p class="message key-line"><Icon name="key" size={18} />{hasKeys ? keyNames() : t`Ends when the timer does`}</p>
        )}
        <OlderTabNotice />
      </div>

      {unexplained.length > 0 && !onBreak && panel === "none" ? (
        <section class="panel" role="alertdialog" aria-label={t`Welcome back`}>
          <h2>{t`Welcome back`}</h2>
          <p>{t`You were away for ${duration(Math.max(s.MINUTE, unexplained.reduce((sum, a) => sum + a.end - a.start, 0)))}. What happened?`}</p>
          <div class="pair">
            <button class="button" onClick={() => update((state) => s.explainAway(state, "offline"))}>{t`I stayed focused`}</button>
            <button class="button quiet" onClick={() => update((state) => s.explainAway(state, "distracted"))}>{t`I got distracted`}</button>
          </div>
        </section>
      ) : panel === "end" ? (
        <EndPanel session={session} at={at} onBack={() => { update(s.cancelStop); setPanel("none"); }} />
      ) : panel === "emergency" ? (
        <EmergencyPanel session={session} at={at} onBack={() => { update(s.cancelStop); setPanel("none"); }} />
      ) : (
        <div class="lock-actions">
          {onBreak ? (
            <button class="button" onClick={() => update(s.endBreak)}>{session.rounds > 1 ? t`Start round ${round + 1} now` : t`Back to it`}</button>
          ) : session.breakAllowanceMs > 0 && session.rounds === 1 && (
            <button class="button quiet" disabled={breakLeft < 1000} onClick={() => update(s.startBreak)}>
              <Icon name="cup" size={20} />{breakLeft < 1000 ? t`No break time left` : t`Break (${clock(breakLeft)} left)`}
            </button>
          )}
          {hasKeys && <button class={session.lock === "key" && !onBreak ? "button" : "button quiet"} onClick={() => setPanel("key")}><Icon name="scan" size={20} />{t`Unlock with key`}</button>}
          {session.lock !== "key" && <button class="link center" onClick={() => setPanel("end")}>{t`End early`}</button>}
          {session.lock === "key" && <button class="link center" onClick={() => setPanel("emergency")}>{t`Emergency unlock`}</button>}
        </div>
      )}
      {panel === "key" && <KeyScanDialog onClose={() => setPanel("none")} onLost={session.lock === "key" ? () => setPanel("emergency") : undefined} />}
    </main>
  );
}

export const OlderTabNotice = () => olderTabOpen.value
  ? <p class="notice" role="alert">{t`An older version of this app is open in another tab. Please close that tab. Your data here is safe.`}</p> : null;

function EndPanel({ session, at, onBack }: { session: Session; at: number; onBack: () => void }) {
  const status = s.stopStatus(session, at);
  const wait = Math.min(s.maxWaitMs, s.waitStepMs * (session.stopRequests + 1));
  const short = at - session.startedAt - session.missedMs < s.minRecordedMs;
  return (
    <section class="panel" aria-label={t`End early`}>
      {status === "ask" && (
        <>
          <h2>{t`End early?`}</h2>
          <p>{t`You set this profile to make you wait first: ${wait === s.MINUTE ? t`1 minute` : clock(wait)} this time.`}</p>
          <div class="pair">
            <button class="button" onClick={onBack}>{t`Keep going`}</button>
            <button class="button quiet" onClick={() => update(s.requestStop)}>{t`Start the wait`}</button>
          </div>
        </>
      )}
      {status === "waiting" && (
        <>
          <h2>{clock(session.stopReadyAt! - at)}</h2>
          <p>{t`Take a slow breath. Do you still want to stop?`}</p>
          <button class="button" onClick={onBack}>{t`I'll keep going`}</button>
          <WaitPuzzle key={session.stopRequests} requests={session.stopRequests} />
        </>
      )}
      {status === "ready" && (
        <>
          <h2>{t`End ${session.profileName}?`}</h2>
          <p>{short ? t`It's been under a minute, so this won't be saved.` : t`You've done ${duration(Math.max(0, s.elapsedMs(session, at) - session.missedMs))}. It still counts.`}</p>
          <div class="pair">
            <button class="button" onClick={onBack}>{t`Keep going`}</button>
            <button class="button quiet" onClick={() => update(s.stopSession)}>{t`End session`}</button>
          </div>
        </>
      )}
    </section>
  );
}

function EmergencyPanel({ session, at, onBack }: { session: Session; at: number; onBack: () => void }) {
  const left = s.emergenciesLeft(app.value, at);
  const readyAt = session.emergencyReadyAt;
  const next = s.nextEmergencyAt(app.value, at);
  return (
    <section class="panel" aria-label={t`Emergency unlock`}>
      <h2>{t`Emergency unlock`}</h2>
      {left === 0 ? (
        <p>{t`You've used all three. The next one comes back on ${new Date(next!).toLocaleDateString(locale(), { day: "numeric", month: "long" })}.`}
          {session.minutes === null ? t` This session ends by itself after 12 hours.` : t` The timer will still end this session.`}</p>
      ) : readyAt === null ? (
        <p>{t`For when you've lost your key or really need to stop. You have ${plural(left, "unlock")} left in this four-week period. It takes one minute.`}</p>
      ) : at < readyAt ? (
        <p>{tx`You can unlock in ${[<strong>{clock(readyAt - at)}</strong>]}. Keep this page open.`}</p>
      ) : (
        <p>{t`Ready. This uses one of your ${plural(left, "unlock")}.`}</p>
      )}
      <div class="pair">
        <button class="button" onClick={onBack}>{t`Keep going`}</button>
        {left > 0 && readyAt === null && <button class="button quiet" onClick={() => update(s.requestEmergency)}>{t`Start the minute`}</button>}
        {left > 0 && readyAt !== null && at >= readyAt && <button class="button danger" onClick={() => update(s.useEmergency)}>{t`Unlock now`}</button>}
      </div>
      {left > 0 && readyAt !== null && at < readyAt && <WaitPuzzle requests={1} />}
    </section>
  );
}
