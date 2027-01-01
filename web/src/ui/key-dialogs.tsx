import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { createPortal } from "preact/compat";
import { formatCode, hashKey, keyHashes, keyLink, makeCode } from "../core/keys";
import type { KeyItem } from "../core/types";
import { keyNames, newKey, turnKey } from "../keyturn";
import { appUrl, download, isIOS, isInstalled } from "../platform/device";
import { copy } from "../clipboard";
import { hasNfc, writeTag } from "../platform/nfc";
import { launch } from "../launch";
import { app, begin, profile, say, update } from "../store";
import { Dialog } from "./dialog";
import { Icon } from "./icons";
import { KeySheet, Qr, keyPicture } from "./qr";
import { Scanner } from "./scanner";
import { t } from "../core/words";
import { tx } from "./tx";

const places = () => [t`Kitchen`, t`Upstairs`, t`By the front door`, t`With a friend`];
/** True of any good spot, so nobody has to fill this in before they start. */
const defaultPlace = () => t`Another room`;

/** Saves a key and returns its id, or null if it was already there. */
function saveKey(name: string, kind: KeyItem["kind"], hash: string): string | null {
  const id = crypto.randomUUID();
  let added = false;
  update((state) => {
    if (state.session || state.keys.some((k) => k.hash === hash)) return state;
    added = true;
    return { ...state, keys: [...state.keys, { id, name, kind, place: defaultPlace(), hash, createdAt: Date.now() }] };
  });
  // Ask the browser not to clear a key someone has put away.
  void navigator.storage?.persist?.().catch(() => {});
  return added ? id : null;
}

/** Locks the selected profile so only a key ends it early. */
const lockProfile = () => update((state) => ({
  ...state, profiles: state.profiles.map((p) => (p.id === state.selectedProfileId ? { ...p, lock: "key" } : p)),
}));

/** Reads a key: to start or end a session, or just to check which key it is. */
export function KeyScanDialog({ onClose, onLost, test }: { onClose: () => void; onLost?: () => void; test?: boolean }) {
  const running = app.value.session !== null;
  const [message, setMessage] = useState("");
  const read = async (raw: string) => {
    if (test) {
      const hashes = await keyHashes(raw);
      const found = app.value.keys.find((k) => hashes.includes(k.hash));
      return setMessage(found ? t`It works. That's your ${found.name}.` : t`That's not one of your saved keys.`);
    }
    const turn = await turnKey(raw);
    if (turn === "ended") say(t`Unlocked with your key.`, "good");
    if (turn === "unknown") {
      setMessage(running ? t`That's not one of your keys. This session opens with ${keyNames()}.` : t`That's not one of your saved keys. Add it on the Keys page first.`);
    }
    if (turn === "ended" || turn === "started") onClose();
  };
  const title = test ? t`Test a key` : running ? t`Unlock with your key` : t`Start ${profile.value.name} with a key`;
  return (
    <Dialog title={title} onClose={onClose}>
      <Scanner onRead={(raw) => void read(raw)} hint={running ? t`Point the camera at ${keyNames()}.` : t`Point the camera at your key.`} />
      {message && <p class="notice" role="alert">{message}</p>}
      {onLost && <button class="link center" onClick={onLost}>{t`I can't get to my key`}</button>}
    </Dialog>
  );
}

type Step = "choose" | "own" | "paper" | "paper-check" | "card" | "card-check" | "tag" | "ready";

const titles = (): Record<Step, string> => ({
  choose: t`Choose your key`, own: t`Scan something at home`, paper: t`Write this down`, "paper-check": t`Now type it from the paper`,
  card: t`Print your key`, "card-check": t`Check it works`, tag: t`Set up an NFC tag`, ready: t`Your key is ready`,
});

/**
 * Makes a key and, if wanted, starts a session with it. `starting` is what's been chosen on the Focus page,
 * where making a key is how you pick "With a key", so there the profile is locked as soon as the key exists.
 */
