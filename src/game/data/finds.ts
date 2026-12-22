/**
 * More to find (docs/NIGHTS.md, 7): the second two dozen of cherished things, belongings, and beloved things. Ids and numbers.
 * Words are in game/words/finds.ts; what happens is in systems/finds.ts, and in the kits for what changes a skill.
 *
 * What is worn is kept as how much it is worth, by Find: 0 not worn, 1 cherished, more when it is beloved or when all four of
 * somebody's things are worn. `worth(ps, Find.x)` is as cheap as `hasEffect`, and every number below is multiplied by it.
 */
import { Kind, type KindnessId } from './nights.ts';
import type { PlayerState } from '../game.ts';
import type { AffixId } from '../text.ts';

/** The first 24 are cherished things, 14 for everybody and two for each class; then what three of somebody's belongings do. */
export const FIND_IDS = [
  'washday', 'stoodStill', 'atTheDoor', 'brimful', 'insist', 'turnAbout', 'goodMiss', 'unawares', 'fallsOn', 'grip', 'dryFeet', 'goodRun', 'kettle', 'saveString',
  'longReach', 'carried', 'twoHums', 'ringHome', 'overShoulder', 'restful', 'callHome', 'smokedHoney', 'firstName', 'crowdIn',
  'ofVoss', 'ofWroe', 'ofSlate', 'ofThorpe', 'ofTasker', 'ofPellow',
] as const;
export type FindId = (typeof FIND_IDS)[number];
export const Find = Object.fromEntries(FIND_IDS.map((id, i) => [id, i])) as Readonly<Record<FindId, number>>;
export const FIND_COUNT = FIND_IDS.length;
/** How much a find is worth to her now: 0 when she does not wear it. */
export const worth = (ps: PlayerState, find: number) => ps.finds[find]!;

/** Six people who left four things each. Two worn: `two`, added to her stats. Three: a Find of their own. Four: that one, times `four`. */
export const SET_IDS = ['voss', 'wroe', 'slate', 'thorpe', 'tasker', 'pellow'] as const;
export type SetId = (typeof SET_IDS)[number];
export const SETS: Readonly<Record<SetId, { readonly two: readonly (readonly [AffixId, number])[]; readonly three: number }>> = {
  voss: { two: [['chrism', 30], ['health', 30]], three: Find.ofVoss },
  wroe: { two: [['speed', 8]], three: Find.ofWroe },
  slate: { two: [['armour', 8]], three: Find.ofSlate },
  thorpe: { two: [['fire', 20]], three: Find.ofThorpe },
  tasker: { two: [['cooldown', 10]], three: Find.ofTasker },
  pellow: { two: [['critical', 8]], three: Find.ofPellow },
};
export const SET_FOUR = 1.5;
/** How likely a kept thing is one of the belongings, and one of somebody of whom she has something already. */
export const BELONGING = { chance: 0.24, same: 0.6 } as const;

/**
 * Beloved: one of the first 24, with its effect this much stronger and one line more. It remembers: every `each` of the dead finished with it on
 * make its numbers and its effect `more` better, up to `most` times. From night `night` on, or a sitting's third candle; so many of the cherished ones are.
 */
export const BELOVED = { stronger: 1.5, each: 100, more: 0.02, most: 30, night: 5, depth: 2, chance: 0.14 } as const;
/** How much better it has got. */
export const fond = (count: number) => 1 + BELOVED.more * fondness(count);
/** How many times it has got better: 0 to BELOVED.most. */
export const fondness = (count: number) => Math.min(BELOVED.most, Math.floor(count / BELOVED.each));

/** Every number is times its worth, unless it is a distance, a time or a limit. */
export const FIND = {
  washday: { damage: 12, radius: 3, push: 9, stun: 0.35, every: 5 },
  stoodStill: { after: 0.5, less: 0.35, most: 0.6 },
  atTheDoor: { stun: 1, most: 2 },
  brimful: { over: 0.85, dps: 5, seconds: 2 },
  insist: { each: 0.06, most: 8, memory: 4 },
  turnAbout: { more: 0.7, lasts: 0.95 },
  goodMiss: { flame: 14, after: 0.2 },
  unawares: { more: 1 },
  fallsOn: { damage: 16, reach: 4.5, push: 7 },
  grip: { stun: 0.6, big: 0.5 },
  dryFeet: { faster: 0.2, lasts: 1.5 },
  goodRun: { metres: 9, more: 0.7, lasts: 0.95, forgets: 0.5 },
  kettle: { under: 0.34, mends: 0.018 },
  saveString: { each: 0.05 },
  longReach: { further: 0.3 }, carried: { apart: 1.3, speed: 6.5, harder: 0.15 },
  twoHums: { hums: 1, harder: 0.12 }, ringHome: { damage: 9, radius: 3, push: 4 },
  overShoulder: { share: 0.8 }, restful: { mends: 0.025 },
  callHome: { times: 2 }, smokedHoney: {},
  firstName: { more: 0.25 }, crowdIn: { damage: 14, radius: 2.3, push: 7, stun: 0.45 },
  ofVoss: { damage: 20, radius: 3.6, push: 10, stun: 0.8 },
  ofWroe: { faster: 0.35, lasts: 2 },
  ofSlate: { near: 3, push: 7, dps: 9, seconds: 3 },
  ofThorpe: { every: 10, radius: 4, damage: 30, push: 5, burnDps: 5, burnFor: 3 },
  ofTasker: { every: 10, most: 30 },
  ofPellow: { share: 0.6, reach: 5 },
} as const;

/** Which kindness each looks and sounds like (Ev.Find), for fx and audio; those that are not here make no show of themselves. */
export const LIKE: Partial<Record<FindId, KindnessId>> = {
  washday: 'chestnuts', crowdIn: 'elbows', ofVoss: 'soup', ofThorpe: 'chestnuts', atTheDoor: 'window', ofSlate: 'nettles', grip: 'elbows', fallsOn: 'thread', ofPellow: 'thread', goodMiss: 'firstFree', ofTasker: 'saidTwice', dryFeet: 'milk',
};
/** The same by Find, as an index into KINDNESS_IDS, or -1. */
export const LIKE_KIND = Int16Array.from(FIND_IDS, (id) => { const k = LIKE[id]; return k ? Kind[k] : -1; });
