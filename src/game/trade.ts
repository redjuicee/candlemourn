/**
 * Years in the trade and the knacks (docs/NIGHTS.md, 5): what has been earned, what may be learned, learning it, and having Maud boil it out.
 *
 *   years(g)        { year, into, need }: the year she is in (1 on the first night, no end), and how far into it
 *   points(g)       { all, spent, free }: one for each year up to 40, one for every fifth after that, and those the register gives
 *   knacksOf(cls)   the fourteen of a class; the place in the list is the place in g.home.trade.knacks
 *   canLearn(g, i)  whether one more step of it can be had now; `opens(g, column)`: points still missing for a column
 *   learn(g, i), forgetAll(g), forgetPrice(g)   at once. The interface asks through g.commands.learn(i) and g.commands.forgetAll()
 *   knack(g, i)     steps she has in one: cheap, for the middle of a fight. i from Knack in data/trade.ts
 *
 * What they do is asked where it happens: player/state.ts for numbers of hers, the kits for their skills, keepsakes.ts for prices.
 */
import { SITTING } from './data/nights.ts';
import { CLASS_KNACK_IDS, COLUMN_FROM, FORGET, KNACK, Knack, knack, KNACK_COLUMN, KNACK_COUNT, KNACK_MOST, SHARED_KNACK_IDS, SHARED_KNACKS, TRADE_YEARS as Y, type KnackId } from './data/trade.ts';
import { GIVES, Mend } from './data/house.ts';
import { built } from './mending.ts';
import type { Game } from './game.ts';
import { CLASS_KEYS, NpcId } from './ids.ts';
import { refreshStats } from './player/state.ts';
import { KNACKS_TEXT } from './words/trade.ts';

export interface KnackOf { readonly id: KnackId; readonly most: number; readonly column: 0 | 1 | 2; readonly name: string; readonly line: (step: number) => string }

const PAGES: readonly (readonly KnackOf[])[] = CLASS_KEYS.map((_, c) => [...SHARED_KNACK_IDS, ...CLASS_KNACK_IDS[c]!].map((id, i) => ({ id, most: KNACK_MOST[i]!, column: KNACK_COLUMN[i]!, name: KNACKS_TEXT[id].name, line: KNACKS_TEXT[id].line })));
export const knacksOf = (cls: number) => PAGES[cls] ?? PAGES[0]!;
export { SHARED_KNACKS };

/** What has to have been earned when a year begins, by year; the first begins with nothing. */
const BEGINS: readonly number[] = Array.from({ length: Y.full + 1 }, (_, y) => { let n = 0; for (let k = 1; k < y; k++) n += needOf(k); return n; });
/** What the year `y` takes. */
function needOf(y: number) { return Math.round(Y.night * (1 + Y.slower * (Math.min(y, Y.full) - 1))); }
/** The year somebody is in who has earned this much. */
export function yearOf(earned: number): number {
  if (earned >= BEGINS[Y.full]!) return Y.full + Math.floor((earned - BEGINS[Y.full]!) / needOf(Y.full));
  let y = 1;
  while (y < Y.full && earned >= BEGINS[y + 1]!) y++;
  return y;
}
export interface Years { year: number; into: number; need: number }
export function years(g: Game): Years {
  const { earned } = g.home.trade, year = yearOf(earned), need = needOf(year);
  return { year, into: earned - (year <= Y.full ? BEGINS[year]! : BEGINS[Y.full]! + (year - Y.full) * need), need };
}

export const pointsFor = (earned: number, given: number) => { const y = yearOf(earned); return Math.min(y, Y.full) + Math.floor(Math.max(0, y - Y.full) / Y.after) + given; };
const spentOn = (knacks: ArrayLike<number>) => { let n = 0; for (let i = 0; i < KNACK_COUNT; i++) n += knacks[i] ?? 0; return n; };
const allOf = (g: Game) => pointsFor(g.home.trade.earned, g.home.register.counts['points'] ?? 0);
export interface Points { all: number; spent: number; free: number }
export function points(g: Game): Points {
  const all = allOf(g), spent = spentOn(g.home.trade.knacks);
  return { all, spent, free: Math.max(0, all - spent) }; // alloc-ok: a page, or when a point comes or goes
}

export { knack };
/** Points still to be spent before a column opens; 0 when it is open. */
export const opens = (g: Game, column: number) => Math.max(0, COLUMN_FROM[column]! - spentOn(g.home.trade.knacks));

export function canLearn(g: Game, i: number): boolean {
  if (!Number.isInteger(i) || i < 0 || i >= KNACK_COUNT) return false;
  const { knacks } = g.home.trade, spent = spentOn(knacks);
  return knacks[i]! < KNACK_MOST[i]! && spent < allOf(g) && spent >= COLUMN_FROM[KNACK_COLUMN[i]!]!;
}
/** One more step of knack `i`. What it gives she has at once. */
export function learn(g: Game, i: number): boolean {
  if (!canLearn(g, i)) return false;
  g.home.trade.knacks[i]!++;
  changed(g);
  return true;
}
/** Pennies for having all of it back; 0 when there is nothing to forget. */
export const forgetPrice = (g: Game) => FORGET * spentOn(g.home.trade.knacks);
/** Sister Maud boils it all out again. She has to be stood with. */
export function forgetAll(g: Game): boolean {
  const price = forgetPrice(g);
  if (price <= 0 || g.ps.pennies < price || g.home.talking !== NpcId.Maud) return false;
  g.ps.pennies -= price;
  g.home.trade.knacks.fill(0);
  changed(g);
  return true;
}
function changed(g: Game) {
  const { ps } = g, steps = ps.stepChargesMax, swallows = ps.chrismMax;
  refreshStats(g);
  ps.stepCharges += Math.max(0, ps.stepChargesMax - steps); ps.chrism = Math.min(ps.chrismMax, ps.chrism + Math.max(0, ps.chrismMax - swallows));
  ps.itemsVersion++; g.home.saveVersion++;
}

/** What a save says, held to what could have been learned: too many steps are cut off, and a page that nobody can have paid for is empty. */
export function honestKnacks(said: readonly number[], earned: number, given: number): number[] {
  const n = Array.from({ length: 16 }, (_, i) => Math.min(KNACK_MOST[i] ?? 0, Math.max(0, said[i] ?? 0))), spent = spentOn(n);
  // Sixteen places, as in HomeState. Columns: whatever stands in a later one needs its points in the ones before it.
  const before = (c: number) => { let k = 0; for (let i = 0; i < KNACK_COUNT; i++) if (KNACK_COLUMN[i]! < c) k += n[i]!; return k; };
  const fair = spent <= pointsFor(earned, given) && [1, 2].every((c) => !n.some((v, i) => v > 0 && KNACK_COLUMN[i] === c) || before(c) >= COLUMN_FROM[c]!);
  return fair ? n : n.map(() => 0);
}

/** How many stubs of candle a sitting begins with for whoever has these knacks: One in the Pocket gives another, and so does a longer table at the Late House. */
export const stubsWith = (knacks: ArrayLike<number>, counts: Readonly<Record<string, number>>) => SITTING.stubs + KNACK.pocket.stubs * (knacks[Knack.pocket] ?? 0) + (built(counts, Mend.table) > 0 ? GIVES.table.stubs : 0);
/** How many places for stubs the interface draws: all there were, and never fewer than still burn. */
export const stubPlaces = (g: Game) => Math.max(stubsWith(g.home.trade.knacks, g.home.register.counts), g.run.stubs);
