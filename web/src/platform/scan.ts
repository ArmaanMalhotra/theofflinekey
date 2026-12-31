import { readBarcode } from "../core/ean";

/** Camera scanning: the browser's own detector where there is one, jsQR and our barcode reader elsewhere. */
interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
interface DetectorClass {
  new (options: { formats: string[] }): Detector;
  getSupportedFormats(): Promise<string[]>;
}

async function nativeDetector(): Promise<Detector | null> {
  const Class = (window as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
  if (!Class) return null;
  try {
    const formats = await Class.getSupportedFormats();
    return formats.includes("qr_code") && formats.includes("ean_13") ? new Class({ formats }) : null;
  } catch {
    return null;
  }
}

export type CameraProblem = "none" | "denied" | "missing";

/** Calls `onCode` for each code seen until stopped. Returns a function that turns the camera off. */
export function scan(
  video: HTMLVideoElement, onCode: (raw: string) => void, onProblem: (problem: CameraProblem) => void,
): () => void {
  let stopped = false;
  let stream: MediaStream | null = null;
  let timer = 0;

  void (async () => {
    if (!navigator.mediaDevices?.getUserMedia) return onProblem("missing");
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
    } catch (error) {
      if (!stopped) onProblem((error as DOMException).name === "NotAllowedError" ? "denied" : "missing");
      return;
    }
    if (stopped) return stream.getTracks().forEach((t) => t.stop());
    video.srcObject = stream;
    await video.play().catch(() => {});
    onProblem("none");

    const detector = await nativeDetector();
    const jsQR = (await import("jsqr")).default;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    let nativeWorks = detector !== null;
    let barcodeTurn = false;

    const look = async () => {
      if (stopped) return;
      let raw: string | undefined;
      if (video.readyState >= 2 && video.videoWidth) {
        if (nativeWorks) {
          try {
            raw = (await detector!.detect(video))[0]?.rawValue;
          } catch {
            nativeWorks = false;
          }
        }
        if (!raw && !nativeWorks) {
          // Barcodes need the detail; QR codes don't. Take turns, to stay quick on older phones.
          barcodeTurn = !barcodeTurn;
          const scale = Math.min(1, (barcodeTurn ? 1280 : 720) / Math.max(video.videoWidth, video.videoHeight));
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          const image = context.getImageData(0, 0, canvas.width, canvas.height);
          raw = barcodeTurn
            ? readBarcode(image.data, image.width, image.height) ?? undefined
            : jsQR(image.data, image.width, image.height, { inversionAttempts: "dontInvert" })?.data;
        }
      }
      if (stopped) return;
      if (raw) onCode(raw);
      timer = window.setTimeout(look, 120);
    };
    void look();
  })();

  return () => {
    stopped = true;
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  };
}
