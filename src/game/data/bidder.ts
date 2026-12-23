/**
 * Every number of the Bidder. Metres, seconds, and damage at power 1 (level 1, no keepsakes). docs/CLASSES.md says what they are for.
 * No imports from data/skills.ts here: that file reads this one.
 */
import type { Patch, Shot } from './skills.ts';

export const BIDDER = { hp: 165, hpPerLevel: 34, speed: 5.4 } as const;

/** The left button, by blow: a rap, a rap, and a push with both hands. */
export const KNOCK = {
  damage: [5.5, 5.5, 9] as readonly number[],
  range: [2.6, 2.6, 2.8] as readonly number[],
  arc: [0.7, 0.7, 1.15] as readonly number[],
  push: [2.4, 2.4, 10] as readonly number[],
  contact: [0.18, 0.18, 0.3] as readonly number[],
  total: [0.46, 0.46, 0.68] as readonly number[],
  step: [1.2, 1.2, 2.2] as readonly number[],
  full: [1, 1, 2] as readonly number[], rest: [0.35, 0.35, 0.5] as readonly number[],
  flame: 3.5, flameRest: 0.5,
  start: 1.9, memory: 0.7,
  /** Whoever is knocked is named for this long: they all go for that one, from this far, and hit it this much harder. */
  named: 6, nameReach: 15, harder: 1.2,
} as const;

/** A guest. Health is a share of hers, so a coat of hers keeps them warm too; what they do grows with her power. */
export const GUEST = {
  hp: 1, armor: 0.35, radius: 0.36, mass: 1.6, poise: 0.5,
  /** Metres a second: beside her, after somebody, and left behind. The clips are drawn at these speeds. */
  walk: 1.6, run: 5.9, hurry: 7.4, walkClip: 1.5, runClip: 5,
  /** One blow: seconds until it lands and until it is over, then the rest, least and most. `room`: the gap between two skins at which it begins and may still land. */
  damage: 4, contact: 0.36, total: 0.8, rest0: 0.35, rest1: 0.7, room: 0.6, lands: 1.15, push: 1.4,
  /** Whoever stands within `wide` of the one he hits gets this share of it: they swing their arms. */
  beside: 0.8, wide: 1.4,
  /** What is left of their blows against somebody's balance: a crowd of small knocks must not hold anybody fast. */
  jolt: 0.4,
  /** They look this far round themselves for one who is awake, and never go farther from her than `leash`. */
  look: 6.5, leash: 9.5,
  /** Left behind by this much, or stuck for `stuck` seconds more than `near` from her, one steps out of the dark beside her. */
  lost: 12, near: 3.5, stuck: 1.1,
  /** Coming out of the dark and going back into it. */
  come: 0.35, go: 0.5,
  /** She begins with this many, may keep this many, and there are never more than `most` at once. */
  first: 2, keeps: 4, most: 13,
} as const;

export const ASK = { cost: 20, contact: 0.3, total: 0.55, beside: 1.25 } as const;

export const LIFT = {
  cost: 16, cooldown: 7, contact: 0.2, total: 0.5,
  /** They are there this long after she nods. */
  rush: 0.28, reach: 9, radius: 2.6, damage: 15, each: 5, push: 3, stun: 1, high: 1.15, air: 0.55,
  /** Her own small blow, with nobody there. */
  alone: 16, aloneRadius: 1.8,
} as const;

export const RANKS = {
  cost: 18, cooldown: 12, contact: 0.2, total: 0.45, life: 4,
  /** The circle they stand in; the share of what is meant for her that they take; their armour meanwhile. */
  radius: 1.3, share: 0.8, armor: 0.55,
} as const;

export const HORSE = {
  cost: 26, cooldown: 12, contact: 0.3, total: 0.65,
  /** Comes out this far behind her and runs this far past her. */
  behind: 3, length: 14, speed: 17, width: 1.25, damage: 46, push: 9, stun: 0.45, fade: 0.35, clip: 11,
  /** How far to one side of him it comes out, and how far ahead it is on the line he points along. */
  beside: 1.3, meets: 5,
} as const;

