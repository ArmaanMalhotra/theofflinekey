import { signal } from "@preact/signals";
import { readProfileLink, readTogetherLink } from "./core/links";
import type { Invitation, SharedProfile } from "./core/links";
import { app, say } from "./store";
import { t } from "./core/words";

/** What a link brought, waiting for a yes or no. Opening a link never changes anything by itself. */
export const incoming = signal<{ profile: SharedProfile } | { invitation: Invitation } | null>(null);

export function handleSharedLink() {
  const hash = location.hash;
  if (!/^#(profile|together)=/.test(hash)) return;
  history.replaceState(null, "", location.pathname + location.search);
  if (app.value.session) return say(t`You're in a session. Open that link again when it's over.`);
  const profile = readProfileLink(hash);
  const invitation = readTogetherLink(hash, Date.now());
  if (profile) incoming.value = { profile };
  else if (invitation) incoming.value = { invitation };
  else say(t`That link is damaged or incomplete. Ask for it again.`, "bad");
}
