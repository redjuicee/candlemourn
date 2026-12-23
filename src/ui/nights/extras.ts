/** Over the one thing there is to do in a room that is only there on some nights: what it is, and whether it has been done. A click on it does it, or F close by (systems/extras.ts). */
import { cap } from '../caps.ts';
import { Transform } from '../../game/components.ts';
import { Extra, EXTRA } from '../../game/data/extras.ts';
import type { Game } from '../../game/game.ts';
import { extraAt, extras, toDo } from '../../game/systems/extras.ts';
import { EXTRA_UI } from '../../game/words/extras.ts';
import { Flag, h, Mover, screen, Txt } from '../dom.ts';
import type { Projector } from '../world.ts';

const NEAR = 5, TALL = 2.3;
export class ExtraSign {
  private readonly on: Flag; private readonly lit: Flag; private readonly cap: Flag; private readonly spot: Mover; private readonly name: Txt; private readonly line: Txt;
  constructor(root: HTMLElement) {
    const name = h('b'), line = h('span'), el = h('div', 'sign rope', h('div', '', name, cap('take'), line)); root.append(el);
    this.on = new Flag(el, 'on'); this.lit = new Flag(el, 'lit'); this.cap = new Flag(el, 'cap'); this.spot = new Mover(el); this.name = new Txt(name); this.line = new Txt(line);
  }
  frame(g: Game, p: Projector, covered: boolean) {
    if (extras.count === 0) { this.on.set(false); return; }
    const i = covered || g.home.inside || g.home.passing > 0 || g.ps.dead || g.player < 0 ? -1 : extraAt(g, NEAR);
    this.on.set(i >= 0); if (i < 0) return;
    const kind = extras.kind[i]!, w = EXTRA_UI[kind]!, can = toDo(i), x = extras.ax[i]!, z = extras.az[i]!, dx = Transform.x[g.player]! - x, dz = Transform.z[g.player]! - z;
    this.name.set(w.name); this.line.set(extras.at[i]! >= 0 ? w.done : w.ready);
    this.lit.set(can && extras.on === i); this.cap.set(can && dx * dx + dz * dz < EXTRA.reach * EXTRA.reach);
    // Over the thing itself, which stands a little further back; and never over whoever is standing there.
    const back = kind === Extra.Maps ? 3.2 : 0.8;
    p.at(Transform.x[g.player]!, 2.3, Transform.z[g.player]!); const hx = p.x, head = p.y - 8 * screen.unit; p.at(x - extras.ux[i]! * back, TALL, z - extras.uz[i]! * back);
    this.spot.to(p.x, Math.abs(p.x - hx) < 190 * screen.unit && p.y > head && p.y < head + 150 * screen.unit ? head : p.y);
  }
  /** F: does it when she stands by it. True when there was something to do. */
  act(g: Game): boolean { const i = this.on.value ? extraAt(g) : -1; if (i < 0 || !toDo(i)) return false; g.commands.doExtra(); return true; }
  clear() { this.on.set(false); }
}
