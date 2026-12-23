/**
 * Who looks in at the Late House tonight (words/visitors.ts), if anybody: one night in every three from the second on, which one being
 * worked out from the night and the class, so that opening the page again changes nothing. The three take turns, and each comes six times.
 *
 * Kept among the numbers of the register: `visits`, how many there have been for everybody together, and for each class `visit.on.<class>`,
 * the night of the last one and which it was, so that whoever stood there before the page was closed still stands there after.
 */
import { Ev } from '../core/events.ts';
import { Transform } from './components.ts';
import { PENNIES } from './data/home.ts';
import { GIVES, Mend } from './data/house.ts';
import type { Game } from './game.ts';
import { stands } from './mending.ts';
import { count } from './register.ts';
import { CLASS_KEYS } from './ids.ts';
import { VISITORS } from './words/visitors.ts';

export const VISITS = { /** One night in so many, and the first that can have one. */ round: 3, from: 2, /** All there will ever be. */ most: VISITORS.length * VISITORS[0]!.visits.length } as const;
const ON: readonly string[] = CLASS_KEYS.map((c) => `visit.on.${c}`), MANY = 'visits', K = 100;

/** Whether somebody looks in on this night of this class: one in every `round`, and there are more of them when there is a bed to be had. */
export function looksIn(cls: number, night: number, round: number = VISITS.round): boolean {
  if (night < VISITS.from) return false;
  const i = night - VISITS.from, r = Math.floor(i / round);
  let h = Math.imul(r + 1, 0x9e3779b1) ^ Math.imul(cls + 1, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 13;
  return (h >>> 0) % round === i % round;
}
/** Tonight's visit, 0 for the first there ever was, or -1. */
export function visitOf(g: Game): number {
  const { counts } = g.home.register, on = counts[ON[g.ps.cls]!] ?? 0;
  if (Math.floor(on / K) === g.home.night) return on % K < VISITS.most ? on % K : -1;
  const n = counts[MANY] ?? 0;
  return n < VISITS.most && looksIn(g.ps.cls, g.home.night, stands(g, Mend.bed) > 0 ? GIVES.bed.round : VISITS.round) ? n : -1;
}
/** She has come near, and something has been said: that was visit `n`. Once a night. */
export function visited(g: Game, n: number) {
  const { counts } = g.home.register, id = ON[g.ps.cls]!, on = g.home.night * K + n;
  if (n < 0 || counts[id] === on) return;
  counts[id] = on; counts[MANY] = Math.max(counts[MANY] ?? 0, n + 1); g.home.saveVersion++;
  // Whoever has slept in a bed made up for them leaves something under the pillow.
  if (stands(g, Mend.bed) > 1) { const { ps, player: p } = g, got = Math.min(GIVES.bed.pillow, PENNIES.most - ps.pennies); ps.pennies += got; count(g, 'pennies', got); g.events.emit(Ev.Pennies, p, -1, 0, p < 0 ? 0 : Transform.x[p]!, 0, p < 0 ? 0 : Transform.z[p]!, got); }
}
export const whoVisits = (n: number) => VISITORS[n % VISITORS.length]!;
export const linesOf = (n: number) => whoVisits(n).visits[Math.floor(n / VISITORS.length)]!;
