/**
 * Every number of the Teller. Metres, seconds, and damage at power 1 (level 1, no keepsakes). docs/CLASSES.md says what they are for.
 * No imports from data/skills.ts here: that file reads this one.
 */
import { SkillId } from '../ids.ts';
import type { Patch, Shot } from './skills.ts';

export const TELLER = { hp: 102, hpPerLevel: 15, speed: 5.4 } as const;

/** Every one of her bees that flies: how fast, how wide it hits, and how sharply it turns after somebody (radians per second at first, and more with every second). */
export const BEE = {
  speed: 17, touch: 0.34, turn: 5, turnMore: 40, height: 1.15,
  /** The little sting that stays, per second. It starts again with every bee and never adds up. */
  sting: 2, stingFor: 2, stingEvery: 0.5,
  /** One that has lost whoever it was meant for looks for another one this near. */
  look: 3.2,
} as const;

/** Tell, by knock. */
export const TELL = {
  damage: [7.6, 7.6, 6.2] as readonly number[], bees: [1, 1, 3] as readonly number[],
  /** Flame for each bee that arrives. */
  flame: [2.2, 2.2, 0.9] as readonly number[],
  push: [1.2, 1.2, 1.6] as readonly number[],
  contact: [0.15, 0.15, 0.24] as readonly number[], total: [0.42, 0.42, 0.62] as readonly number[],
  /** How far they fly, and from where she begins by herself. */
  reach: 9.5, start: 7.5, memory: 0.7,
  /** The bees of the third knock leave this far apart (radians), and the ones after the first go to others within `beside` of the one she means. */
  fan: 0.5, beside: 2.6,
} as const;

export const SMOKE = {
  cost: 10, reach: 9, radius: 2.4, life: 4, slow: 0.8,
  /** How long it stays in the clothes, and how much harder her bees hit whoever smells of it. */
  marks: 5, harder: 1.35,
  contact: 0.2, total: 0.45,
} as const;

export const SKEP = {
  cost: 26, cooldown: 7, life: 9, most: 2, ahead: 0.95,
  damage: 3.8, every: 0.5, reach: 5, speed: 12, first: 0.35,
  /** Hives that are left behind by a Black Ribbon (Old Marrable's Bee Bonnet): how long, how big, and how many may stand at once. */
  smallLife: 4, smallSize: 0.62, small: 4,
  contact: 0.3, total: 0.55,
} as const;

export const HONEY = {
  cost: 18, cooldown: 9, reach: 9, radius: 2.6, life: 6,
  /** Speed left to whoever wades in it, to whoever is burning or smoked as well, and to Osmer. */
  slow: 0.35, stuck: 0.03, boss: 0.7,
  damage: 12, splash: 2.2, gravity: 14, height: 1.4, speed: 12, longest: 0.7, shortest: 0.34,
  /** Share of her health per second that Sib Lark's ring gives her in it. */
  mends: 0.03,
  contact: 0.26, total: 0.55,
} as const;

export const CRAPE = {
  cost: 26, cooldown: 11, reach: 10.5, life: 5, dps: 12, every: 0.25,
  /** Those who stand this near to him get this share of it. */
  near: 1.3, share: 0.5,
  /** When he is finished: seconds added, how often it moves on, how far, and how fast it flies there. */
  more: 2, moves: 6, hop: 7, speed: 13,
  /** Swarms that may be out at once. */
  most: 3,
  contact: 0.28, total: 0.55,
} as const;

export const QUEEN = {
  least: 40, cooldown: 28, reach: 9, radius: 5.5, life: 3, every: 0.25,
  /** All of it, on one body, for each Flame that is burnt. The last sting is about ten times the first. */
  damagePerFlame: 1.05,
  /** Speed towards the middle with every sting, how near they are left alone, and what is left of their own walking. */
  pull: 5.5, stop: 1, slow: 0.4, hives: 14,
  contact: 0.55, total: 1.1, gutter: 2.5,
} as const;

