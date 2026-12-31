import { useEffect, useRef, useState } from "preact/hooks";
import { hasNfc, readTags } from "../platform/nfc";
import { scan } from "../platform/scan";
import type { CameraProblem } from "../platform/scan";

/** Reads a key by camera, by tag, or typed in by hand. Reports each different value once. */
export function Scanner({ onRead, hint, typed = true }: {
  onRead: (raw: string) => void; hint: string; typed?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const report = useRef(onRead);
  report.current = onRead;
  const [problem, setProblem] = useState<CameraProblem | "starting">("starting");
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
    const stopCamera = scan(video.current!, once, setProblem);
    const stopTags = readTags(once);
    return () => { stopCamera(); stopTags(); };
  }, []);

  const off = problem === "denied" || problem === "missing";
  return (
    <div class="scanner">
      <div class={off ? "viewfinder off" : "viewfinder"}>
        <video ref={video} playsInline muted aria-label="Camera view" />
        {!off && <span class="frame" />}
        {problem === "denied" && <p>The camera is blocked. Allow it in your browser's site settings, or type the code below.</p>}
        {problem === "missing" && <p>No camera found. Type the code below instead.</p>}
      </div>
      <p class="muted center">{hint}{hasNfc() && " Or hold your tag against the phone."}</p>
      {typed && (
        <form class="inline" onSubmit={(e) => { e.preventDefault(); if (code.trim()) report.current(code); }}>
          <input value={code} onInput={(e) => setCode(e.currentTarget.value)} placeholder="Or type the code on the card"
            aria-label="Key code" autocomplete="off" autocapitalize="characters" spellcheck={false} />
          <button class="button small" disabled={!code.trim()}>Use</button>
        </form>
      )}
    </div>
  );
}
