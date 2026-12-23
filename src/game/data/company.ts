/** Every number of whoever comes along (docs/COMPANY.md). Metres, seconds, and damage at power 1. By ClassId where there are six. */
import { Clip } from '../ids.ts';

/** What Ev.Company says (its c). */
export const CompanyNews = {
  /** Stands there, out of the dark. v: 1 the first time tonight. */ Comes: 0,
  /** A blow lands. b: 0 the first thing they do, 1 the second; dx/dz: which way; v: how far it goes; w: the class. */ Does: 1,
  /** The light goes out; they are up again; they go home. */ Down: 2, Up: 3, Goes: 4,
  /** A sentence. b: Say, v: which of its lines. */ Says: 5,
  /** Somebody has said yes at the table. b: ClassId. */ Agreed: 6,
} as const;
export const Say = { Stair: 0, Lamp: 1, Hurt: 2, Down: 3, Up: 4, Door: 5, /** Over the dark, once the candle is out (ui/scenes.ts). */ Home: 6, /** Once in every place but the abbey. */ Place: 7 } as const;

/** Shape: an arc before them, a line, a ring round them, a ring round the one they mean, that one alone, a stone, a mouthful of her hurt. */
export const Shape = { Arc: 0, Line: 1, Round: 2, There: 3, One: 4, Stone: 5, Mend: 6 } as const;
export interface Does {
  shape: number; clip: number;
  /** Begins when the gap between two skins is at most this. */ from: number;
  /** Radius, or length of a line; half the angle of an arc, or half the width of a line. */ size: number; half: number;
  damage: number; push: number; contact: number; total: number;
  /** Seconds until it is done again. */ rest: number;
  /** Speed that is left to them, and for how long. */ slow: number; slowFor: number;
}
export interface Way { one: Does; two: Does; /** How far from whoever they mean they like to stand, skin to skin. */ apart: number }

const arc = { shape: Shape.Arc, from: 1.0, size: 2.3, half: 1, damage: 20, push: 2, contact: 0.24, total: 0.6, rest: 0.95, slow: 1, slowFor: 0 };
export const WAYS_ALONG: readonly Way[] = [
  { apart: 0.6, one: { ...arc, clip: Clip.reap2 }, two: { ...arc, shape: Shape.Line, clip: Clip.lance, from: 7, size: 8, half: 0.45, damage: 33, push: 2, contact: 0.24, total: 0.6, rest: 7 } },
  { apart: 0.6, one: { ...arc, clip: Clip.reap1, damage: 32, contact: 0.32, total: 0.75, rest: 1.05 }, two: { ...arc, shape: Shape.Round, clip: Clip.lance, from: 2, size: 3.4, damage: 21, push: 2.5, contact: 0.36, total: 0.8, rest: 8, slow: 0.6, slowFor: 2.4 } },
  { apart: 0.6, one: { ...arc, clip: Clip.reap1, damage: 30, total: 0.66 }, two: { ...arc, shape: Shape.Stone, clip: Clip.snuff, from: 6, size: 1.2, damage: 0, contact: 0.4, total: 0.8, rest: 13 } },
  { apart: 5, one: { ...arc, shape: Shape.One, clip: Clip.reap1, from: 6, size: 6.5, damage: 30, push: 0.5, rest: 0.9 }, two: { ...arc, shape: Shape.There, clip: Clip.lance, from: 6.5, size: 2.3, damage: 16, push: 0, contact: 0.26, total: 0.6, rest: 9, slow: 0.65, slowFor: 3 } },
  { apart: 3, one: { ...arc, clip: Clip.reap1, from: 1.3, size: 2.6, half: 0.7, damage: 27, push: 2.6 }, two: { ...arc, shape: Shape.One, clip: Clip.lance, from: 7, size: 7.5, damage: 44, push: 7, contact: 0.3, total: 0.7, rest: 3.4 } },
  { apart: 0.6, one: { ...arc, clip: Clip.reap1, damage: 30, total: 0.62 }, two: { ...arc, shape: Shape.Mend, clip: Clip.drink, from: 4, size: 6, damage: 0, contact: 0.35, total: 0.8, rest: 11 } },
];

export const COMPANY = {
  /** So many different candles have to be out before anybody at the table offers. */
  candles: 2,
  /** What each of them asks, by ClassId, in pennies: for a night, or for as long as a sitting lasts. */
  fee: [18, 15, 20, 18, 24, 12] as readonly number[],
  /** Share of her health, and what is taken off each blow. */
  hp: 0.95, armor: 0.3, radius: 0.36, mass: 2, poise: 0.5,
  /** Times the damage above: the one number to turn when company is worth too much. */ much: 0.75,
  /** What they do more for every night along, and for how many nights at the most. */
  each: 0.03, nights: 10,
  /** Share of a blow that whoever keeps a candle feels: that one is hers. */ keeper: 0.65,
  /** Share of a blow that counts against somebody's balance: two of them must not hold anybody fast. */ jolt: 0.15,
  /** Metres a second: beside her, running, left behind, out of a sign; and the speeds the clips are drawn at. */
  run: 5.6, hurry: 7.6, dodge: 5.8, walkClip: 1.5, runClip: 5.2,
  /** Follows from this far, up to this far. */ behind: 2.3, far: 3.4, side: 0.9,
  /** Looks round for somebody who is awake, never farther from her than `leash`. */ look: 7.5, leash: 9,
  /** Left behind by so much, or stuck for so long: another way round. */ lost: 12, near: 4, stuck: 1.2,
  /** Signs on the floor: how long before the blow they look, how wide a berth, and how often they see it at all. */ sign: 1.1, berth: 0.45, sees: 0.85,
  /** How much farther off they seem to the dead than they are, and how often one of those turns on them for a blow. */ quiet: 2.5, cross: 0.2,
  /** Out of a fight for so long they mend themselves, by this share a second. */ calm: 5, mends: 0.05,
  /** Sitting: she stands this near, so long, and they get up with this share, safe for so long. A lamp gives more. */ reach: 1.7, help: 2, up: 0.5, safe: 1.6, lamp: 0.75,
  come: 0.35, go: 0.6,
  stone: { hp: 0.7, life: 5, radius: 0.45 }, mend: { below: 0.7, share: 0.05 },
  /** A sentence stands for so long, and is not followed by another before that. */ says: 4.6, quietFor: 20,
  /** At home: metres from the middle of the long table. */ table: { x: 6.2, z: 6.7, atX: -1.4, atZ: -2.05, rot: 0.75, standX: 0.9, standZ: -2.0 },
} as const;
/** Kept in the register, by ClassId: nights finished with each of them along. */
export const WITH_IDS: readonly string[] = ['with.mourner', 'with.ringer', 'with.sexton', 'with.teller', 'with.bidder', 'with.eater'];
