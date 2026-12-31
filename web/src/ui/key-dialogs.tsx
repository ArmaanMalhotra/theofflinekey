import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { createPortal } from "preact/compat";
import { formatCode, hashKey, keyHashes, keyLink, makeCode } from "../core/keys";
import type { KeyItem } from "../core/types";
import { keyNames, newKey, turnKey } from "../keyturn";
import { appUrl, download, isIOS, isInstalled } from "../platform/device";
import { hasNfc, writeTag } from "../platform/nfc";
import { app, begin, profile, say, update } from "../store";
import { Dialog } from "./dialog";
import { Icon } from "./icons";
import { KeySheet, Qr, keyPicture } from "./qr";
import { go } from "./route";
import { Scanner } from "./scanner";

/** Saves a key and returns its id, or null if it was already there. */
function saveKey(name: string, kind: KeyItem["kind"], hash: string): string | null {
  const id = crypto.randomUUID();
  let added = false;
  update((state) => {
    if (state.session || state.keys.some((k) => k.hash === hash)) return state;
    added = true;
    return { ...state, keys: [...state.keys, { id, name, kind, place: "", hash, createdAt: Date.now() }] };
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
      return setMessage(found ? `It works. That's your ${found.name}.` : "That's not one of your saved keys.");
    }
    const turn = await turnKey(raw);
    if (turn === "ended") say("Unlocked with your key.", "good");
    if (turn === "unknown") {
      setMessage(running ? `That's not one of your keys. This session opens with ${keyNames()}.` : "That's not one of your saved keys. Add it on the Keys page first.");
    }
    if (turn === "ended" || turn === "started") onClose();
  };
  const title = test ? "Test a key" : running ? "Unlock with your key" : `Start ${profile.value.name} with a key`;
  return (
    <Dialog title={title} onClose={onClose}>
      <Scanner onRead={(raw) => void read(raw)} hint={running ? `Point the camera at ${keyNames()}.` : "Point the camera at your key."} />
      {message && <p class="notice" role="alert">{message}</p>}
      {onLost && <button class="link center" onClick={onLost}>I can't get to my key</button>}
    </Dialog>
  );
}

type Step = "choose" | "own" | "paper" | "paper-check" | "card" | "card-check" | "tag" | "place" | "ready";

const titles: Record<Step, string> = {
  choose: "Choose your key", own: "Scan something at home", paper: "Write this down", "paper-check": "Now type it from the paper",
  card: "Print your key", "card-check": "Check it works", tag: "Set up an NFC tag", place: "Put it away", ready: "Your key is ready",
};
const places = ["Kitchen", "Upstairs", "By the front door", "With a friend"];

export function AddKeyDialog({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>("choose");
  const [problem, setProblem] = useState("");
  const [keyId, setKeyId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [place, setPlace] = useState("");
  const code = useMemo(() => makeCode(), []);
  const link = keyLink(code, appUrl());
  const next = (to: Step) => { setProblem(""); setStep(to); };

  // Saved the moment it's proven to work, so closing the dialog early can't lose it.
  const keep = async (kind: KeyItem["kind"], defaultName: string, raw: string) => {
    const hashes = await keyHashes(raw);
    if (app.value.keys.some((k) => hashes.includes(k.hash))) return setProblem("You've already added that one. Pick something else.");
    setKeyId(saveKey(defaultName, kind, await hashKey(raw)));
    setName(kind === "code" ? "" : defaultName);
    next("place");
  };
  const check = async (raw: string, kind: "card" | "paper") => {
    if ((await hashKey(raw)) !== (await hashKey(code))) {
      return setProblem(kind === "card" ? "That's a different code. Scan the card you just made." : "That doesn't match. Check each letter against the paper.");
    }
    await keep(kind, kind === "card" ? "Key card" : "Paper key", code);
  };
  const describe = (event: Event) => {
    event.preventDefault();
    update((state) => ({
      ...state, keys: state.keys.map((k) => (k.id === keyId ? { ...k, name: name.trim() || k.name, place: place.trim() } : k)),
    }));
    next("ready");
  };
  const picture = async () => download("offline-key.png", await keyPicture(link, code, "My key"));
  const saved = app.value.keys.find((k) => k.id === keyId);

  return (
    <Dialog title={titles[step]} onClose={onClose}>
      {step === "choose" && (
        <div class="stack">
          <p>Pick something real that can live in another room. To end a session early, you'll have to go to it.</p>
          <button class="row" onClick={() => next("own")}>
            <Icon name="scan" /><span><strong>Scan something at home</strong><small>The barcode on a book or cereal box, or any QR code. Ready in seconds.</small></span>
          </button>
          <button class="row" onClick={() => next("paper")}>
            <Icon name="pen" /><span><strong>Write it on paper</strong><small>A 12-letter code. No camera or printer needed.</small></span>
          </button>
          <button class="row" onClick={() => next("card")}>
            <Icon name="key" /><span><strong>Print a key card</strong><small>Your phone's camera can start and end sessions with it.</small></span>
          </button>
          <button class="row" onClick={() => next("tag")}>
            <Icon name="phone" /><span><strong>Set up an NFC tag</strong><small>Tap a sticker with your phone. Blank tags cost well under a dollar each.</small></span>
          </button>
        </div>
      )}

      {step === "own" && (
        <>
          <Scanner hint="Fill the frame with a barcode or QR code." placeholder="Or type the number under it"
            onRead={(raw) => void keep("code", "My key", raw)} />
          <p class="muted">Pick one that stays put and that you don't have two of. The same product has the same barcode everywhere.</p>
        </>
      )}

      {step === "paper" && (
        <>
          <p class="big-code" aria-label={`Code: ${[...code].join(" ")}`}>{formatCode(code).split("-").map((part) => <span key={part}>{part}</span>)}</p>
          <p>Copy it onto paper. There's no letter O, I or L: those are the numbers 0 and 1. It won't be shown again.</p>
          <button class="button" onClick={() => next("paper-check")}>I've written it down</button>
        </>
      )}
      {step === "paper-check" && <TypedCheck onCheck={(raw) => void check(raw, "paper")} onBack={() => next("paper")} />}

      {step === "card" && (
        <div class="stack">
          <div class="key-preview"><Qr text={link} label="Your key as a QR code" /><code>{formatCode(code)}</code></div>
          <div class="pair">
            <button class="button" onClick={() => print()}>Print</button>
            <button class="button quiet" onClick={() => void picture()}>Save picture</button>
          </div>
          <p class="muted">This is the only time the key is shown. Delete the picture once it's printed, or your key is always in your pocket.</p>
          <button class="button" onClick={() => next("card-check")}>Next: check it works</button>
          {createPortal(<KeySheet link={link} code={code} name="My key" />, document.body)}
        </div>
      )}
      {step === "card-check" && (
        <>
          <Scanner onRead={(raw) => void check(raw, "card")} hint="Scan the printed card." placeholder="Or type the code on the card" />
          <button class="link center" onClick={() => next("card")}>Back to the card</button>
        </>
      )}

      {step === "tag" && <TagSetup link={link} onDone={() => void keep("tag", "NFC tag", code)} />}

      {problem && <p class="notice" role="alert">{problem}</p>}

      {step === "place" && saved && (
        <form class="stack" onSubmit={describe}>
          <p class="good-line"><Icon name="check" />It works, and it's saved.</p>
          <label class="field">What is it?<input value={name} maxLength={40} placeholder="Cereal box" onInput={(e) => setName(e.currentTarget.value)} /></label>
          <label class="field">Where will it live?<input value={place} maxLength={40} placeholder="Somewhere you'd have to get up for" onInput={(e) => setPlace(e.currentTarget.value)} /></label>
          <div class="suggestions">
            {places.map((p) => <button type="button" key={p} class="chip" aria-pressed={p === place} onClick={() => setPlace(p)}>{p}</button>)}
          </div>
          <button class="button">Next</button>
        </form>
      )}

      {step === "ready" && saved && (
        <div class="stack">
          <ol class="steps">
            <li>Take your {saved.name} {saved.place ? `to its place (${saved.place})` : "to another room"} now.</li>
            <li>Come back and press Start.</li>
            <li>To end early, go and {saved.kind === "paper" ? "read the code, then type it here" : saved.kind === "tag" ? "tap the tag" : "scan it"}. If you wait for the timer, you don't need it.</li>
          </ol>
          <button class="button" onClick={() => { lockProfile(); onClose(); go("focus"); }}>Lock {profile.value.name} with it</button>
          <button class="button quiet" onClick={onClose}>Not yet</button>
          <p class="muted">Locked out? You get three emergency unlocks every four weeks.</p>
        </div>
      )}
    </Dialog>
  );
}

function TypedCheck({ onCheck, onBack }: { onCheck: (raw: string) => void; onBack: () => void }) {
  const [text, setText] = useState("");
  return (
    <form class="stack" onSubmit={(e) => { e.preventDefault(); onCheck(text); }}>
      <p>This makes sure you can read your own writing later.</p>
      <input value={text} onInput={(e) => setText(e.currentTarget.value)} aria-label="Key code" placeholder="XXXX-XXXX-XXXX"
        autocomplete="off" autocapitalize="characters" spellcheck={false} />
      <button class="button" disabled={text.replace(/[^a-z0-9]/gi, "").length < 12}>Check it</button>
      <button type="button" class="link center" onClick={onBack}>Show the code again</button>
    </form>
  );
}

function TagSetup({ link, onDone }: { link: string; onDone: () => void }) {
  const [status, setStatus] = useState<"idle" | "waiting" | "failed">("idle");
  const [copied, setCopied] = useState(false);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);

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
            {status === "waiting" ? "Hold the tag to your phone…" : "Write my key to a tag"}
          </button>
          {status === "failed" && <p class="notice" role="alert">That didn't work. Check NFC is on, hold the tag still, and use a tag that isn't locked.</p>}
        </>
      ) : (
        <ol class="steps">
          <li>This browser can't write tags, so use any free NFC writing app.</li>
          <li>Add a link (URL) record with this address: <code class="wrap">{link}</code>
            <button class="button quiet small" onClick={() => void copy(link).then(setCopied)}>{copied ? "Copied" : "Copy"}</button></li>
          <li>Hold the tag to your phone to write it, then come back here.</li>
        </ol>
      )}
      <p class="muted">Afterwards, tapping the tag opens this app and starts or ends your session.</p>
      {isIOS && isInstalled() && <IosNote />}
      {!hasNfc() && <button class="button" onClick={onDone}>I've written it</button>}
    </div>
  );
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    say("Couldn't copy. Select the text and copy it by hand.", "bad");
    return false;
  }
}

