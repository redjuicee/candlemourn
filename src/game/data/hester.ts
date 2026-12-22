/** Every number of Hester Quill, who holds the river (docs/PLACES.md). Damage is absolute, for the level she is met at, like Osmer's. */
export const HESTER_STATS = {
  hp: 6900, radius: 0.95, mass: 60, level: 5, scale: 1.15,
  /** Behind the key, while it is stuck in the floor, and without it. */
  armor: 0.15, stuckArmor: -0.1, bareArmor: -0.2,
  /** Metres per second and radians per second, and the same once she has let go of the key. The clips' own speeds beside them. */
  walk: 1.6, haste: 3.1, walkClip: 1.3, runClip: 3.2, turn: 2.1, hasteTurn: 3.4,
  wake: 9.5, enter: 2.6, leash: 6.5,
  /** Shares of her health at which the next part begins: the pins of the bar are cut for these (ui/look/sizes.ts). */
  phase2: 0.68, phase3: 0.36, safe: 1.9, spill: 0.1,
  lost: 26, lostFor: 5, thanks: 9,
};

/** The floor under the wheel, from its middle to its edge, whichever way one looks. */
export const FLOOR = 13;

export const HESTER_MOVES = {
  /** The key swung low, right to left. */
  mow: { damage: 32, windup: 0.95, contact: 0.8, reach: 4.7, half: 1.2, push: 9, recover: 0.75 },
  /** Straight ahead, and the river after it. */
  thrust: { damage: 32, windup: 0.85, contact: 0.6, length: 11, half: 0.75, push: 7, recover: 0.9 },
  /**
   * The key through the floor: `count` rings run out one behind the other, each broken by `gaps` gaps of `gap` radians to either side.
   * Then the same again with the gaps where the water was. After it the key sticks for `stuck` seconds: that is the opening.
   */
  key: { damage: 34, windup: 1.25, contact: 1.1, count: 4, every: 0.3, gaps: 4, gap: 0.36, again: 1.4, push: 4, stuck: 2.3 },
  /** Water from the wheel to the door, row after row, with one dry way through it that is shown from the start. */
  wave: { damage: 30, warn: 1.35, rows: 7, every: 0.27, gap: 1.8, near: 2.4, far: 4, edge: 7.5, push: 6, first: 6, rest: 11 },
  /** The paddles: the floor is `lanes` lanes wide. Either one after another from side to side, or every other one and then the rest. */
  wheel: { damage: 36, lanes: 7, warn: 1.25, every: 0.75, swap: 1.25, swaps: 3, push: 5, first: 0.4, rest: 6.5 },
  /** Two steps nearer, and both hands, right and left. `lead` is the warning before the first. */
  hands: { damage: 23, lead: 0.75, first: 0.3, second: 0.7, reach: 3.1, half: 0.75, apart: 0.35, step: 2.2, stride: 0.32, pairs: 2, period: 1.3, push: 3 },
  /** Comes across the floor to where you stand. She runs in the last `run` seconds of the warning. */
  rush: { damage: 28, windup: 0.8, run: 0.38, least: 3.4, most: 7, past: 1, edge: 8.5, half: 0.95, push: 8, recover: 0.45 },
  /** Stops, and feels along the floor for him. Nothing guards her then. */
  feel: 2.7,
  lever: { length: 2, at: 1.2 }, rise: 2.2,
  call: { length: 1.6, at: 0.9, count: 3, most: 8, first: 2.5, every: 15, level: 4, radius: 10.5 },
  /** Least pause between moves by part, and how long she walks after you before she tries something that reaches. */
  breath: [0.7, 0.7, 0.3], patience: 1.8,
};
