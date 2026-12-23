/** Every number of the three dead of the Ferry School (docs/PLACES-4.md). The rules are those of data/enemies.ts, which takes them into ENEMIES. Who stands where: world/schoolcast.ts. They all died old and in bed; what is small about them is who remembered them. */
import type { AttackSpec, EnemySpec } from './enemies.ts';

const none: AttackSpec = { damage: 0, windup: 1, contact: 1, recover: 0, reach: 0, spread: 0, push: 0, rest0: 1, rest1: 1 };

/** Long, and buttoned to the chin. attack is the bell itself, swung slow and wide. attack2 is ringing it, and hurts nobody: windup is how long the arm is up before it sounds. */
export const MONITOR_SPEC: EnemySpec = {
  name: 'Monitor', hp: 240, armor: 0.2, radius: 0.7, mass: 8, xp: 40, poise: 85, stagger: 0.8,
  walk: 1.15, run: 2.6, walkClip: 1.2, runClip: 2.6, turn: 2.4, notice: 1, behind: 0.5,
  attack: { damage: 34, windup: 0.95, contact: 0.8, recover: 0.95, reach: 3, spread: 1.2, push: 8, rest0: 1.4, rest1: 2.2 },
  attack2: { ...none, windup: 0.9, contact: 0.8, recover: 0.7, rest0: 7, rest1: 10 },
};
/** Always three of them, coats to the floor, a slate before the face. attack is a hand on her back; attack2 is what an Inkwell throws. */
export const SLATE_SPEC: EnemySpec = {
  name: 'Slate', hp: 42, armor: 0, radius: 0.34, mass: 0.8, xp: 4, poise: 12, stagger: 0.5,
  walk: 1.2, run: 4.2, walkClip: 1.2, runClip: 3.4, turn: 9, notice: 0, behind: 1,
  attack: { damage: 14, windup: 0.55, contact: 0.45, recover: 0.5, reach: 1.75, spread: 0.75, push: 0, rest0: 0.8, rest1: 1.5 },
  attack2: { damage: 12, windup: 0.75, contact: 0.45, recover: 0.6, reach: 1.4, spread: 0, push: 0, rest0: 2.6, rest1: 4 },
};
/** Farthing, wet and brown, with one ear. He has never bitten anybody and does not begin now: he has no attack. */
export const FERRYDOG_SPEC: EnemySpec = {
  name: 'Farthing', hp: 60, armor: 0, radius: 0.46, mass: 1.2, xp: 11, poise: 16, stagger: 0.5,
  walk: 1.4, run: 6.75, walkClip: 1.38, runClip: 6.62, turn: 9, notice: 2, behind: 0.8,
  attack: none, attack2: none,
};

export const MONITOR = {
  /** Where he likes to stand; nearer than `backAt` he backs off for so long, and not again for `backRest`. */
  near: 4.5, far: 6.5, max: 11, backAt: 2.8, backFor: 1.2, backRest: 9,
  /** Rings when this many who are after her would hear it, within `hears`. */
  worth: 2, hears: 8,
  /** Whoever hears it goes this much faster for so long (never added up), and by the bell alone never past `top` metres a second: she runs at 5.4. */
  times: 1.35, top: 4.8, lasts: 4,
  /** From one bell to the next, whoever has one. */
  peace: 7,
  /** A blow from behind him stops the bell. `behind`: how far round it has to come from, as a cosine. */
  behind: 0.35,
} as const;

export const SLATE = {
  /** At most this many are about at once, the nearest, and another three for every lamp that burns: they get bolder. */
  awake: 6, bolder: 3,
  /** Whoever she looks at counts as this many metres further off. */
  others: 5,
  /** On their feet: for as long as a Monitor's bell lasts they come on though she looks, at this share of their speed. */
  rung: 0.55,
  /** They come from three sides: each for its own place so far from her, and from there straight in. A hand goes out from `strike`, and none comes nearer than `stand`. */
  sides: 2.8, strike: 1.45, stand: 0.95,
  /** Seconds before a foot moves once she has looked away, more or less by who it is. */
  dare0: 0.08, dare1: 0.28,
  /** Three hands of three of them within `within` seconds and she is out: this share of her speed for so long. Then they go back so many metres, and stand and count. */
  /** Caught with a hand out it draws it back, unless it has less than this to go. */
  drawn: 0.2,
  /** Three of them this near behind her when she turns round, within so long: that is a fright, and there is a sound for it. */
  fright: 3.2, all: 0.3,
  hands: 3, within: 2, slow: 0.5, slowFor: 1, back: 4, backFor: 1.6, count: 1.5,
} as const;

/** An Inkwell: a Slate from the back row. Throws whether she looks or not, but like the others only moves when she doesn't. */
export const INKWELL = {
  /** Where it likes to stand, and from how near it throws no more. */
  near: 5.5, far: 8.5, max: 11.5, least: 2.4,
  flight0: 0.55, flightPerMetre: 0.045, gravity: 14,
  /** Aims this share of the way to where she is going, that often. */
  lead: 0.6, leads: 0.6,
  /** Two of them never throw closer together than this. */
  gap: 0.8,
  /** The blot: seconds it stays, what it does a second, how wide it is, and the share of her speed that she has in it. */
  stays: 6, dps: 6, radius: 1.35, slow: 0.62,
} as const;

/** The bell rope of a hall (systems/ropes.ts). */
export const ROPE = {
  /** How near she has to stand, how near the pointer has to be to mean it, and how far off everybody in the hall sits down. */
  reach: 2, meant: 1.15, hears: 13,
  /** For so long, and a blow does so many times as much to whoever sits. */
  lasts: 4, open: 1.4,
  /** A little while to get up again. */
  up: 0.35,
} as const;

export const FERRYDOG = {
  /** Goes about her this near and this far when there is nothing to fetch. */
  near: 4.6, far: 6.6,
  /** Of the finished this share leave something he would like, for so long. He looks so far for it, once it has lain a moment, and not under her feet. */
  leaves: 0.4, lies: 9, lain: 0.8, look: 12, mine: 1.4, reach: 0.6, fetchFor: 4,
  /** How many dogs may be after something, or have it, at once. */
  mouths: 2,
  /** Metres a second with it: she is a little faster. After `runs` seconds, or this far off, or in a corner, he puts it down and sits by it. */
  haste: 5.1, gone: 18, runs: 8,
  /** Sitting by it he lets her have it when she comes this near. */
  gives: 1.6,
  /** What it was, in pennies. It is found money: never hers, so nothing is ever lost to a dog. At most so many times in a night, and not again for `rest` seconds. */
  worth: 4, most: 8, rest: 4,
} as const;
