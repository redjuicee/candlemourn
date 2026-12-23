/**
 * What is in the bag, looked at as a heap: which of it is better than what she wears, and what may go at one press.
 *
 *   verdict(it, worn, cls)      1 better than what is worn there, -1 worse, 0 much the same or somebody else's
 *   goes(it, worn, cls, mark)   whether it lies below that mark. Never what is tied, cherished, or one of somebody's belongings
 */
import { EFFECT_SCORE } from './data/items.ts';
import type { Item } from './game.ts';
import { Rarity } from './ids.ts';
import { fits } from './keepsakes.ts';

/** What so many of somebody's things are worth together, in the points of a named effect. */
const TOGETHER = [0, 0, EFFECT_SCORE * 0.3, EFFECT_SCORE * 1.3, EFFECT_SCORE * 1.8] as const;
export function verdict(it: Item, worn: readonly (Item | null)[], cls: number): number {
  const w = worn[it.slot];
  if (!fits(it, cls)) return 0;
  // What somebody's things do together goes with the one that is taken off, and comes with the one that is missing.
  const theirs = (of: Item['of']) => { if (!of) return 0; const n = worn.reduce((k, o) => k + (o?.of === of ? 1 : 0), 0), was = of === w?.of; return TOGETHER[Math.min(4, was ? n : n + 1)]! - TOGETHER[Math.min(4, was ? n - 1 : n)]!; };
  const its = it.score + (w && w.of === it.of ? 0 : theirs(it.of)), hers = w ? w.score + (w.of === it.of ? 0 : theirs(w.of)) : 0;
  return !w || its > hers * 1.02 ? 1 : its < hers * 0.98 ? -1 : 0;
}

/** Plain things; those that she can wear and that are no better than what she has on; plain and kept ones, all of them. */
export const Mark = { Plain: 0, NoBetter: 1, Kept: 2 } as const;
export const MARKS = 3;
export function goes(it: Item, worn: readonly (Item | null)[], cls: number, mark: number): boolean {
  if (it.tied || it.lent || it.of || it.rarity > Rarity.Kept) return false;
  return mark === Mark.Plain ? it.rarity === Rarity.Plain : mark === Mark.NoBetter ? fits(it, cls) && verdict(it, worn, cls) <= 0 : mark === Mark.Kept;
}
