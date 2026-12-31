import { useState } from "preact/hooks";
import { duration } from "../core/format";
import { MINUTE, possibleRounds } from "../core/session";
import type { Profile } from "../core/types";
import { app, update } from "../store";
import { Dialog } from "./dialog";
import { Icon } from "./icons";
import { ProfileEditor } from "./profile-editor";

const locks = { easy: "end any time", wait: "wait to end early", key: "needs your key" };

function summary(p: Profile): string {
  const rounds = possibleRounds(p.rounds, p.minutes);
  const length = p.minutes === null ? "No timer" : rounds > 1 ? `${rounds} × ${p.minutes} min` : duration(p.minutes * MINUTE);
  return `${length}, ${locks[p.lock]}`;
}

export function ProfilePicker({ onClose }: { onClose: () => void }) {
  const [editing, setEditing] = useState<Profile | "new" | null>(null);
  const { profiles, selectedProfileId } = app.value;
  const choose = (id: string) => {
    update((state) => ({ ...state, selectedProfileId: id }));
    onClose();
  };
  if (editing) return <ProfileEditor key="editor" profile={editing === "new" ? null : editing} onClose={onClose} />;
  return (
    <Dialog key="list" title="Profiles" onClose={onClose}>
      <ul class="list picker">
        {profiles.map((p) => (
          <li key={p.id}>
            <button class="pick" aria-current={p.id === selectedProfileId ? "true" : undefined} onClick={() => choose(p.id)}>
              <Icon name={p.icon} /><span><strong>{p.name}</strong><small>{summary(p)}</small></span>
              {p.id === selectedProfileId && <Icon name="check" size={20} />}
            </button>
            <button class="round" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}><Icon name="edit" size={20} /></button>
          </li>
        ))}
      </ul>
      <button class="button quiet" onClick={() => setEditing("new")}><Icon name="plus" size={20} />New profile</button>
    </Dialog>
  );
}
