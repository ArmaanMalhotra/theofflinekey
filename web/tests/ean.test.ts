import { describe, expect, it } from "vitest";
import { plainBarcode, readBarcode, readRow, validChecksum } from "../src/core/ean";
import { drawBarcode } from "./draw-barcode";

const row = (code: string, options = {}) => {
  const image = drawBarcode(code, options);
  return Array.from({ length: image.width }, (_, x) => image.data[x * 4]!);
};
/** Repeatable noise. */
const random = (seed: number) => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const withCheck = (digits: string) => {
  for (let d = 0; d < 10; d++) if (validChecksum(digits + d)) return digits + d;
  throw new Error("unreachable");
};

describe("barcodes", () => {
  it("reads books, groceries and small packets", () => {
    expect(readRow(row("9780201379624"))).toBe("9780201379624");
    expect(readRow(row("0036000291452"))).toBe("036000291452");
    expect(readRow(row("96385074"))).toBe("96385074");
  });

  it("reads every first digit, forwards and upside down", () => {
    for (let first = 0; first < 10; first++) {
      const code = withCheck(`${first}12345678901`.slice(0, 12));
      expect(readRow(row(code))).toBe(plainBarcode(code));
      expect(readRow(row(code).reverse())).toBe(plainBarcode(code));
    }
  });

  it("copes with blur, noise, uneven light and awkward sizes", () => {
    const next = random(7);
    let read = 0;
    let wrong = 0;
    for (let i = 0; i < 200; i++) {
      const code = withCheck(Array.from({ length: 12 }, () => Math.floor(next() * 10)).join(""));
      const line = row(code, { unit: 2.2 + next() * 3, blur: 1, noise: () => (next() - 0.5) * 24, shade: 0.5 });
      const result = readRow(line);
      if (result === plainBarcode(code)) read++;
      else if (result) wrong++;
    }
    expect(read).toBeGreaterThan(180);
    expect(wrong).toBe(0);
  });

  it("finds nothing in noise, text-like stripes or blank paper", () => {
    const next = random(3);
    for (let i = 0; i < 300; i++) expect(readRow(Array.from({ length: 900 }, () => (next() > 0.5 ? 230 : 20)))).toBeNull();
    expect(readRow(new Array(900).fill(200))).toBeNull();
  });

  it("reads a whole picture, also turned on its side", () => {
    const { data, width, height } = drawBarcode("9780201379624", { unit: 3 });
    expect(readBarcode(data, width, height)).toBe("9780201379624");
    const turned = new Uint8ClampedArray(data.length);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      for (let c = 0; c < 4; c++) turned[(x * height + y) * 4 + c] = data[(y * width + x) * 4 + c]!;
    }
    expect(readBarcode(turned, height, width)).toBe("9780201379624");
  });

  it("checks the last digit", () => {
    expect(validChecksum("9780201379624")).toBe(true);
    expect(validChecksum("9780201379625")).toBe(false);
    expect(validChecksum("hello")).toBe(false);
  });
});
