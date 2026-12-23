/**
 * The almanack (docs/NIGHTS.md, 12): one set night for every date, the same for everybody. Numbers only; how a date becomes a night is
 * game/almanack.ts, what is counted and paid is systems/almanack.ts, the words are words/almanack.ts.
 */
import type { ConditionId, KindnessId } from './nights.ts';

/** What stands in HomeState.picked and is given to nextNight and pickNotice when it is the leaf and not one of the notices. */
export const LEAF = 100;
/** At most so many dates are kept, and so many are shown in the register. */
export const LEAVES = { kept: 60, shown: 28, week: 7 } as const;

/** Every leaf is as heavy as this night, whoever has it and however far they have got; the lent things are such as one has on by the night `things`, with so many coats, and so many of the eight are cherished. */
export const LEAF_NIGHT = { night: 5, things: 4, coats: 3, cherished: 2 } as const;

/** After she has gone out `after` times every blow of the dead is `each` lighter for each time more, down to `least` of what it was. What it costs her is in the score already. */
export const LEAF_MERCY = { after: 2, each: 0.1, least: 0.3 } as const;

/** Two conditions that go together. The one that changes the light comes first, for only the first is asked about that. */
export const PAIRS: readonly (readonly [ConditionId, ConditionId])[] = [
  ['fog', 'quiet'], ['fog', 'outing'], ['fog', 'coffee'], ['fog', 'lampsUnwell'], ['noMoon', 'dogs'], ['noMoon', 'anybody'], ['noMoon', 'quiet'],
  ['warm', 'bigFamily'], ['warm', 'shortOfOil'], ['warm', 'thinSkin'], ['dogs', 'coffee'], ['dogs', 'midnight'], ['bigFamily', 'midnight'], ['bigFamily', 'shortOfOil'],
  ['anybody', 'thinSkin'], ['anybody', 'midnight'], ['again', 'shortOfOil'], ['again', 'warm'], ['again', 'quiet'], ['quiet', 'thinSkin'], ['lampsUnwell', 'warm'], ['lampsUnwell', 'quiet'], ['outing', 'thinSkin'], ['outing', 'midnight'],
];
/** Pennyweights: one to three, and never so many that they and the two conditions come to more than this. */
export const LEAF_HEAVY = { least: 1, most: 3, together: 6 } as const;

/** What everybody may begin with: such as do something from the first hall on. */
export const LEAF_KINDS: readonly KindnessId[] = ['bread', 'coat', 'socks', 'oil', 'wick', 'whetstone', 'second', 'steady', 'evening', 'headstart', 'flask', 'eye', 'chestnuts', 'thread', 'cobbles', 'milk', 'elbows', 'saidTwice', 'smallLights', 'window', 'dog', 'nettles', 'soup', 'roomful', 'bigOnes'];

/** Places in LeafRun.tally. */
export const Tally = { Finished: 0, Remembered: 1, Aside: 2, Seconds: 3, Out: 4 } as const;
/** Pennies for each: finished, well-remembered, happenings; all of `quick` for a candle put out within `from` seconds and less by the second until `to`; `whole` for not going out, and `out` less each time she does. */
export const SCORE = { finished: 1, remembered: 15, aside: 30, quick: 240, from: 480, to: 1440, whole: 150, out: 50 } as const;

/** What is given besides, by how many dates have counted in all. A coat is one of Maud's, on what she fights with. */
export const LEAF_PAYS = ['cherished', 'point', 'belonging', 'coat'] as const;
export type LeafPay = (typeof LEAF_PAYS)[number];
export const LEAF_PAY_AT: readonly number[] = [3, 7, 14, 30];
