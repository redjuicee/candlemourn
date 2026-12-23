/** Over a door of the Round: whether anybody would open it now. A click on it does it, or F close by (systems/knock.ts). */
import { cap } from '../caps.ts';
import { Transform } from '../../game/components.ts';
import { DOOR } from '../../game/data/snowdead.ts';
import type { Game } from '../../game/game.ts';
import { doorAt, doors, willOpen } from '../../game/systems/knock.ts';
import { DOOR_UI } from '../../game/words/doors.ts';
import { Flag, h, Mover, screen, Txt } from '../dom.ts';
import type { Projector } from '../world.ts';

const NEAR = 6.5, TALL = 2.6;
export class DoorSign {
  private readonly on: Flag; private readonly lit: Flag; private readonly cap: Flag; private readonly spot: Mover; private readonly line: Txt;
  /** One stands near that would open: for the hint. */
  offers = false;
  constructor(root: HTMLElement) {
    const line = h('span'), el = h('div', 'sign rope', h('div', '', h('b', '', DOOR_UI.name), cap('take'), line)); root.append(el);
    this.on = new Flag(el, 'on'); this.lit = new Flag(el, 'lit'); this.cap = new Flag(el, 'cap'); this.spot = new Mover(el); this.line = new Txt(line);
  }
  frame(g: Game, p: Projector, covered: boolean) {
    this.offers = false;
    if (doors.count === 0) { this.on.set(false); return; }
    const i = covered || g.home.inside || g.home.passing > 0 || g.ps.dead || g.player < 0 ? -1 : doorAt(g, NEAR);
    this.on.set(i >= 0 && doors.till[i]! === 0); if (i < 0) return;
    const can = willOpen(g, i), x = doors.x[i]!, z = doors.z[i]!, dx = Transform.x[g.player]! - x, dz = Transform.z[g.player]! - z, l = doors.lamp[i]!;
    this.offers = can;
    this.line.set(can ? DOOR_UI.ready : l >= 0 && !g.level.lamps[l]!.lit ? DOOR_UI.waits : DOOR_UI.done);
    this.lit.set(can && (doors.on === i || (g.input.aimX - x) ** 2 + (g.input.aimZ - z) ** 2 < DOOR.meant * DOOR.meant));
    this.cap.set(can && dx * dx + dz * dz < DOOR.reach * DOOR.reach);
    // Never over whoever is standing there with her back to it.
    p.at(Transform.x[g.player]!, 2.3, Transform.z[g.player]!); const hx = p.x, head = p.y - 8 * screen.unit; p.at(x, TALL, z);
    this.spot.to(p.x, Math.abs(p.x - hx) < 190 * screen.unit && p.y > head && p.y < head + 150 * screen.unit ? head : p.y);
  }
  /** F: knocks when she stands by it. True when there was one that would open. */
  knock(g: Game): boolean { const i = this.on.value ? doorAt(g) : -1; if (i < 0 || !willOpen(g, i)) return false; g.commands.knock(); return true; }
  clear() { this.on.set(false); this.offers = false; }
}
