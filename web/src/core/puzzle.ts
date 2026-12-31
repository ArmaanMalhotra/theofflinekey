/** Something small to do during a wait: the numbers from 1 up, out of order. More of them each time it's asked for. */
export const puzzleSize = (requests: number) => (requests <= 1 ? 9 : requests === 2 ? 12 : 16);

/** `random` gives a number from 0 up to 1, like Math.random. */
export function shuffled(count: number, random: () => number): number[] {
  const numbers = Array.from({ length: count }, (_, i) => i + 1);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [numbers[i], numbers[j]] = [numbers[j]!, numbers[i]!];
  }
  return numbers;
}
