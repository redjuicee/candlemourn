/**
 * Every number of the Sin-Eater. Metres, seconds, and damage at power 1 (level 1, no keepsakes). docs/CLASSES.md says what they are for.
 * No imports from data/skills.ts here: that file reads this one.
 *
 * ModelId.Table is one file that is three things, told apart by the clip it stands in: `idle` (and `rise`, `death`) the long table laid, as long as
 * TABLE.length and lying along +z with its middle at the origin; `sit` a chair on its side; `stuck` the dark loaf. Each is hidden
 * (scaled to nothing) in the clips of the others.
 */
import { SkillId } from '../ids.ts';
import type { Patch, Shot } from './skills.ts';

export const EATER = { hp: 106, hpPerLevel: 16, speed: 5.4 } as const;

/** What they carry. */
export const SINS = {
  most: 12,
  /** For each: how much harder they hit, and how much harder they are hit. */
  harder: 0.05, worse: 0.03,
  /** From this many on they walk at `slow` of their speed, and the edges go dark. */
  heavy: 9, slow: 0.9,
  /** Out of a fight for `rest` seconds, one goes every `every`. */
  rest: 3.5, every: 6,
} as const;

/** Say Grace, by blow: a tap, a tap, and one that eats. */
export const COMMONS = {
  damage: [9.2, 9.2, 16] as readonly number[],
  range: [2.2, 2.2, 2.6] as readonly number[],
  arc: [1, 1, 1.4] as readonly number[],
  push: [2.4, 2.4, 7] as readonly number[],
  contact: [0.18, 0.18, 0.32] as readonly number[],
  total: [0.46, 0.46, 0.7] as readonly number[],
  step: [1.6, 1.6, 2.6] as readonly number[],
  full: [1, 1, 2] as readonly number[], rest: [0.25, 0.25, 0.4] as readonly number[],
  flame: 4, flameRest: 0.5, eats: 1,
  start: 1.55, memory: 0.75,
} as const;

export const CRUST = {
  cost: 10, contact: 0.2, total: 0.45,
  damage: 11, speed: 21, reach: 9, radius: 0.38, height: 1.2, push: 2,
  /** What breaks off goes to so many near the one it hit, this far, for this share. */
  many: 3, near: 4.2, share: 0.5,
  /** Whoever is hit owes for so long. Finished in that time: so many sins, and this share of their health back. */
  owes: 6, eats: 2, mends: 0.02,
} as const;

export const SECOND = {
  cost: 18, cooldown: 9, contact: 0.18, total: 0.8,
  /** The bowl is held out until `drawn` seconds after it lands; those within `radius` come in at `pull` and stop at `stop`. */
  radius: 6.5, drawn: 0.5, pull: 8.5, stop: 1.35, big: 0.35,
  damage: 9, stun: 0.5, eats: 1,
} as const;

export const LOAF = {
  cost: 14, cooldown: 8, contact: 0.26, total: 0.55,
  reach: 8, radius: 2.5, lies: 5,
  /** The share of the sins that goes into it, and what it does to whoever carries it, a second: `dps`, and `each` for every sin. */
  puts: 0.5, carried: 5, dps: 3.4, each: 1.05, slow: 0.62, boss: 0.8, every: 0.5,
  /** From one who is finished to the nearest this near, once. */
  hop: 5.5,
} as const;

export const HEAD = {
  cost: 18, cooldown: 13, contact: 0.18, total: 0.42, life: 3.5,
  less: 0.7, eats: 1,
  /** What goes out: this much, and this share of what was meant for them. How wide: least, more for each blow, most. */
  damage: 14, back: 0.65, most: 150, radius: 3.4, wider: 0.28, widest: 6.5, push: 9, stun: 0.6, speed: 17,
} as const;

