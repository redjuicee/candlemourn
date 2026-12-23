/**
 * Every number of the Mourner and her skills. Metres, seconds, and damage at power 1 (level 1, no keepsakes).
 * `contact` and `total` are clip times from docs/ART.md: change them there first.
 */
import { classOfSkill, eighthOf, ModelId, SKILL_COUNT, SkillId } from '../ids.ts';
import { BIDDER_PATCHES, BIDDER_SHOTS } from './bidder.ts';
import { EATER_PATCHES, EATER_SHOTS } from './eater.ts';
import { RINGER_PATCHES, RINGER_SHOTS } from './ringer.ts';
import { SEXTON_PATCHES, SEXTON_SHOTS } from './sexton.ts';
import { MOURNER_WAY_PATCHES, MOURNER_WAY_SHOTS } from './ways_mourner.ts';
import { RINGER_WAY_PATCHES } from './ways_ringer.ts';
import { SEXTON_WAY_PATCHES } from './ways_sexton.ts';
import { TELLER_PATCHES, TELLER_SHOTS } from './teller.ts';

export const PLAYER = {
  /** Health at level 1 and what each level adds. */
  hp: 120, hpPerLevel: 18,
  /** Damage gained per level, as a share of the level 1 value. */
  powerPerLevel: 0.1,
  radius: 0.4, mass: 1.2,
  /** Running speed, m/s. The run clip is drawn at this speed. */
  speed: 5.4,
  /** Radians per second: while running, and while an attack winds up (nearly a snap). */
  turnRun: 20, turnAttack: 34,
  /** A press waits this long for the moment it becomes possible. A held button waits as long as it is held. */
  buffer: 0.2,
  /** With the button held, an enemy is let go when the pointer has been this far from it for this long. Then she goes where the pointer is. */
  strayFrom: 2.6, strayFor: 0.15,
  /** Dragged this far from where it went down, a button that was pressed on a keepsake, a dish, a door or a person steers again. */
  dragged: 1.5,
  levelMax: 6,
  /**
   * Experience to go from level n+1 to n+2. Meant for the abbey as built (about 270 dead): Censer as the first hall
   * begins, Snuff in the middle of it, Vigil early in the second, Dawnfall at the door of the third, level 6 in its big fight.
   */
  xpNext: [60, 170, 290, 380, 700],
  /** In a sitting (docs/NIGHTS.md, 4) she goes on past levelMax: this many levels for each candle put out, and each step longer by this. */
  deeper: { levels: 3, xp: 900, more: 220 },
  /** Health given back by a level-up, as a share of the maximum. */
  levelHeal: 0.35,
  critChance: 0.05, critDamage: 2.2,
  /** Every hit varies by this much either way. */
  spread: 0.08,
  /** A hit that takes at least this share of health shakes the screen. */
  hurtShake: 0.08,
} as const;

/** Experience from this level to the next. */
export const xpFor = (level: number) => PLAYER.xpNext[level - 1] ?? PLAYER.deeper.xp + PLAYER.deeper.more * (level - PLAYER.levelMax);
/** The level nobody gets past, by candles put out in this sitting. */
export const levelCap = (depth: number) => PLAYER.levelMax + PLAYER.deeper.levels * depth;

/** The level at which each place on the bar opens (Bar in ids.ts), the same for every class. */
export const OPENS_AT = [1, 1, 2, 3, 4, 5, 1, 1] as const;
/** What the Mourner has on her bar, by place. */
export const MOURNER_BAR = [SkillId.Reap, SkillId.Lance, SkillId.Censer, SkillId.Snuff, SkillId.Vigil, SkillId.Dawnfall, SkillId.Wickstep, SkillId.Chrism] as const;
/** The place of a player's skill on the bar, or -1. */
export const placeOnBar = (skill: number) => (skill === SkillId.Chrism ? 7 : skill < 8 ? MOURNER_BAR.indexOf(skill as 1) : classOfSkill(skill) >= 0 && eighthOf(skill) < 7 ? eighthOf(skill) : -1);
/** The level at which a skill is learned, by SkillId. */
export const UNLOCK: Readonly<Record<number, number>> = Object.fromEntries(Array.from({ length: SKILL_COUNT }, (_, id) => [id, placeOnBar(id)] as const).filter(([, at]) => at >= 0).map(([id, at]) => [id, OPENS_AT[at]!]));

