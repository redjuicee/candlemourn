/** The other ways of the Ringer's skills (game/ways.ts, player/kits/ringer_ways.ts). Metres, seconds, and damage at power 1. No imports from data/skills.ts here: that file reads this one. */
import { SkillId } from '../ids.ts';
import type { Patch } from './skills.ts';

/** Down the Lane: one narrow stroke that comes back off the walls. */
export const LANE = {
  cost: 12, contact: 0.28, total: 0.7, damage: 12, perHum: 11, length: 17, speed: 19, half: 1.35, push: 2.4,
  /** As often as this it turns at a wall, and hits harder after each by so much. Everybody can be met once on every leg. */
  turns: 3, harder: 0.25, clear: 0.25, most: 3,
} as const;

/** On Your Back: a stroke for every third step. */
export const CARRIED = {
  cost: 22, cooldown: 12, contact: 0.2, total: 0.5, life: 9, radius: 3.2, damage: 6.5,
  /** Three steps in metres, never quicker than this, and quicker with Harl Pike's Rope Gloves. */
  steps: 2.6, least: 0.5, gloves: 0.75, scale: 0.42, height: 0.95, behind: 0.34, after: 0.45,
} as const;

/** Hush Now: the leathers on the ground. */
export const HUSH = {
  cost: 15, cooldown: 12, contact: 0.18, total: 0.45, life: 5.5, radius: 3.6, slow: 0.72,
  /** Share of a blow that still reaches him in there, and what comes out at the end of it. */
  lets: 0.6, gives: 2, first: 26, most: 80, waveSpeed: 15, push: 7,
} as const;

/** Up the Rope: over everybody, and down. */
export const ROPE_UP = { cost: 18, cooldown: 8, time: 0.62, height: 2.9, shortest: 1.5, length: 7.5, radius: 2.6, damage: 27, hums: 2, grace: 0.12, after: 0.36 } as const;

/** Cast in One Piece: he stands, and every stroke he finishes stays on him. */
export const CAST = {
  least: 40, cooldown: 30, first: 0.2, every: 0.36, after: 0.26, from: 2.6, to: 7.5, waveSpeed: 25, damagePerFlame: 0.098, push: 1.4, lastPush: 7,
  /** A blow that takes this share of his health stops him. Each ring lets so much of one blow through and is broken by it; the rest fall off after so long. */
  stops: 0.09, lets: 0.4, life: 14,
} as const;

export const RINGER_WAY_PATCHES: Readonly<Record<number, Partial<Patch>>> = { [SkillId.MuffleWay]: { slow: HUSH.slow } };
