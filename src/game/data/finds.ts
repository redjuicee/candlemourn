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

/** The first 24 are cherished things, 14 for everybody and two for each class; then what three of somebody's belongings do; then what came with the Ferry School, two more cherished things for everybody among them (CAME_LATER); then all five of the Sin-Eater's; then what is only given for a small job (data/jobgifts.ts). */
export const FIND_IDS = [
  'washday', 'stoodStill', 'atTheDoor', 'brimful', 'insist', 'turnAbout', 'goodMiss', 'unawares', 'fallsOn', 'grip', 'dryFeet', 'goodRun', 'kettle', 'saveString',
  'longReach', 'carried', 'twoHums', 'ringHome', 'overShoulder', 'restful', 'callHome', 'smokedHoney', 'firstName', 'crowdIn',
  'ofVoss', 'ofWroe', 'ofSlate', 'ofThorpe', 'ofTasker', 'ofPellow',
  'sitDown', 'bringsBack', 'ofTallis',
  'sixpence', 'owesToo', 'fullBowl', 'thirdHelping', 'noWaste',
  'windfall', 'letOut', 'holdsFast', 'wedge',
  'givenBack', 'roundTheBack', 'wideCoat',
  'comesHome', 'ownHand', 'holdIt', 'ringOut', 'ownAccord', 'allUp', 'oneBee', 'oldHive', 'standsUp', 'throwStaff', 'heldOut', 'ownCrust',
  'ofLisle', 'ofRook', 'ofQuay',
] as const;
export type FindId = (typeof FIND_IDS)[number];
export const Find = Object.fromEntries(FIND_IDS.map((id, i) => [id, i])) as Readonly<Record<FindId, number>>;
export const FIND_COUNT = FIND_IDS.length;
/** Cherished things that are further on in the list than the first 24. */
export const CAME_LATER: readonly FindId[] = ['sitDown', 'bringsBack', 'windfall', 'letOut', 'holdsFast', 'wedge', 'givenBack', 'roundTheBack', 'wideCoat'];
/** Two for each class, in the order of ClassId, that turn one of their skills into something else to play. What each does is in player/turned.ts and in the kits. */
export const TURNS: readonly FindId[] = ['comesHome', 'ownHand', 'holdIt', 'ringOut', 'ownAccord', 'allUp', 'oneBee', 'oldHive', 'standsUp', 'throwStaff', 'heldOut', 'ownCrust'];
/** From which night on they are among the two good things that every night has for sure. */
export const TURNS_FROM = 3;
/** How much a find is worth to her now: 0 when she does not wear it. */
export const worth = (ps: PlayerState, find: number) => ps.finds[find]!;

/** Nine people who left four things each (the last three ask for a way of playing: to stand still, never to stand still, to go down to nearly nothing), and a ferryman who left six. Two worn: `two`, added to her stats. Three: a Find of their own. Four: that one, times `four`. */
export const SET_IDS = ['voss', 'wroe', 'slate', 'thorpe', 'tasker', 'pellow', 'tallis', 'lisle', 'rook', 'quay'] as const;
export type SetId = (typeof SET_IDS)[number];
export const SETS: Readonly<Record<SetId, { readonly two: readonly (readonly [AffixId, number])[]; readonly three: number }>> = {
  voss: { two: [['chrism', 30], ['health', 30]], three: Find.ofVoss },
  wroe: { two: [['speed', 8]], three: Find.ofWroe },
  slate: { two: [['armour', 8]], three: Find.ofSlate },
  thorpe: { two: [['fire', 20]], three: Find.ofThorpe },
  tasker: { two: [['cooldown', 10]], three: Find.ofTasker },
  pellow: { two: [['critical', 8]], three: Find.ofPellow },
  tallis: { two: [['flameGain', 12]], three: Find.ofTallis },
  lisle: { two: [['armour', 6]], three: Find.ofLisle },
  rook: { two: [['speed', 6]], three: Find.ofRook },
  quay: { two: [['critical', 6]], three: Find.ofQuay },
};
export const SET_FOUR = 1.5;
/** Whose are only to be found once the Ferry School is open. */
export const FERRYMANS = SET_IDS.indexOf('tallis');
/** How likely a kept thing is one of the belongings, and one of somebody of whom she has something already. */
export const BELONGING = { chance: 0.07, same: 0.5 } as const;

/** What Tobit has heard (game/rumours.ts): from which night, after how many things found, how likely each one after that, how much oftener he hears of what turns a skill into another, and how much oftener still of somebody's things for each of them that she has. */
export const RUMOUR = { from: 5, after: 3, chance: 0.16, oftener: 4, each: 5 } as const;

