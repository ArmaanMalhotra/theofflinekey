import { useState } from "preact/hooks";
import { copy } from "../clipboard";
import { clock, duration } from "../core/format";
import { addShared, fitsInLink, profileLink, togetherLink } from "../core/links";
import type { Invitation, SharedProfile } from "../core/links";
import { totalMinutes } from "../core/plans";
import { MINUTE, possibleRounds } from "../core/session";
import * as joint from "../core/together";
import type { AppState, Profile } from "../core/types";
import { incoming } from "../incoming";
import { launch } from "../launch";
import { appUrl, blockerVersion } from "../platform/device";
import { unlockAudio } from "../platform/sound";
import { app, now, profile, say, update } from "../store";
import { Dialog } from "./dialog";
import { Dial } from "./home";
import { Icon } from "./icons";
import { Qr } from "./qr";
import { locale, plural, t } from "../core/words";

const timeText = (at: number) => new Date(at).toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" });

function lengthText(p: Pick<Profile, "minutes" | "rounds" | "breakMinutes">): string {
  if (p.minutes === null) return t`No timer`;
  const rounds = possibleRounds(p.rounds, p.minutes);
  return rounds > 1
    ? t`${rounds} rounds of ${p.minutes} min, ${duration(totalMinutes(p) * MINUTE)} with breaks`
    : `${duration(p.minutes * MINUTE)}${p.breakMinutes ? t`, with ${p.breakMinutes} min of break time` : ""}`;
}

