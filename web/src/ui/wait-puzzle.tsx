import { useMemo, useState } from "preact/hooks";
import { puzzleSize, shuffled } from "../core/puzzle";

/** Gives restless hands something to do during a wait. It's optional, and doesn't make the wait shorter. */
export function WaitPuzzle({ requests }: { requests: number }) {
  const size = puzzleSize(requests);
  const numbers = useMemo(() => shuffled(size, Math.random), [size]);
  const [found, setFound] = useState(0);
  return (
    <div class="puzzle">
      <p role="status">{found === size ? "All found. Still want to stop?" : found === 0 ? `While you wait, tap 1 to ${size} in order.` : `Next: ${found + 1}`}</p>
      <div style={{ gridTemplateColumns: `repeat(${size === 9 ? 3 : 4}, 1fr)` }}>
        {numbers.map((n) => (
          <button key={n} class={n <= found ? "on" : ""} aria-pressed={n <= found} onClick={() => { if (n === found + 1) setFound(n); }}>{n}</button>
        ))}
      </div>
    </div>
  );
}
