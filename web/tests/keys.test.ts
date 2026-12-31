import { describe, expect, it } from "vitest";
import { codeLength, formatCode, hashKey, keyHashes, keyLink, makeCode, readKey } from "../src/core/keys";

describe("keys", () => {
  it("makes long, unambiguous, different codes", () => {
    const codes = new Set(Array.from({ length: 500 }, () => makeCode()));
    expect(codes.size).toBe(500);
    for (const code of codes) expect(code).toMatch(new RegExp(`^[0-9A-HJKMNP-TV-Z]{${codeLength}}$`));
  });

  it("reads the same key from a link, a typed code and an iPhone key sheet", async () => {
    const code = "7F3K9Q2M1ABC";
    const forms = [
      keyLink(code, "https://example.org/app/#old"), formatCode(code), "7f3k 9q2m labc", `OFFLINEKEY-${formatCode(code)}`,
    ];
    expect(forms[0]).toBe("https://example.org/app/#key=7F3K9Q2M1ABC");
    for (const form of forms) expect(readKey(form)).toBe(code);
    expect(new Set(await Promise.all(forms.map(hashKey))).size).toBe(1);
  });

  it("reads the long codes on iPhone key sheets", () => {
    expect(readKey("OFFLINEKEY-6F1C0E52-0000-4000-8000-00000000000A")).toBe("6F1C0E520000400080000000000000" + "0A");
  });

  it("uses any other code exactly as printed", () => {
    expect(readKey("https://Example.com/Menu?id=1")).toBe("raw:https://Example.com/Menu?id=1");
    expect(readKey("https://Example.com/menu?id=1")).not.toBe(readKey("https://Example.com/Menu?id=1"));
  });

  it("treats a barcode the same scanned, typed with gaps, or with a leading zero", async () => {
    expect(await hashKey("9 780201 379624")).toBe(await hashKey("9780201379624"));
    expect(await hashKey("0036000291452")).toBe(await hashKey("036000291452"));
    expect(await keyHashes("0 36000 29145 2")).toContain(await hashKey("036000291452"));
  });

  it("still recognises barcodes saved by the first version", async () => {
    // Version 1 saved a US barcode with its leading zero, as some readers report it.
    const old = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("raw:0036000291452"))), (b) => b.toString(16).padStart(2, "0")).join("");
    expect(await keyHashes("0036000291452")).toContain(old);
    expect(await keyHashes("036000291452")).toContain(old);
  });

  it("survives a damaged link", () => {
    expect(readKey("https://x.test/#key=%E0%A4%A")).toBeTypeOf("string");
  });
});
