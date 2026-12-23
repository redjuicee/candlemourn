/** Every number of the four dead of the Round, of its snow, its ice and its doors (docs/PLACES-5.md). The rules are those of data/enemies.ts, which takes them into ENEMIES. Who stands where: world/snowcast.ts. */
import type { AttackSpec, EnemySpec } from './enemies.ts';

const none: AttackSpec = { damage: 0, windup: 1, contact: 1, recover: 0, reach: 0, spread: 0, push: 0, rest0: 1, rest1: 1 };

/** Three, arm in arm. attack is the sweep the whole row makes: reach is how far before it, spread half as wide as three of them are. attack2 is what one does alone, who only wants somebody's arm. */
export const NEIGHBOUR_SPEC: EnemySpec = {
  name: 'Neighbour', hp: 66, armor: 0, radius: 0.36, mass: 1.1, xp: 6, poise: 20, stagger: 0.5,
  walk: 1.0, run: 2.5, walkClip: 1.0, runClip: 2.5, turn: 6, notice: -0.5, behind: 0.6,
  attack: { damage: 24, windup: 0.8, contact: 0.8, recover: 0.7, reach: 2, spread: 1.5, push: 9, rest0: 1.3, rest1: 2.3 },
  attack2: { damage: 9, windup: 0.65, contact: 0.4, recover: 0.7, reach: 1.7, spread: 0.6, push: 2, rest0: 2, rest1: 3.4 },
};
/** Tall and thin. attack sets a small light down where she stands; attack2 is the pole: long, thin, straight. */
export const LAMPLIGHTER_SPEC: EnemySpec = {
  name: 'Lamplighter', hp: 90, armor: 0, radius: 0.4, mass: 1.2, xp: 12, poise: 24, stagger: 0.55,
  walk: 1.4, run: 3.4, walkClip: 1.7, runClip: 3.3, turn: 5, notice: 1.5, behind: 0.6,
  attack: { damage: 14, windup: 1.0, contact: 1.0, recover: 0.5, reach: 1.6, spread: 0, push: 1, rest0: 3, rest1: 4.6 },
  attack2: { damage: 14, windup: 0.65, contact: 0.55, recover: 0.6, reach: 3.6, spread: 0.4, push: 7, rest0: 2, rest1: 3 },
};
/** A sack on his back and a hat with a flap. attack is the sack, down over his shoulder. attack2 is filling it at the snow, which does as well, and hurts nobody. */
export const COALMAN_SPEC: EnemySpec = {
  name: 'Coalman', hp: 280, armor: 0.25, radius: 0.75, mass: 9, xp: 40, poise: 100, stagger: 0.75,
  walk: 1.0, run: 1.85, walkClip: 1.0, runClip: 1.9, turn: 2.4, notice: 0, behind: 0.5,
  attack: { damage: 33, windup: 1.1, contact: 1.1, recover: 0.8, reach: 2.2, spread: 0, push: 9, rest0: 1.3, rest1: 2.1 },
  attack2: { ...none, windup: 1.2, contact: 1.2, recover: 0.3 },
};
/** Nobody ever told them. attack is the run: reach is how far, spread half as wide as the wedge. */
export const GOOSE_SPEC: EnemySpec = {
  name: 'Goose', hp: 52, armor: 0, radius: 0.34, mass: 0.8, xp: 7, poise: 14, stagger: 0.45,
  walk: 1.3, run: 6.2, walkClip: 0.66, runClip: 3.9, turn: 9, notice: 2.5, behind: 0.8,
  attack: { damage: 22, windup: 0.7, contact: 0.7, recover: 0.3, reach: 8.4, spread: 1.15, push: 5, rest0: 2.2, rest1: 3.6 },
  attack2: none,
};

export const NEIGHBOUR = {
  /** From one to the next in the row, metres. The row turns this fast (radians a second) and is so long about nothing when it turns sharply. */
  apart: 0.74, turn: 1.5,
  /** From how near the row sweeps, and how near it comes. */
  from: 2.5, near: 1.35,
  /** Whoever is this near the middle of the sweep when it lands is taken by the arm (weir.ts: 1.2 seconds, and her step undoes it). */
  middle: 0.55,
  /** This share of the health of the middle one in one blow, or a stagger, and they let go of each other: seconds each is lost, and what is left of its speed. */
  hard: 0.3, lost: 3, slow: 0.4,
  /** Two who find each other link arms from this near, and look for each other this far off. The first time tonight they stand further apart. */
  links: 1.25, first: 5, looks: 12,
  /** At once at most so many rows. */
  rows: 40,
} as const;

