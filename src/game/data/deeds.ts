/**
 * The register's deeds (docs/NIGHTS.md, 6): what is counted for each, how many it takes, and what somebody gives for it. Words are in
 * game/words/deeds.ts under the same ids, the checking in systems/deeds.ts.
 *
 * A deed has one step or several. What is kept in a save is the id of each finished step: `tallowed`, `tallowed.2`, `tallowed.3`
 * (HomeState.register.deeds), so rows may be moved about, but an id stays what it is and steps are only added at the end.
 */
import { BEST, TOLD, TOLD_BY } from './notice.ts';
import { NOTICE_OPEN } from '../notice/state.ts';
import { CLASS_KEYS, ModelId, MODEL_FILES, ROUND_OPEN, type AreaId } from '../ids.ts';
import { CHERISHED } from '../text.ts';
import { FRIENDS } from './company.ts';
import { ALL_WAYS } from './ways.ts';
import { MEND_COUNTS } from './house.ts';
import { HAPPEN_COUNTS, LETTERS, TURNS } from './happenings.ts';
import { CLASS_KINDNESSES, CONDITION_IDS, HEAVY_IDS, KINDNESS_IDS, SHARED_KINDNESSES, TRAIT_IDS, type KindnessId } from './nights.ts';

/** What a finished step gives: pennies; a point for the knacks; a cherished thing in the cupboard; a kindness that is on the dishes from now on. */
export type Pay = number | 'point' | 'thing' | { readonly opens: KindnessId };
export const CHAPTER_IDS = ['abbey', 'others', 'trade', 'company', 'finds', 'long'] as const;
export type ChapterId = (typeof CHAPTER_IDS)[number];

export interface DeedRow {
  readonly id: string; readonly chapter: ChapterId;
  /** Numbers of the register: added up, or with `each` how many of them there is anything of. */
  readonly of: readonly string[]; readonly each?: boolean;
  /** AreaId of a place that has to be open before anybody writes about it. */
  readonly area?: AreaId;
  /** ClassId of the one it is about. */
  readonly cls?: number;
  readonly steps: readonly (readonly [need: number, pay: Pay])[];
}

/** Numbers of the register that only this file and those who count for it know. The others are built from ids: kill.<model>, candles.<area>, kindness.<id>. */
export const C = {
  chests: 'chests', atOnce: 'atOnce', bought: 'bought', sold: 'sold', strengthened: 'strengthened', fiveCoats: 'fiveCoats', changed: 'changed', evenings: 'evenings', heavy: 'notices.heavy',
  years: 'years', kindnesses: 'kindnesses', thrice: 'thrice', worn: 'worn', wornCherished: 'worn.cherished', together: 'worn.together', beloved: 'found.beloved', fondest: 'fondest', night: 'night', deepest: 'deepest', whole: 'whole', dry: 'dry', quick: 'quick', lastStub: 'lastStub', thread: 'thread', busiest: 'busiest',
  /** At the Ferry School: ropes pulled with somebody there to sit down, a Monitor stopped before the bell, what the dog had, lamps lit with no hand on her since the last. Every light there is in one sitting: four when it got its name. */
  ropes: 'rope', bellStopped: 'bell.stopped', fetched: 'fetched', slateFree: 'slate.free', allFour: 'allFour',
  /** In the Round: doors that were opened to a knock, and hats taken off in the light of one (counted in systems/knock.ts). */ doors: 'knock', hats: 'knock.hats',
  /** The Wake: the longest she sat up, in whole minutes, the tallest candle, and the most who were finished at one. */ wakeMinutes: 'job.wake.minutes', wakeRings: 'job.wake.rings', wakeGuests: 'job.wake.finished',
  /** The almanack: dates that counted, and the most that one came to. */ leaves: 'almanack', leafBest: 'almanack.best',
  /** Not for anybody to read: the last night (night * 10 + ClassId) on which somebody went out, or drank. */
  wentOut: 'last.out', drank: 'last.drank',
  /** Nor this: the places whose light was put out in this sitting, a bit for each. */ satIn: 'last.places',
} as const;
/** By ClassId: finished, candles put out, longest sitting, finished in the moments after the skill on R, and leaves of the almanack. */
export const BY_CLASS = CLASS_KEYS.map((c) => ({ finished: `by.${c}`, candles: `candles.${c}`, sitting: `sitting.${c}`, last: `after.${c}`, leaves: `almanack.${c}` }));
/** By Trait, by Condition, and by the base of a cherished thing. */
export const TRAIT_COUNTS: readonly string[] = TRAIT_IDS.map((t) => `trait.${t}`), CONDITION_COUNTS: readonly string[] = CONDITION_IDS.map((c) => `notice.${c}`);
export const FOUND_COUNTS: Readonly<Record<string, string>> = Object.fromEntries(CHERISHED.map((c) => [c.id, `found.${c.id}`]));
const kill = (...who: string[]) => who.map((w) => `kill.${w}`), model = (...ids: ModelId[]) => kill(...ids.map((i) => MODEL_FILES[i]!)), kinds = (from: number, n: number) => KINDNESS_IDS.slice(from, from + n).map((k) => `kindness.${k}`);

