import type { Profile } from "./core/types";
import { enterFullscreen } from "./platform/device";
import { unlockAudio } from "./platform/sound";
import { begin, isTouch } from "./store";

/** Starts a session from a tap, which is when browsers allow sound and full screen. */
export function launch(profile: Profile, options?: Parameters<typeof begin>[1]): boolean {
  unlockAudio();
  const ok = begin(profile, options);
  if (ok && isTouch()) void enterFullscreen();
  return ok;
}