export function AddKeyDialog({ onClose, starting }: { onClose: () => void; starting?: { minutes: number | null; intention: string } }) {
  const [step, setStep] = useState<Step>("choose");
  const [problem, setProblem] = useState("");
  const [keyId, setKeyId] = useState<string | null>(null);
  const code = useMemo(() => makeCode(), []);
  const link = keyLink(code, appUrl());
  const next = (to: Step) => { setProblem(""); setStep(to); };

  // Saved the moment it's proven to work, so closing the dialog early can't lose it.
  const keep = async (kind: KeyItem["kind"], name: string, raw: string) => {
    const hashes = await keyHashes(raw);
    if (app.value.keys.some((k) => hashes.includes(k.hash))) return setProblem(t`You've already added that one. Pick something else.`);
    setKeyId(saveKey(name, kind, await hashKey(raw)));
    if (starting) lockProfile();
    next("ready");
  };
  const check = async (raw: string, kind: "card" | "paper") => {
    if ((await hashKey(raw)) !== (await hashKey(code))) {
      return setProblem(kind === "card" ? t`That's a different code. Scan the card you just made.` : t`That doesn't match. Check each letter against the paper.`);
    }
    await keep(kind, kind === "card" ? t`Key card` : t`Paper key`, code);
  };
  const start = () => {
    lockProfile();
    launch(profile.value, starting);
    onClose();
  };
  const picture = async () => download("offline-key.png", await keyPicture(link, code, t`My key`));
  const saved = app.value.keys.find((k) => k.id === keyId);

  return (
    <Dialog title={titles()[step]} onClose={onClose}>
      {step === "choose" && (
        <div class="stack">
          <p>{t`Pick something real that can live in another room. To end a session early, you'll have to go to it.`}</p>
          <button class="row" onClick={() => next("own")}>
            <Icon name="scan" /><span><strong>{t`Scan something at home`}</strong><small>{t`The barcode on a book or cereal box, or any QR code. Ready in seconds.`}</small></span>
          </button>
          <button class="row" onClick={() => next("paper")}>
            <Icon name="pen" /><span><strong>{t`Write it on paper`}</strong><small>{t`A 12-letter code. No camera or printer needed.`}</small></span>
          </button>
          <button class="row" onClick={() => next("card")}>
            <Icon name="key" /><span><strong>{t`Print a key card`}</strong><small>{t`Your phone's camera can start and end sessions with it.`}</small></span>
          </button>
          <button class="row" onClick={() => next("tag")}>
            <Icon name="phone" /><span><strong>{t`Set up an NFC tag`}</strong><small>{t`Tap a sticker with your phone. Blank tags cost well under a dollar each.`}</small></span>
          </button>
        </div>
      )}

      {step === "own" && (
        <>
          <Scanner hint={t`Fill the frame with a barcode or QR code.`} placeholder={t`Or type the number under it`}
            onRead={(raw) => void keep("code", /^[\d\s]{8,20}$/.test(raw) ? t`My barcode` : t`My QR code`, raw)} />
          <p class="muted">{t`Pick one that stays put and that you don't have two of. The same product has the same barcode everywhere.`}</p>
        </>
      )}

      {step === "paper" && (
        <>
          <p class="big-code" aria-label={t`Code: ${[...code].join(" ")}`}>{formatCode(code).split("-").map((part) => <span key={part}>{part}</span>)}</p>
          <p>{t`Copy it onto paper. There's no letter O, I or L: those are the numbers 0 and 1. It won't be shown again.`}</p>
          <button class="button" onClick={() => next("paper-check")}>{t`I've written it down`}</button>
        </>
      )}
      {step === "paper-check" && <TypedCheck onCheck={(raw) => void check(raw, "paper")} onChange={() => setProblem("")} onBack={() => next("paper")} />}

      {step === "card" && (
        <div class="stack">
          <div class="key-preview"><Qr text={link} label={t`Your key as a QR code`} /><code>{formatCode(code)}</code></div>
          <div class="pair">
            <button class="button" onClick={() => { addEventListener("afterprint", () => next("card-check"), { once: true }); print(); }}>{t`Print`}</button>
            <button class="button quiet" onClick={() => void picture()}>{t`Save picture`}</button>
          </div>
          <p class="muted">{t`This is the only time the key is shown. Delete the picture once it's printed, or your key is always in your pocket.`}</p>
          <button class="link center" onClick={() => next("card-check")}>{t`I have the card`}</button>
        </div>
      )}
      {step === "card-check" && (
        <>
          <Scanner onRead={(raw) => void check(raw, "card")} hint={t`Scan the printed card.`} placeholder={t`Or type the code on the card`} />
          <button class="link center" onClick={() => next("card")}>{t`Back to the card`}</button>
        </>
      )}
      {/* Some browsers are still drawing the page to print after they say it's done. */}
      {(step === "card" || step === "card-check") && createPortal(<KeySheet link={link} code={code} name={t`My key`} />, document.body)}

      {step === "tag" && <TagSetup link={link} onDone={() => void keep("tag", t`NFC tag`, code)} />}

      {problem && <p class="notice" role="alert">{problem}</p>}

      {step === "ready" && saved && (
        <div class="stack">
          <ol class="steps">
            <li>{t`Put your key where you'd have to get up for it.`}</li>
            <li>{t`Come back and press Start.`}</li>
            <li>{saved.kind === "paper" ? t`To end early, go to your key and type its code here.` : saved.kind === "tag" ? t`To end early, go to your key and tap it.` : t`To end early, go to your key and scan it.`}{" "}
              {t`If you wait for the timer, you don't need it.`}</li>
          </ol>
          <button class="button start" onClick={start}>{t`Start ${profile.value.name}`}</button>
          <button class="button quiet" onClick={onClose}>{t`Not now`}</button>
          <details>
            <summary>{t`Name it or note where it is`}</summary>
            <KeyDetails item={saved} />
          </details>
          <p class="muted">{t`Locked out? You get three emergency unlocks every four weeks.`}</p>
        </div>
      )}
    </Dialog>
  );
}

