/**
 * Another way of doing it: every skill from the right button to R has two ways, and she does it one way or the other for as long as she likes.
 *
 *   wayMade(cls, at)      whether the class has a second way there at all (Kit.ways)
 *   wayOpen(g, at)        whether it is hers: she has used the skill often enough among the dead
 *   wayNeeds(g, at)       how many more uses it wants, 0 when it is open
 *   mayChoose(g)          at home, or at the first stair before a lamp is lit; never with one of the dead near by, and not on a small job
 *   chooseWay(g, at, w)   takes it up (1) or goes back to the first (0). The interface asks through g.commands.chooseWay(at, w)
 *   giveWays(g, cls)      opens all of a class's, for tests and the test player
 *
 * Which way it is now stands in g.ps.way[at]. A kit asks `way[Bar.Q]` (player/way.ts), and has the costs of the second way in `Kit.ways`.
 */
import { Ev } from '../core/events.ts';
import { Transform } from './components.ts';
import { hasTwo, WAY_BITS, WAY_NEEDS, WAY_OPEN, WAY_USES, WAYS } from './data/ways.ts';
import type { Game } from './game.ts';
import { roleOf, SkillId } from './ids.ts';
import { kitFor } from './player/kits/index.ts';
import { endAction, nearestFoe } from './player/skills.ts';
import { P, refreshStats } from './player/state.ts';

export const wayMade = (cls: number, at: number) => hasTwo(at) && !!kitFor(cls).ways?.[at];
export const wayNeeds = (g: Game, at: number) => Math.max(0, WAY_NEEDS[g.ps.cls]![at]! - (g.home.register.counts[WAY_USES[g.ps.cls]![at]!] ?? 0));
export const wayOpen = (g: Game, at: number) => wayMade(g.ps.cls, at) && wayNeeds(g, at) === 0;

export function mayChoose(g: Game): boolean {
  const { ps, home, level } = g;
  if (ps.dead || home.passing > 0) return false;
  if (home.inside) return true;
  if (level.job || level.lampsLit > 0 || roleOf(level.place) !== 'start') return false;
  return g.player < 0 || nearestFoe(g, Transform.x[g.player]!, Transform.z[g.player]!, WAYS.near) < 0;
}

export function chooseWay(g: Game, at: number, w: number): boolean {
  if (!Number.isInteger(at) || !wayOpen(g, at) || !mayChoose(g)) return false;
  const bit = 1 << at, on = w === 1, was = (g.home.ways & bit) !== 0;
  if (on === was) return false;
  // Whatever of the old way still stands about is put away first, while the kit knows it for its own.
  if (P.act !== SkillId.None) endAction(g);
  kitFor(g.ps.cls).reset?.(g);
  g.home.ways = on ? g.home.ways | bit : g.home.ways & ~bit;
  refreshStats(g);
  g.home.saveVersion++;
  g.events.emit(Ev.Way, g.player, at, 1, 0, 0, 0, on ? 1 : 0);
  return true;
}

export function giveWays(g: Game, cls = g.ps.cls) {
  const { counts } = g.home.register;
  for (let at = 0; at < 8; at++) if (wayMade(cls, at)) { counts[WAY_USES[cls]![at]!] = WAY_NEEDS[cls]![at]!; counts[WAY_OPEN[cls]![at]!] = 1; }
}
/** The bits of HomeState.ways for a list like `right,q,e`, or `all`. */
export function waysNamed(list: string): number {
  let bits = 0;
  for (const s of list.toLowerCase().split(',')) { if (s === 'all') return WAY_BITS; const at = ['', 'right', 'q', 'w', 'e', 'r'].indexOf(s.trim()); if (at > 0) bits |= 1 << at; } // alloc-ok: at the start
  return bits;
}
/** For tests and the test player: these the other way from now on, whether they had opened or not. */
export function takeWayBits(g: Game, bits: number) { giveWays(g); g.home.ways = bits; refreshStats(g); }
export const takeWays = (g: Game, ...places: number[]) => takeWayBits(g, places.reduce((n, at) => n | (1 << at), 0));
