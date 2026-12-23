/**
 * Pennies and evenings make the house better (data/house.ts). Paid for tonight, a thing stands there from the next evening on: `delivered`
 * is called by save.ts when a night is over, so that what stands never changes while the page is open.
 *
 *   paid(c, i)      steps paid for;   pending(c, i)  whether the last of them is still being made;   built(c, i)  steps that stand
 *   stands(g, i)    the same for a game: what everything that gives something asks
 *   priceOf(c, i)   pennies for the next step, 0 when there is none, or when one is being made
 *   mend(g, i)      buys it. The interface asks through g.commands.mend(i, price) and g.commands.saveFor(i)
 *   savedFor(g)     what she has pinned to her purse, or -1
 *   roomOf(save)    everything world/furnish.ts wants to know
 *
 * Only numbers of the register, read by ready-made ids: nothing here allocates while a night is on, but for buying.
 */
import { Ev } from '../core/events.ts';
import { GROWS, MEND_AT, MEND_COUNT, MEND_COUNTS, MEND_IDS, Mend, PLATES } from './data/house.ts';
import type { Game } from './game.ts';
import type { OwnSave } from './save.ts';

type Counts = Record<string, number>;
const PAID = MEND_COUNTS, ON: readonly string[] = MEND_IDS.map((id) => `house.${id}.on`), NEW: readonly string[] = MEND_IDS.map((id) => `house.${id}.new`);
const PIN = 'house.pin', PLANTED = 'house.garden.from';

export const paid = (c: Readonly<Counts>, i: number) => Math.min(MEND_AT[i]!.prices.length, c[PAID[i]!] ?? 0);
export const pending = (c: Readonly<Counts>, i: number) => (c[ON[i]!] ?? 0) > 0 && paid(c, i) > 0;
export const built = (c: Readonly<Counts>, i: number) => paid(c, i) - (pending(c, i) ? 1 : 0);
export const stands = (g: Game, i: number) => built(g.home.register.counts, i);
export const priceOf = (c: Readonly<Counts>, i: number) => (pending(c, i) ? 0 : MEND_AT[i]!.prices[paid(c, i)] ?? 0);

/** What she saves for: a place in MEND_IDS, or -1. */
export function savedFor(g: Game): number { const { counts } = g.home.register, i = (counts[PIN] ?? 0) - 1; return i >= 0 && i < MEND_COUNT && priceOf(counts, i) > 0 ? i : -1; }
export function saveFor(g: Game, i: number): boolean {
  const { counts } = g.home.register;
  if (!Number.isInteger(i) || i < -1 || i >= MEND_COUNT || (i >= 0 && priceOf(counts, i) === 0)) return false;
  counts[PIN] = counts[PIN] === i + 1 ? 0 : i + 1; g.home.saveVersion++;
  return true;
}
/** Buys the next step of `i`. She has to be in the house, and `seen` is the price that was shown, or -1. */
export function mend(g: Game, i: number, seen = -1): boolean {
  if (!Number.isInteger(i) || i < 0 || i >= MEND_COUNT || !g.home.inside) return false;
  const { ps } = g, { counts } = g.home.register, price = priceOf(counts, i);
  if (price === 0 || ps.pennies < price || (seen >= 0 && seen !== price)) return false;
  ps.pennies -= price; counts[PAID[i]!] = paid(counts, i) + 1; counts[ON[i]!] = 1;
  if (counts[PIN] === i + 1) counts[PIN] = 0;
  g.events.emit(Ev.Mended, g.player, 0, i);
  g.home.saveVersion++; g.home.saveAtOnce++;
  return true;
}