export const FLAME = {
  start: 60, max: 100,
  /** Given back by finishing one of the dead, by ModelId. */
  finish: [0, 2, 2, 3, 5, 18, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 5, 18, 0, 2, 5, 18, 0, 18, 2, 5, 0, 0, 0, 2, 5, 18, 3] as readonly number[],
  /** How much of what the dead give goes in at once, how fast room for more comes back per second, and the share of the rest that is not spilled. */
  gulp: 18, neck: 7, spill: 0.2,
  /** The lantern never quite dies: below `emberTo` it creeps back at `ember` per second. */
  ember: 2.5, emberTo: 30,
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
  /** For the blow that finishes somebody. */
  finish: 0.06,
  /** A bucket that stops spend from and that fills with time. In a crowd it runs dry, so the fight never stutters. */
  bucket: 0.13, refill: 0.11,
  /** Stops shorter than this are not worth having. */
  least: 0.02,
} as const;

/** Reap, by swing. arc: half angle in radians. step: speed of the small step into the swing. */
export const REAP = {
  damage: [10.5, 10.5, 18] as readonly number[],
  range: [2.2, 2.2, 2.5] as readonly number[],
  arc: [1, 1, 1.35] as readonly number[],
  push: [2.6, 2.6, 8.5] as readonly number[],
  contact: [0.18, 0.18, 0.3] as readonly number[],
  total: [0.45, 0.45, 0.65] as readonly number[],
  step: [1.6, 1.6, 2.8] as readonly number[],
  /** By swing: it bites whole into this many bodies, nearest first, and does `rest` of its damage to the others. */
  full: [1, 1, 2] as readonly number[], rest: [0.3, 0.3, 0.45] as readonly number[],
  /** Flame for the first body in a swing, and for each one after that. */
  flame: 4, flameRest: 0.5,
  /** Starts a swing when the gap to the target's body is under this. Less than range, so a step back does not make it miss. */
  start: 1.55,
  /** The chain is remembered for this long after a swing ends. */
  memory: 0.7,
} as const;

export const LANCE = {
  cost: 12, damage: 11, burnDps: 3, burnFor: 3, push: 2.5,
  /** Goes through everybody, and keeps this share of its damage and fire after each. */
  through: 0.82,
  speed: 24, radius: 0.4, life: 0.8, height: 1.15,
  contact: 0.2, total: 0.45,
} as const;

export const CENSER = {
  cost: 9, perSecond: 14, cooldown: 1.5,
  /** Longest hold, and the shortest: a tap still swings once round. */
  longest: 1.6, shortest: 0.36,
  radius: 2.8, damage: 8, every: 0.3, first: 0.16, push: 2.2,
  /** Each turn bites whole into this many bodies, nearest first, and does `rest` of its damage to the others. */
  full: 4, rest: 0.5,
  /** Walking speed while swinging. */
  move: 0.7,
} as const;

export const VIGIL = {
  cost: 25, cooldown: 11, life: 6, radius: 3.2, dps: 10, slow: 0.6,
  /** How far in front of her it is planted. Which of the dead walk to it is in data/enemies.ts (LURE). */
  ahead: 1.1,
  contact: 0.35, total: 0.6,
} as const;

export const SNUFF = {
  cost: 18, cooldown: 5, damage: 38, radius: 1.35, ahead: 1.6, push: 5,
  /** Share of the damage for those standing beside the one it comes down on. */
  beside: 0.5,
  /** Whatever is left with less than this share of its health is finished. Not Osmer. */
  finish: 0.25,
  /** Steps in towards a target near the pointer from this far. */
  lunge: 3.4,
  contact: 0.42, total: 0.8,
} as const;

export const DAWNFALL = {
  least: 40, cooldown: 28, damagePerFlame: 1.05, radius: 9, push: 9, stun: 0.7,
  /** The wave travels, so far bodies are hit later. m/s. */
  waveSpeed: 20,
  contact: 0.6, total: 1.2,
} as const;

export const WICKSTEP = {
  length: 4.5, time: 0.25, charges: 2, recharge: 4,
  /** Nothing hurts for a moment after the step either. */
  grace: 0.08,
  fireLife: 2.2, fireWidth: 0.7, fireDps: 9,
} as const;

/** Filled up again by every vigil lamp. */
export const CHRISM = {
  charges: 3, heal: 0.38, cooldown: 1.2, contact: 0.3, total: 0.6,
  /** Walking speed while drinking. */
  move: 0.55,
} as const;

