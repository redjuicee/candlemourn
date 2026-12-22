/**
 * Every number of the Sexton. Metres, seconds, and damage at power 1 (level 1, no keepsakes). docs/CLASSES.md says what they are for.
 * No imports from data/skills.ts here: that file reads this one.
 */
import { SkillId } from '../ids.ts';
import type { Patch, Shot } from './skills.ts';

/** A little slower than the Mourner, a little harder to put down. */
export const SEXTON = { hp: 126, hpPerLevel: 19, speed: 5.2 } as const;

/** By blow: two cuts and a stamp. The stamp is a circle round a spot a little ahead. */
export const DIG = {
  damage: [12, 12, 20] as readonly number[],
  range: [2.45, 2.45, 1.8] as readonly number[],
  arc: [0.95, 0.95, 3.2] as readonly number[],
  push: [2.4, 2.4, 3.5] as readonly number[],
  contact: [0.2, 0.2, 0.34] as readonly number[],
  total: [0.5, 0.5, 0.74] as readonly number[],
  step: [1.5, 1.5, 1.2] as readonly number[],
  /** Bites whole into this many, nearest first, and does `rest` of its damage to the others. */
  full: [1, 1, 3] as readonly number[], rest: [0.3, 0.3, 0.6] as readonly number[],
  ahead: 0.55, jolt: 0.3,
  flame: 4.5, flameRest: 0.5, start: 1.7, memory: 0.75,
} as const;

export const SPADEFUL = { cost: 10, damage: 9, burnDps: 4, burnFor: 2, slow: 0.55, slowFor: 2, push: 2.5, reach: 5, arc: 0.42, contact: 0.2, total: 0.5 } as const;

export const GRAVE = {
  cost: 20, cooldown: 3.5, contact: 0.3, total: 0.55,
  /** Half its width, how far off it can be opened, how long it stays, how many at once. */
  radius: 1.7, reach: 8, life: 9, most: 3,
  dps: 8,
  /** What is left of their speed inside, and of the heavy ones'. From `heavy` kilos of mass up nobody is dragged. */
  crawl: 0.14, wade: 0.55, heavy: 5,
  /** Taken hold of this far outside the edge, dragged in at this speed, until this share of the radius. */
  lip: 0.4, drag: 3.4, settle: 0.6,
  /** How deep they stand in it. */
  depth: 0.62,
  /** The last moment, in which it closes and holds nobody any more; and how long it takes to open. */
  closing: 0.3, opening: 0.22,
  /** Half the width of the pit in ModelId.Grave at scale 1. */
  modelRadius: 0.78,
} as const;

export const STONE = {
  cost: 20, cooldown: 12, contact: 0.36, total: 0.7,
  ahead: 1.2, radius: 0.42,
  /** Its health at level 1; it grows as the blows of the dead do. */
  hp: 140, hpPerLevel: 0.18, life: 7,
  /** As it comes up. */
  jolt: { radius: 1.7, damage: 14, push: 5, stun: 0.45 },
  /** As it goes. */
  burst: { radius: 2.8, damage: 30, push: 8, stun: 0.5 },
  rise: 0.16, depth: 1.3,
} as const;

export const LYCH = {
  cost: 22, cooldown: 9, contact: 0.35, total: 0.62,
  length: 10, half: 0.95, damage: 34, speed: 26, stun: 0.6,
  /** Thrown this high, for this long. */
  height: 0.75, air: 0.42,
  /** Pulled at this speed towards the nearest open grave, if one is this near; otherwise pushed along the road. */
  pull: 13, near: 8, push: 3,
} as const;

export const FILL = {
  least: 40, cooldown: 28, contact: 0.34, total: 1.2,
  /** The big one round him, and how long it stands open before everything shuts. */
  radius: 4.5, open: 0.28,
  /** Per Flame: for those in the big one, and for those who stand in one that was dug before. Nobody pays twice. */
  damagePerFlame: 1.15, dug: 2, stun: 0.7,
  /** Between one of them shutting and the next. */
  beat: 0.07,
} as const;

export const UNDER = {
  length: 5, time: 0.32, grace: 0.1, charges: 2, recharge: 4.5,
  /** How far down he goes, and the hole he leaves. */
  depth: 1.9, hole: 1.15, holeLife: 2, holeSlow: 0.45,
} as const;

/** What the three cherished things change. */
export const SEXTON_EFFECT = {
  deepGrave: { reach: 4, drag: 1.7 },
  secondStone: { after: 0.35, life: 4, health: 0.6 },
  sharedPlot: { share: 0.02, most: 12 },
} as const;

/** What its shots and its patches on the floor do besides their damage, by SkillId. */
export const SEXTON_SHOTS: Readonly<Record<number, Partial<Shot>>> = {};
export const SEXTON_PATCHES: Readonly<Record<number, Partial<Patch>>> = { [SkillId.GoUnder]: { slow: UNDER.holeSlow } };
