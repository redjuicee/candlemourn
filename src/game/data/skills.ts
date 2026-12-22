/**
 * Every number of the Mourner and her skills. Metres, seconds, and damage at power 1 (level 1, no keepsakes).
 * `contact` and `total` are clip times from docs/ART.md: change them there first.
 */
import { ModelId, SkillId } from '../ids.ts';

export const PLAYER = {
  /** Health at level 1 and what each level adds. */
  hp: 120, hpPerLevel: 18,
  /** Damage gained per level, as a share of the level 1 value. */
  powerPerLevel: 0.12,
  radius: 0.4, mass: 1.2,
  /** Running speed, m/s. The run clip is drawn at this speed. */
  speed: 5.4,
  /** Radians per second: while running, and while an attack winds up (nearly a snap). */
  turnRun: 20, turnAttack: 34,
  /** A press waits this long for the moment it becomes possible. A held button waits as long as it is held. */
  buffer: 0.2,
  levelMax: 6,
  /** Experience to go from level n+1 to n+2. */
  xpNext: [60, 150, 230, 300, 380],
  /** Health given back by a level-up, as a share of the maximum. */
  levelHeal: 0.35,
  critChance: 0.05, critDamage: 2.2,
  /** Every hit varies by this much either way. */
  spread: 0.08,
  /** A hit that takes at least this share of health shakes the screen. */
  hurtShake: 0.08,
} as const;

/** Experience by ModelId. */
export const XP: readonly number[] = [0, 5, 5, 7, 11, 40, 0];

/** The level at which a skill is learned. */
export const UNLOCK: Readonly<Record<number, number>> = {
  [SkillId.Reap]: 1, [SkillId.Lance]: 1, [SkillId.Wickstep]: 1, [SkillId.Chrism]: 1,
  [SkillId.Censer]: 2, [SkillId.Snuff]: 3, [SkillId.Vigil]: 4, [SkillId.Dawnfall]: 5,
};

export const FLAME = {
  start: 60, max: 100,
  /** Given back by finishing one of the dead, by ModelId. */
  finish: [0, 5, 5, 6, 8, 25, 0] as readonly number[],
  /** The lantern never quite dies: below `emberTo` it creeps back at `ember` per second. */
  ember: 2.5, emberTo: 24,
} as const;

/** Reach of the lantern in metres: near + (far - near) * (flame share ^ curve). */
export const LANTERN = {
  near: 3.5, far: 11.5, curve: 0.8,
  /** Approach rates per second. Losing light is slower than losing Flame, so you see it go. */
  shrink: 2.2, grow: 4,
  /** After Dawnfall the light stays at its smallest for this long, whatever you gain. */
  gutter: 2.5,
} as const;

/** How often and how long the world stops on a hit. Real seconds. */
export const HITSTOP = {
  light: 0.04, heavy: 0.09,
  /** Speed of the world while stopped. Not zero, so nothing looks broken. */
  scale: 0.04,
  /** A bucket that stops spend from and that fills with time. In a crowd it runs dry, so the fight never stutters. */
  bucket: 0.13, refill: 0.11,
  /** Stops shorter than this are not worth having. */
  least: 0.02,
} as const;

/** Reap, by swing. arc: half angle in radians. step: speed of the small step into the swing. */
export const REAP = {
  damage: [12, 12, 21] as readonly number[],
  range: [2.3, 2.3, 2.6] as readonly number[],
  arc: [1.25, 1.25, 1.5] as readonly number[],
  push: [2.6, 2.6, 8.5] as readonly number[],
  contact: [0.18, 0.18, 0.3] as readonly number[],
  total: [0.45, 0.45, 0.65] as readonly number[],
  step: [1.6, 1.6, 2.8] as readonly number[],
  /** Flame for each of the first `flameFull` bodies in a swing, and for each one after that. */
  flame: 4, flameFull: 3, flameRest: 1,
  /** Starts a swing when the gap to the target's body is under this. Less than range, so a step back does not make it miss. */
  start: 1.55,
  /** The chain is remembered for this long after a swing ends. */
  memory: 0.7,
} as const;

export const LANCE = {
  cost: 12, damage: 24, burnDps: 7, burnFor: 3, push: 2.5,
  speed: 24, radius: 0.4, life: 0.8, height: 1.15,
  contact: 0.2, total: 0.45,
} as const;

export const CENSER = {
  cost: 9, perSecond: 14, cooldown: 1.5,
  /** Longest hold, and the shortest: a tap still swings once round. */
  longest: 1.6, shortest: 0.36,
  radius: 3, damage: 9, every: 0.3, first: 0.16, push: 2.2,
  /** Walking speed while swinging. */
  move: 0.7,
} as const;

export const VIGIL = {
  cost: 25, cooldown: 11, life: 6, radius: 3.2, dps: 13, slow: 0.6,
  /** The weaker dead within this many metres walk to it, unless you are closer to them than `leash`. */
  draw: 7.5, leash: 2.6, ahead: 1.1,
  contact: 0.35, total: 0.6,
} as const;

export const SNUFF = {
  cost: 18, cooldown: 4, damage: 58, radius: 1.35, ahead: 1.6, push: 5,
  /** Whatever is left with less than this share of its health is finished. Not Osmer. */
  finish: 0.25,
  /** Steps in towards a target near the pointer from this far. */
  lunge: 3.4,
  contact: 0.42, total: 0.8,
} as const;

export const DAWNFALL = {
  least: 40, cooldown: 24, damagePerFlame: 1.35, radius: 9, push: 9, stun: 0.7,
  /** The wave travels, so far bodies are hit later. m/s. */
  waveSpeed: 20,
  contact: 0.6, total: 1.2,
} as const;

export const WICKSTEP = {
  length: 4.5, time: 0.25, charges: 2, recharge: 4,
  /** Nothing hurts for a moment after the step either. */
  grace: 0.08,
  fireLife: 2.2, fireWidth: 0.75, fireDps: 14,
} as const;

export const CHRISM = {
  charges: 3, heal: 0.45, cooldown: 1.2, contact: 0.3, total: 0.6,
  /** Walking speed while drinking. */
  move: 0.55,
} as const;

/** Osmer cannot be finished by Snuff, dragged or drawn. */
export const isBoss = (model: number) => model === ModelId.Osmer;

/** Damage sets `poise` for each fighter; these say what running out of it means. */
export const POISE = {
  /** Share of full poise that comes back per second. */
  recover: 1,
  /** Heavy hits count this many times against poise. */
  heavy: 2.5,
  /** Seconds a stagger lasts, and how long before the same body can be staggered again. */
  stagger: 0.42, again: 0.5,
} as const;

/** Seconds between burn ticks. */
export const BURN_EVERY = 0.5;