/** The night is over, and whoever was asked has been busy: the register's numbers as they are on the evening after. The same ones when nothing was being made. */
export function delivered(c: Counts, nights: number): Counts {
  let out: Counts | null = null;
  for (let i = 0; i < MEND_COUNT; i++) {
    if (!pending(c, i)) continue;
    out ??= { ...c }; // alloc-ok: when a night is over
    out[ON[i]!] = 0; out[NEW[i]!] = 1;
    if (i === Mend.garden && paid(c, i) === 1) out[PLANTED] = nights;
  }
  return out ?? c;
}
/** She has come in: how many things nobody has seen yet. Each of them is told by Ev.Mended with b 1, and is not new after that. */
export function unwrap(g: Game): number {
  const { counts } = g.home.register;
  let n = 0;
  for (let i = 0; i < MEND_COUNT; i++) if (counts[NEW[i]!]) { counts[NEW[i]!] = 0; n++; g.events.emit(Ev.Mended, g.player, 1, i); }
  if (n > 0) g.home.saveVersion++;
  return n;
}

/** How the house stands on an evening. Pictures: a bit for each of the first four places, in the order of AreaId, one for everybody together, and one for the Round. */
export interface Room { readonly steps: readonly number[]; readonly plates: number; readonly pictures: number; readonly grown: number; /** A number of its own for each evening: where the cat is. */ readonly evening: number }
const platesFor = (deeds: number) => Math.min(PLATES.most, PLATES.first + Math.floor(deeds / PLATES.every));
/** Four places had a picture before there was a fifth: the one of everybody hangs once those four are done, and stays the fifth in the list. The Round's comes behind it. */
const HUNG_FIRST = 4;
export function picturesOf(candles: readonly number[]): number {
  let bits = 0, all = true;
  for (let a = 0; a < HUNG_FIRST; a++) if (candles[a]! > 0) bits |= 1 << a; else all = false;
  if (all) bits |= 1 << HUNG_FIRST;
  return candles[HUNG_FIRST]! > 0 ? bits | (1 << (HUNG_FIRST + 1)) : bits;
}
/** How many hang there now. */
export function hung(g: Game): number { if (stands(g, Mend.pictures) === 0) return 0; let n = 0; for (let b = picturesOf(g.home.candles); b > 0; b >>= 1) n += b & 1; return n; }
interface Evening { readonly night: number; readonly cls: number; readonly others: readonly (OwnSave | null)[]; readonly candles: readonly number[]; readonly register: { readonly counts: Counts; readonly deeds: readonly string[] } }
export function roomOf(s: Evening): Room {
  const { counts, deeds } = s.register;
  let nights = s.night; for (const o of s.others) if (o) nights += o.night;
  return { steps: MEND_IDS.map((_, i) => built(counts, i)), plates: platesFor(deeds.length), pictures: picturesOf(s.candles), grown: Math.max(0, Math.min(GROWS.heights - 1, Math.floor((nights - (counts[PLANTED] ?? nights)) / GROWS.nights))), evening: nights * 5 + s.cls * 3 };
}

/** For pictures and tests: what belongs in a save for the house to be `all`, `half`, or a list of things done, each with how many steps: `cat,table.2`. Everybody laid to rest and some deeds done, when it is all or half. */
export function asMended(which: string): { candles?: number[]; register: { counts: Counts; deeds: string[] } } {
  const counts: Counts = {}, whole = which === 'all', half = which === 'half';
  MEND_IDS.forEach((id, i) => { const n = MEND_AT[i]!.prices.length; if (whole) counts[PAID[i]!] = n; else if (half && i % 2 === 0) counts[PAID[i]!] = 1; });
  if (!whole && !half) for (const w of which.split(',')) { const [id, n] = w.split('.'), i = MEND_IDS.indexOf(id as (typeof MEND_IDS)[number]); if (i >= 0) counts[PAID[i]!] = Math.min(MEND_AT[i]!.prices.length, Number(n) || 1); }
  if (whole) counts[PLANTED] = 0;
  return { ...(whole ? { candles: [1, 1, 1, 1, 1] } : half ? { candles: [1, 1, 0, 0, 0] } : {}), register: { counts, deeds: DEEDS_DONE.slice(0, whole ? 90 : half ? 30 : 0) } };
}
const DEEDS_DONE: readonly string[] = Array.from({ length: 90 }, (_, i) => `seen.${i}`);
