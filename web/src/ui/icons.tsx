import type { IconName } from "../core/types";

/** Our own line icons, drawn on a 24-unit grid. */
const paths: Record<IconName | UiIcon, string> = {
  key: "M8.5 12.5a4.5 4.5 0 1 1 3.2-1.3L20 19.500M17 16.500l-2.200 2.200M20 19.500l-1.800 1.800",
  book: "M12 6.500C10 5 7 4.500 4 5v13c3-.500 6 0 8 1.500M12 6.500C14 5 17 4.500 20 5v13c-3-.500-6 0-8 1.500M12 6.500v13",
  laptop: "M6 5h12v10H6zM3 19h18",
  moon: "M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z",
  pen: "M5 19l1-4L16 5l3 3L9 18zM14 7l3 3",
  phone: "M8 3.500h8v17H8zM11 17.500h2",
  leaf: "M5 19c0-9 5-14 14-14 0 9-5 14-12 12M5 19c2-5 5-8 9-9",
  people: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.500 19c0-3.500 2.500-5.500 5.500-5.500s5.500 2 5.500 5.500M15.500 5.500a3 3 0 0 1 0 5.500M17 14c2.200.600 3.500 2.300 3.500 5",
  music: "M9 17.500V6l10-2v11.500M9 17.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 15.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z",
  dumbbell: "M7 7v10M4 9.500v5M17 7v10M20 9.500v5M7 12h10",
  chart: "M5 19V11M12 19V5M19 19v-5",
  gear: "M4 7h9M17 7h3M4 17h3M11 17h9M15 9.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400zM9 19.200a2.200 2.200 0 1 0 0-4.400 2.200 2.200 0 0 0 0 4.400z",
  timer: "M12 20.500a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15zM12 9v4l2.500 1.500M9.500 2.500h5",
  plus: "M12 5v14M5 12h14",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.500l4.500 4.500L19 7.500",
  cup: "M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10.500h1.500a2.300 2.300 0 0 1 0 4.600H16M8.500 3.500v2.500M12.500 3.500v2.500",
  sound: "M4 10v4h3.500L12 18V6L7.500 10zM15.500 9.500a3.500 3.500 0 0 1 0 5M18 7a7 7 0 0 1 0 10",
  expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  shield: "M12 3.500l7 2.500v5.500c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6z",
  scan: "M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4M4 12h16",
  streak: "M12 3c1 3.500 5 5.500 5 10a5 5 0 0 1-10 0c0-2 1-3.500 2-4.500.300 1.500 1 2.200 1.800 2.500C10.500 8 11 5.500 12 3z",
  edit: "M5 19h14M6.500 15l.700-3L15 4.200l2.300 2.300-7.800 7.800z",
  star: "M12 4l2.500 5.200 5.700.800-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.800z",
  down: "M6 9.500l6 6 6-6",
  share: "M12 15V4M8 7.500L12 3.500l4 4M6 11v9h12v-9",
  calendar: "M5 6h14v14H5zM5 10.500h14M9 3.500V7M15 3.500V7",
  trash: "M5 7h14M9.500 7V4.500h5V7M7 7l1 12.500h8L17 7",
};

type UiIcon =
  | "chart" | "gear" | "timer" | "plus" | "close" | "check" | "cup" | "sound" | "expand" | "shield"
  | "scan" | "streak" | "edit" | "trash" | "calendar" | "share" | "star" | "down";

export function Icon({ name, size = 24 }: { name: IconName | UiIcon; size?: number }) {
  return (
    <svg class="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

/** The app's mark: the same key as the iPhone app icon. */
export function Mark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 1024 1024" aria-hidden="true">
      <rect width="1024" height="1024" rx="228" fill="#14213d" />
      <g fill="none" stroke="#fca311" stroke-linecap="round">
        <circle cx="384" cy="384" r="125" stroke-width="99" />
        <path d="M526 526 727 727" stroke-width="86" />
        <path d="M668 681 583 766M752 720 667 804" stroke-width="50" />
      </g>
    </svg>
  );
}
