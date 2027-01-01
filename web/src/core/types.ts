/** How hard it is to end a session before its timer runs out. */
export type LockLevel = "easy" | "wait" | "key";

export type SiteMode = "block" | "allow";

export const iconNames = [
  "key", "book", "laptop", "moon", "pen", "phone", "leaf", "people", "music", "dumbbell",
] as const;
export type IconName = (typeof iconNames)[number];

export interface Profile {
  id: string;
  name: string;
  icon: IconName;
  /** Length of one round. null means open-ended. */
  minutes: number | null;
  /** How many times to focus, with a break in between. */
  rounds: number;
  lock: LockLevel;
  /** One round: break time to use whenever you like. Several: the length of the break between them. */
  breakMinutes: number;
  /** Shown during the session. */
  message: string;
  /** What the browser extension does during a session: block `sites`, or everything except `allowed`. */
  siteMode: SiteMode;
  sites: string[];
  allowed: string[];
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
  siteMode: SiteMode;
  /** Empty when only `allowed` is open, so an older extension blocks nothing rather than the wrong sites. */
  sites: string[];
  allowed: string[];
  startedAt: number;
  /** Length of one round. */
  minutes: number | null;
  rounds: number;
  /** One round: shared allowance. Several: the length of each break, which starts by itself. */
  breakAllowanceMs: number;
  /** With several rounds, one per finished round. */
  breaks: Span[];
  /** Set while on a break. `end` is when it runs out. */
  currentBreak: Span | null;
  /** Whether leaving this screen is noticed. */
  watch: boolean;
  hiddenSince: number | null;
  /** Focus time that had already passed, with nothing blocked, when this session was joined. */
  missedMs: number;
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
  /** Times they started the wait to stop, then carried on. */
  stayed: number;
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

/** A weekly time to start a profile. */
export interface Plan {
  id: string;
  profileId: string;
  /** 0 is Sunday. */
  days: number[];
  /** Local time, "16:30". */
  time: string;
  /** The last start time that was answered, so it isn't asked about twice. */
  answeredAt: number;
  /** Starts without a tap, if this page is open or the website blocker is keeping watch. */
  auto: boolean;
}

export interface AppState {
  version: 1;
  profiles: Profile[];
  selectedProfileId: string;
  keys: KeyItem[];
  plans: Plan[];
  /** Plans do nothing before this moment, for a holiday. */
  pausedUntil: number;
  /** An agreed start with someone else. */
  waiting: { at: number; profile: Profile } | null;
  session: Session | null;
  history: SessionRecord[];
  /** When each emergency unlock was used. */
  emergencies: number[];
  /** The finished session whose summary hasn't been dismissed. */
  summaryId: string | null;
  /** The Monday ("2026-01-05") of the last week that was reviewed. */
  reviewedWeek: string;
  settings: Settings;
}
