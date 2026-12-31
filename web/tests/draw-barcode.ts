/** Draws a barcode as a camera might see it. Test helper, written separately from the reader. */
const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const R = L.map((p) => [...p].map((b) => (b === "1" ? "0" : "1")).join(""));
const G = R.map((p) => [...p].reverse().join(""));
const parity = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];

function modules(code: string): string {
  const d = [...code].map(Number);
  if (d.length === 8) return `101${d.slice(0, 4).map((n) => L[n]).join("")}01010${d.slice(4).map((n) => R[n]).join("")}101`;
  const plan = parity[d[0]!]!;
  const left = d.slice(1, 7).map((n, i) => (plan[i] === "L" ? L : G)[n]).join("");
  return `101${left}01010${d.slice(7).map((n) => R[n]).join("")}101`;
}

export function drawBarcode(code: string, options: { unit?: number; blur?: number; noise?: () => number; shade?: number; height?: number } = {}) {
  const { unit = 3, blur = 0, noise = () => 0, shade = 0, height = 60 } = options;
  const quiet = "0".repeat(11);
  const bits = quiet + modules(code) + quiet;
  const width = Math.round(bits.length * unit);
  const sharp = Array.from({ length: width }, (_, x) => {
    // Average within the pixel, so bar edges fall between pixels as they do in a photo.
    let sum = 0;
    for (let s = 0; s < 8; s++) sum += bits[Math.min(bits.length - 1, Math.floor((x + s / 8) / unit))] === "1" ? 35 : 215;
    return sum / 8;
  });
  const line = sharp.map((_, x) => {
    let sum = 0;
    for (let b = -blur; b <= blur; b++) sum += sharp[Math.min(width - 1, Math.max(0, x + b))]!;
    return Math.max(0, Math.min(255, (sum / (2 * blur + 1)) * (1 - (shade * x) / width) + noise()));
  });
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) line.forEach((v, x) => data.set([v, v, v, 255], (y * width + x) * 4));
  return { data, width, height };
}
