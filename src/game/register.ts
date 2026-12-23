/** The register and the years in the trade (docs/NIGHTS.md, 5 and 6): what is counted. The deeds are data/deeds.ts and systems/deeds.ts, the knacks trade.ts. */
import { Ev } from '../core/events.ts';
import { C, FOUND_COUNTS, KIND_NEEDS } from './data/deeds.ts';
import { NOTICES } from './data/nights.ts';
import { lessons, pays } from './foes.ts';
import type { Game } from './game.ts';
import { AREA_KEYS, MODEL_FILES } from './ids.ts';
import { FINISHED } from './text.ts';
import { yearOf } from './trade.ts';

/** Ready-made ids, so that counting in the middle of a fight builds no text. By ModelId, by AreaId. */
export const KILL_IDS: readonly string[] = MODEL_FILES.map((f) => `kill.${f}`);
export const CANDLE_IDS: readonly string[] = AREA_KEYS.map((a) => `candles.${a}`);

/** Everybody who was ever finished by name, by index into FINISHED: read out at the last supper (supper.ts). */
export const NAMED_IDS: readonly string[] = FINISHED.map((f) => `named.${f.name}`);

/** Adds `n` to a number of the register. Anybody may; use an id that is there already, not one put together in the loop. */
export function count(g: Game, id: string, n = 1) { const c = g.home.register.counts; c[id] = (c[id] ?? 0) + n; }
/** The same for a number that only remembers the most there has ever been. */
export function best(g: Game, id: string, n: number) { const c = g.home.register.counts; if (n > (c[id] ?? 0)) c[id] = n; }
/** Something cherished was found: `base` is its Item.base. */
export function foundCherished(g: Game, base: string, beloved = false) { if (beloved) count(g, C.beloved); count(g, 'found.cherished'); const id = FOUND_COUNTS[base]; if (id) count(g, id); }
/** Whether anybody would leave this kindness (index into KINDNESS_IDS) yet: a few of them wait for a deed. */
export const kindOpen = (g: Game, k: number) => { const need = KIND_NEEDS[k]; return !need || g.home.register.deeds.includes(need); };

/** Years in the trade for the one who is out, as many times as tonight's notice says. */
export function earn(g: Game, n: number) {
  const { trade } = g.home, was = yearOf(trade.earned);
  trade.earned += n * lessons(g) * (pays(g, 'years') ? NOTICES.years : 1);
  const year = yearOf(trade.earned);
  if (year > was) { g.events.emit(Ev.Year, g.player, -1, year); g.home.saveVersion++; }
}
