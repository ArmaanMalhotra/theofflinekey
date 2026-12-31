import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import qrcode from "qrcode-generator";
import { drawBarcode } from "../tests/draw-barcode";

/** The code on the card our pretend camera is looking at. */
export const cardCode = "7F3K9Q2M1ABC";

const [width, height] = [640, 480];

/** Writes a short video that Chromium then plays as its camera. */
function writeVideo(path: string, brightness: (x: number, y: number) => number) {
  const luma = Buffer.alloc(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) luma[y * width + x] = brightness(x, y);
  const frame = Buffer.concat([Buffer.from("FRAME\n"), luma, Buffer.alloc((width * height) / 2, 128)]);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.concat([
    Buffer.from(`YUV4MPEG2 W${width} H${height} F10:1 Ip A1:1 C420jpeg\n`), ...Array<Buffer>(10).fill(frame),
  ]));
}

/** A printed key card. */
export function writeCardVideo(path: string) {
  const qr = qrcode(0, "M");
  qr.addData(`https://armaanmalhotra.github.io/theofflinekey/#key=${cardCode}`);
  qr.make();
  const n = qr.getModuleCount();
  const cell = Math.floor(330 / n);
  const [left, top] = [(width - cell * n) / 2, (height - cell * n) / 2];
  writeVideo(path, (x, y) => {
    const [column, row] = [Math.floor((x - left) / cell), Math.floor((y - top) / cell)];
    return row >= 0 && column >= 0 && row < n && column < n && qr.isDark(row, column) ? 35 : 225;
  });
}

/** The back of a book. */
export function writeBookVideo(path: string) {
  const image = drawBarcode("9780201379624", { unit: 3.4, blur: 1, shade: 0.2 });
  const left = Math.floor((width - image.width) / 2);
  writeVideo(path, (x, y) => (y > 150 && y < 330 && x >= left && x < left + image.width ? image.data[(x - left) * 4]! : 200));
}
