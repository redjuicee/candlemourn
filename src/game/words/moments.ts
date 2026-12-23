/** One quiet word by the bar when many go at once (engine/moments.ts). `#` is how many. The voice of docs/LORE.md: said to them, not about them. */
export const MANY_WORDS = {
  eight: ['#. Good night, all of you.', '#. There. Nobody had to go first.', '#. Off you go. Mind each other.', '#. That is a whole table gone up to bed.'],
  twelve: ['#. You went together. That is something.', '#. A full pew. Sleep well.', '#. Somebody will have to do all those beds.'],
  twenty: ['#. The whole lane, and every one of them tired. Good night.', '#. That is everybody in. You can lock up.'],
} as const;
const NUMBERS = ['Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'] as const, OVER = 'More than twenty';
export const FIRST = 8, MOST = 21;
const listFor = (n: number): readonly string[] => (n >= 20 ? MANY_WORDS.twenty : n >= 12 ? MANY_WORDS.twelve : MANY_WORDS.eight);
/** All of them, made once: by how many (from FIRST), then in turn. */
const READY: readonly (readonly string[])[] = Array.from({ length: MOST - FIRST + 1 }, (_, i) => listFor(i + FIRST).map((s) => s.replace('#', NUMBERS[i] ?? OVER)));
/** What is said to `n` of them, or nothing for fewer than eight. `turn` goes up each time, so that it is not the same line again. */
export function wordFor(n: number, turn: number): string {
  if (n < FIRST) return '';
  const l = READY[Math.min(n, MOST) - FIRST]!;
  return l[turn % l.length]!;
}
