/** How hard it is to end a session before its timer runs out. */
export type LockLevel = "easy" | "wait" | "key";

export const iconNames = [
  "key", "book", "laptop", "moon", "pen", "phone", "leaf", "people", "music", "dumbbell",
] as const;
export type IconName = (typeof iconNames)[number];

export interface Profile {
  id: string;
  name: string;
  icon: IconName;
  /** null means open-ended. */
  minutes: number | null;
  lock: LockLevel;
  /** Break time shared across the whole session. 0 turns breaks off. */
  breakMinutes: number;
  /** Shown during the session. */
  message: string;
  /** Domains the browser extension blocks during a session. */
  sites: string[];
}

export interface KeyItem {
  id: string;
  name: string;
  /** "code" is anything already lying around: a barcode, a QR code on a parcel. */
  kind: "card" | "tag" | "code" | "paper";
  /** Where it lives, as a reminder. */
  place: string;
  /** SHA-256 of the key's code. The code itself is never stored. */
  hash: string;
  createdAt: number;
}

export interface Span {
  start: number;
  end: number;
}

export interface Away extends Span {
  /** null until the person says what happened. */
  reason: "offline" | "distracted" | null;
}

export interface Session {
  id: string;
  profileId: string;
  profileName: string;
  icon: IconName;
  message: string;
  intention: string;
  lock: LockLevel;
  sites: string[];
  startedAt: number;
  minutes: number | null;
  breakAllowanceMs: number;
  breaks: Span[];
  /** Set while on a break. `end` is when the allowance runs out. */
  currentBreak: Span | null;
  /** Whether leaving this screen is noticed. */
  watch: boolean;
  hiddenSince: number | null;
  aways: Away[];
  /** "Wait" lock: when ending becomes possible, and how many times it was asked for. */
  stopReadyAt: number | null;
  stopRequests: number;
  emergencyReadyAt: number | null;
}

export type Outcome = "completed" | "ended" | "key" | "emergency" | "limit";

export interface SessionRecord {
  id: string;
  profileId: string;
  profileName: string;
  icon: IconName;
  intention: string;
  startedAt: number;
  endedAt: number;
  plannedMinutes: number | null;
  focusMs: number;
  breakMs: number;
  distractedMs: number;
  timesLeft: number;
  outcome: Outcome;
}

export type SoundName = "off" | "brown" | "rain" | "waves";

export interface Settings {
  chime: boolean;
  notify: boolean;
  /** "auto" watches on phones and tablets only: on a computer, leaving the tab is normal work. */
  watch: "auto" | "on" | "off";
  sound: SoundName;
  hideTime: boolean;
  goalMinutes: number;
}

export interface AppState {
  version: 1;
  profiles: Profile[];
  selectedProfileId: string;
  keys: KeyItem[];
  session: Session | null;
  history: SessionRecord[];
  /** When each emergency unlock was used. */
  emergencies: number[];
  /** The finished session whose summary hasn't been dismissed. */
  summaryId: string | null;
  settings: Settings;
}
