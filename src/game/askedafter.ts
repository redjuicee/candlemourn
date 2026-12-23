/** Whom somebody at home has asked for (data/asked.ts): who is on the slip, who is there tonight, and how often each was found. Everything is kept among the numbers of the register, and nothing is written there before there is somebody. */
import { Rng } from '../core/math.ts';
import { areaOpen } from './areas.ts';
import { ASKED, ASKED_WHEN as W, EACH } from './data/asked.ts';
import type { Game } from './game.ts';
import { AREA_COUNT, CLASS_KEYS } from './ids.ts';

/** How often each was found, by place in ASKED. */
export const FOUND_IDS: readonly string[] = ASKED.map((a) => `asked.${a.id}`);
/** By class, for each has a night and a board of their own: the slip that hangs there now (who, plus 1), who they went out to look for tonight, and the last night somebody was found in. */
const own = (what: string): readonly string[] => CLASS_KEYS.map((c) => `asked.${what}.${c}`);
export const SLIP = own('slip'), OUT = own('out'), PAID = own('paid'), HOW_MANY = 'asked.found';
export const placeOf = (who: number) => Math.floor(who / EACH);
type Counts = Readonly<Record<string, number>>;
export const timesFound = (c: Counts, who: number) => c[FOUND_IDS[who]!] ?? 0;
const outSoFar = (candles: readonly number[]) => { let n = 0; for (let i = 0; i < candles.length; i++) n += candles[i]!; return n; };

/** For tests and the address of the page (?asked=3): this one is there, whatever was asked. -1: nobody in particular. */
export const forced = { who: -1 };

/** Who is on the slip beside tonight's notices, or -1. Somebody who has not been found yet, as long as there is one there. */
export function slipFor(g: Game, seed: number): number {
  const { candles, register } = g.home;
  if (outSoFar(candles) < W.candles) return -1;
  const rng = new Rng((seed ^ Math.imul(g.home.night, 0x6b43a9b5) ^ 0xa5ced) >>> 0), able: number[] = [], fresh: number[] = []; // alloc-ok: once an evening, with the board
  for (let who = 0; who < Math.min(ASKED.length, AREA_COUNT * EACH); who++) if (areaOpen(candles, placeOf(who))) { able.push(who); if (timesFound(register.counts, who) === 0) fresh.push(who); }
  const of = fresh.length ? fresh : able;
  return of.length ? of[rng.int(0, of.length)]! : -1;
}
/** Who hangs on the board now, or -1. */
export function onSlip(g: Game): number { const who = (g.home.register.counts[SLIP[g.ps.cls]!] ?? 0) - 1; return who >= 0 && who < ASKED.length && areaOpen(g.home.candles, placeOf(who)) ? who : -1; }
/** She goes out into `area`: whoever was on her slip is there, if it is there. Another night, so nobody was found in it yet, also when the last one did not count and this one has its number. Leaves the numbers alone when there was no slip. */
export function goOut(counts: Record<string, number>, area: number, cls: number): Record<string, number> {
  const slip = SLIP[cls]!, out = OUT[cls]!, paid = PAID[cls]!, who = (counts[slip] ?? 0) - 1;
  if (who < 0 && !counts[out] && !counts[paid]) return counts;
  const next = { ...counts }; // alloc-ok: between two nights
  delete next[slip]; delete next[out]; delete next[paid];
  if (who >= 0 && placeOf(who) === area) next[out] = who + 1;
  return next;
}
export const foundTonight = (g: Game) => g.home.register.counts[PAID[g.ps.cls]!] === g.home.night;
/** Who is in one of the halls tonight, or -1. The same for the same night. Nobody on a small job, on the almanack's night, or further down in a sitting. */
export function whoTonight(g: Game): number {
  const { run, home } = g, { counts } = home.register;
  if (forced.who >= 0) return placeOf(forced.who) === run.area ? forced.who : -1;
  if (run.job || run.leaf || run.depth > 0 || foundTonight(g)) return -1;
  const asked = (counts[OUT[g.ps.cls]!] ?? 0) - 1;
  if (asked >= 0 && asked < ASKED.length && placeOf(asked) === run.area) return asked;
  if (outSoFar(home.candles) < W.candles) return -1;
  const rng = new Rng((g.dungeon.seed ^ Math.imul(home.night, 0x1f83d9ab) ^ 0x57a11) >>> 0);
  return rng.chance(W.unasked) ? run.area * EACH + rng.int(0, EACH) : -1;
}
