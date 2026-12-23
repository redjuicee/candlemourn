/**
 * How a date becomes a night (docs/NIGHTS.md, 12). A leaf is worked out from the date alone, with whole numbers, so that it is the same in
 * every browser; which day it is somebody else says (engine/today.ts). Only the place gives way, to the abbey, for whoever has not got there yet.
 *
 *   leafOn(date, candles)    the leaf of a date: seed, place, conditions, weight, kindness, moon, saint, advice
 *   lentThings(date, cls)    the eight things the almanack lends that class on that date
 *   scoreOf(tally)           pennies, part by part; sumOf(parts)
 *   homeAgain(save)          a leaf's night left behind: her own things back on, what she found with them, and that night not counted
 *
 * A leaf's night stands beside the others: the number of her nights is what it was before, and nothing lent leaves it.
 */
import { Rng } from '../core/math.ts';
import { areaOpen, BUILT, happensIn } from './areas.ts';
import { LEAF_HEAVY, LEAF_KINDS, LEAF_NIGHT, LEAVES, PAIRS, SCORE, Tally } from './data/almanack.ts';
import { NIGHT } from './data/home.ts';
import { ITEM_LEVEL, SLOT_IDS } from './data/items.ts';
import { CONDITION_IDS, CONDITION_WEIGHT, KINDNESS_IDS, type KindnessId } from './data/nights.ts';
import type { Game, Item, LeafRun, Notice } from './game.ts';
import { AreaId, Rarity, SLOT_COUNT } from './ids.ts';
import { findsOf, rollItem, slotOf, strengthenItem, treasuresOf } from './keepsakes.ts';
import type { OwnSave, SavedItem } from './save.ts';
import { ADVICE, SAINTS } from './words/almanack.ts';

const two = (n: number) => String(n).padStart(2, '0');

const LONG = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const leap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export interface DateParts { y: number; m: number; d: number; /** Days since the first of January 1970. */ day: number; /** 0 is Monday. */ weekday: number }
/** A date taken apart, or null when there is no such day. */
export function partsOf(date: string): DateParts | null {
  const q = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date);
  if (!q) return null;
  const y = Number(q[1]), m = Number(q[2]), d = Number(q[3]);
  if (y < 1970 || m < 1 || m > 12 || d < 1 || d > LONG[m - 1]! + (m === 2 && leap(y) ? 1 : 0)) return null;
  // Whole numbers all the way: years are counted from March, so that the odd day comes last.
  const a = m > 2 ? y : y - 1, era = Math.floor(a / 400), of = a - era * 400, into = Math.floor((153 * ((m + 9) % 12) + 2) / 5) + d - 1;
  const day = era * 146097 + of * 365 + Math.floor(of / 4) - Math.floor(of / 100) + into - 719468;
  return { y, m, d, day, weekday: (day + 3) % 7 };
}
export const isDate = (v: unknown): v is string => typeof v === 'string' && partsOf(v) !== null;
/** The date so many days later, or earlier. */
export function daysOn(date: string, by: number): string {
  const p = partsOf(date)!, z = p.day + by + 719468, era = Math.floor(z / 146097), of = z - era * 146097, yoe = Math.floor((of - Math.floor(of / 1460) + Math.floor(of / 36524) - Math.floor(of / 146096)) / 365);
  const doy = of - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100)), mp = Math.floor((5 * doy + 2) / 153), m = mp < 10 ? mp + 3 : mp - 9;
  return `${yoe + era * 400 + (m <= 2 ? 1 : 0)}-${two(m)}-${two(doy - Math.floor((153 * mp + 2) / 5) + 1)}`;
}

/** The moon as she is, near enough for an almanack: eighths of a month since a new moon in January 1970, 0 to 7. In thousandths of a day, so that it is whole numbers. */
const MONTH = 29531, FIRST = 6857;
export const moonOf = (day: number) => Math.floor((((day * 1000 + 500 - FIRST) % MONTH + MONTH) % MONTH) * 8 / MONTH + 0.5) % 8;

