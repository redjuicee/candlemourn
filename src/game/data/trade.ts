/**
 * Years in the trade and the knacks (docs/NIGHTS.md, 5): numbers and ids. Words are in game/words/trade.ts under the same ids, what is done
 * with them in game/trade.ts. The place in a list is the place in the save (HomeState.trade.knacks): never reorder.
 */
import type { Game } from '../game.ts';

/**
 * `night`: what a first night brings when nearly everybody is finished (YEARS in data/home.ts); later ones, with a notice and more of the well-remembered, about 470. The first year takes one of those and
 * `slower` of one more with every year, so that the fortieth begins after about 90. From then on every year is as long as the last,
 * and one in `after` gives a point.
 */
export const TRADE_YEARS = { night: 400, slower: 0.085, full: 40, after: 5 } as const;
/** Points that have to be spent before each column opens. */
export const COLUMN_FROM: readonly number[] = [0, 6, 14];
/** Pennies for each point that Maud boils out again. */
export const FORGET = 40;

/** The eight that everybody has, then six of the class's own. */
export const SHARED_KNACKS = 8, CLASS_KNACKS = 6, KNACK_COUNT = SHARED_KNACKS + CLASS_KNACKS;
export const SHARED_KNACK_IDS = ['sleeves', 'porridge', 'flask', 'boots', 'calluses', 'face', 'ear', 'pocket'] as const;
/** By ClassId. The first two make skills hit harder, the next two are how long and how often, the last two change how a skill works. */
export const CLASS_KNACK_IDS = [
  ['harvests', 'trimmed', 'slowCandles', 'match', 'cinders', 'pinched'],
  ['ropeArms', 'goodEar', 'longRope', 'coldMornings', 'wool', 'rungDown'],
  ['clay', 'edges', 'shoring', 'barrow', 'comesUp', 'stoneWants'],
  ['knuckles', 'straw', 'dryWeather', 'blackThread', 'getOut', 'turnedOut'],
  ['fed', 'gloves', 'elbowRoom', 'byHeart', 'comeAlong', 'liftHome'],
  ['teeth', 'slicing', 'hide', 'quickEater', 'restOfIt', 'goesOver'],
] as const;
export type KnackId = (typeof SHARED_KNACK_IDS)[number] | (typeof CLASS_KNACK_IDS)[number][number];
/** Places on the page. The class's own have the same six places for everybody: read them with `knack(g, Knack.way)`. */
export const Knack = { sleeves: 0, porridge: 1, flask: 2, boots: 3, calluses: 4, face: 5, ear: 6, pocket: 7, first: 8, second: 9, longer: 10, sooner: 11, way: 12, other: 13 } as const;

/** Steps of a knack she has: cheap, for the middle of a fight. */
export const knack = (g: Game, i: number) => g.home.trade.knacks[i]!;

/** By place: how many steps it has, and in which column it stands. */
export const KNACK_MOST: readonly number[] = [5, 5, 4, 3, 4, 3, 2, 1, 5, 5, 3, 3, 1, 1];
export const KNACK_COLUMN: readonly (0 | 1 | 2)[] = [0, 0, 0, 1, 1, 0, 2, 2, 0, 1, 1, 1, 2, 2];

/**
 * What one step gives. All of a class's page together (forty of its forty-five steps): she hits about 1.45 times as hard and lasts about 1.35
 * times as long, which is a hero about 1.6 times as strong against a crowd. NIGHT.long (data/home.ts) gives the dead about a third of that back over the same nights.
 */
export const KNACK = {
  sleeves: { damage: 0.04 }, porridge: { health: 0.045 }, flask: { flame: 8 }, boots: { speed: 3 }, calluses: { armour: 2 },
  /** Off every price, and on top of the pennies that are found. */
  face: { prices: 0.05, pennies: 0.08 }, ear: { swallows: 1 }, pocket: { stubs: 1 },
  /** The class's own numbers: first and second, by step, and how much sooner two of its skills are ready. */
  own: { harder: 0.05, sooner: 0.07 },
  /** Which places on the bar they are for, by ClassId: harder (first, second), sooner. The Bidder's first is her guests, whom kits/guests.ts asks for. */
  first: [[0], [0], [0], [0], [], [0]] as readonly (readonly number[])[], second: [[2, 3], [1, 2], [1, 2], [2, 3], [0, 2], [1, 2]] as readonly (readonly number[])[], sooner: [[4, 5], [3, 4], [3, 4], [4, 5], [3, 4], [4, 5]] as readonly (readonly number[])[],
  /** Seconds longer: Vigil, Passing Bell, Open Grave, Skep, Close Ranks, On My Head. */
  longer: [1, 1.2, 1.5, 1.5, 0.6, 0.5] as readonly number[],

  // The two of each class that change how a skill works.
  cinders: { radius: 1.1, life: 2.5, dps: 9 }, pinched: { radius: 4.2, damage: 34, push: 7, stun: 0.5 },
  wool: { hums: 1, within: 4 }, rungDown: {},
  comesUp: { radius: 2.2, damage: 16, push: 6, stun: 0.6 }, stoneWants: { life: 5 },
  getOut: { bees: 2 }, turnedOut: { bees: 6 },
  comeAlong: { seconds: 9, rest: 4 }, liftHome: { brings: 1 },
  restOfIt: {}, goesOver: { radius: 2.6, damage: 18, push: 7, eats: 3 },
} as const;
/** How much longer the class's own thing lasts, in seconds. */
export const lasts = (g: Game) => KNACK.longer[g.ps.cls]! * knack(g, Knack.longer);
