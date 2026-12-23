/** The other ways of the Sexton's skills (game/ways.ts, player/kits/sexton_ways.ts). Metres, seconds, and damage at power 1. No imports from data/skills.ts here: that file reads this one. */
import { SkillId } from '../ids.ts';
import type { Patch } from './skills.ts';

/** Up to the Waist: wet earth instead of hot ash. */
export const WAIST = {
  cost: 10, contact: 0.2, total: 0.5, damage: 11, reach: 4.4, arc: 0.5, push: 0.5,
  /** The small ones stand in it for so long, this deep; the big ones are only slowed. */
  hold: 2.2, held: 0.02, slow: 0.5, depth: 0.55, soil: 1,
  /** Dig against somebody who can't get out of the way. */
  dig: 0.45,
} as const;

/** A Trench: three narrow ones in a row across the way he looks. */
export const TRENCH = { cost: 22, cooldown: 4.5, contact: 0.3, total: 0.55, radius: 1.12, apart: 1.95, many: 3, trenches: 2, dps: 8 } as const;

/** Send It On Ahead: the stone goes before him and takes them with it. */
export const SENT = { cost: 20, cooldown: 11, contact: 0.36, total: 0.7, from: 1.2, length: 8.5, speed: 11, half: 0.95, damage: 22, stun: 0.15, burst: 1.1 } as const;

/** The Old Road: it stays open. */
export const OLD_ROAD = {
  cost: 22, cooldown: 11, contact: 0.35, total: 0.62, life: 6, half: 1.25,
  /** Of the blow of Lych Way as it opens. Then a second, on whoever stands on it. */
  opens: 0.7, dps: 7, slow: 0.75,
  /** So much faster he goes on it, and at this speed they are carried off to the far end, but for the last bit of it. */
  quick: 1.45, carries: 2.4, end: 0.8,
} as const;

/** Everybody Up: whoever has been seen off tonight pushes once from below. */
export const PUSHES = {
  least: 40, cooldown: 28, contact: 0.34, total: 1.1, reach: 9, first: 0.05, over: 2.2,
  /** So many at the start of a night, one more for every so many finished, and no more than this. */
  many: 9, each: 10, most: 24,
  /** Per Flame: the first that comes up under somebody, and any other he is near; nobody gets more than so many of those. */
  damagePerFlame: 0.85, again: 0.34, times: 3, radius: 1.25, stun: 0.55,
  /** Dig It Again: where the first few of them came up it stays open. */
  stays: 2,
} as const;

export const SEXTON_WAY_PATCHES: Readonly<Record<number, Partial<Patch>>> = { [SkillId.LychWayWay]: { slow: OLD_ROAD.slow } };
