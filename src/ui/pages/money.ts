/** Prices and coats, as docs/HOME.md has them. Stands in until src/game/data/home.ts arrives. */
import type { Item } from '../../game/game.ts';
import { SLOT_AFFIXES } from '../../game/data/items.ts';
export const MAX_STEPS = 5;
export const sellPrice = (it: Item) => Math.max(1, Math.round(it.score * 0.5));
export const buyPrice = (it: Item) => Math.round(it.score * 5);
const COATS = [90, 144, 230, 369, 590];
export const coatPrice = (it: Item) => COATS[it.steps] ?? 0;
export const changePrice = (it: Item) => 120 + 60 * it.changed;
export const coated = (first: number, steps: number) => Math.round(first * (1 + 0.08 * steps));
export const couldBecome = (it: Item, line: number): string[] => (SLOT_AFFIXES[it.slot] ?? []).filter((s) => !it.affixes.some((a, i) => a.stat === s && i !== line) && it.affixes[line]?.stat !== s);