export const LAMPLIGHTER = {
  near: 6, far: 8, max: 11.5, backAt: 3, backFor: 1.5, backRest: 5.5,
  /** The light he sets down: how long it burns there, what it does a second, and how wide a round of snow it melts. */
  burns: 4, dps: 7, radius: 1.35, melts: 1.7,
  /** Sets it where she is going this often, this share of the way, and never two of them closer together than this. */
  leads: 0.5, lead: 0.5, gap: 0.6,
  /** Small lights this near him go out as he comes by; round one that is out the others are so many times as quick, this far (enemies/dark.ts). */
  pole: 2.6, dark: 4.5, quick: 1.12,
} as const;

export const COALMAN = {
  standOff: 2.2, ahead: 1.7,
  /** Coals out of the sack: how many, how far they roll, seconds they glow, what they do a second, how wide each is, and what it melts. */
  coals: 3, roll: 2.6, glow: 5, dps: 8, radius: 0.75, melts: 1.0,
  /** Seconds each of the three swings is announced: a lighter sack comes down sooner. */
  windups: [1.1, 0.95, 0.8],
  /** The sack is lighter after each swing, and he is so many times as quick; after so many it is empty, and he beats his hands together for so long, with no armour at all. */
  lighter: 1.22, swings: 3, empty: 2.4,
} as const;

export const GEESE = {
  /** Most in one wedge, and at once at most so many wedges. */
  most: 5, wedges: 16,
  /** Where they form up before the next run, from her: nearest and furthest they begin it, and how long they give each other. */
  form0: 4.6, form1: 7.8, gather: 1.1,
  /** Metres a second in the run. The floor shows three pieces of it one after another, each as they get there. */
  speed: 10.5, pieces: 3,
  /** One of them finished, and the rest run in circles for so long, metres a second. */
  upset: 2, circles: 3.6,
  /** From one run to the next, whichever wedge: two never cross. */
  peace: 0.9,
} as const;

export const SNOW = {
  /** Feet are this much wider than the body, and press it down this much, every other step. */
  tread: 0.12, press: 70,
  /** Once in so many steps it has snowed over every cell: this deep, and one deeper every other time. 255 takes about a minute. */
  every: 60, falls: 4,
  /** What deep snow leaves of the speed of everybody small, and how deep it has to lie for the whole of it, 0..255. */
  slow: 0.82, full: 150,
  /** It slows whoever is about to tread in it: so many metres before the body. */
  before: 0.3,
  /** There are tracks, and they lead to her: whoever has woken looks for her so many times as long. */
  tracks: 2,
  /** A lamp that has taken keeps a round this wide clear. */
  lamp: 4,
} as const;

export const ICE = {
  /** How fast a body takes up what it wants there: while it wants something, and once it wants nothing, per second. She keeps control. */
  grip: 11, glide: 3.4,
  /** What is carried over is never faster than this. */
  most: 5.6,
  /** How fast a knock dies down there, for the dead and for her. 9 is anywhere else. */
  knock: 3, knockHer: 5,
} as const;

/** The doors (systems/knock.ts). */
export const DOOR = {
  /** How near she has to stand, and how near the pointer has to be to mean it. */
  reach: 2.1, meant: 1.2,
  /** The bar of light over the snow: how long, half as wide as it is, and how many seconds. */
  long: 9, half: 1.5, lasts: 5,
  /** A blow does so much more to whoever has taken off a hat, and it takes this long to put it on again. */
  open: 1.3, up: 0.3,
  /** The hot brick: seconds, and what the first blow of them leaves out. */
  brick: 30, spares: 1 / 3,
  /** A Coalman looks up for so long. */
  looks: 0.9,
  /** Most of them in one place. */
  most: 6,
} as const;