/**
 * Beloved: a cherished thing out of this list, with its effect this much stronger and one line more. It remembers: every `each` of the dead finished with it on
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
  /** Those near a big one as it is finished: how near, and for how long. */
  sitDown: { radius: 5.5, stun: 1, most: 2 },
  /** Health for whoever is finished further off than `from`, at most every so many seconds. */
  bringsBack: { from: 6, health: 4, every: 0.5 },
  /** The Sin-Eater's: a penny and a blast for every so many sins; the debt goes on to the next one; health for every blow with a heavy bowl; what the third blow eats besides; what stays of what is put down. */
  sixpence: { every: 12, damage: 26, radius: 3, push: 7, stun: 0.4 }, owesToo: { reach: 5 }, fullBowl: { mends: 0.008 }, thirdHelping: { more: 1, harder: 0.15 }, noWaste: { keeps: 0.5 },
  /** The wash behind her step. */
  ofTallis: { damage: 9, radius: 2.6, push: 6, slow: 0.5, seconds: 1.6 },
  /** Every so many she finishes leaves her an apple: a share of her health, and Flame. */
  windfall: { every: 8, mends: 0.05, flame: 8 },
  /** She keeps to one place: within so many metres of it, so much harder for every second, and no more than that. */
  holdsFast: { near: 2.6, each: 0.06, most: 0.42 },
  /** What comes down on whoever her third blow lands on, and how often. */
  wedge: { damage: 30, radius: 2.4, push: 5, stun: 0.9, every: 6 },
  /** From those who were asked after. What a blow took, times this, on top of her next one, up to a share of her health; more for whoever has their back to her; less from each blow for everybody within reach. */
  givenBack: { times: 2, most: 0.5 }, roundTheBack: { more: 0.45 }, wideCoat: { near: 3.4, each: 0.05, most: 0.35 },
  /** The Lance out and home again: how hard each way, how fast it comes, how far off she has it, the Flame for having caught it, and when she stops waiting. */
  comesHome: { harder: 1.35, speed: 21, catches: 0.9, flame: 5, waits: 2.4 },
  /** Paid with health instead of Flame: the share of it, what whoever is finished within so many seconds gives back, and how often for each time. Never with less than `least` left. */
  ownHand: { share: 0.055, back: 0.045, within: 2, times: 2, least: 0.12 }, ownCrust: { share: 0.022, back: 0.026, within: 3, times: 2, least: 0.12 },
  /** Peal held: seconds until it is all there, how far and how hard at once and then, and how she walks meanwhile; how long he may wait for the right moment once it is. */
  holdIt: { full: 0.6, waits: 0.9, far: [0.75, 1.5], hard: [0.6, 3.4], walk: 0.75 },
  /** Whoever goes out humming: how wide, how much of what Peal does for each hum, and what is left of her own. */
  ringOut: { radius: 3.4, share: 0.85, own: 0.8 },
  /** Every so many leave a grave, for so long, that hurts so much harder than one that was dug; her own stay for this share. */
  ownAccord: { every: 5, life: 7, harder: 2, own: 0.7 },
  /** Asked for again, the stone goes off so much harder, and the next one is ready after this share of the wait; by itself, so much less and no sooner. Seconds until it can be asked. */
  allUp: { harder: 3.2, sooner: 0.5, quiet: 0.35, again: 0.8 },
  /** One bee: how often it goes on, how far, how hard at first and what is left of it each time, and the share of the Flame that the later ones give. */
  oneBee: { hops: 3, reach: 5.5, harder: 1.08, keeps: 0.82, flame: 0.35 },
  /** One hive that stays: harder and larger for each one who goes out so near it, up to so many; how far she may go from it. */
  oldHive: { near: 7, each: 0.09, grows: 0.035, most: 12, leaves: 17 },
  /** Every so many get up, for so long, at this share of a guest; fewer of her own stay. */
  standsUp: { every: 4, seconds: 12, share: 0.85, fewer: 2 },
  /** The staff thrown: how far, how fast, how wide, how hard each way, the Flame for each it met and when she stops waiting. */
  throwStaff: { reach: 7, speed: 17, radius: 0.75, harder: 1.15, flame: 1.2, most: 7, waits: 1.8 },
  /** The bowl held out: how long at most, the Flame of a second, a sin more for every so many seconds, so much harder for a second. */
  heldOut: { most: 2.4, flame: 9, every: 0.8, harder: 0.5 },
  /** Three who ask for a way of playing. A ring of light round whoever stands still: after so long, how wide at first and at most, how fast it grows, what it does. */
  ofLisle: { near: 1.7, after: 0.9, from: 1.6, most: 4.2, grows: 1.1, dps: 9, slow: 0.75, every: 0.5 },
  /** Through them: after so long on her feet, whoever she passes this near, once in a while; how long she may stop. */
  ofRook: { after: 0.9, near: 1.15, damage: 11, push: 6, again: 1.4, stops: 0.35 },
  /** The less she has, below this share, the harder, up to so much; and below that one so much less from each blow. */
  ofQuay: { under: 0.5, more: 0.36, low: 0.3, less: 0.2 },
  /** What goes out from her with the great skill. */
  letOut: { damage: 26, radius: 6.5, push: 13, stun: 0.7 },
} as const;

/** Which kindness each looks and sounds like (Ev.Find), for fx and audio; those that are not here make no show of themselves. */
export const LIKE: Partial<Record<FindId, KindnessId>> = {
  washday: 'chestnuts', crowdIn: 'elbows', ofVoss: 'soup', ofThorpe: 'chestnuts', atTheDoor: 'window', ofSlate: 'nettles', grip: 'elbows', fallsOn: 'thread', ofPellow: 'thread', goodMiss: 'firstFree', ofTasker: 'saidTwice', dryFeet: 'milk', ofTallis: 'milk', sitDown: 'soup', sixpence: 'change', owesToo: 'thread', letOut: 'milk', wedge: 'elbows', givenBack: 'elbows', allUp: 'elbows', standsUp: 'milk', ringOut: 'saidTwice', holdIt: 'firstFree',
};
/** The same by Find, as an index into KINDNESS_IDS, or -1. */
export const LIKE_KIND = Int16Array.from(FIND_IDS, (id) => { const k = LIKE[id]; return k ? Kind[k] : -1; });
