/** Walked home: the leaf of the register with the twelve faces of the Long Way Home, in the order they are met in words/longway.ts. Made when the leaf is turned to. */
import '../nights/longway.css';
import type { Game } from '../../game/game.ts';
import { ROAD_COUNTS, WALKED } from '../../game/jobs/longway.ts';
import { LONGWAY_UI as W, nth, WALKERS } from '../../game/words/longway.ts';
import { h, svg } from '../dom.ts';
import { kinClass, NO_FACE, walkerFace } from '../nights/longmarks.ts';

type Counts = Readonly<Record<string, number>>;
/** How often each has got home, and whether they have ever walked with her. */
export const homeTimes = (c: Counts, who: number) => c[WALKED[who]!] ?? 0;
export const homeSoFar = (g: Game) => WALKERS.reduce((n, _w, i) => n + (homeTimes(g.home.register.counts, i) > 0 ? 1 : 0), 0);
/** The leaf is there once she has been on that road at all. */
export const metAny = (g: Game) => (g.home.register.counts['job.home.done'] ?? 0) > 0 || homeSoFar(g) > 0 || (g.home.register.counts[ROAD_COUNTS.met] ?? 0) > 0;

export function walkedLeaf(g: Game): HTMLElement[] {
  const c = g.home.register.counts, all = homeSoFar(g), far = c[ROAD_COUNTS.furthest] ?? 0, met = c[ROAD_COUNTS.met] ?? 0;
  const one = (who: number) => {
    const t = WALKERS[who]!, n = homeTimes(c, who), known = n > 0 || (met & (1 << who)) !== 0;
    return h('div', `w ${kinClass(who)}${n > 0 ? ' home' : known ? '' : ' later'}`, h('span', 'round', svg(known ? walkerFace(who) : NO_FACE)), h('div', '', h('b', '', known ? t.name : W.unknown), h('span', 'line', known ? t.line : W.unknownLine), ...(known ? [h('span', 'gives3', t.gift), h('em', '', n > 1 ? W.times.replace('#', String(n)) : n === 1 ? W.once : W.met)] : [])));
  };
  return [h('p', 'sum2', all === WALKERS.length ? W.whole : `${W.home}: ${W.homeOf.replace('#', String(all)).replace('%', String(WALKERS.length))}.${far > 1 ? ` ${W.furthest.replace('#', W.further.replace('#', nth(far)))}.` : ''}`), h('div', 'twelve', ...WALKERS.map((_t, i) => one(i)))];
}
