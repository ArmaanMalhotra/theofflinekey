import { useState } from "preact/hooks";
import { emergenciesLeft } from "../core/session";
import { isIOS, isInstalled } from "../platform/device";
import { app, now, say, update } from "../store";
import { Icon } from "./icons";
import { AddKeyDialog, IosNote } from "./key-dialogs";

const kinds = { card: "Printed card", tag: "NFC tag", code: "Code you own" };

export function Keys() {
  const [adding, setAdding] = useState(false);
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
              <span><strong>{k.name}</strong><small>{kinds[k.kind]}</small></span>
              {removing === k.id
                ? <button class="button danger small" onClick={() => remove(k.id)}>Remove</button>
                : <button class="round" aria-label={`Remove ${k.name}`} onClick={() => setRemoving(k.id)}><Icon name="trash" size={20} /></button>}
            </li>
          ))}
        </ul>
      )}
      <button class="button" onClick={() => setAdding(true)}><Icon name="plus" size={20} />{keys.length ? "Add another key" : "Make a key"}</button>
      {isIOS && isInstalled() && keys.length > 0 && <IosNote />}

      <h2>How keys work</h2>
      <ol class="steps">
        <li>Leave the key where you'd have to get up: the kitchen, a drawer, a friend's desk.</li>
        <li>Point your phone's camera at the card, or tap the tag. The app opens and your session starts.</li>
        <li>Do the same to end it. Set a profile to <strong>Only with a key</strong> to make that the only way out before the timer.</li>
      </ol>
      <h2>If you lose it</h2>
      <p>You have {emergenciesLeft(app.value, now.value)} of 3 emergency unlocks right now. Each comes back four weeks after you use it. Timers always end on their own, and sessions with no timer stop after 12 hours.</p>
      {adding && <AddKeyDialog onClose={() => setAdding(false)} />}
    </main>
  );
}