/** Saves as you type, so there's nothing to forget to press. */
function KeyDetails({ item }: { item: KeyItem }) {
  const [name, setName] = useState(item.name);
  const [place, setPlace] = useState(item.place);
  const change = (patch: Partial<KeyItem>) =>
    update((state) => ({ ...state, keys: state.keys.map((k) => (k.id === item.id ? { ...k, ...patch } : k)) }));
  const rename = (value: string) => { setName(value); if (value.trim()) change({ name: value.trim() }); };
  const move = (value: string) => { setPlace(value); change({ place: value.trim() }); };
  return (
    <div class="stack">
      <label class="field">{t`What is it?`}<input value={name} maxLength={40} onInput={(e) => rename(e.currentTarget.value)} /></label>
      <label class="field">{t`Where does it live?`}<input value={place} maxLength={40} onInput={(e) => move(e.currentTarget.value)} /></label>
      <div class="suggestions">
        {places().map((p) => <button type="button" key={p} class="chip" aria-pressed={p === place} onClick={() => move(p)}>{p}</button>)}
      </div>
    </div>
  );
}

export function EditKeyDialog({ item, onClose }: { item: KeyItem; onClose: () => void }) {
  const [removing, setRemoving] = useState(false);
  const remove = () => {
    update((state) => ({ ...state, keys: state.keys.filter((k) => k.id !== item.id) }));
    say(t`Key removed.`);
    onClose();
  };
  return (
    <Dialog title={t`Your key`} onClose={onClose}>
      <KeyDetails item={item} />
      <button class="button" onClick={onClose}>{t`Done`}</button>
      {removing
        ? <button class="button danger" onClick={remove}>{t`Remove ${item.name}`}</button>
        : <button class="link center" onClick={() => setRemoving(true)}><Icon name="trash" size={18} />{t`Remove this key`}</button>}
    </Dialog>
  );
}

const letters = (text: string) => text.replace(/[^a-z0-9]/gi, "").length;

function TypedCheck({ onCheck, onChange, onBack }: { onCheck: (raw: string) => void; onChange: () => void; onBack: () => void }) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current!.focus(), []);
  const type = (value: string) => {
    setText(value);
    onChange();
    if (letters(value) === 12) onCheck(value);
  };
  return (
    <form class="stack" onSubmit={(e) => { e.preventDefault(); onCheck(text); }}>
      <p>{t`This makes sure you can read your own writing later. It checks itself at the last letter.`}</p>
      <input ref={input} value={text} onInput={(e) => type(e.currentTarget.value)} aria-label={t`Key code`} placeholder="XXXX-XXXX-XXXX"
        autocomplete="off" autocapitalize="characters" spellcheck={false} />
      <button type="button" class="link center" onClick={onBack}>{t`Show the code again`}</button>
    </form>
  );
}

