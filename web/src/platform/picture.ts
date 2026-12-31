export interface Picture {
  small: string;
  big: string;
  line: string;
  bars: { label: string; ms: number }[];
  facts: string[];
  link: string;
}

const width = 1080;
const height = 1350;
const navy = "#14213d", gold = "#fca311", cream = "#f7f3e8", soft = "#bcc4d4", track = "#2c3d63";

/** Draws the result on this device. Nothing is uploaded. */
export function drawPicture(canvas: HTMLCanvasElement, picture: Picture) {
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d")!;
  const font = (size: number, weight = 600) => (c.font = `${weight} ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`);
  const text = (value: string, x: number, y: number, size: number, color: string, weight?: number) => {
    // Shrink rather than run off the edge: names and dates vary in length.
    for (font(size, weight); c.measureText(value).width > width - 180 && size > 24; font(size, weight)) size -= 4;
    c.fillStyle = color;
    c.fillText(value, x, y);
  };
  c.fillStyle = navy;
  c.fillRect(0, 0, width, height);

  // The key
  c.save();
  c.translate(60, 56);
  c.scale(0.15, 0.15);
  c.strokeStyle = gold;
  c.lineCap = "round";
  for (const [path, line] of [["M259 384a125 125 0 1 0 250 0a125 125 0 1 0 -250 0", 99], ["M526 526 727 727", 86], ["M668 681 583 766M752 720 667 804", 50]] as const) {
    c.lineWidth = line;
    c.stroke(new Path2D(path));
  }
  c.restore();
  text("The Offline Key", 200, 144, 44, cream, 700);

  const top = picture.bars.length ? 320 : 520;
  text(picture.small, 90, top, 48, soft);
  text(picture.big, 90, top + 150, 160, gold, 800);
  text(picture.line, 90, top + 230, 48, cream);

  if (picture.bars.length) {
    const base = 1000, tall = 300, step = 900 / picture.bars.length, most = Math.max(...picture.bars.map((b) => b.ms), 1);
    c.fillStyle = track;
    c.fillRect(90, base, 900, 3);
    c.textAlign = "center";
    picture.bars.forEach((bar, i) => {
      const x = 90 + step * (i + 0.5), h = Math.round((bar.ms / most) * tall);
      if (h > 0) {
        c.fillStyle = gold;
        c.beginPath();
        c.roundRect(x - 36, base - Math.max(h, 10), 72, Math.max(h, 10), [12, 12, 0, 0]);
        c.fill();
      }
      text(bar.label, x, base + 56, 34, soft);
    });
    c.textAlign = "left";
  }
  picture.facts.slice(0, 2).forEach((fact, i) => text(fact, 90, (picture.bars.length ? 1140 : 920) + i * 62, 42, cream));
  text(picture.link, 90, height - 60, 30, soft, 500);
}

export const pictureFile = (canvas: HTMLCanvasElement): Promise<File> =>
  new Promise((resolve, reject) => canvas.toBlob((blob) =>
    blob ? resolve(new File([blob], "offline-key.png", { type: "image/png" })) : reject(new Error("No picture")), "image/png"));
