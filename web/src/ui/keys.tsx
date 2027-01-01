import { useState } from "preact/hooks";
import { emergenciesLeft } from "../core/session";
import { isIOS, isInstalled } from "../platform/device";
import { app, now } from "../store";
import { Icon } from "./icons";
import { AddKeyDialog, EditKeyDialog, IosNote, KeyScanDialog } from "./key-dialogs";
import { t } from "../core/words";
import { tx } from "./tx";

const kinds = () => ({ card: t`Printed card`, tag: t`NFC tag`, code: t`Something at home`, paper: t`Written down` });

export function Keys() {
  const [adding, setAdding] = useState(false);
  const [testing, setTesting] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const { keys } = app.value;
  const edited = keys.find((k) => k.id === editing);
  return (
    <main>
      <h1>{t`Keys`}</h1>
      <p class="lead">{t`A key is something real you have to walk to. Leave it in another room, and stopping takes a walk instead of a tap.`}</p>
      {keys.length > 0 && (
        <ul class="list">
          {keys.map((k) => (
            <li key={k.id}>
              <Icon name="key" />
              <span><strong>{k.name}</strong><small>{[kinds()[k.kind], k.place].filter(Boolean).join(", ")}</small></span>
              <button class="round" aria-label={t`Edit ${k.name}`} onClick={() => setEditing(k.id)}><Icon name="edit" size={20} /></button>
            </li>
          ))}
        </ul>
      )}
      <button class="button" onClick={() => setAdding(true)}><Icon name="plus" size={20} />{keys.length ? t`Add another key` : t`Make a key`}</button>
      {keys.length > 0 && <button class="button quiet" onClick={() => setTesting(true)}><Icon name="scan" size={20} />{t`Test a key`}</button>}
      {isIOS && isInstalled() && keys.length > 0 && <IosNote />}

      <h2>{t`How keys work`}</h2>
      <ol class="steps">
        <li>{t`Pick a key: a barcode at home, a code on paper, a printed card or an NFC tag. Leave it where you'd have to get up.`}</li>
        <li>{tx`On the Focus page, choose ${<strong>With a key</strong>} and press Start.`}</li>
        <li>{tx`To end early, go to your key and tap ${<strong>Unlock with key</strong>}. A printed card or tag also works straight from your phone's camera or a tap.`}</li>
      </ol>
      <h2>{t`If you lose it`}</h2>
      <p>{tx`Use an emergency unlock: tap ${<strong>Unlock with key</strong>}, then ${<strong>I can't get to my key</strong>}. Afterwards, open the lost key here, remove it, and make a new one.`}</p>
      <p>{t`You have ${emergenciesLeft(app.value, now.value)} of 3 emergency unlocks right now. Each comes back four weeks after you use it. Timers always end on their own, and sessions with no timer stop after 12 hours.`}</p>
      {testing && <KeyScanDialog test onClose={() => setTesting(false)} />}
      {edited && <EditKeyDialog item={edited} onClose={() => setEditing(null)} />}
      {adding && <AddKeyDialog onClose={() => setAdding(false)} />}
    </main>
  );
}