export const TABLE = {
  least: 40, cooldown: 28, contact: 0.5, total: 1.1, gutter: 2.5,
  length: 11, half: 1.75, sits: 1.6, seat: 1.05,
  /** How long it stands, and how long it takes to go into the floor. */
  stands: 1.75, clears: 0.5,
  /** For each Flame, and for each sin that is eaten with it. The big ones and the keepers do not sit still for the sins alone. */
  damagePerFlame: 0.46, each: 4.5, mends: 0.03, mendsMost: 8, push: 5, stun: 0.5,
} as const;

export const LEAVE = {
  length: 4, time: 0.24, charges: 2, recharge: 4, grace: 0.08,
  /** The chair: seconds, its health as a share of theirs, how wide. */
  chair: 2, hp: 0.5, radius: 0.42,
} as const;

// ------------------------------------------------------------------- the other ways (game/ways.ts)

/** Crust, broken over the ground: whoever comes to it stops and eats. */
export const CRUMBS = {
  cost: 11, contact: 0.2, total: 0.45,
  reach: 9, height: 1.3, speed: 13, gravity: 14, shortest: 0.3, longest: 0.65,
  radius: 2.2, life: 4, damage: 7,
  /** They go down to it for so long; once, until they have paid. The big ones and the keepers only linger. */
  eats: 1.05, slow: 0.6,
  /** Patches of it that may lie at once. */
  most: 3,
} as const;

/** Second Helping, poured out: everything the bowl holds goes over whoever stands round. */
export const POURED = {
  cost: 18, cooldown: 8, contact: 0.24, total: 0.7,
  radius: 4.6, wider: 0.12, damage: 12, each: 3.4, push: 11, speed: 16, stun: 0.35,
} as const;

/** Let It Lie, in one of them: he carries it in among the others, and then he goes off. */
export const SWALLOWED = {
  cost: 14, cooldown: 8, contact: 0.26, total: 0.55,
  reach: 9, puts: 0.5, fuse: 2.6,
  /** He goes to the others at this speed, and is this much slower on his own feet. */
  drawn: 3.2, slow: 0.45, look: 7,
  radius: 3.4, damage: 17, each: 5.4, push: 8, stun: 0.5,
  /** What he keeps for himself of it, and what a keeper does. */
  own: 1.5, boss: 1,
  /** The Rest of It: handed on by whoever is finished by it, at this share. */
  handed: 0.6,
} as const;

/** On My Head, the other way round: whatever is meant for them goes on the heads of those the lantern lights. */
export const THEIRS = {
  cost: 18, cooldown: 13, contact: 0.18, total: 0.42, life: 4.5,
  less: 0.6, eats: 1,
  /** How many it falls on, the nearest first; what falls: this much, and this share of what was meant; how hard it stops them. */
  many: 5, damage: 9, back: 0.4, most: 60, stun: 0.25, least: 3.5,
} as const;

/** The Whole Table, laid for one: it stays, and whoever is finished near it is eaten. */
export const SMALL = {
  least: 40, cooldown: 28, contact: 0.5, total: 1.0, gutter: 2.5,
  life: 12, radius: 4.4, slow: 0.72,
  /** Every so often, by Flame; and what goes round the table when somebody is eaten: by Flame, and by every sin they carry. */
  every: 1, perFlame: 0.045, eatenPerFlame: 0.13, each: 1.1,
  eats: 1, mends: 0.03, push: 3, size: 0.62,
} as const;

/** What its shots and its patches on the floor do besides their damage, by SkillId: the kit sees to all of it. */
export const EATER_SHOTS: Readonly<Record<number, Partial<Shot>>> = {
  [SkillId.Crust]: { push: CRUST.push },
  [SkillId.CrustWay]: { gravity: CRUMBS.gravity, splash: CRUMBS.radius, push: 1, leaves: SkillId.CrustWay, leavesRadius: CRUMBS.radius, leavesLife: CRUMBS.life, leavesDps: 0 },
};
export const EATER_PATCHES: Readonly<Record<number, Partial<Patch>>> = {};
