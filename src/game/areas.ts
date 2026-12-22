/** Which of the places there are tonight (docs/PLACES.md). */
import type { Game } from './game.ts';
import { AREA_COUNT, AreaId } from './ids.ts';

/** Places that are built. The board and the stair speak of no other. */
export const BUILT: readonly AreaId[] = [AreaId.Abbey];
/** Whether one may go there: the abbey always, each other once the candle before it has been put out. */
export const areaOpen = (candles: readonly number[], area: number) => BUILT.includes(area as AreaId) && (area === 0 || candles[area - 1]! > 0);
/** Where the next stair of a sitting leads: round the open places in turn. */
export function nextArea(g: Game): number {
  for (let i = 1; i <= AREA_COUNT; i++) { const a = (g.run.area + i) % AREA_COUNT; if (areaOpen(g.home.candles, a)) return a; }
  return AreaId.Abbey;
}
