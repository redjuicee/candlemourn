/** Every number of Miss Allbright, who has not closed the register (docs/PLACES-4.md). Damage is absolute, for the level she is met at, like Osmer's. */
export const ALLBRIGHT_STATS = {
  hp: 7900, radius: 0.75, mass: 60, level: 5, scale: 1.24,
  /** While she teaches; looking down the page or turning the crank; and holding the lamp out over the water. */
  armor: 0.15, openArmor: -0.2, listenArmor: -0.35, lookArmor: 0,
  /** Metres per second and radians per second, and the same once she has the lamp in her hand. The clips' own speeds beside them. */
  walk: 1.7, haste: 3.2, walkClip: 1.3, runClip: 2.5, turn: 2.4, hasteTurn: 3,
  wake: 9.5, enter: 2.6, leash: 7,
  /** Shares of her health at which the next part begins: the pins of the bar are cut for these (ui/look/sizes.ts). */
  phase2: 0.68, phase3: 0.36, safe: 2.2, spill: 0.1,
  lost: 28, lostFor: 5, thanks: 9,
};

/** The deck round the lamp, from its middle: how far it goes along its sides, how far where a corner is cut off, and how much room the post wants. */
export const DECK = { half: 13, post: 1.75, /** Where she stands to turn the lamp: at arm's length. */ crank: 0.78, /** Where she holds it out over the water. */ rail: 9.6, /** Where the others get up. */ edge: 10.8 };
/** How far the deck reaches to either side, `away` metres from its middle. */
export const deckAt = (away: number): number => { const a = away < 0 ? -away : away; return a < 7 ? 13 : a < 9 ? 11 : a < 11 ? 9 : 7; };

export const ALLBRIGHT_MOVES = {
  /**
   * A page: `count` lines, `space` metres apart, ruled across the deck from the head of the page (the side with the desk) to its foot, one every `every`
   * seconds, each shown `warn` seconds before it is there. A fuller page is written between the lines as well, from the foot up, one every `second`, and has a margin
   * drawn down it where you stand. At the foot of each she looks for the tenth name for `look` seconds. `shift`: how far the whole page may be moved up or down.
   */
  page: { damage: 24, count: 7, space: 3.5, half: 0.5, warn: 1.2, every: 0.52, second: 0.46, shift: 1.1, rest: 0.7, margin: 28, marginHalf: 0.75, marginWarn: 1.2, push: 4, look: 2.6 },
  /** She points, and it falls there. In the second part three times, one after the other. */
  point: { damage: 27, windup: 1.05, crowded: 0.4, contact: 0.6, radius: 1.75, recover: 0.5, push: 5, count: [1, 3, 1], every: 0.85 },
  /** Three short lines, side by side, about where you stand. */
  short: { damage: 24, count: 3, space: 3, half: 0.55, length: 13, warn: 1.2, every: 0.5, push: 4, recover: 0.6 },
  /**
   * The beam goes round by `speed` radians a second, once in some fifteen seconds. Where it is going to be is shown `warn` seconds ahead, a piece every `beat`; whoever is in it when it
   * comes is hurt a little. It has a clock of its own and does not stop for anything else she does. Behind it, every `rise` seconds, somebody gets up at the edge of the deck, `most` at once.
   */
  beam: { damage: 8, speed: 0.42, half: 0.15, warn: 1.3, beat: 0.5, reach: 12.7, push: 0, rise: 5, first: 3, behind: 0.55, most: 6, level: 4 },
  /** She goes to the lamp, stops it and turns it back. `length`: how long she has both hands on the crank, `at`: when it begins the other way. */
  crank: { length: 2.7, at: 1.4, patience: 4.5 },
  /** Three steps after you with the lamp at the end of her arm: right to left, left to right, and over her head and down. Each is shown `lead` seconds before it lands, `every` after the last. */
  steps: { damage: [20, 20, 32], contact: [0.5, 1, 1.5], lead: 0.95, every: 0.72, step: 1.7, turn: [0.9, 0.8, 0.6], reach: [3.3, 3.3, 4.3], half: [1, 1, 0.8], push: 7, recover: 0.7 },
  back: { damage: 28, windup: 1.05, contact: 0.6, reach: 4.2, half: 1.15, near: 4.4, push: 8, recover: 0.6 },
  /** She holds the lamp up to see who it is: its light falls on you `count` times, `every` seconds apart. */
  light: { damage: 25, count: 3, every: 0.7, warn: 1.1, radius: 2, push: 4, recover: 0.5 },
  /** To the rail, and there she holds it out over the water and hears nothing else. */
  listen: { seconds: 3, patience: 4 },
  /** The lamp is reached and turned for the first time; and it is lifted off its post. `at`: when that happens, `patience`: the longest way there. */
  lamp: { patience: 3, length: 2, at: 1.17 },
  /** Least pause between moves by part, and how long she walks after you before she takes what reaches. */
  breath: [0.6, 0.6, 0.55], patience: 1.4, near: 2.6,
};

/** The hopscotch of the register: rows of one and two squares, `size` metres each. Square 1 to 10; `along` and `aside` are in squares. */
export const SQUARES = { size: 2.3, count: 10 };
/** How far square n (1 to 10) lies along the course from its middle, and to the side of it, in metres. */
export const squareAlong = (n: number): number => (((n - 1) / 3 | 0) * 2 + ((n - 1) % 3 > 0 ? 1 : 0) - 3) * SQUARES.size;
export const squareAside = (n: number): number => { const k = (n - 1) % 3; return k === 0 ? 0 : (k === 1 ? -0.5 : 0.5) * SQUARES.size; };
