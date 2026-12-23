/** Which of the places there are tonight (docs/PLACES.md). */
import type { ConditionId } from './data/nights.ts';
import { JOB_AFTER, JOB_AFTER_ANY } from './data/jobs.ts';
import { AREA_COUNT, AreaId } from './ids.ts';

/** Places that are built. The board and the stair speak of no other. */
export const BUILT: readonly AreaId[] = [AreaId.Abbey, AreaId.Weir, AreaId.Field, AreaId.School, AreaId.Snow];
/** Whether one may go there: the abbey always, each other once the candle before it has been put out. */
export const areaOpen = (candles: readonly number[], area: number) => BUILT.includes(area as AreaId) && (area === 0 || candles[area - 1]! > 0);
/** Whether anybody asks her for a small job yet: once the light it hangs on is out. Round 2 and 3 follow the one before (counts by JOB_COUNTS). */
export function jobOpen(candles: readonly number[], job: number): boolean {
  if (job <= 0) return false;
  const after = JOB_AFTER[job]!; if (after >= 0) return candles[after]! > 0;
  let n = 0; for (let i = 0; i < candles.length; i++) n += candles[i]!;
  return n >= JOB_AFTER_ANY[job]!;
}
/** Open, and nobody has put its candle out yet: the board always has something to say about it. The abbey is where it began. */
export const isNew = (candles: readonly number[], area: number) => area > 0 && areaOpen(candles, area) && !(candles[area]! > 0);
/** The three candles, which are the three that somebody asked Osmer for. The lamp of the Ferry School is not one of them. */
export const allThree = (candles: readonly number[]) => candles[AreaId.Abbey]! > 0 && candles[AreaId.Weir]! > 0 && candles[AreaId.Field]! > 0;
/** Where the next stair of a sitting leads: round the open places in turn. */
export function areaAfter(area: number, candles: readonly number[]): number {
  for (let i = 1; i <= AREA_COUNT; i++) { const a = (area + i) % AREA_COUNT; if (areaOpen(candles, a)) return a; }
  return AreaId.Abbey;
}
export const nextArea = (g: { readonly run: { readonly area: number }; readonly home: { readonly candles: readonly number[] } }) => areaAfter(g.run.area, g.home.candles);
/** Conditions that would change nothing somewhere. None needs anybody who only lives in one place: the dogs went everywhere, and every place has a big one of its own to go on an outing (`bigOne` in foes.ts). But at the Ferry School it is four in the afternoon, and there is a fog there already. */
const NOT_IN: Partial<Record<ConditionId, readonly AreaId[]>> = { fog: [AreaId.School], noMoon: [AreaId.School] };
export const happensIn = (id: ConditionId, area: number) => !NOT_IN[id]?.includes(area as AreaId);
