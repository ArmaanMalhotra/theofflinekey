import { useState } from "preact/hooks";
import { suggestedSites } from "../core/defaults";
import { duration } from "../core/format";
import { MINUTE, possibleRounds } from "../core/session";
import { totalMinutes } from "../core/plans";
import { parseSites } from "../core/sites";
import { maxRounds } from "../core/storage";
import { iconNames } from "../core/types";
import type { LockLevel, Profile, SiteMode } from "../core/types";
import { app, say, update } from "../store";
import { Dialog } from "./dialog";
import { Icon } from "./icons";
import { ShareProfileDialog } from "./share";
import { t } from "../core/words";
import { tx } from "./tx";

const locks = (): { value: LockLevel; title: string; text: string }[] => [
  { value: "easy", title: t`Any time`, text: t`One tap to confirm.` },
  { value: "wait", title: t`After a wait`, text: t`30 seconds the first time you ask, longer each time after.` },
  { value: "key", title: t`Only with a key`, text: t`Scan or tap your key, or let the timer finish. Three emergency unlocks every four weeks.` },
];

const blank = (): Profile => ({
  id: crypto.randomUUID(), name: "", icon: "leaf", minutes: 30, rounds: 1, lock: "easy", breakMinutes: 5, message: "", siteMode: "block", sites: [...suggestedSites], allowed: [],
});

export function ProfileEditor({ profile, onClose }: { profile: Profile | null; onClose: () => void }) {
  const [draft, setDraft] = useState<Profile>(profile ?? blank);
  const [lists, setLists] = useState({ block: draft.sites.join("\n"), allow: draft.allowed.join("\n") });
  const mode = draft.siteMode;
  const [sharing, setSharing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const set = (patch: Partial<Profile>) => setDraft({ ...draft, ...patch });
  const { rejected } = parseSites(lists[mode]);
  const only = app.value.profiles.length === 1;

  const store = (event: Event) => {
    event.preventDefault();
    const saved = { ...draft, name: draft.name.trim() || t`Focus`, sites: parseSites(lists.block).sites, allowed: parseSites(lists.allow).sites };
    update((state) => ({
      ...state,
      selectedProfileId: saved.id,
      profiles: state.profiles.some((p) => p.id === saved.id)
        ? state.profiles.map((p) => (p.id === saved.id ? saved : p))
        : [...state.profiles, saved],
    }));
    onClose();
  };
  const remove = () => {
    update((state) => {
      const profiles = state.profiles.filter((p) => p.id !== draft.id);
      const plans = state.plans.filter((p) => p.profileId !== draft.id);
      return profiles.length ? { ...state, profiles, plans, selectedProfileId: profiles[0]!.id } : state;
    });
    say(t`${draft.name} deleted. Its history is kept.`);
    onClose();
  };

  if (sharing && profile) return <ShareProfileDialog shared={profile} onClose={onClose} />;
  return (
    <Dialog key="edit" title={profile ? t`Edit ${profile.name}` : t`New profile`} onClose={onClose}>
      <form class="form" onSubmit={store}>
        <label>{t`Name`}<input value={draft.name} maxLength={40} required onInput={(e) => set({ name: e.currentTarget.value })} /></label>
        <fieldset>
          <legend>{t`Icon`}</legend>
          <div class="icon-grid">
            {iconNames.map((name) => (
              <button type="button" key={name} class={name === draft.icon ? "on" : ""} aria-pressed={name === draft.icon}
                aria-label={name} onClick={() => set({ icon: name })}><Icon name={name} /></button>
            ))}
          </div>
        </fieldset>
        <div class="trio">
          <label>{t`Length in minutes`}
            <input type="number" min={1} max={1440} value={draft.minutes ?? ""} disabled={draft.minutes === null} required={draft.minutes !== null}
              onInput={(e) => { const v = e.currentTarget.valueAsNumber; if (v >= 1) set({ minutes: Math.min(1440, Math.round(v)) }); }} />
          </label>
          <label>{t`Rounds`}
            <input type="number" min={1} max={maxRounds} value={draft.minutes === null ? 1 : draft.rounds} disabled={draft.minutes === null}
              onInput={(e) => { const v = e.currentTarget.valueAsNumber; if (v >= 1) set({ rounds: Math.min(maxRounds, Math.round(v)) }); }} />
          </label>
          <label>{t`Break minutes`}
            <input type="number" min={0} max={120} value={draft.breakMinutes}
              onInput={(e) => { const v = e.currentTarget.valueAsNumber; if (v >= 0) set({ breakMinutes: Math.min(120, Math.round(v)) }); }} />
          </label>
        </div>
        <p class="muted">{possibleRounds(draft.rounds, draft.minutes) > 1
          ? `${draft.breakMinutes ? t`Breaks of ${draft.breakMinutes} min start by themselves between rounds.` : t`Rounds run back to back.`} ${t`${duration(totalMinutes(draft) * MINUTE)} in all.`}`
          : draft.breakMinutes ? t`Take your break time whenever you like.` : t`No breaks.`}</p>
        <label class="switch"><input type="checkbox" checked={draft.minutes === null}
          onChange={(e) => set({ minutes: e.currentTarget.checked ? null : 30 })} />{t`No timer: run until I end it`}</label>
        <fieldset>
          <legend>{t`Ending early`}</legend>
          {locks().map((l) => (
            <label class="option" key={l.value}>
              <input type="radio" name="lock" checked={draft.lock === l.value} onChange={() => set({ lock: l.value })} />
              <span><strong>{l.title}</strong><small>{l.text}</small></span>
            </label>
          ))}
          {draft.lock === "key" && app.value.keys.length === 0 && (
            <p class="notice">{tx`You don't have a key yet, so only the timer or an emergency unlock will end it. ${<a href="#/keys">Make a key</a>}`}</p>
          )}
        </fieldset>
        <label>{t`Message during the session`}<input value={draft.message} maxLength={140} onInput={(e) => set({ message: e.currentTarget.value })} /></label>
        <details>
          <summary>{t`Websites on a computer`}</summary>
          <div class="stack">
            <label>{t`During a session`}
              <select value={mode} onChange={(e) => set({ siteMode: e.currentTarget.value as SiteMode })}>
                <option value="block">{t`Block these websites`}</option>
                <option value="allow">{t`Block everything except these`}</option>
              </select>
            </label>
            <label>{t`One per line`}
              <textarea rows={5} value={lists[mode]} onInput={(e) => setLists({ ...lists, [mode]: e.currentTarget.value })} spellcheck={false} />
            </label>
          </div>
          {mode === "allow" && <p class="muted">{t`Include the sites you sign in through, such as accounts.google.com.`}</p>}
          {rejected.length > 0 && <p class="notice">{t`Not website addresses, so they'll be left out: ${rejected.join(", ")}`}</p>}
          <p class="muted">{tx`Needs the free ${<a href="#/blocker">browser extension</a>}. Without it, this list does nothing.`}</p>
        </details>
        <button class="button">{t`Save`}</button>
        {profile && <button type="button" class="link center" onClick={() => setSharing(true)}><Icon name="share" size={18} />{t`Share this profile`}</button>}
        {profile && !only && (confirming
          ? <button type="button" class="button danger" onClick={remove}>{t`Delete ${profile.name} for good`}</button>
          : <button type="button" class="link center" onClick={() => setConfirming(true)}><Icon name="trash" size={18} />{t`Delete profile`}</button>)}
      </form>
    </Dialog>
  );
}
