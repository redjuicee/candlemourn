/** Every number of Harvey Tull, who has not brought it in (docs/PLACES.md). Damage is absolute, for the level he is met at, like Osmer's. */
export const HARVEY_STATS = {
  hp: 6600, radius: 0.95, mass: 60, level: 5, scale: 1.1,
  /** With the scythe up; out of breath, or while the point sticks in the ground; and once he has stopped hurrying. */
  armor: 0.15, openArmor: -0.15, stuckArmor: -0.35, slowArmor: 0,
  /** Metres per second and radians per second, and the same in the third part. The clips' own speeds beside them. */
  walk: 1.75, calm: 1.5, walkClip: 1.45, runClip: 2.6, turn: 2.2, calmTurn: 2.6,
  wake: 9.5, enter: 2.6, leash: 8,
  /** Shares of his health at which the next part begins: the pins of the bar are cut for these (ui/look/sizes.ts). */
  phase2: 0.68, phase3: 0.36, safe: 1.9, spill: 0.1,
  lost: 28, lostFor: 5, thanks: 9,
};

/** The Top Field, from its middle: how far his blows reach out, how far he goes himself in the open, and where he walks in the corn. */
export const TOP = { cuts: 12.7, open: 9.4, corn: 11.8, /** How narrow he makes himself in there, and how far he stoops: the crown of his hat stays level with the ears. */ slim: 0.7, stoop: 1.65 };

export const HARVEY_MOVES = {
  /**
   * The rows: `count` lanes side by side, `wide` metres each, cut one after the other in turn and turn about. Every one is shown `warn` seconds before
   * the scythe comes to it. Either the first is beside you, and then you step into it, or it is yours, and then you step out of it and back.
   */
  rows: { damage: 27, count: 3, wide: 2.7, half: 1.3, warn: 1.2, speed: 14, turn: 0.55, least: 8, before: 5.5, past: 4.5, piece: 3.4, push: 7, gasp: 1.9 },
  /** The step and the cut from right to left, and the return for whoever is still close. */
  cut: { damage: 28, windup: 0.95, contact: 0.7, reach: 4, half: 1.2, step: 0.9, push: 8, recover: 0.45 },
  back: { damage: 25, windup: 0.8, contact: 0.6, reach: 4, half: 1.2, near: 4.6, push: 8, recover: 0.7 },
  /** Into the corn, along in it, and out with one cut through the whole field. `passes`: how often, in turn. Then he has to get his breath. */
  corn: { damage: 31, run: 7.5, along: 8, least: 1.1, warn: 1.35, speed: 16, half: 1.7, past: 2.6, piece: 3.6, push: 10, clear: 6, row: 0.95, gasp: 2.3, passes: [2, 1, 2, 3] },
  /** Three wide ones, evenly: right to left, left to right, and the long one. He turns after you between them, but not far. */
  three: { damage: [27, 27, 33], reach: [4.3, 4.3, 5.6], contact: [0.5, 1.1, 1.8], half: 1.4, first: 1, every: 1.05, step: 1.1, turn: 1.1, push: 9, recover: 0.8 },
  /** Straight down, and the point stays in the ground for `stuck` seconds. */
  over: { damage: 36, windup: 1.15, contact: 1, length: 7, half: 0.85, push: 6, stuck: 2.7 },
  /** Along the row, as if nobody were there: after you at a walk, a cut every `period`. */
  swathe: { damage: 23, beats: 3, period: 1.35, lead: 0.95, contact: 0.62, clip: 2, reach: 3.5, half: 1.05, step: 1.5, turn: 1, push: 5 },
  sun: { length: 2.4, at: 1.2 }, rise: 2.8,
  /** Two fingers in his mouth. */
  call: { length: 1.6, at: 0.8, count: 3, most: 6, first: 1.5, every: 16, level: 4, radius: 10.8 },
  /** Least pause between moves by part, and how long he walks after you before he takes what reaches. */
  breath: [0.6, 0.55, 0.85], patience: 1.6,
};