/** Send it, copy it, or hold it up for someone to scan. */
function SendLink({ link, text }: { link: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const canShare = "share" in navigator;
  return (
    <div class="stack">
      {canShare && <button class="button" onClick={() => void navigator.share({ text, url: link }).catch(() => {})}><Icon name="share" size={20} />{t`Send the link`}</button>}
      <button class={canShare ? "button quiet" : "button"} onClick={() => void copy(link).then(setCopied)}>{copied ? t`Copied` : t`Copy the link`}</button>
      {/* Longer links make a code too fine for a phone to read. */}
      {link.length < 500 && (
        <details>
          <summary>{t`Show a code to scan`}</summary>
          <div class="key-preview"><Qr text={link} label={t`The link as a QR code`} /></div>
        </details>
      )}
    </div>
  );
}

export function ShareProfileDialog({ shared, onClose }: { shared: Profile; onClose: () => void }) {
  const sites = shared.siteMode === "allow" ? shared.allowed : shared.sites;
  return (
    <Dialog key="share-profile" title={t`Share ${shared.name}`} onClose={onClose}>
      <p>{t`Anyone with the link can add a copy of this profile. The link holds its name, length, message, how it ends early and ${plural(sites.length, "website")}. Your keys and history aren't in it.`}</p>
      {fitsInLink(shared) ? <SendLink link={profileLink(shared, appUrl())} text={t`A focus profile: ${shared.name}`} />
        : <p><strong>{t`That's too many websites for a link.`}</strong>{t` Take the list down to 100 or fewer and try again.`}</p>}
    </Dialog>
  );
}

// Starting together

const delays = [2, 5, 10, 20];

export function TogetherDialog({ minutes, onClose }: { minutes: number | null; onClose: () => void }) {
  const chosen = profile.value;
  const length = minutes ?? chosen.minutes ?? 25;
  const [delay, setDelay] = useState(5);
  const invite = () => {
    unlockAudio();
    // On a whole minute, so it's easy to say out loud.
    const at = Math.ceil((Date.now() + delay * MINUTE) / MINUTE) * MINUTE;
    update((state) => joint.wait(state, at, { ...chosen, minutes: length }));
    onClose();
  };
  return (
    <Dialog title={t`Start together`} onClose={onClose}>
      <p>{t`You and a friend start ${chosen.name} at the same moment, each on your own device. ${lengthText({ ...chosen, minutes: length })}.`}</p>
      <div class="ends" role="group" aria-label={t`When to start`}>
        <span aria-hidden="true">{t`Start in`}</span>
        <div class="four">
          {delays.map((d) => <button key={d} class={d === delay ? "on" : ""} aria-pressed={d === delay} onClick={() => setDelay(d)}>{t`${d} min`}</button>)}
        </div>
      </div>
      <button class="button" onClick={invite}>{t`Make the invitation`}</button>
      <p class="muted">{t`There's no server in between, so you won't see whether they joined or stopped.`}</p>
    </Dialog>
  );
}

/** Takes the place of the Focus page until the agreed moment. */
export function Waiting({ waiting }: { waiting: NonNullable<AppState["waiting"]> }) {
  const { at, profile: chosen } = waiting;
  const standing = joint.standing(at, chosen, now.value);
  const cancel = () => update(joint.stopWaiting);
  if (standing !== "waiting") {
    const startNow = () => { cancel(); launch(chosen); };
    return (
      <main>
        <h1>{t`You missed the start`}</h1>
        <p>{t`${chosen.name} was planned with a friend for ${timeText(at)}.`} {standing === "missed" ? t`You can still start now. You'll just finish later than they do.` : t`It's over by now.`}</p>
        <button class="button" onClick={startNow}>{t`Start ${chosen.name} now`}</button>
        <button class="button quiet" onClick={cancel}>{t`Not now`}</button>
      </main>
    );
  }
  const mine = !chosen.id.startsWith("together:");
  return (
    <main class="home">
      <h1 class="center">{t`Starting together at ${timeText(at)}`}</h1>
      <Dial share={0}><strong>{clock(at - now.value)}</strong><span>{t`to go`}</span></Dial>
      <p class="center">{chosen.name}: {lengthText(chosen)}.<br />{t`It starts by itself. Keep this page open.`}</p>
      {mine && <SendLink link={togetherLink(chosen, chosen.minutes!, at, appUrl())} text={t`Focus with me at ${timeText(at)}`} />}
      <button class="link center" onClick={cancel}>{t`Cancel`}</button>
    </main>
  );
}

// Links from someone else

export function IncomingDialog() {
  const found = incoming.value;
  if (!found) return null;
  const close = () => (incoming.value = null);
  return "profile" in found ? <IncomingProfile shared={found.profile} close={close} /> : <IncomingInvitation invitation={found.invitation} close={close} />;
}

const endings = () => ({ easy: t`End any time`, wait: t`Wait to end early`, key: t`Needs a key to end early` });

function IncomingProfile({ shared, close }: { shared: SharedProfile; close: () => void }) {
  const noKey = shared.lock === "key" && app.value.keys.length === 0;
  const sites = shared.siteMode === "allow" ? shared.allowed : shared.sites;
  const add = () => {
    update((state) => addShared(state, shared, crypto.randomUUID()));
    close();
    say(t`${profile.value.name} added.`, "good");
  };
  return (
    <Dialog title={t`Add this profile?`} onClose={close}>
      <p>{t`Someone made this link. Here's everything it adds. Your own profiles stay as they are.`}</p>
      <dl class="contents">
        <dt>{t`Name`}</dt><dd>{shared.name}</dd>
        <dt>{t`Length`}</dt><dd>{lengthText(shared)}</dd>
        <dt>{t`Ending early`}</dt><dd>{endings()[shared.lock]}{noKey && `. ${t`You don't have a key yet, so it will be a wait`}`}</dd>
        {shared.message && <><dt>{t`Message`}</dt><dd>{shared.message}</dd></>}
        {(sites.length > 0 || shared.siteMode === "allow") && (
          <><dt>{shared.siteMode === "allow" ? t`Only these websites open` : t`Websites it blocks`}</dt><dd class="site-list" tabIndex={0}>{sites.join(", ") || t`None`}{blockerVersion.value === null && <small>{t`On a computer with the browser extension.`}</small>}</dd></>
        )}
      </dl>
      <button class="button" onClick={add}>{t`Add it`}</button>
      <button class="button quiet" onClick={close}>{t`No thanks`}</button>
    </Dialog>
  );
}

function IncomingInvitation({ invitation, close }: { invitation: Invitation; close: () => void }) {
  const { at, profile: shared } = invitation;
  const standing = joint.standing(at, shared, now.value);
  const guest = joint.guestProfile(invitation, profile.value);
  const join = () => {
    unlockAudio();
    update((state) => joint.wait(state, at, guest));
    close();
  };
  const startNow = () => { close(); launch(guest); };
  return (
    <Dialog title={standing === "waiting" ? t`Focus together?` : t`This one has started`} onClose={close}>
      <p><strong>{shared.name}</strong>: {lengthText(shared)}.</p>
      {standing === "waiting"
        ? <p>{at > now.value ? t`It starts at ${timeText(at)}, in ${clock(at - now.value)}.` : t`It starts at ${timeText(at)}, right now.`} {t`You can end any time.`}{app.value.waiting && t` This replaces the start you're already waiting for.`}</p>
        : <p>{new Date(at).toDateString() === new Date(now.value).toDateString() ? t`It began at ${timeText(at)}.` : t`It began at ${timeText(at)} on another day.`} {standing === "missed" ? t`You can start now and finish a little later.` : t`It's over by now, but you can do one of your own.`}</p>}
      {standing === "waiting"
        ? <button class="button start" onClick={join}>{t`Join`}</button>
        : <button class="button start" onClick={startNow}>{t`Start now`}</button>}
      <button class="button quiet" onClick={close}>{t`Not now`}</button>
      <p class="muted">{t`Whoever sent this won't see whether you join. It uses your own website list.`}</p>
    </Dialog>
  );
}
