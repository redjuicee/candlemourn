/** The other ways of the Mourner's skills (game/ways.ts, player/kits/mourner_ways.ts). Metres, seconds, and damage at power 1. No imports from data/skills.ts here: that file reads this one. */
import { SkillId } from '../ids.ts';
import type { Patch, Shot } from './skills.ts';

/** Leave It In: a wick that stays where it lands, and burns its way back to her when she calls it. */
export const STAKE = {
  cost: 16, contact: 0.2, total: 0.45, damage: 7, speed: 22, radius: 0.4, life: 0.42,
  /** While it stands, by itself. */
  stands: 7, near: 0.9, dps: 4,
  /** On its way home: how fast, how wide, what it does to whoever is between, and what it leaves on the floor. */
  home: 30, width: 0.75, back: 14, burnDps: 3, burnFor: 2, push: 3, trail: 1.1, trailDps: 8, trailWidth: 0.55,
  /** Called without it having hit a wall or the end of its way it comes from where it is. The Hobleys' Toasting Fork: so much harder on the way home. */
  fork: 0.35,
} as const;

/** A Turn Round the House: the lantern goes round her by itself. Only what is as far off as the chain is long gets it. */
export const ROUND = {
  cost: 28, cooldown: 9, contact: 0.12, total: 0.36, life: 6, radius: 2.7, turn: 0.95, damage: 10, push: 2.6,
  /** Inside the chain it passes over their heads: so much of its length is safe for them. */
  inner: 1.05, outer: 0.45, full: 4, rest: 0.5,
} as const;

/** Lights Out: he stands there without his flame and hits whoever is nearest, which is never her. */
export const BLIND = {
  cost: 18, cooldown: 7, damage: 15, boss: 38, time: 5, every: 0.85, first: 0.45, reach: 2.1, blow: 13, heavy: 1.7, push: 4.5, self: 0.7, lunge: 4, most: 4,
  /** So many get the whole of it, the rest a share. */
  full: 4, rest: 0.4,
} as const;

/** Keep My Place: a candle to change places with, as often as she likes while it burns. */
export const PLACE = {
  cost: 25, cooldown: 11, contact: 0.3, total: 0.5, life: 8, radius: 2.6, dps: 8, slow: 0.7,
  /** The change: how quick, how long until the next, how far, how long nothing can touch her, and the small blast at both ends. */
  swapContact: 0.06, swapTotal: 0.28, rest: 1.1, far: 20, grace: 0.3, blast: 2.3, damage: 16, push: 5, waveSpeed: 16,
} as const;

/** Small Mornings: one under each of the nearest. */
export const MORNINGS = {
  reach: 11, most: 14, least: 3, first: 0.05, every: 0.07, radius: 1.9,
  /** Per Flame: to whoever one breaks under, and to those beside; nobody gets more than two of the latter. Dawn's Echo: more of them. */
  damagePerFlame: 0.95, beside: 0.22, besides: 2, push: 4, stun: 0.6, echo: 4,
} as const;

export const MOURNER_WAY_SHOTS: Readonly<Record<number, Partial<Shot>>> = { [SkillId.LanceWay]: { push: 1.6, through: 0.92 } };
export const MOURNER_WAY_PATCHES: Readonly<Record<number, Partial<Patch>>> = { [SkillId.LanceWay]: { fire: true }, [SkillId.VigilWay]: { fire: true, lures: true, slow: PLACE.slow } };
