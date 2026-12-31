import { describe, expect, it } from "vitest";
import { codeLength, formatCode, hashKey, keyLink, makeCode, readKey } from "../src/core/keys";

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

  it("survives a damaged link", () => {
    expect(readKey("https://x.test/#key=%E0%A4%A")).toBeTypeOf("string");
  });
});
