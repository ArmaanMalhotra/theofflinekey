/**
 * A key's code is 12 random characters (60 bits). A printed card or NFC tag carries it as a link,
 * so a phone's own camera, or a tap on the tag, opens the app and turns the key. The code sits
 * after the "#", which browsers never send to a server.
 */
const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const prefix = "OFFLINEKEY-";
export const codeLength = 12;

export function makeCode(random: (bytes: Uint8Array<ArrayBuffer>) => void = (b) => void crypto.getRandomValues(b)): string {
  const bytes = new Uint8Array(codeLength);
  random(bytes);
  return Array.from(bytes, (b) => alphabet[b % 32]).join("");
}

export const formatCode = (code: string) => code.replace(/(.{4})(?=.)/g, "$1-");
export const keyLink = (code: string, base: string) => `${base.split("#")[0]}#key=${code}`;

/** Forgives case, spaces, dashes and lookalike letters in a typed code. */
function normalize(text: string): string {
  return text.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
}

/**
 * What a scanned or typed value stands for. Our own keys reduce to their code however they were
 * read; anything else (a code on a cereal box, a router label) is used exactly as it is.
 */
export function readKey(raw: string): string {
  const text = raw.trim();
  const link = /#key=([^&\s]+)/i.exec(text);
  if (link) return normalize(decode(link[1]!));
  if (text.toUpperCase().startsWith(prefix)) return normalize(text.slice(prefix.length));
  const typed = normalize(text);
  if (typed.length === codeLength && /^[0-9A-Z\s-]+$/i.test(text)) return typed;
  return `raw:${text}`;
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

export async function hashKey(raw: string): Promise<string> {
  const data = new TextEncoder().encode(readKey(raw));
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
