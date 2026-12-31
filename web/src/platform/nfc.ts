/** Web NFC: Chrome on Android only. Elsewhere, a tag that holds the key link works by itself. */
interface TagRecord {
  recordType: string;
  data?: DataView;
}
interface ReadingEvent extends Event {
  serialNumber: string;
  message: { records: TagRecord[] };
}
interface Reader extends EventTarget {
  scan(options?: { signal?: AbortSignal }): Promise<void>;
  write(message: { records: { recordType: string; data: string }[] }, options?: { signal?: AbortSignal }): Promise<void>;
}
type ReaderClass = new () => Reader;

const readerClass = () => (window as { NDEFReader?: ReaderClass }).NDEFReader;
export const hasNfc = () => readerClass() !== undefined;

/** Waits for a tag and writes the key link to it. */
export async function writeTag(link: string, signal: AbortSignal): Promise<void> {
  const Class = readerClass();
  if (!Class) throw new Error("no-nfc");
  await new Class().write({ records: [{ recordType: "url", data: link }] }, { signal });
}

/** Calls back with each tag's link, or its serial number if it holds nothing we can read. */
export function readTags(onTag: (raw: string) => void): () => void {
  const Class = readerClass();
  const stop = new AbortController();
  if (Class) {
    const reader = new Class();
    reader.addEventListener("reading", (event) => {
      const { message, serialNumber } = event as ReadingEvent;
      const record = message.records.find((r) => (r.recordType === "url" || r.recordType === "text") && r.data);
      onTag(record?.data ? new TextDecoder().decode(record.data) : `nfc:${serialNumber}`);
    });
    reader.scan({ signal: stop.signal }).catch(() => {});
  }
  return () => stop.abort();
}