export interface Leaf { date: string; day: number; seed: number; area: number; notice: Notice; heavy: number; kind: number; moon: number; saint: string; advice: string }
const shake = (n: number) => { let h = Math.imul(n ^ 0x5bd1e995, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
/** A date that has been read once stays what it was: the Round is only in the almanack from this one on, the first that nobody had seen when it opened. */
const ROUND_FROM = partsOf('2026-12-25')!.day;
/** One place where it says what a date is. `date` has to be one (isDate). */
export function leafOn(date: string, candles: readonly number[]): Leaf {
  const { day } = partsOf(date)!, seed = 1 + shake(day) % 999_999, rng = new Rng(seed ^ 0x1eaf);
  // Drawn whether or not she may go there, so that everything after it is the same for everybody.
  const meant = BUILT[rng.int(0, day < ROUND_FROM ? AreaId.Snow : BUILT.length)]!, at = rng.int(0, PAIRS.length), more = rng.int(LEAF_HEAVY.least, LEAF_HEAVY.most + 1), kind = LEAF_KINDS[rng.int(0, LEAF_KINDS.length)]!;
  let i = at;
  while (!PAIRS[i]!.every((c) => happensIn(c, meant))) i = (i + 1) % PAIRS.length;
  const [a, b] = PAIRS[i]!, first = CONDITION_IDS.indexOf(a), second = CONDITION_IDS.indexOf(b), weight = CONDITION_WEIGHT[first]! + CONDITION_WEIGHT[second]!, area = areaOpen(candles, meant) ? meant : AreaId.Abbey;
  return { date, day, seed, area, notice: { area, condition: first, with: second, pay: 0, slot: -1, pennies: 0 }, heavy: Math.max(LEAF_HEAVY.least, Math.min(more, LEAF_HEAVY.together - weight)), kind: KINDNESS_IDS.indexOf(kind as KindnessId), moon: moonOf(day), saint: SAINTS[day % SAINTS.length]!, advice: ADVICE[day % ADVICE.length]! };
}

/** The eight things that are lent, by slot. The same for everybody of that class. */
export function lentThings(date: string, cls: number): Item[] {
  const rng = new Rng((leafOn(date, []).seed ^ Math.imul(cls + 1, 0x85ebca6b)) >>> 0), level = ITEM_LEVEL + NIGHT.items * (LEAF_NIGHT.things - 2), out: Item[] = [], fine = new Set<number>(), had = new Set<string>();
  const treasures = treasuresOf(cls);
  while (fine.size < LEAF_NIGHT.cherished) { const slot = rng.int(0, SLOT_COUNT); if (treasures.some((c) => slotOf(c) === slot)) fine.add(slot); }
  for (let s = 0; s < SLOT_COUNT; s++) {
    const from = fine.has(s) ? treasures.filter((c) => slotOf(c) === s) : findsOf(cls).filter((b) => b.slot === SLOT_IDS[s]), base = from[rng.int(0, from.length)]!;
    if (had.has(base.id)) continue;
    had.add(base.id);
    const it = rollItem(rng, base, fine.has(s) ? Rarity.Cherished : Rarity.Kept, level);
    for (let n = 0; n < LEAF_NIGHT.coats; n++) strengthenItem(it);
    it.lent = true; out.push(it);
  }
  return out;
}

/** What each part of a tally comes to, in the order of Tally. */
export function scoreOf(tally: readonly number[]): number[] {
  const n = (i: number) => tally[i] ?? 0, late = Math.max(0, Math.min(1, (SCORE.to - n(Tally.Seconds)) / (SCORE.to - SCORE.from)));
  return [n(Tally.Finished) * SCORE.finished, n(Tally.Remembered) * SCORE.remembered, n(Tally.Aside) * SCORE.aside, Math.round(SCORE.quick * late), Math.max(0, SCORE.whole - SCORE.out * n(Tally.Out))];
}
export const sumOf = (parts: readonly number[]) => parts.reduce((a, b) => a + b, 0);

// ------------------------------------------------------------------------------------ what is kept

/** Scores by date and ClassId, 0 for nobody. */
export type Almanack = Record<string, number[]>;
export const scoreFor = (a: Almanack, date: string, cls: number) => a[date]?.[cls] ?? 0;
/** The best of any date's five. */
export const bestOn = (a: Almanack, date: string) => Math.max(0, ...(a[date] ?? []));
/** The best of one of them within a week that ends with `date`. */
export function bestThisWeek(a: Almanack, date: string, cls: number): number { let n = 0; for (let i = 0; i < LEAVES.week; i++) n = Math.max(n, scoreFor(a, daysOn(date, -i), cls)); return n; }
/** Only the newest dates stay. */
export function trimmed(a: Almanack): Almanack { const all = Object.keys(a).sort(); return all.length <= LEAVES.kept ? a : Object.fromEntries(all.slice(-LEAVES.kept).map((d) => [d, a[d]!])); }

/** Things that are nobody's but the almanack's stay behind. */
const hers = (list: readonly SavedItem[]) => list.filter((it) => it.o !== 1);
/** So many go into her bag; what is over waits at the first stair. */
const BAG = 20;
/** A save as it would be if she had never gone out with the leaf, but for what she found. */
export function homeAgain<S extends OwnSave>(s: S): S {
  const leaf = s.run.leaf;
  if (!leaf) return s;
  const { own } = leaf, all = [...own.bag, ...hers(s.worn.filter((it) => it !== null)), ...hers(s.bag)], night = Math.max(1, s.night - 1);
  return { ...s, worn: own.worn, bag: all.slice(0, BAG), bundle: [...own.bundle, ...hers(s.bundle), ...all.slice(BAG)], night, nightsDone: Math.min(s.nightsDone, night), repeat: false, run: { ...s.run, leaf: null, notice: null, over: false } };
}
/** What goes into the save of a night with the leaf. `tries`: how often she has had this one before. */
export const leafRun = (date: string, tries: number, s: OwnSave): LeafRun => ({ date, day: partsOf(date)!.day, tries, tally: [0, 0, 0, 0, 0], score: 0, counted: false, pay: '', own: { worn: s.worn, bag: s.bag, bundle: s.bundle } });

// ----------------------------------------------------------------------------------- in the night

/** Which of her nights this is as heavy as. */
export const strengthOf = (g: Game) => (g.run.leaf ? LEAF_NIGHT.night : g.home.night);
/** What is only to happen once a night is written down with the night's number. A leaf has numbers of its own, far above any night, and another one each time it is played. */
export const LEAF_STAMP = 10_000;
export const stampOf = (g: Game) => { const { leaf } = g.run; return leaf ? LEAF_STAMP + Math.max(0, leaf.day - 20_000) * 8 + (leaf.tries & 7) : g.home.night; };
/** Which turn of the happenings a leaf has: another one every day, for four times round. */
export const turnOf = (g: Game) => (g.run.leaf ? 4 + g.run.leaf.day % 48 : g.home.night);
/** Whether the door beside lamp `i` leads to the Late House. On a leaf's night everybody is out, and it is dark: nobody mends or sells anything, so that all are dressed alike. */
export const houseOpen = (g: Game, i: number) => g.run.leaf === null && g.level.lamps[i] !== undefined && g.level.lamps[i]!.lit;
