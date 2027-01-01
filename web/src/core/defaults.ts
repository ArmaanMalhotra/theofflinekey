import type { AppState, Profile, Settings } from "./types";
import { t } from "./words";

export const suggestedSites = [
  "youtube.com", "instagram.com", "tiktok.com", "reddit.com", "x.com", "facebook.com",
  "netflix.com", "twitch.tv",
];

export const defaultSettings: Settings = {
  chime: true,
  notify: false,
  watch: "auto",
  sound: "off",
  hideTime: false,
  goalMinutes: 60,
};

export function defaultProfiles(): Profile[] {
  const sites = [...suggestedSites];
  return [
    { id: "focus", name: t`Focus`, icon: "key", minutes: 25, rounds: 1, lock: "easy", breakMinutes: 5, message: t`One thing at a time.`, siteMode: "block", sites, allowed: [] },
    { id: "study", name: t`Study`, icon: "book", minutes: 25, rounds: 4, lock: "wait", breakMinutes: 5, message: t`Read it, close it, say it back.`, siteMode: "block", sites: [...sites], allowed: [] },
    { id: "deep", name: t`Deep work`, icon: "laptop", minutes: 90, rounds: 1, lock: "wait", breakMinutes: 10, message: t`Stay with the hard part.`, siteMode: "block", sites: [...sites], allowed: [] },
    { id: "down", name: t`Phone down`, icon: "phone", minutes: 60, rounds: 1, lock: "easy", breakMinutes: 0, message: t`Leave it here and walk away.`, siteMode: "block", sites: [...sites], allowed: [] },
  ];
}

export function initialState(): AppState {
  return {
    version: 1,
    profiles: defaultProfiles(),
    selectedProfileId: "focus",
    keys: [],
    plans: [],
    pausedUntil: 0,
    waiting: null,
    session: null,
    history: [],
    emergencies: [],
    summaryId: null,
    reviewedWeek: "",
    settings: { ...defaultSettings },
  };
}
