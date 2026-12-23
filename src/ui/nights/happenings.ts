/** Happenings (docs/NIGHTS.md, 9) in words: what stands there over it as she comes near, and one line when it begins and when it is done. Nothing to press. */
import { Transform } from '../../game/components.ts';
import { HAPPEN_IDS, Happen, Is, Now } from '../../game/data/happenings.ts';
import type { Game } from '../../game/game.ts';
import { things as T } from '../../game/systems/happenings.ts';
import { COUNTED, EEL, FOUND, HAPPENINGS, HOP, REMEMBER, RIDDLES, THERE, type Said } from '../../game/words/happenings.ts';
import { Flag, h, Mover, Txt } from '../dom.ts';
import type { Projector } from '../world.ts';
import type { Notices } from '../words.ts';

const NEAR = 6;
const here = (s: Said, area: number) => (typeof s === 'string' ? s : s[area]!);
/** How high over it the words stand, by Happen. */
const TALL: readonly number[] = [1.75, 1.7, 2.5, 2.7, 1.1, 1.35, 1.7, 1.5, 0.7, 1.15, 0.95, 1.75, 0.85];

export class Aside {
  private readonly on: Flag; private readonly lit: Flag; private readonly spot: Mover; private readonly name: Txt; private readonly line: Txt;
  constructor(root: HTMLElement) {
    const n = h('b'), w = h('span'), el = h('div', 'sign aside', h('div', '', n, w)); root.append(el);
    this.on = new Flag(el, 'on'); this.lit = new Flag(el, 'lit'); this.spot = new Mover(el); this.name = new Txt(n); this.line = new Txt(w);
  }
  frame(g: Game, p: Projector, covered: boolean) {
    const e = g.player; let best = -1, least = NEAR * NEAR;
    if (e >= 0 && !covered && !g.home.inside && g.home.passing === 0 && !g.ps.dead) {
      const x = Transform.x[e]!, z = Transform.z[e]!;
      for (let i = 0; i < T.count; i++) {
        const is = T.is[i]!, of = T.of[i]!;
        // What she carries, and what is over, has nothing to say. Of the two candles the one that is out speaks.
        if ((is !== Is.Waits && is !== Is.Busy) || (is === Is.Busy && ((of === Happen.boot && T.part[i] === 1) || of === Happen.breath || of === Happen.draught || ((of === Happen.eel || of === Happen.hopscotch) && T.part[i] === 0)))) continue;
        // Whoever hides does not say so.
        if (of === Happen.hiding && T.part[i]! > 0) continue;
        const dx = T.x[i]! - x, dz = T.z[i]! - z, d = dx * dx + dz * dz; if (d < least) { least = d; best = i; }
      }
    }
    this.on.set(best >= 0); if (best < 0) return;
    const of = T.of[best]!, area = g.run.area, t = HAPPENINGS[HAPPEN_IDS[of]!];
    if (of === Happen.stones && T.asked) { this.name.set(T.asked.names[T.part[best]!]!); this.line.set(RIDDLES[T.asked.riddle]!.asks); }
    else if (T.part[best] === 1 && of === Happen.boot) { const l = THERE.boot[area]!; this.name.set(l[0]); this.line.set(l[1]); }
    else if (T.part[best] === 1 && of === Happen.dog) { this.name.set(THERE.dog[0]); this.line.set(THERE.dog[1]); }
    else if (T.part[best] === 1 && of === Happen.eel) { this.name.set(EEL.there[0]); this.line.set(EEL.there[1]); }
    else if (T.part[best] === 1 && of === Happen.hopscotch) { const k = Math.round(T.held[best]! * HOP.squares.length); this.name.set(HOP.squares[k] ?? ''); this.line.set(k === HOP.squares.length - 1 ? HOP.tenth : ''); }
    else { this.name.set(here(t.name, area)); this.line.set(here(T.is[best] === Is.Busy ? t.busy : t.line, area)); }
    this.lit.set(T.held[best]! > 0 && T.is[best] === Is.Waits);
    p.at(T.x[best]!, T.y[best]! + TALL[of]!, T.z[best]!); this.spot.to(p.x, p.y);
  }
  clear() { this.on.set(false); }
}

/** One event of theirs, said over the picture. */
export function tell(g: Game, n: Notices, i: number) {
  const ev = g.events, of = ev.c[i]!, what = ev.b[i]!, area = g.run.area, t = HAPPENINGS[HAPPEN_IDS[of]!]; if (!t) return;
  let s = '';
  if (what === Now.Begins) s = here(t.begins, area); else if (what === Now.Done) s = here(t.done, area); else if (what === Now.Over) s = here(t.over, area);
  else if (of === Happen.change && ev.v[i]! < 3) s = COUNTED[ev.v[i]! - 1]!;
  else if (of === Happen.hopscotch) s = ev.v[i] === 0 ? HOP.slip : '';
  else if (of === Happen.hiding) s = FOUND[ev.v[i]! - 1]!;
  else if (of === Happen.eel) s = EEL.knocked[ev.v[i]! - 1]!;
  else if (of === Happen.situp) s = REMEMBER[g.home.night % REMEMBER.length]![ev.v[i]! - 1]!;
  else if (of === Happen.boot) s = THERE.boot[area]![0];
  if (s) n.say(of === Happen.letter ? here(t.name, area) : '', s, 'aside');
}
