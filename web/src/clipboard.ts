import { say } from "./store";
import { t } from "./core/words";

export async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    say(t`Couldn't copy. Select the text and copy it by hand.`, "bad");
    return false;
  }
}
