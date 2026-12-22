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