function TagSetup({ link, onDone }: { link: string; onDone: () => void }) {
  const [status, setStatus] = useState<"idle" | "waiting" | "failed">("idle");
  const [copied, setCopied] = useState(false);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => {
    // Choosing "NFC tag" was the tap that browsers ask for. If they want another, the button is there.
    if (hasNfc()) void write();
    return () => stop.current?.abort();
  }, []);

  const write = async () => {
    stop.current = new AbortController();
    setStatus("waiting");
    try {
      await writeTag(link, stop.current.signal);
      onDone();
    } catch {
      setStatus("failed");
    }
  };

  return (
    <div class="stack">
      {hasNfc() ? (
        <>
          <button class="button" onClick={() => void write()} disabled={status === "waiting"}>
            {status === "waiting" ? t`Hold the tag to your phone…` : t`Write my key to a tag`}
          </button>
          {status === "failed" && <p class="notice" role="alert">{t`That didn't work. Check NFC is on, hold the tag still, and use a tag that isn't locked.`}</p>}
        </>
      ) : (
        <ol class="steps">
          <li>{t`This browser can't write tags, so use any free NFC writing app.`}</li>
          <li>{tx`Add a link (URL) record with this address: ${[<code class="wrap">{link}</code>]}`}
            <button class="button quiet small" onClick={() => void copy(link).then(setCopied)}>{copied ? t`Copied` : t`Copy`}</button></li>
          <li>{t`Hold the tag to your phone to write it, then come back here.`}</li>
        </ol>
      )}
      <p class="muted">{t`Afterwards, tapping the tag opens this app and starts or ends your session.`}</p>
      {isIOS && isInstalled() && <IosNote />}
      {!hasNfc() && <button class="button" onClick={onDone}>{t`I've written it`}</button>}
    </div>
  );
}

export const IosNote = () => (
  <p class="notice">{tx`On iPhone, tags and the Camera app always open Safari, and Safari can't see what's in this Home Screen app. To unlock, open this app and tap ${<strong>Unlock with key</strong>}.`}</p>
);

/** Shown when a key link is opened where that key isn't saved. */
export function NewKeyDialog() {
  const [name, setName] = useState(t`My key`);
  const [copied, setCopied] = useState(false);
  const found = newKey.value;
  if (!found) return null;
  const close = () => (newKey.value = null);
  const add = async (start: boolean) => {
    saveKey(name.trim() || t`My key`, "card", await hashKey(found.raw));
    close();
    if (start) begin(profile.value);
    else say(t`Key saved. It's ready to use.`, "good");
  };
  return (
    <Dialog title={t`This key is new here`} onClose={close}>
      <form class="stack" onSubmit={(e) => { e.preventDefault(); void add(true); }}>
        <details class="card-box">
          <summary>{t`I'm trying to end a session`}</summary>
          <p>{isIOS
            ? t`It's probably running in your Home Screen app, or in another browser. This page can't see it. Copy the key, open the app where the session is running, tap Unlock with key, and paste it.`
            : t`It's probably running in another browser or on another device. This page can't see it. Copy the key, go to where the session is running, choose Unlock with key, and paste it.`}</p>
          <button type="button" class="button quiet" onClick={() => void copy(keyLink(found.raw.replace(/^.*#key=/i, ""), appUrl())).then(setCopied)}>{copied ? t`Copied. Now open the other one` : t`Copy the key`}</button>
        </details>
        <p>{t`Or add it here, and it will start and end sessions in this browser.`}</p>
        <label class="field">{t`Name`}<input value={name} maxLength={40} onInput={(e) => setName(e.currentTarget.value)} /></label>
        <button class="button">{t`Add and start ${profile.value.name}`}</button>
        <button type="button" class="button quiet" onClick={() => void add(false)}>{t`Just add it`}</button>
      </form>
    </Dialog>
  );
}
