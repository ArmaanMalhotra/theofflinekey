import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { createPortal } from "preact/compat";
import { formatCode, hashKey, keyLink, makeCode } from "../core/keys";
import type { KeyItem } from "../core/types";
import { newKey, turnKey } from "../keyturn";
import { appUrl, download, isIOS, isInstalled } from "../platform/device";
import { hasNfc, writeTag } from "../platform/nfc";
import { readsBarcodes } from "../platform/scan";
import { app, begin, profile, say, update } from "../store";
import { Dialog } from "./dialog";
import { Icon } from "./icons";
import { KeySheet, Qr, keyPicture } from "./qr";
import { Scanner } from "./scanner";

function saveKey(name: string, kind: KeyItem["kind"], hash: string) {
  let added = false;
  update((state) => {
    if (state.session || state.keys.some((k) => k.hash === hash)) return state;
    added = true;
    const key = { id: crypto.randomUUID(), name: name.trim() || "My key", kind, hash, createdAt: Date.now() };
    return { ...state, keys: [...state.keys, key] };
  });
  // Ask the browser not to clear a key someone has printed.
  void navigator.storage?.persist?.().catch(() => {});
  say(added ? "Key saved. It's ready to use." : "That key is already saved.", added ? "good" : "plain");
}

/** Reads a key to start a session (from Home) or end one (from the lock view). */
export function KeyScanDialog({ onClose }: { onClose: () => void }) {
  const running = app.value.session !== null;
  const [message, setMessage] = useState("");
  const read = async (raw: string) => {
    const turn = await turnKey(raw);
    if (turn === "ended") say("Unlocked with your key.", "good");
    if (turn === "unknown") setMessage(running ? "That's not one of your keys." : "That key isn't saved here. Add it on the Keys page first.");
    if (turn === "ended" || turn === "started") onClose();
  };
  return (
    <Dialog title={running ? "Unlock with your key" : `Start ${profile.value.name} with a key`} onClose={onClose}>
      <Scanner onRead={(raw) => void read(raw)} hint="Point the camera at your key." />
      {message && <p class="notice" role="alert">{message}</p>}
    </Dialog>
  );
}

type Step = "choose" | "card" | "check" | "tag" | "own" | "name";