/** Whoever keeps a candle cannot be finished by Snuff, dragged or drawn. */
export const isBoss = (model: number) => model === ModelId.Osmer || model === ModelId.Hester || model === ModelId.Harvey || model === ModelId.Allbright || model === ModelId.Perrin;

export const POISE = {
  /** Heavy and critical hits count this many times against poise. */
  heavy: 2.5,
  /** For fighters without a Brain only (game/enemies looks after its own): share of full poise that comes back
   *  per second, how long a stagger lasts, and how long before the same body can be staggered again. */
  recover: 1, stagger: 0.42, again: 0.5,
} as const;

/** Seconds between burn ticks. */
export const BURN_EVERY = 0.5;

/** What a shot does besides its damage. */
export interface Shot {
  readonly push: number; readonly flags: number;
  /** m/s^2. Above 0 it flies in an arc over everybody and acts where it lands. */
  readonly gravity: number;
  readonly burnDps: number; readonly burnFor: number;
  /** Radius of the damage where it ends, or 0. */
  readonly splash: number;
  /** SkillId of the patch it leaves, or 0. */
  /** Share of its damage and fire that is left after each body it goes through. */
  readonly through: number;
  readonly leaves: number; readonly leavesRadius: number; readonly leavesLife: number; readonly leavesDps: number;
}
const shot: Shot = { push: 0, flags: 0, gravity: 0, burnDps: 0, burnFor: 0, splash: 0, through: 1, leaves: 0, leavesRadius: 0, leavesLife: 0, leavesDps: 0 };
/** The shots and patches of the other classes, from their own files. */
const OTHER_SHOTS: Readonly<Record<number, Partial<Shot>>> = { ...RINGER_SHOTS, ...SEXTON_SHOTS, ...TELLER_SHOTS, ...BIDDER_SHOTS, ...EATER_SHOTS, ...MOURNER_WAY_SHOTS };
const OTHER_PATCHES: Readonly<Record<number, Partial<Patch>>> = { ...RINGER_PATCHES, ...SEXTON_PATCHES, ...TELLER_PATCHES, ...BIDDER_PATCHES, ...EATER_PATCHES, ...MOURNER_WAY_PATCHES, ...RINGER_WAY_PATCHES, ...SEXTON_WAY_PATCHES };
/** By SkillId. */
export const SHOTS: readonly Shot[] = Array.from({ length: SKILL_COUNT }, (_, id) => {
  const own = OTHER_SHOTS[id];
  if (own) return { ...shot, ...own };
  switch (id) {
    case SkillId.Lance: return { ...shot, push: LANCE.push, through: LANCE.through, burnDps: LANCE.burnDps, burnFor: LANCE.burnFor };
    // The wave of Una Slate's Bean Hook.
    case SkillId.Reap: return { ...shot, push: 4, burnDps: 5, burnFor: 2 };
    // Gravity as CHANDLER.gravity in data/enemies.ts. The rest only counts for a lob fired with damage of its own.
    case SkillId.WaxLob: return { ...shot, push: 1, gravity: 14, splash: 1.45, leaves: SkillId.WaxPuddle, leavesRadius: 1.35, leavesLife: 4.5, leavesDps: 9 };
    // Gravity as GLEANER.gravity in data/fielddead.ts.
    case SkillId.GleanerClod: return { ...shot, push: 1, gravity: 14 };
    // Gravity as INKWELL.gravity in data/schooldead.ts.
    case SkillId.InkThrow: return { ...shot, push: 1, gravity: 14 };
    default: return shot;
  }
});

/**
 * What a patch on the floor does besides its damage: seconds between ticks, and speed for those inside (0: no change).
 * fire: whoever stands in it counts as burning. lures: the weak of the dead walk to it, as to a Vigil candle.
 */
export interface Patch { readonly every: number; readonly slow: number; readonly fire: boolean; readonly lures: boolean }
/** By SkillId. */
export const PATCHES: readonly Patch[] = Array.from({ length: SKILL_COUNT }, (_, id) => ({
  every: 0.25,
  slow: id === SkillId.Vigil ? VIGIL.slow : id === SkillId.WaxPuddle ? 0.8 : id === SkillId.InkBlot ? 0.62 : 0,
  fire: id === SkillId.Vigil || id === SkillId.Wickstep, lures: id === SkillId.Vigil,
  ...OTHER_PATCHES[id],
}));