export const VILLAGE = {
  least: 40, cooldown: 28, contact: 0.6, total: 1.1,
  many: 8, life: 10,
  /** How much quicker everybody is meanwhile, and what one of the eight does as a share of a guest: `poor` with the least Flame, whole with a full lantern. */
  quicker: 1.35, poor: 0.5, whole: 0.85, hp: 0.6, ring: 3.2,
} as const;

export const EXCUSE = {
  length: 4.5, time: 0.25, charges: 2, recharge: 4, grace: 0.08,
  /** A guest this near to the pointer and no farther than this from her changes places with her. */
  slack: 1.7, far: 9,
} as const;

/** The three cherished things. */
export const BIDDER_EFFECT = {
  oneMore: 1,
  /** Flame for each blow of a guest. */
  warmWelcome: 0.7,
  longFarewell: { radius: 2.6, damage: 26, stun: 0.9, push: 6 },
} as const;

/** What its shots and its patches on the floor do besides their damage, by SkillId. */
export const BIDDER_SHOTS: Readonly<Record<number, Partial<Shot>>> = { 64: { push: 4.5 } };
export const BIDDER_PATCHES: Readonly<Record<number, Partial<Patch>>> = {};

// ------------------------------------------------------------------- the other ways (game/ways.ts)

/** Ask: one great guest instead of the small ones, and when he is there, he is asked for something. */
export const GREAT = {
  cost: 20, contact: 0.3, total: 0.55,
  /** Next to a guest: how large, how much more health; how many of them he counts for when they lift. */
  size: 1.42, hp: 3.8, armor: 0.45, radius: 0.55, mass: 4.5, counts: 3,
  /** His blow: slow, wide, and they feel it. */
  damage: 15.5, contact0: 0.52, total0: 1.15, room: 0.85, lands: 1.7, wide: 2.1, beside: 0.8, push: 5, rest0: 0.3, rest1: 0.7,
  /** Asked again he comes down where the Bidder points, with both fists, and gets a little of his breath back. */
  slam: 27, radius1: 2.6, stun: 0.6, push1: 6, mends: 0.35, reach: 9,
  /** Four small ones never let a keeper of a candle alone; what he does to one of those counts for so much more. */
  keeper: 2.6,
  /** When he has fallen, the next one is this long on the way. */
  away: 5,
} as const;

/** Lift Together: it is him they lift. */
export const CARRIED = {
  cost: 16, cooldown: 8, contact: 0.2, total: 0.4,
  life: 4.5, high: 1.3, speed: 1.22,
  /** Up there only this share of a blow gets to him. Four carry. */
  less: 0.6, bearers: 4,
  /** What the feet of the others do underneath: every so often, to whoever is this near, and more for each of them. */
  every: 0.4, radius: 2.2, damage: 6, each: 1.9, push: 3,
  /** A press as soon after the first as this was meant for the first. */
  sure: 0.7,
  /** Set down again, they heave after all, with this share of the first way's. */
  down: 0.75,
} as const;

/** Close Ranks: side by side, and forward. */
export const ROW = {
  cost: 18, cooldown: 11, contact: 0.2, total: 0.45,
  life: 4.5, speed: 2.3, apart: 1.02, ahead: 1.1,
  /** Never fewer than this: neighbours step in for the while, at this share of a guest. */
  least: 5, poor: 0.5,
  /** The depth of what is pushed along in front, and what it feels every so often: this, and more for each in the row. */
  deep: 0.95, every: 0.45, damage: 4.2, each: 0.55, push: 1.5,
  /** Who can't be pushed gets all of it: this many times. */
  stands: 3.2,
} as const;

/** Black Horse: he is on it. */
export const SADDLE = {
  cost: 26, cooldown: 13, contact: 0.3, total: 0.6,
  life: 3, speed: 10.5, turn: 4.6, width: 1.3, damage: 30, push: 8, stun: 0.35,
  /** Nobody is run over again before this. */
  again: 1.1, less: 0.5, sits: 0.42, on: 5,
} as const;

/** The Whole Village: not at once. One comes with every knock that lands. */
export const ONEBYONE = {
  least: 40, cooldown: 28, contact: 0.6, total: 1.1,
  life: 20, first: 2, stays: 4.5,
  /** What one of them is worth beside a guest, with the least Flame and with a full lantern; what he brings with him when he comes. */
  poor: 0.4, whole: 0.65, damage: 13, radius: 1.4, stun: 0.25, push: 3,
} as const;
