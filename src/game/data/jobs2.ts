/** Numbers of two of the small jobs: the Top Orchard and the Sea Gate. By round where there are three of them: I, II, III. Times are seconds, distances metres. */
export const ORCHARD = {
  /** Lanterns in the trees, apples to be brought in, how long until the frost has it all, by round: in the third they take apples as fast as anybody carries them. */
  lanterns: 12, goal: 30, night: [180, 180, 215],
  /** The score: for bringing them in at all, and for each second to spare (JOBS.well, JOBS.very). `ends`: seconds of light before the page. */
  score: { done: 35, second: 0.72 }, ends: 3.2,
  /** Lighting: how near, how long, how fast half of it is forgotten. */
  light: { near: 1.7, takes: 0.8, forgets: 0.5 },
  /** Putting out: how long one of them needs, and how long the frost does once it stands round a tree. */
  out: { takes: 2.2, frost: 10 },
  /** The ring: metres outside the ground at first, how fast it comes with every lantern out and with every one lit, how far a lantern that takes throws it back, how near the cart it may come before the end, and how fast it comes then. */
  ring: { from: 2.2, dark: 0.135, lit: 0.03, back: 0.5, least: 3.4, last: 3 },
  /** Round a lantern that burns nothing freezes. */
  warm: 3.6,
  /** What the frost does: so much of her health every half second once she has stood in it `after` seconds, and what it leaves of her speed. */
  bite: { share: 0.012, after: 0.6, every: 0.5, slow: 0.62 },
  apples: {
    /** How many she can carry, how many lie under one tree, how often one falls there while its lantern burns, by round, how far from the trunk, and how long it takes to come down. */
    carry: 4, under: 2, every: [27, 24, 21], first: 2, round0: 0.9, round1: 1.7, falls: 0.45,
    near: 1.05, cart: 2.5, tips: 0.09,
    /** Each one that is in does her good: a share of her health. */
    mends: 0.012,
    /** A blow knocks so many out of her arms, by round, and they roll this far. */
    lost: [1, 1, 1], roll: 1.5, again: 0.7,
  },
  /** Errands: how many may be about lanterns and about apples at once, by round; how near she may come before they mind; how fast they are at it and with an apple. */
  sent: { snuff: [3, 3, 4], steal: [1, 2, 2], cart: [0, 0, 1], every: 1.2, from: 5, shy: 2.3, fast: 0.8, off: 0.95, near: 1.35 },
  /** How many are up at once at the beginning and at the end, how many come together, how often, and the share of their usual strength they strike with. Of the comers, one in so many is a Crowman, a dog; a Mower comes at these times. */
  crowd: { from: [9, 10, 11], to: [17, 18, 19], bunch: [4, 4, 5], every: 3.2, power: 0.65, crowman: 9, dog: 5 },
  mowers: [[75, 135], [60, 130], [45, 90, 140]],
} as const;

export const SEAGATE = {
  /** Standing by a wheel until it is round: seconds, how near, how much of it goes on with the tide in, and for how long a blow takes her hand off it, how much of it kicks back then, and what one that is round does for her. */
  wheel: { takes: 8, near: 2.1, drowned: 0.1, slips: 1.0, kicks: 0.05, mends: 0.15 },
  /** One of the dead at a wheel turns it back at this many seconds for the whole of it, by round; how many go about it at once. */
  back: { takes: [20, 19, 18], sent: [2, 2, 3], every: 1.2, from: 3.5, shy: 1.7, fast: 0.95, near: 1.25 },
  /** The tide: dry, coming, in, going. `warn`: how long before it comes it is heard. */
  tide: { dry: 10, comes: 3, high: 6.8, goes: 4, warn: 2.2 },
  /** How high it stands over the floor at its height, what it leaves of her speed, and how it pulls: landwards as it comes, seawards while it stands and as it goes, m/s. */
  deep: 0.78, slow: 0.62, comes: 1.3, stands: 0.55, goes: 2.3,
  /** The score: `at` for `from` seconds, `second` less for each one more; `wet` at the most when the wave took her along. */
  score: { at: 80, from: 115, second: 0.55, wet: 70 },
  /** Things that lie there at ebb: how many, how near, what a fish is worth to her (share of her health, Flame) and what a purse is, in pennies, of which there are a few and no more. */
  finds: { count: 5, near: 1.1, purse: 0.3, most: 4, health: 0.1, flame: 14, pennies: [6, 9, 12] },
  /** Who comes with the tide and who at ebb, and the share of their usual strength they strike with. */
  crowd: { flood: [8, 8, 9], more: 1, most: [19, 20, 21], ebb: [4, 4, 5], every: 4, power: 0.34, lockman: 2, lockmen: [1, 2, 3], eelwife: 3 },
  /** The end. The sea draws back first and it goes quiet; then it comes, `speed` metres a second, from `from` metres behind her; it lasts, and then there is nothing but what is left of it. */
  end: { quiet: 7, speed: 15, from: 24, past: 30, stone: 1.75, after: 6, high: 0.55, swept: 0.35, carries: 15 },
} as const;