export const DRIFT = {
  length: 5, time: 0.28, grace: 0.1, charges: 2, recharge: 4.5,
  /** Those she goes through are stung; then three stay and go for whoever is near. */
  damage: 7, wide: 0.9, stay: 3, stayDamage: 6, look: 7.5,
} as const;

/** What its shots and its patches on the floor do besides their damage, by SkillId. Her bees have none of that: the kit flies them itself. */
export const TELLER_SHOTS: Readonly<Record<number, Partial<Shot>>> = {
  [SkillId.Honey]: { gravity: HONEY.gravity, splash: HONEY.splash, push: 1.5, leaves: SkillId.Honey, leavesRadius: HONEY.radius, leavesLife: HONEY.life, leavesDps: 0 },
};
/** How slow honey makes them depends on who it is, so the kit sees to that. */
export const TELLER_PATCHES: Readonly<Record<number, Partial<Patch>>> = {
  [SkillId.Smoke]: { slow: SMOKE.slow },
};

// ------------------------------------------------------------------- the other ways (game/ways.ts)

/** Smoke, drawn round herself: nobody knows where she is until one of her bees has told on her. */
export const SHROUD = {
  cost: 14, contact: 0.2, total: 0.45,
  life: 4,
  /** How much of her there is not to be seen, 0..1. */
  thin: 0.32,
  /** From one puff to the next, and at least this long after she has been found out. */
  rest: 5.5, after: 1.2,
  /** Bees that leave out of the smoke hit this much harder, and carry it along: everybody this near to where they arrive smells of it. */
  first: 1.7, carries: 2.4,
} as const;

/** Skep, on her back: it goes where she goes. */
export const PACKED = {
  cost: 26, cooldown: 9.5, contact: 0.3, total: 0.55,
  life: 9, reach: 6, bees: 2, every: 0.55, first: 0.3, damage: 3.8, speed: 12,
  /** Whoever comes this near has them in his face: speed left, and a push away from her. */
  face: 2, slow: 0.65, push: 1.6,
} as const;

/** Honey, on herself: what hits her stays there. */
export const SMEARED = {
  cost: 18, cooldown: 11, contact: 0.26, total: 0.55,
  life: 6,
  /** Share of every blow that the honey takes; whoever strikes her by hand from this near is stuck this long, with this much of his speed, and stung. */
  less: 0.5, hand: 4.2, stuck: 2, speed: 0.03, boss: 0.7, damage: 14,
  /** Those who only touch her. */
  touch: 1.7, drags: 0.45,
} as const;

/** Black Ribbon, tied between two: what one feels the other feels. */
export const TIED = {
  cost: 26, cooldown: 11, contact: 0.28, total: 0.55,
  reach: 10.5, life: 6, hop: 7,
  /** The little it does by itself, a second, to each; the share of every blow that goes along it; and what one feels twice when there is nobody to tie him to. */
  dps: 5, every: 0.25, share: 0.55, alone: 0.3,
  /** When one is finished: seconds added, and how often the free end is tied to the next. */
  more: 2, moves: 6,
  /** It is no longer than this, and pulls at this many m/s. */
  long: 3.6, pull: 5,
  most: 3,
} as const;

/** The Queen, at her side. The Teller says whom, each time. */
export const COURT = {
  least: 40, cooldown: 28, contact: 0.55, total: 1.1, gutter: 2.5,
  life: 8.5, every: 0.34, first: 0.35, reach: 11, slack: 2.6,
  /** For each Flame that is burnt, by one sting; the last one is this many. */
  damagePerFlame: 0.09, last: 4,
  /** From him she goes straight on to so many more, each this near to the last one, with this share of it; and they come to him at so many m/s, to see what she wants. */
  on: 6, near: 4, share: 0.75, push: 1.5, pull: 4.5,
} as const;
