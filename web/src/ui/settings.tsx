import { useRef } from "preact/hooks";
import { duration } from "../core/format";
import { MINUTE } from "../core/session";
import { backupFile, mergeBackup, readBackup } from "../core/storage";
import type { Settings as Values, SoundName } from "../core/types";
import { allowNotifications, blockerVersion, download, installPrompt, isIOS, isInstalled } from "../platform/device";
import { chime, playSound } from "../platform/sound";
import { app, say, update } from "../store";
import { Icon } from "./icons";
import { plural, spoken, t } from "../core/words";
import { chooseLanguage, chosenLanguage, languages } from "../platform/language";
import { tx } from "./tx";

export function Settings() {
  const { settings } = app.value;
  const file = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Values>) => update((state) => ({ ...state, settings: { ...state.settings, ...patch } }));

  const setNotify = async (on: boolean) => {
    if (on && !(await allowNotifications())) return say(t`Notifications are blocked for this site in your browser.`, "bad");
    set({ notify: on });
  };
  const backUp = () =>
    download("offline-key-backup.json", new Blob([backupFile(app.value)], { type: "application/json" }));
  const restore = async (input: HTMLInputElement) => {
    const chosen = input.files?.[0];
    input.value = "";
    if (!chosen) return;
    const backup = readBackup(await chosen.text());
    if (!backup) return say(t`That file isn't an Offline Key backup.`, "bad");
    if (backup === "newer") return say(t`That backup is from a newer version of this app. Reload this page to update, then try again.`, "bad");
    const before = app.value.history.length;
    update((state, at) => mergeBackup(state, backup, at));
    say(t`Restored. ${plural(app.value.history.length - before, "session")} added.`, "good");
  };

  return (
    <main>
      <h1>{t`Settings`}</h1>
      <section class="group">
        <label class="setting"><span>{t`Daily goal`}<small>{t`Fills the ring on the Focus page`}</small></span>
          <select value={settings.goalMinutes} onChange={(e) => set({ goalMinutes: Number(e.currentTarget.value) })}>
            {[...new Set([15, 30, 60, 90, 120, 180, 240, 360, settings.goalMinutes])].sort((a, b) => a - b).map((m) => (
              <option key={m} value={m}>{duration(m * MINUTE)}</option>
            ))}
          </select>
        </label>
        <label class="setting"><span>{t`Notice when I leave`}<small>{t`Asks what happened when you come back`}</small></span>
          <select value={settings.watch} onChange={(e) => set({ watch: e.currentTarget.value as Values["watch"] })}>
            <option value="auto">{t`On phones`}</option><option value="on">{t`Always`}</option><option value="off">{t`Never`}</option>
          </select>
        </label>
        <label class="setting"><span>{t`Background sound`}</span>
          <select value={settings.sound} onChange={(e) => {
            const sound = e.currentTarget.value as SoundName;
            set({ sound });
            playSound(sound);
            setTimeout(() => { if (!app.value.session) playSound("off"); }, 4000);
          }}>
            <option value="off">{t`Off`}</option><option value="brown">{t`Low hum`}</option><option value="rain">{t`Rain`}</option><option value="waves">{t`Waves`}</option>
          </select>
        </label>
        <label class="setting"><span>{t`Chime at the end`}</span>
          <input type="checkbox" checked={settings.chime} onChange={(e) => { set({ chime: e.currentTarget.checked }); if (e.currentTarget.checked) chime(); }} />
        </label>
        <label class="setting"><span>{t`Notification at the end`}<small>{t`Phones can delay it while the screen is off`}</small></span>
          <input type="checkbox" checked={settings.notify} onChange={(e) => {
            const box = e.currentTarget;
            void setNotify(box.checked).then(() => (box.checked = app.value.settings.notify));
          }} />
        </label>
        <label class="setting"><span>{t`Language`}</span>
          <select value={chosenLanguage()} onChange={(e) => chooseLanguage(e.currentTarget.value)}>
            <option value="">{t`Automatic`}</option>
            {Object.entries(languages).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
          </select>
        </label>
      </section>

      {spoken() !== "en" && <p class="muted">{tx`A machine made this translation, and no one has checked it yet. ${<a href="https://github.com/ArmaanMalhotra/theofflinekey/issues/new?template=03-translation.yml">Suggest a correction</a>}`}</p>}

      <Install />

      <h2>{t`Your data`}</h2>
      <p>{t`Everything stays in this browser. There's no account and nothing is sent anywhere. Clearing your browser's site data erases it, so keep a backup if your history matters to you.`}</p>
      {isIOS && !isInstalled() && <p class="notice">{t`Safari can clear this data if you don't open the page for about a week. The Home Screen app keeps it. To move over, save a backup here, then restore it in the app.`}</p>}
      <div class="pair">
        <button class="button quiet" onClick={backUp}>{t`Save a backup`}</button>
        <button class="button quiet" onClick={() => file.current!.click()}>{t`Restore`}</button>
      </div>
      <input ref={file} type="file" accept="application/json,.json" hidden aria-label={t`Backup file`} onChange={(e) => void restore(e.currentTarget)} />

      <h2>{t`More`}</h2>
      <nav class="stack" aria-label={t`More`}>
        <a class="row" href="#/blocker"><Icon name="shield" /><span><strong>{t`Website blocker for computers`}</strong><small>{blockerVersion.value ? t`Connected, version ${blockerVersion.value}` : t`Free browser extension`}</small></span></a>
        <a class="row" href="#/about"><Icon name="key" /><span><strong>{t`What it can and can't do`}</strong><small>{t`Limits, privacy and credits`}</small></span></a>
      </nav>
    </main>
  );
}

function Install() {
  if (isInstalled()) return null;
  const prompt = installPrompt.value;
  if (!prompt && !isIOS) return null;
  return (
    <section class="card-box">
      <h2>{t`Add it to your Home Screen`}</h2>
      <p>{t`It opens full screen and works with no internet.`}</p>
      {prompt
        ? <button class="button" onClick={() => void prompt.prompt().then(() => (installPrompt.value = null))}>{t`Install`}</button>
        : <p>{tx`In Safari, tap ${<strong>Share</strong>}, then ${<strong>Add to Home Screen</strong>}. The installed app keeps its own data, separate from Safari's. Tags and the Camera app open Safari, so in the installed app you unlock with its own scanner.`}</p>}
    </section>
  );
}