const opens = (k: KindnessId): Pay => ({ opens: k });
const oneOf = (c: number): readonly DeedRow[] => {
  const k = CLASS_KEYS[c]!, n = BY_CLASS[c]!, chapter = 'company', cls = c;
  return [
    { id: `${k}.candle`, chapter, cls, of: [n.candles], steps: [[1, 100], [12, 'thing']] },
    { id: `${k}.last`, chapter, cls, of: [n.last], steps: [[50, 150]] },
    { id: `${k}.six`, chapter, cls, of: kinds(SHARED_KINDNESSES + c * CLASS_KINDNESSES, CLASS_KINDNESSES), each: true, steps: [[6, 400]] },
  ];
};

/** The Round's. A point for its lamp would be the thirteenth, and there are enough of those. */
export const DEEDS_SNOW: readonly DeedRow[] = [
  { id: 'round', chapter: 'others', area: 4, of: ['candles.snow'], steps: [[1, 'thing'], [10, 'thing']] },
  { id: 'neighbours', chapter: 'others', area: 4, of: kill('neighbour'), steps: [[90, 100], [600, 500]] },
  { id: 'coalmen', chapter: 'others', area: 4, of: kill('coalman'), steps: [[5, 100], [40, 500]] },
  { id: 'doors', chapter: 'others', area: 4, of: [C.doors], steps: [[3, 100], [30, 400]] },
  { id: 'hats', chapter: 'others', area: 4, of: [C.hats], steps: [[25, 150]] },
];
/** The first steps come in heaps on the first nights, a dozen in two evenings, and are worth a word more than money. What takes weeks pays properly. */
/** The Night of the Notice's three. In the book from the day it hangs on the door (NOTICE_OPEN). */
export const DEEDS_NOTICE: readonly DeedRow[] = [
  { id: 'notice', chapter: 'long', of: [TOLD], steps: [[1, 300]] },
  { id: 'heldOn', chapter: 'long', of: [BEST], steps: [[90, 200], [150, 'thing']] },
  { id: 'sixRead', chapter: 'long', of: TOLD_BY, each: true, steps: [[3, 300], [CLASS_KEYS.length, 'point']] },
];

