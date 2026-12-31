import { useState } from "preact/hooks";
import { emergenciesLeft } from "../core/session";
import { isIOS, isInstalled } from "../platform/device";
import { app, now, say, update } from "../store";
import { Icon } from "./icons";
import { AddKeyDialog, IosNote, KeyScanDialog } from "./key-dialogs";

const kinds = { card: "Printed card", tag: "NFC tag", code: "Something at home", paper: "Written down" };

export function Keys() {
  const [adding, setAdding] = useState(false);
  const [testing, setTesting] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const { keys } = app.value;
  const remove = (id: string) => {
    update((state) => ({ ...state, keys: state.keys.filter((k) => k.id !== id) }));
    setRemoving(null);
    say("Key removed.");
  };
  return (
    <main>
      <h1>Keys</h1>
      <p class="lead">A key is something real you have to walk to. Leave it in another room, and stopping takes a walk instead of a tap.</p>
      {keys.length > 0 && (
        <ul class="list">
          {keys.map((k) => (
            <li key={k.id}>
              <Icon name="key" />
              <span><strong>{k.name}</strong><small>{k.place || kinds[k.kind]}</small></span>
              {removing === k.id
                ? <button class="button danger small" onClick={() => remove(k.id)}>Remove</button>
                : <button class="round" aria-label={`Remove ${k.name}`} onClick={() => setRemoving(k.id)}><Icon name="trash" size={20} /></button>}
            </li>
          ))}
        </ul>
      )}
      <button class="button" onClick={() => setAdding(true)}><Icon name="plus" size={20} />{keys.length ? "Add another key" : "Make a key"}</button>
      {keys.length > 0 && <button class="button quiet" onClick={() => setTesting(true)}><Icon name="scan" size={20} />Test a key</button>}
      {isIOS && isInstalled() && keys.length > 0 && <IosNote />}

      <h2>How keys work</h2>
      <ol class="steps">
        <li>Pick a key: a barcode at home, a code on paper, a printed card or an NFC tag. Leave it where you'd have to get up.</li>
        <li>On the Focus page, choose <strong>With a key</strong> and press Start.</li>
        <li>To end early, go to your key and tap <strong>Unlock with key</strong>. A printed card or tag also works straight from your phone's camera or a tap.</li>
      </ol>
      <h2>If you lose it</h2>
      <p>Use an emergency unlock: tap <strong>Unlock with key</strong>, then <strong>I can't get to my key</strong>. Afterwards, remove the lost key here and make a new one.</p>
      <p>You have {emergenciesLeft(app.value, now.value)} of 3 emergency unlocks right now. Each comes back four weeks after you use it. Timers always end on their own, and sessions with no timer stop after 12 hours.</p>
      {testing && <KeyScanDialog test onClose={() => setTesting(false)} />}
      {adding && <AddKeyDialog onClose={() => setAdding(false)} />}
    </main>
  );
}
