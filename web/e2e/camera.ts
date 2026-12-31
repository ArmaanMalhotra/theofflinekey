import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import qrcode from "qrcode-generator";

/** The code on the card our pretend camera is looking at. */
export const cardCode = "7F3K9Q2M1ABC";

/** Writes a short video of a printed QR key, which Chromium then plays as its camera. */
export function writeCardVideo(path: string) {
  const qr = qrcode(0, "M");
  qr.addData(`https://armaanmalhotra.github.io/theofflinekey/#key=${cardCode}`);
  qr.make();
  const [width, height] = [640, 480];
  const cell = Math.floor(330 / qr.getModuleCount());
  const size = cell * qr.getModuleCount();
  const [left, top] = [Math.floor((width - size) / 2), Math.floor((height - size) / 2)];
  const luma = Buffer.alloc(width * height, 225);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (qr.isDark(Math.floor(y / cell), Math.floor(x / cell))) luma[(top + y) * width + left + x] = 35;
    }
  }
  const frame = Buffer.concat([Buffer.from("FRAME\n"), luma, Buffer.alloc((width * height) / 2, 128)]);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.concat([
    Buffer.from(`YUV4MPEG2 W${width} H${height} F10:1 Ip A1:1 C420jpeg\n`), ...Array<Buffer>(10).fill(frame),
  ]));
}
