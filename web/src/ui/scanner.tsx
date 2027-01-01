import { useEffect, useRef, useState } from "preact/hooks";
import { isInstalled, isIOS } from "../platform/device";
import { hasNfc, readTags } from "../platform/nfc";
import { scan } from "../platform/scan";
import type { CameraProblem } from "../platform/scan";
import { t } from "../core/words";

/** How to undo a "Don't Allow", in the words this device uses. */
function cameraHelp(): string {
  if (isIOS && isInstalled()) return t`Close the app, open it again, and tap Allow when it asks.`;
  if (isIOS) return t`Reload this page and tap Allow. If it doesn't ask, open the Settings app, then Apps, Safari, Camera.`;
  if (/Android/.test(navigator.userAgent)) return t`Tap the icon at the left of the address bar, then Permissions, and turn the camera on.`;
  return t`Click the icon at the left of the address bar and allow the camera.`;
}

/** Reads a key by camera, by tag, or typed in by hand. */
export function Scanner({ onRead, hint, placeholder = t`Or type the code or barcode number` }: {
  onRead: (raw: string) => void; hint: string; placeholder?: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const report = useRef(onRead);
  report.current = onRead;
  const [problem, setProblem] = useState<CameraProblem | "starting">("starting");
  const [attempt, setAttempt] = useState(0);
  const [code, setCode] = useState("");

  useEffect(() => {
    let last = "";
    let lastAt = 0;
    const once = (raw: string) => {
      const at = Date.now();
      if (raw === last && at - lastAt < 3000) return;
      last = raw;
      lastAt = at;
      navigator.vibrate?.(60);
      report.current(raw);
    };
    setProblem("starting");
    const stopCamera = scan(video.current!, once, setProblem);
    const stopTags = readTags(once);
    return () => { stopCamera(); stopTags(); };
  }, [attempt]);

  const off = problem === "denied" || problem === "missing";
  return (
    <div class="scanner">
      <div class={off ? "viewfinder off" : "viewfinder"}>
        <video ref={video} playsInline muted aria-label={t`Camera view`} />
        {!off && <span class="frame" />}
        {off && (
          <div>
            <p><strong>{problem === "denied" ? t`The camera is blocked` : t`No camera found`}</strong></p>
            <p>{problem === "denied" ? cameraHelp() : t`That's fine. Every key also has a code or number you can type.`}</p>
            {problem === "denied" && <button class="button quiet small" onClick={() => setAttempt(attempt + 1)}>{t`Try again`}</button>}
          </div>
        )}
      </div>
      {!off && <p class="muted center">{problem === "starting" ? t`Allow the camera if your browser asks. Pictures never leave this device.` : hint}{hasNfc() && t` Or hold your tag against the phone.`}</p>}
      <form class="inline" onSubmit={(e) => { e.preventDefault(); if (code.trim()) report.current(code); }}>
        <input value={code} onInput={(e) => setCode(e.currentTarget.value)} placeholder={placeholder}
          aria-label={t`Key code`} autocomplete="off" autocapitalize="characters" spellcheck={false} />
        <button class="button small" disabled={!code.trim()}>{t`Use`}</button>
      </form>
    </div>
  );
}
