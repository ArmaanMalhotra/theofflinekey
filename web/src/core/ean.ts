/**
 * Reads the barcodes on groceries and books (EAN-13, UPC-A and EAN-8) from rows of brightness
 * values. Safari has no built-in barcode reader, and this keeps the app small and offline.
 */
const digits = ["3211", "2221", "2122", "1411", "1132", "1231", "1114", "1312", "1213", "3112"]
  .map((p) => [...p].map(Number));
/** The same digits mirrored. Which of the left six are mirrored spells out the first digit. */
const mirrored = digits.map((p) => [...p].reverse());
const firstDigit = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];

export function validChecksum(code: string): boolean {
  if (!/^\d{8}$|^\d{12,13}$/.test(code)) return false;
  const reversed = [...code].reverse().map(Number);
  return reversed.reduce((sum, d, i) => sum + d * (i % 2 ? 3 : 1), 0) % 10 === 0;
}

/** Readers disagree on whether a US barcode has a leading zero. Settle on the printed form. */
export const plainBarcode = (code: string) => (/^0\d{12}$/.test(code) && validChecksum(code) ? code.slice(1) : code);

/** Widths of alternating light and dark stretches. Even positions are light. */
function runs(row: ArrayLike<number>): number[] {
  const n = row.length;
  const reach = Math.max(12, Math.round(n / 24));
  const edges = [0];
  let dark = false;
  let previous = 0;
  for (let i = 0; i < n; i++) {
    let low = 255;
    let high = 0;
    for (let j = Math.max(0, i - reach); j <= Math.min(n - 1, i + reach); j += 2) {
      const v = row[j]!;
      if (v < low) low = v;
      if (v > high) high = v;
    }
    // Relative brightness. A flat patch has no bars in it, so it counts as light.
    const level = high - low < 24 ? 0.5 : (low + high) / 2 - row[i]!;
    const isDark = high - low >= 24 && level > 0;
    if (isDark !== dark) {
      const step = level - previous;
      edges.push(i > 0 && step !== 0 ? i - Math.min(1, Math.abs(level / step)) : i);
      dark = isDark;
    }
    previous = level;
  }
  edges.push(n);
  return edges.slice(1).map((e, i) => e - edges[i]!);
}

function closest(widths: number[], tables: number[][][]): { digit: number; table: number } | null {
  const total = widths.reduce((a, b) => a + b, 0);
  let best = { error: Infinity, digit: 0, table: 0 };
  let second = Infinity;
  tables.forEach((table, t) => table.forEach((pattern, digit) => {
    const error = pattern.reduce((sum, w, i) => sum + Math.abs(w - (widths[i]! * 7) / total), 0);
    if (error < best.error) {
      second = best.error;
      best = { error, digit, table: t };
    } else if (error < second) second = error;
  }));
  return best.error < 1.6 && second - best.error > 0.15 ? best : null;
}

function readAt(widths: number[], start: number, half: 4 | 6): string | null {
  const count = 3 + half * 4 + 5 + half * 4 + 3;
  if (start + count >= widths.length) return null;
  const part = widths.slice(start, start + count);
  const unit = part.reduce((a, b) => a + b, 0) / (half * 14 + 11);
  if (unit < 0.9 || widths[start - 1]! < unit * 4 || widths[start + count]! < unit * 4) return null;
  const middle = 3 + half * 4;
  const guards = [0, 1, 2, middle, middle + 1, middle + 2, middle + 3, middle + 4, count - 3, count - 2, count - 1];
  if (guards.some((g) => Math.abs(part[g]! / unit - 1) > 0.6)) return null;

  let code = "";
  let parity = "";
  for (let i = 0; i < half * 2; i++) {
    const at = 3 + i * 4 + (i >= half ? 5 : 0);
    const found = closest(part.slice(at, at + 4), i < half && half === 6 ? [digits, mirrored] : [digits]);
    if (!found) return null;
    code += found.digit;
    if (i < half) parity += found.table ? "G" : "L";
  }
  if (half === 6) {
    const first = firstDigit.indexOf(parity);
    if (first < 0) return null;
    code = first + code;
  }
  return validChecksum(code) ? plainBarcode(code) : null;
}

export function readRow(row: ArrayLike<number>): string | null {
  const forward = runs(row);
  // Upside down, the same row reads backwards. Bars must stay on odd positions.
  const backward = [...forward].reverse();
  if (forward.length % 2 === 0) backward.unshift(0);
  for (const widths of [forward, backward]) {
    for (let start = 1; start < widths.length - 43; start += 2) {
      const code = readAt(widths, start, 6) ?? readAt(widths, start, 4);
      if (code) return code;
    }
  }
  return null;
}

/** Looks along rows, then columns, of an RGBA picture. Two lines must agree. */
export function readBarcode(data: ArrayLike<number>, width: number, height: number): string | null {
  const seen = new Set<string>();
  const luma = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    return (data[i]! * 77 + data[i + 1]! * 150 + data[i + 2]! * 29) >> 8;
  };
  const lines = 13;
  for (const across of [true, false]) {
    const length = across ? width : height;
    const other = across ? height : width;
    const row = new Uint8Array(length);
    for (let k = 1; k <= lines; k++) {
      const at = Math.floor((other * k) / (lines + 1));
      for (let i = 0; i < length; i++) row[i] = across ? luma(i, at) : luma(at, i);
      const code = readRow(row);
      if (code && seen.has(code)) return code;
      if (code) seen.add(code);
    }
  }
  return null;
}