export function AddKeyDialog({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>("choose");
  const [name, setName] = useState("My key");
  const [problem, setProblem] = useState("");
  const [ownHash, setOwnHash] = useState("");
  const [barcodes, setBarcodes] = useState(false);
  const code = useMemo(() => makeCode(), []);
  const link = keyLink(code, appUrl());
  useEffect(() => void readsBarcodes().then(setBarcodes), []);

  const finish = async (kind: KeyItem["kind"], hash?: string) => {
    saveKey(name, kind, hash ?? (await hashKey(code)));
    onClose();
  };
  const check = async (raw: string) => {
    if ((await hashKey(raw)) === (await hashKey(code))) await finish("card");
    else setProblem("That's a different code. Scan the card you just made.");
  };
  const picture = async () => download("offline-key.png", await keyPicture(link, code, name || "My key"));
  const titles: Record<Step, string> = {
    choose: "Add a key", card: "Print your key", check: "Check it works", tag: "Set up an NFC tag",
    own: "Use a code you own", name: "Name your key",
  };

  return (
    <Dialog title={titles[step]} onClose={onClose}>
      {step === "choose" && (
        <div class="stack">
          <button class="row" onClick={() => setStep("card")}>
            <Icon name="key" /><span><strong>Print a key card</strong><small>Free. Works with every phone and any computer with a camera.</small></span>
          </button>
          <button class="row" onClick={() => setStep("tag")}>
            <Icon name="phone" /><span><strong>Set up an NFC tag</strong><small>Tap a sticker to start and end sessions. Blank tags cost well under a dollar each.</small></span>
          </button>
          <button class="row" onClick={() => setStep("own")}>
            <Icon name="scan" /><span><strong>Use a code you own</strong><small>No printer? Use {barcodes ? "a barcode or QR code" : "a QR code"} on something at home.</small></span>
          </button>
        </div>
      )}

      {step === "card" && (
        <div class="stack">
          <label class="field">Name<input value={name} maxLength={26} onInput={(e) => setName(e.currentTarget.value)} /></label>
          <div class="key-preview"><Qr text={link} label="Your key as a QR code" /><code>{formatCode(code)}</code></div>
          <div class="pair">
            <button class="button" onClick={() => print()}>Print</button>
            <button class="button quiet" onClick={() => void picture()}>Save picture</button>
          </div>
          <p class="muted">This is the only time the key is shown. Don't keep the picture on your phone, or your key is always in your pocket.</p>
          <button class="button" onClick={() => setStep("check")}>Next: check it works</button>
          {createPortal(<KeySheet link={link} code={code} name={name || "My key"} />, document.body)}
        </div>
      )}

      {step === "check" && (
        <>
          <Scanner onRead={(raw) => void check(raw)} hint="Scan the printed card." />
          {problem && <p class="notice" role="alert">{problem}</p>}
          <button class="link center" onClick={() => setStep("card")}>Back to the card</button>
        </>
      )}

      {step === "tag" && <TagSetup link={link} name={name} setName={setName} onDone={() => void finish("tag")} />}

      {step === "own" && (
        <>
          <Scanner typed={false} hint={barcodes ? "Scan a barcode or QR code that stays in one place." : "Scan a QR code that stays in one place: a router, a parcel, a poster."}
            onRead={(raw) => void hashKey(raw).then((hash) => { setOwnHash(hash); setStep("name"); })} />
          <p class="muted">Codes on products aren't secret: the same product has the same code everywhere.</p>
        </>
      )}

      {step === "name" && (
        <form class="stack" onSubmit={(e) => { e.preventDefault(); void finish("code", ownHash); }}>
          <p class="good-line"><Icon name="check" />Got it.</p>
          <label class="field">Where is it?<input value={name} maxLength={26} onInput={(e) => setName(e.currentTarget.value)} /></label>
          <button class="button">Save key</button>
        </form>
      )}
    </Dialog>
  );
}

function TagSetup({ link, name, setName, onDone }: {
  link: string; name: string; setName: (name: string) => void; onDone: () => void;
}) {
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
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      say("Couldn't copy. Select the link and copy it by hand.", "bad");
    }
  };

  return (
    <div class="stack">
      <label class="field">Name<input value={name} maxLength={26} onInput={(e) => setName(e.currentTarget.value)} /></label>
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
            <button class="button quiet small" onClick={() => void copy()}>{copied ? "Copied" : "Copy"}</button></li>
          <li>Hold the tag to your phone to write it, then come back here.</li>
        </ol>
      )}
      <p class="muted">Afterwards, tapping the tag opens this app and starts or ends your session. Do that in the same browser you're using now.</p>
      {isIOS && isInstalled() && <IosNote />}
      {!hasNfc() && <button class="button" onClick={onDone}>I've written it</button>}
    </div>
  );
}

export const IosNote = () => (
  <p class="notice">On iPhone, tags and the Camera app open Safari, which keeps separate data from this Home Screen app. Scan keys from inside this app, or use The Offline Key in Safari.</p>
);

/** Shown when someone opens a key link this device doesn't know. */
export function NewKeyDialog() {
  const [name, setName] = useState("My key");
  const found = newKey.value;
  if (!found) return null;
  const close = () => (newKey.value = null);
  const add = (start: boolean) => {
    saveKey(name, "card", found.hash);
    close();
    if (start) begin(profile.value);
  };
  return (
    <Dialog title="New key" onClose={close}>
      <form class="stack" onSubmit={(e) => { e.preventDefault(); add(true); }}>
        <p>This key isn't saved on this device yet. Add it, and it will start and end your sessions here.</p>
        <label class="field">Name<input value={name} maxLength={26} onInput={(e) => setName(e.currentTarget.value)} /></label>
        <button class="button">Add and start {profile.value.name}</button>
        <button type="button" class="button quiet" onClick={() => add(false)}>Just add it</button>
      </form>
    </Dialog>
  );
}
