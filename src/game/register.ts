/** The register and the years in the trade (docs/NIGHTS.md, 5 and 6): what is counted. The pages, the deeds and the knacks are somebody else's. */
import { Ev } from '../core/events.ts';
import { NOTICES } from './data/nights.ts';
import { pays } from './foes.ts';
import type { Game } from './game.ts';
import { AREA_KEYS, MODEL_FILES } from './ids.ts';
import { yearOf } from './trade.ts';

/** Ready-made ids, so that counting in the middle of a fight builds no text. By ModelId, by AreaId. */
export const KILL_IDS: readonly string[] = MODEL_FILES.map((f) => `kill.${f}`);
export const CANDLE_IDS: readonly string[] = AREA_KEYS.map((a) => `candles.${a}`);

/** Adds `n` to a number of the register. Anybody may; use an id that is there already, not one put together in the loop. */
export function count(g: Game, id: string, n = 1) { const c = g.home.register.counts; c[id] = (c[id] ?? 0) + n; }

/** Years in the trade for the one who is out, as many times as tonight's notice says. */
export function earn(g: Game, n: number) {
  const { trade } = g.home, was = yearOf(trade.earned);
  trade.earned += n * (pays(g, 'years') ? NOTICES.years : 1);
  const year = yearOf(trade.earned);
  if (year > was) { g.events.emit(Ev.Year, g.player, -1, year); g.home.saveVersion++; }
}
