import { say } from "./store";

export async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    say("Couldn't copy. Select the text and copy it by hand.", "bad");
    return false;
  }
}
