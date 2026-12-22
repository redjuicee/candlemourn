/**
 * Every number of the Ringer. Metres, seconds, and damage at power 1 (level 1, no keepsakes). docs/CLASSES.md says what they are for.
 * No imports from data/skills.ts here: that file reads this one.
 */
import type { Patch, Shot } from './skills.ts';

export const RINGER = {
  hp: 150, hpPerLevel: 22, speed: 5.05,
  /** Heavier than the others: what pushes them a metre pushes him half of one. The second is for while he is muffled. */
  mass: 2.2, firm: 400,
} as const;

/** The mark that everything of his turns on: how many a body can carry, and how long they stay after the last one. */
export const HUM = { most: 3, time: 5 } as const;

/** The left button, by blow. The first two are sweeps (range, half angle), the third comes down on a spot `ahead` of him. */
export const TOLL = {
  damage: [12, 12, 21] as readonly number[],
  range: [2.5, 2.5, 1.8] as readonly number[], arc: 1.2, ahead: 1.35,
  push: [3.4, 3.4, 7.5] as readonly number[],
  contact: [0.24, 0.24, 0.34] as readonly number[],
  total: [0.6, 0.6, 0.85] as readonly number[],
  step: [1.5, 1.5, 2.2] as readonly number[],
  /** Bites whole into this many bodies, nearest first, and does `rest` of its damage to the others. */
  full: [2, 2, 3] as readonly number[], rest: [0.4, 0.4, 0.5] as readonly number[],
  flame: 3.9, flameRest: 0.5,
  start: 1.7, memory: 0.8,
} as const;

export const PEAL = {
  cost: 12, radius: 5, waveSpeed: 17,
  /** To everybody the ring passes, and on top of it for every hum that bursts. */
  damage: 5, perHum: 9, push: 2, pushPerHum: 2.4,
  /** So many bodies burst whole in one ring, the nearest first; the others give this share. */
  full: 6, rest: 0.5,
  /** A bursting body hurts those next to it: share of its burst, how near, and how many of them. */
  splash: 0.15, splashRadius: 1.7, splashMost: 3,
  contact: 0.28, total: 0.7,
} as const;

export const PASSING_BELL = {
  cost: 22, cooldown: 11, life: 7, radius: 3.2, damage: 4.5, every: 1.1, first: 0.35,
  /** Seconds in which it comes up, and in which it goes. */
  rise: 0.18, fade: 0.35,
  contact: 0.25, total: 0.62,
} as const;

export const MUFFLE = {
  cost: 15, cooldown: 12, time: 2.5,
  /** Share of a blow that still reaches him, and how fast he walks meanwhile. */
  lets: 0.35, walk: 0.8,
  /** The speed at which his careful walk is drawn. */
  tread: 2.4,
  /** What was held back goes out this many times over, but never less or more than this. */
  gives: 2, least: 22, most: 90,
  radius: 3.8, waveSpeed: 15, push: 8,
  contact: 0.1, total: 0.4,
} as const;

export const SALLY = {
  cost: 18, cooldown: 8,
  /** The way he goes: at least, at most, how fast, how wide, and how far in front of him somebody is picked up. */
  shortest: 2.6, length: 7, speed: 16, width: 0.75, ahead: 1.15,
  touch: 7, damage: 25, radius: 2.1, push: 5, stun: 0.8,
  /** Against a wall, or against Osmer. */
  wall: 1.5,
  /** Seconds he takes to straighten up again. Anything can cut them short. */
  after: 0.42,
  /** The slam is the end of Toll's third blow: from where in that clip, as a share. */
  slamFrom: 0.36,
} as const;

export const NINE_TAILORS = {
  least: 40, cooldown: 30, tolls: 9, first: 0.16, every: 0.4, after: 0.24,
  from: 2.5, to: 9, waveSpeed: 27, damagePerFlame: 0.105, push: 1.6, lastPush: 8, walk: 0.5,
} as const;

export const BACKSTROKE = { length: 3.4, time: 0.24, charges: 2, recharge: 5, grace: 0.1, width: 0.55, damage: 5 } as const;

/** The three cherished things. */
export const RINGER_EFFECT = {
  longHum: { most: 5, time: 10 },
  /** How far from him the bell keeps, and how fast it comes. */
  walkingBell: { apart: 1.5, speed: 7 },
  lastToll: { reach: 6, heirs: 2 },
} as const;

/** What its shots and its patches on the floor do besides their damage, by SkillId. */
export const RINGER_SHOTS: Readonly<Record<number, Partial<Shot>>> = {};
export const RINGER_PATCHES: Readonly<Record<number, Partial<Patch>>> = {};