export const DEED_ROWS: readonly DeedRow[] = [
  { id: 'abbey', chapter: 'abbey', of: ['candles.abbey'], steps: [[1, 'point'], [5, 300], [20, 'thing'], [50, 1500]] },
  { id: 'tallowed', chapter: 'abbey', of: model(ModelId.TallowedA, ModelId.TallowedB), steps: [[100, 40], [500, 250], [2000, 600]] },
  { id: 'hounds', chapter: 'abbey', of: model(ModelId.Wickhound), steps: [[40, opens('dog')], [250, 300]] },
  { id: 'chandlers', chapter: 'abbey', of: model(ModelId.Chandler), steps: [[20, 60], [150, 400]] },
  { id: 'tollmen', chapter: 'abbey', of: model(ModelId.Tollman), steps: [[8, 60], [50, 'thing']] },
  { id: 'lamps', chapter: 'abbey', of: ['lamps'], steps: [[6, 75], [50, 400], [150, 900]] },
  { id: 'chests', chapter: 'abbey', of: [C.chests], steps: [[8, opens('stairs')], [60, 400]] },
  { id: 'remembered', chapter: 'abbey', of: ['remembered'], steps: [[5, opens('twoOfYou')], [40, 400], [150, 'thing']] },
  { id: 'traits', chapter: 'abbey', of: TRAIT_COUNTS.slice(1), each: true, steps: [[6, 100], [TRAIT_IDS.length - 1, 'point']] },
  { id: 'aside', chapter: 'abbey', of: HAPPEN_COUNTS.slice(0, TURNS), each: true, steps: [[3, 75], [TURNS, 'thing']] },
  { id: 'atOnce', chapter: 'abbey', of: [C.atOnce], steps: [[1, opens('roomful')], [25, 250]] },

  { id: 'weir', chapter: 'others', area: 1, of: ['candles.weir'], steps: [[1, 'point'], [10, 'thing']] },
  { id: 'drowned', chapter: 'others', area: 1, of: kill('drowned'), steps: [[100, 100], [600, 500]] },
  { id: 'eelwives', chapter: 'others', area: 1, of: kill('eelwife'), steps: [[15, 100], [100, 400]] },
  { id: 'lockmen', chapter: 'others', area: 1, of: kill('lockman'), steps: [[5, 100], [40, 500]] },
  { id: 'field', chapter: 'others', area: 2, of: ['candles.field'], steps: [[1, 'point'], [10, 'thing']] },
  { id: 'gleaners', chapter: 'others', area: 2, of: kill('gleaner'), steps: [[100, 100], [600, 500]] },
  { id: 'crowmen', chapter: 'others', area: 2, of: kill('crowman'), steps: [[15, 100], [100, 400]] },
  { id: 'mowers', chapter: 'others', area: 2, of: kill('mower'), steps: [[5, 100], [40, 500]] },
  { id: 'three', chapter: 'others', area: 1, of: ['candles.abbey', 'candles.weir', 'candles.field'], each: true, steps: [[3, 300]] },
  { id: 'school', chapter: 'others', area: 3, of: ['candles.school'], steps: [[1, 'point'], [10, 'thing']] },
  { id: 'slates', chapter: 'others', area: 3, of: kill('slate'), steps: [[90, 100], [600, 500]] },
  { id: 'monitors', chapter: 'others', area: 3, of: kill('monitor'), steps: [[5, 100], [40, 500]] },
  { id: 'ropes', chapter: 'others', area: 3, of: [C.ropes], steps: [[3, 100], [30, 400]] },
  { id: 'bellStopped', chapter: 'others', area: 3, of: [C.bellStopped], steps: [[5, 150]] },
  { id: 'fetched', chapter: 'others', area: 3, of: [C.fetched], steps: [[1, 75], [12, 300]] },
  { id: 'slateFree', chapter: 'others', area: 3, of: [C.slateFree], steps: [[1, 200], [9, 'thing']] },
  { id: 'allFour', chapter: 'others', area: 4, of: [C.allFour], steps: [[1, 'thing']] },
  ...(ROUND_OPEN ? DEEDS_SNOW : []),

  { id: 'pennies', chapter: 'trade', of: ['pennies'], steps: [[1000, opens('change')], [10_000, 'point'], [50_000, 'thing']] },
  { id: 'bought', chapter: 'trade', of: [C.bought], steps: [[5, 50], [40, 400]] },
  { id: 'sold', chapter: 'trade', of: [C.sold], steps: [[30, 50], [300, 400]] },
  { id: 'strengthened', chapter: 'trade', of: [C.strengthened], steps: [[5, 75], [40, 400], [150, 'thing']] },
  { id: 'fiveCoats', chapter: 'trade', of: [C.fiveCoats], steps: [[1, 150], [8, 'thing']] },
  { id: 'changed', chapter: 'trade', of: [C.changed], steps: [[5, 75], [40, 400]] },
  { id: 'evenings', chapter: 'trade', of: [C.evenings], steps: [[1, opens('twoCups')], [6, 500]] },
  { id: 'notices', chapter: 'trade', of: ['notices'], steps: [[1, 50], [10, 400], [40, 'thing']] },
  { id: 'conditions', chapter: 'trade', of: CONDITION_COUNTS, each: true, steps: [[6, 250], [CONDITION_IDS.length, 'point']] },
  { id: 'heavy', chapter: 'trade', of: [C.heavy], steps: [[5, 400]] },
  { id: 'ways', chapter: 'trade', of: ALL_WAYS, each: true, steps: [[1, 75], [5, 300], [10, 'thing']] },
  { id: 'mended', chapter: 'trade', of: MEND_COUNTS, each: true, steps: [[1, 50], [8, 600], [MEND_COUNTS.length, 'thing']] },
  { id: 'years', chapter: 'trade', of: [C.years], steps: [[5, 100], [20, 500], [40, 'thing']] },

  ...oneOf(0), ...oneOf(1), ...oneOf(2), ...oneOf(3), ...oneOf(4), ...oneOf(5),
  { id: 'known', chapter: 'company', of: [FRIENDS], steps: [[1, 300], [CLASS_KEYS.length, 1500]] },
  { id: 'funeral', chapter: 'company', of: BY_CLASS.map((c) => c.candles), each: true, steps: [[2, 100], [CLASS_KEYS.length, 'point']] },

  { id: 'cherished', chapter: 'finds', of: ['found.cherished'], steps: [[3, 50], [20, 400], [75, 900]] },
  { id: 'different', chapter: 'finds', of: Object.values(FOUND_COUNTS), each: true, steps: [[10, 150], [30, 'thing']] },
  { id: 'dressed', chapter: 'finds', of: [C.worn], steps: [[8, 75]] },
  { id: 'sunday', chapter: 'finds', of: [C.wornCherished], steps: [[4, 150], [8, 1000]] },
  { id: 'together', chapter: 'finds', of: [C.together], steps: [[2, 100], [4, 'thing']] },
  { id: 'beloved', chapter: 'finds', of: [C.beloved], steps: [[1, 300], [6, 900]] },
  { id: 'fondest', chapter: 'finds', of: [C.fondest], steps: [[3, 300], [30, 'thing']] },
  { id: 'letters', chapter: 'finds', of: ['letters'], steps: [[1, 50], [LETTERS / 2, 'point'], [LETTERS, 'thing']] },
  { id: 'askedAfter', chapter: 'finds', of: ['asked.found'], steps: [[1, 100], [6, 600], [12, 'thing']] },
  { id: 'kindnesses', chapter: 'finds', of: [C.kindnesses], steps: [[10, 50], [100, 400]] },
  { id: 'kinds', chapter: 'finds', of: kinds(0, SHARED_KINDNESSES), each: true, steps: [[15, 100], [SHARED_KINDNESSES, 'point']] },
  { id: 'thrice', chapter: 'finds', of: [C.thrice], steps: [[1, 100]] },

  { id: 'nights', chapter: 'long', of: [C.night], steps: [[3, 75], [8, 500], [25, 'thing']] },
  { id: 'busiest', chapter: 'long', of: [C.busiest], steps: [[250, 100], [400, 500]] },
  { id: 'sittings', chapter: 'long', of: ['sittings'], steps: [[1, 75], [10, 400]] },
  { id: 'deepest', chapter: 'long', of: [C.deepest], steps: [[3, 100], [5, 'thing'], [10, 'point'], [20, 2000]] },
  { id: 'lastStub', chapter: 'long', of: [C.lastStub], steps: [[1, 'thing']] },
  { id: 'out', chapter: 'long', of: ['deaths'], steps: [[1, opens('oneMoreLog')]] },
  { id: 'whole', chapter: 'long', of: [C.whole], steps: [[1, 75], [10, 500]] },
  { id: 'dry', chapter: 'long', of: [C.dry], steps: [[1, 125]] },
  { id: 'quick', chapter: 'long', of: [C.quick], steps: [[1, 125]] },
  { id: 'thread', chapter: 'long', of: [C.thread], steps: [[1, 125]] },
  { id: 'scale', chapter: 'long', of: HEAVY_IDS.slice(1), each: true, steps: [[1, 100], [3, 'point'], [5, 'thing']] },
  { id: 'leaves', chapter: 'long', of: [C.leaves], steps: [[1, 100], [20, 600]] },
  { id: 'leafBest', chapter: 'long', of: [C.leafBest], steps: [[600, 200], [900, 700]] },
  { id: 'leafFive', chapter: 'long', of: BY_CLASS.map((c) => c.leaves), each: true, steps: [[3, 300], [5, 'thing']] },
  { id: 'wake', chapter: 'long', of: [C.wakeMinutes], steps: [[4, 100], [7, 300], [10, 'thing']] },
  { id: 'wakeRings', chapter: 'long', of: [C.wakeRings], steps: [[8, 200]] },
  { id: 'wakeGuests', chapter: 'long', of: [C.wakeGuests], steps: [[300, 200]] },
  ...(NOTICE_OPEN ? DEEDS_NOTICE : []),
];

/** One step of a row, as it is checked, kept and told. */
export interface Deed { readonly id: string; readonly row: DeedRow; readonly step: number; readonly need: number; readonly pay: Pay }
/** Ev.Deed's `c` is a place in here. */
export const DEEDS: readonly Deed[] = DEED_ROWS.flatMap((row) => row.steps.map(([need, pay], step) => ({ id: step ? `${row.id}.${step + 1}` : row.id, row, step, need, pay })));
export const DEED_AT: ReadonlyMap<string, number> = new Map(DEEDS.map((d, i) => [d.id, i]));
/** The night on which each was finished is a number of the register too: night * 10 + ClassId. */
export const DEED_NIGHT: readonly string[] = DEEDS.map((d) => `on.${d.id}`);
/** By index into KINDNESS_IDS: the deed that has to be done before anybody leaves it, or ''. */
export const KIND_NEEDS: readonly string[] = KINDNESS_IDS.map((k) => DEEDS.find((d) => typeof d.pay === 'object' && d.pay.opens === k)?.id ?? '');

/** Five finished within `within` seconds; what counts as the moments after R; a candle put out quickly; with hardly any health left. */
export const DEED = { atOnce: 5, within: 0.12, after: 4, quick: 600, thread: 0.12 } as const;
