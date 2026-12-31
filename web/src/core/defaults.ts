import type { AppState, Profile, Settings } from "./types";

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
    { id: "focus", name: "Focus", icon: "key", minutes: 25, rounds: 1, lock: "easy", breakMinutes: 5, message: "One thing at a time.", sites },
    { id: "study", name: "Study", icon: "book", minutes: 25, rounds: 4, lock: "wait", breakMinutes: 5, message: "Read it, close it, say it back.", sites: [...sites] },
    { id: "deep", name: "Deep work", icon: "laptop", minutes: 90, rounds: 1, lock: "wait", breakMinutes: 10, message: "Stay with the hard part.", sites: [...sites] },
    { id: "down", name: "Phone down", icon: "phone", minutes: 60, rounds: 1, lock: "easy", breakMinutes: 0, message: "Leave it here and walk away.", sites: [...sites] },
  ];
}

export function initialState(): AppState {
  return {
    version: 1,
    profiles: defaultProfiles(),
    selectedProfileId: "focus",
    keys: [],
    plans: [],
    session: null,
    history: [],
    emergencies: [],
    summaryId: null,
    reviewedWeek: "",
    settings: { ...defaultSettings },
  };
}
