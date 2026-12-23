/**
 * What those who keep a candle do from the second meeting on (enemies/again.ts): one move each, in the second and third part. Damage is absolute, like the rest of theirs.
 * `first` is how long after the second part has begun, `again` the least time from one to the next: never more than one in twenty seconds, whatever is on the scale (WEIGHT.known).
 */
export const AGAIN = {
  /**
   * Osmer pours from the wall inwards: `count` rings, each shown `warn` seconds ahead, the outermost first and then one every `beat`. Two gaps, `gap` metres
   * from their middle to either side (never more than `wide` radians), go round by `turn` radians from one ring to the next. Where a ring has landed the floor is safe.
   */
  osmer: { damage: 32, warn: 1.5, contact: 1.1, count: 4, beat: 0.85, gap: 1.5, wide: 0.7, turn: 0.32, push: 3, first: 6, again: 26 },
  /**
   * Hester: the river from the wheel, and at the same time across it from one side. The one dry place is where both leave a way, `near` to `far` metres from
   * her one way and the other, and every metre of it is shown `warn` seconds before the first row lands. In place of the paddles.
   */
  hester: { damage: 22, warn: 1.95, rows: 7, every: 0.27, gap: 1.8, near: 1.6, far: 3, edge: 7.5, push: 5, first: 5, again: 26, rest: 6 },
  /**
   * Harvey whistles, and the row beside him gets up and walks: `rows` strips of the field, one after the other, from the last row's side to the other, with one opening, `gap`
   * metres to either side of its middle and `near` to `far` metres from her. Behind it, `behind` seconds later, come those he whistles for: this is his call for that time.
   */
  harvey: { damage: 28, warn: 1.5, rows: 9, every: 0.36, gap: 1.9, near: 2, far: 4, edge: 7, clear: 2.6, push: 7, behind: 1, first: 1.5, again: 26 },
  /**
   * Miss Allbright calls the register: ten squares of the hopscotch light up in their order, and the count stops at the one she calls. Whoever stands on it has answered. Three
   * times, the last time for the tenth; the first is shown `warn` seconds ahead, the others `next` seconds after the one before. The squares lie `aside` metres from the lamp, on your side
   * of it. Nobody is asked to go further than `reach` metres to the first of them, and `near` to `far` to the next, at a walk of `pace`.
   */
  allbright: { damage: 26, warn: 2.6, next: 1.9, calls: 3, aside: 4, reach: 6.5, pace: 3.4, near: 2, far: 5.6, clear: 2.6, push: 5, count: 0.1, first: 5, again: 30, look: 2.8 },
  /**
   * Perrin Lowe remembers the names on the doors. Six gates light up one after another, and he reads out two that face each other: whoever stands before one of them gets a letter through her. Every
   * `next` seconds two more, `calls` times, and last of all he reads out every door but one, which is the next to yours. A gate's share of the floor is a sixth of it, and is shown `warn` seconds ahead.
   */
  perrin: { damage: 27, warn: 2.2, next: 1.75, calls: 3, last: 2.9, reach: 13.4, push: 5, first: 5, again: 30, look: 2.8 },
} as const;
