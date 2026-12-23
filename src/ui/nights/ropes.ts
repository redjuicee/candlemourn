/** Over the bell rope of a hall of the Ferry School: what it is, and whether it would do anything now. A click on it does it, or F close by (systems/ropes.ts). */
import { cap } from '../caps.ts';
import { Transform } from '../../game/components.ts';
import { ROPE } from '../../game/data/schooldead.ts';
import type { Game } from '../../game/game.ts';
import { ready, ropeAt, ropes } from '../../game/systems/ropes.ts';
import { ROPE_UI } from '../../game/words/ropes.ts';
import { Flag, h, Mover, screen, Txt } from '../dom.ts';
import type { Projector } from '../world.ts';

const NEAR = 6.5, TALL = 2.75;
export class RopeSign {
  private readonly on: Flag; private readonly lit: Flag; private readonly cap: Flag; private readonly spot: Mover; private readonly line: Txt;
  /** One stands near that would do something: for the hint. */
  offers = false;
  constructor(root: HTMLElement) {
    const line = h('span'), el = h('div', 'sign rope', h('div', '', h('b', '', ROPE_UI.name), cap('take'), line)); root.append(el);
    this.on = new Flag(el, 'on'); this.lit = new Flag(el, 'lit'); this.cap = new Flag(el, 'cap'); this.spot = new Mover(el); this.line = new Txt(line);
  }
  frame(g: Game, p: Projector, covered: boolean) {
    this.offers = false;
    if (ropes.count === 0) { this.on.set(false); return; }
    const i = covered || g.home.inside || g.home.passing > 0 || g.ps.dead || g.player < 0 ? -1 : ropeAt(g, NEAR);
    this.on.set(i >= 0); if (i < 0) return;
    const can = ready(g, i), x = ropes.x[i]!, z = ropes.z[i]!, dx = Transform.x[g.player]! - x, dz = Transform.z[g.player]! - z;
    this.offers = can;
    this.line.set(can ? ROPE_UI.ready : g.level.lamps[i]?.lit ? ROPE_UI.done : ROPE_UI.waits);
    this.lit.set(can && (ropes.on === i || (g.input.aimX - x) ** 2 + (g.input.aimZ - z) ** 2 < ROPE.meant * ROPE.meant));
    this.cap.set(can && dx * dx + dz * dz < ROPE.reach * ROPE.reach);
    // Never over whoever is standing there with her back to it.
    p.at(Transform.x[g.player]!, 2.3, Transform.z[g.player]!); const hx = p.x, head = p.y - 8 * screen.unit; p.at(x, TALL, z);
    this.spot.to(p.x, Math.abs(p.x - hx) < 190 * screen.unit && p.y > head && p.y < head + 150 * screen.unit ? head : p.y);
  }
  /** F: pulls it when she stands by it. True when there was one to pull. */
  pull(g: Game): boolean { const i = this.on.value ? ropeAt(g) : -1; if (i < 0 || !ready(g, i)) return false; g.commands.pullRope(); return true; }
  clear() { this.on.set(false); this.offers = false; }
}
