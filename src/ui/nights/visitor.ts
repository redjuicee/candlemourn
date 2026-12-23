/** Whoever looks in at the Late House (game/systems/visitor.ts): what they are called and what they say, over their heads. Nothing to press. */
import type { Game } from '../../game/game.ts';
import { goOn, visitor as V } from '../../game/systems/visitor.ts';
import { linesOf, whoVisits } from '../../game/visitors.ts';
import { Flag, h, Mover, Txt } from '../dom.ts';
import type { Projector } from '../world.ts';

export class Visitor {
  private readonly on: Flag; private readonly spot: Mover; private readonly name: Txt; private readonly line: Txt;
  constructor(root: HTMLElement) {
    const n = h('b'), w = h('span'), el = h('div', 'sign', h('div', '', n, w)); root.append(el);
    this.on = new Flag(el, 'on'); this.spot = new Mover(el); this.name = new Txt(n); this.line = new Txt(w);
  }
  frame(g: Game, p: Projector, dt: number, covered: boolean) {
    const show = V.speaks && V.n >= 0 && g.home.inside && !covered; this.on.set(show); if (!show) return;
    goOn(dt);
    this.name.set(whoVisits(V.n).name); this.line.set(linesOf(V.n)[V.line]!);
    p.at(V.x, 1.95, V.z); this.spot.to(p.x, p.y);
  }
  clear() { this.on.set(false); }
}
