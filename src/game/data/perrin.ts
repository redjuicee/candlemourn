/** Every number of Perrin Lowe, who has one more (docs/PLACES-5.md). Damage is absolute, for the level he is met at, like Osmer's. */
export const PERRIN_STATS = {
  hp: 6800, radius: 0.7, mass: 60, level: 6, scale: 1.22,
  /** On his round; reading an address by his lantern; in the snow, where whoever has followed his tracks has earned it; lost in it; and sitting with the pencil. */
  armor: 0, readArmor: -0.4, snowArmor: -0.1, lostArmor: -0.5, sitArmor: -0.5,
  /** Metres per second and radians per second, the same when he hurries, and the clips' own speeds. */
  walk: 2, haste: 3.6, walkClip: 1.3, runClip: 2.6, turn: 2.6, hasteTurn: 3.6,
  wake: 9.5, enter: 2.6, leash: 10.4,
  phase2: 0.68, phase3: 0.36, safe: 2.2, spill: 0.1,
  lost: 28, lostFor: 5, thanks: 9,
};

/** The round floor before the last house: how far it goes, how many gates stand round it, how far in from a gate he stops, and how far out he ever stands. */
export const ROUNDS = { half: 13, gates: 6, gate: 11.6, before: 1.8, out: 9.8 };

export const PERRIN_MOVES = {
  /** To the next gate but `skip`: he is there after `patience` seconds or stops where he is. */
  gate: { patience: 3.4, pause: 0.25 },
  /**
   * Letters: `lines` of them slide out over the snow side by side, `space` metres apart and one every `row` metres, and lie as squares (`half` is half a side) until the address is read out: the
   * nearest first, `warn` seconds after they left the bag, each row `each` later than the last. `again` seconds later a second delivery lies where there was room to stand.
   */
  letters: { damage: 25, lines: 5, fewer: 4, space: 3.2, row: 3, from: 2.6, half: 0.92, warn: 1.55, each: 0.17, again: 1.35, slide: 0.55, contact: 0.6, push: 4, recover: 0.45 },
  /** One for you, and one for you: `count` larger letters by part, each to where you stand. */
  post: { damage: 27, count: [3, 3, 4], half: 1.3, warn: 1.1, every: 0.8, contact: 0.6, push: 4, recover: 0.5 },
  /** He knocks: somebody comes to see who it is. `most` of them at once. */
  knock: { at: 0.5, length: 1.2, come: 2, most: 4, level: 5 },
  /** Down on one knee with the lantern to the next address. */
  read: { seconds: 2.8 },
  /** The stick, for whoever stays too close, and going: right, left, and down. */
  stick: { damage: 26, windup: 1, contact: 0.55, reach: 3.9, half: 1.1, near: 4.2, push: 8, recover: 0.6 },
  steps: { damage: [20, 20, 30], lead: 1, every: 0.78, step: 1.8, turn: [0.9, 0.8, 0.6], reach: [3.4, 3.4, 4.2], half: [1, 1, 0.8], push: 7, recover: 0.7 },
  /**
   * The snow comes down: `gather` seconds until nobody sees far, all of it never longer than `length`. His lantern goes round at `r` metres, and he leaves a print every `print` metres. The banks roll in at `banks`,
   * and at `out` he comes out of the white at whoever is there.
   */
  snow: { gather: 1.4, length: 12.6, r: 6.4, speed: 3, print: 0.72, banks: [1.2, 8.1], out: 5.7, clears: 1.4 },
  /** A bank of drift across the whole floor: `rows` strips, one every `every` seconds, each shown `warn` before it is there, with one opening `gap` metres to either side of its middle, `near` to `far` metres from you. */
  drift: { damage: 24, rows: 9, warn: 1.6, every: 0.34, gap: 1.9, near: 1.2, far: 3.6, edge: 7.5, clear: 2.8, push: 5 },
  /** He has lost the lane, stands, and turns round. */
  lost: { seconds: 3.6 },
  /** Straight at the lit window, for `patience` seconds; the gate does not open, and puts him back `back` metres. */
  window: { patience: 4.6, damage: 26, warn: 1.25, reach: 7, half: 1.05, push: 9, back: 5.5, slide: 0.55, settle: 0.5 },
  /** In the snow with the letter on his knee and a pencil. */
  sit: { seconds: 3.6, /** From then on he gets up again, and that takes `gets`. */ up: 2.6, gets: 1 },
  /** Least pause between moves by part, and how long he waits for you to come within reach. */
  breath: [0.35, 0.45, 0.4], patience: 1.3, near: 2.7,
};

/** After the lamp in the window has been turned down, in seconds from then: he signs, gets up, sits down on the step and takes his cap off, the light goes, the windows down the lane go out one after another, and it stops snowing. */
export const LAST = { sign: 0.2, up: 2.1, cap: 3.3, lamp: 1.2, fades: 2, windows: 3.4, every: 0.75, count: 7, snow: 2.4, clears: 5 } as const;
