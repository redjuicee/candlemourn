/** Which of the places there are tonight (docs/PLACES.md). */
import type { ConditionId } from './data/nights.ts';
import { AREA_COUNT, AreaId } from './ids.ts';

/** Places that are built. The board and the stair speak of no other. */
export const BUILT: readonly AreaId[] = [AreaId.Abbey, AreaId.Weir];
/** Whether one may go there: the abbey always, each other once the candle before it has been put out. */
export const areaOpen = (candles: readonly number[], area: number) => BUILT.includes(area as AreaId) && (area === 0 || candles[area - 1]! > 0);
/** Open, and nobody has put its candle out yet: the board always has something to say about it. The abbey is where it began. */
export const isNew = (candles: readonly number[], area: number) => area > 0 && areaOpen(candles, area) && !(candles[area]! > 0);
/** Where the next stair of a sitting leads: round the open places in turn. */
export function areaAfter(area: number, candles: readonly number[]): number {
  for (let i = 1; i <= AREA_COUNT; i++) { const a = (area + i) % AREA_COUNT; if (areaOpen(candles, a)) return a; }
  return AreaId.Abbey;
}
export const nextArea = (g: { readonly run: { readonly area: number }; readonly home: { readonly candles: readonly number[] } }) => areaAfter(g.run.area, g.home.candles);
/** Conditions that need somebody who only lives in one place: dogs and bell ringers are the abbey's. Every other works everywhere. */
const ONLY_IN: Partial<Record<ConditionId, AreaId>> = { dogs: AreaId.Abbey, outing: AreaId.Abbey };
export const happensIn = (id: ConditionId, area: number) => ONLY_IN[id] === undefined || ONLY_IN[id] === area;