export const IosNote = () => (
  <p class="notice">On iPhone, tags and the Camera app always open Safari, and Safari can't see what's in this Home Screen app. To unlock, open this app and tap <strong>Unlock with key</strong>.</p>
);

/** Shown when a key link is opened where that key isn't saved. */
export function NewKeyDialog() {
  const [name, setName] = useState("My key");
  const [copied, setCopied] = useState(false);
  const found = newKey.value;
  if (!found) return null;
  const close = () => (newKey.value = null);
  const add = async (start: boolean) => {
    saveKey(name.trim() || "My key", "card", await hashKey(found.raw));
    close();
    if (start) begin(profile.value);
    else say("Key saved. It's ready to use.", "good");
  };
  return (
    <Dialog title="This key is new here" onClose={close}>
      <form class="stack" onSubmit={(e) => { e.preventDefault(); void add(true); }}>
        <details class="card-box">
          <summary>I'm trying to end a session</summary>
          <p>{isIOS
            ? "It's probably running in your Home Screen app, or in another browser. This page can't see it. Copy the key, open the app where the session is running, tap Unlock with key, and paste it."
            : "It's probably running in another browser or on another device. This page can't see it. Copy the key, go to where the session is running, choose Unlock with key, and paste it."}</p>
          <button type="button" class="button quiet" onClick={() => void copy(keyLink(found.raw.replace(/^.*#key=/i, ""), appUrl())).then(setCopied)}>{copied ? "Copied. Now open the other one" : "Copy the key"}</button>
        </details>
        <p>Or add it here, and it will start and end sessions in this browser.</p>
        <label class="field">Name<input value={name} maxLength={40} onInput={(e) => setName(e.currentTarget.value)} /></label>
        <button class="button">Add and start {profile.value.name}</button>
        <button type="button" class="button quiet" onClick={() => void add(false)}>Just add it</button>
      </form>
    </Dialog>
  );
}
