/**
 * What there is to see of the Night of the Notice beside its ground (docs/NOTICE.md): somebody's light sinking to a grey ember, and what they could do going over
 * to her in one long thread; what she carries, as motes going round her, one for each; what those gifts do; and in the Keeping, a thread the other way, into the candle.
 */
import { Ev } from '../../core/events.ts';
import type { View } from '../../engine/view.ts';
import { Transform } from '../../game/components.ts';
import { FIVE, Held, Room } from '../../game/data/notice.ts';
import type { Game } from '../../game/game.ts';
import { CLASS_COUNT, ClassId } from '../../game/ids.ts';

import { Is, notice, NoticeNews as News, OsmerDoes, Stage } from '../../game/notice/state.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import type { JobFx } from '../jobs.ts';
import type { Rgb } from '../palette.ts';
import { Homing, P, spread, type Spec } from '../particles.ts';
import { drop, dust, fireSmall, goldMote, mote, smoke, wisp } from '../recipes.ts';

/** By ClassId, as their company has it (company.ts): madder, verdigris, moss, honey, bone, plum. */
const OWN: readonly Rgb[] = [[1.5, 0.52, 0.24], [0.42, 1.05, 0.72], [0.56, 0.85, 0.32], [1.5, 0.95, 0.28], [0.82, 0.94, 1.15], [0.98, 0.48, 0.92]];
const GREY: Rgb = [0.3, 0.29, 0.28], WAX: Rgb = [1.7, 1.15, 0.6], WHITE: Rgb = [1, 1, 1];
/** The thread: slow, thin, and it finds her wherever she has got to. */
const thread: readonly Spec[] = OWN.map((color) => ({ kind: P.Glow, color, life: 1.7, size: 0.075, end: 0.035, gravity: -0.5, drag: 1.1, homing: Homing.Player, vary: 0.12 }));
/** One of what she carries: a mote, and the tail behind it. */
const carried: readonly Spec[] = OWN.map((color) => ({ kind: P.Glow, color, life: 0.75, size: 0.05, end: 0.012, gravity: -0.15, drag: 0.6, vary: 0.2 }));
const bit: readonly Spec[] = OWN.map((color) => ({ kind: P.Glow, color, life: 0.5, size: 0.05, end: 0.015, gravity: 0.8, drag: 2.2, vary: 0.4 }));
const bee: Spec = { ...bit[ClassId.Teller]!, life: 0.55, size: 0.07, end: 0.05, gravity: 0, drag: 0.2 };
/** What is left of a light when nobody knows whose it was. */
const ash: Spec = { kind: P.Glow, color: GREY, life: 1.6, size: 0.05, end: 0.02, gravity: -0.12, drag: 0.8, wobble: 0.2, vary: 0.3 };
/** Out of her and into the candle: no colour to it any more but wax. */
const taken: Spec = { kind: P.Glow, color: WAX, life: 1.3, size: 0.06, end: 0.03, gravity: 0, drag: 0, vary: 0.12 };
const TURN = 1.15, WIDE = 0.78;

export class NoticeFx implements JobFx {
  private readonly fx: Fx; /** The ground of it: candles, names, bells (places/hall.ts). */ private readonly hall: JobFx; private round = 0; private tail = 0; private low = 0;
  constructor(fx: Fx, hall: JobFx) { this.fx = fx; this.hall = hall; }
  attach(g: Game) { this.hall.attach(g); this.round = this.tail = this.low = 0; }
  event(g: Game, i: number): boolean {
    const b = g.events; if (b.type[i] !== Ev.Notice) return false;
    const { fx } = this, p = fx.parts, x = b.x[i]!, z = b.z[i]!, c = b.b[i]!, v = b.v[i]!, dx = b.dx[i]!, dz = b.dz[i]!;
    switch (b.c[i]) {
      case News.Comes: p.ring(dust, 6, x, 0.15, z, 0.3, 0.8, 0.2, 0.7); p.burst(bit[c]!, 10, x, 1, z, 0.15, 0.9, 0.8); fx.stamp(D.Glow, x, 0, z, 1.5, 0, 1, 0, OWN[c]!, 0.5, 0, 1.1, 0.4); return true;
      case News.Osmer:
        if (c === OsmerDoes.Takes) { p.spawn(wisp, x, 1.6, z, 0, 0.4, 0); p.burst(goldMote, 5, x, 1.5, z, 0.08, 0.3, 0.4); }
        else if (c === OsmerDoes.Melts) { p.burst(drop, 12, x, 1.4, z, 0.1, 0.5, 0.2); for (let k = 0; k < 5; k++) p.spawn(fireSmall, x + spread(0.08), 1.5, z + spread(0.08), 0, 0.3, 0, 0.8, k * 0.12); fx.lights.flash(x, 1.6, z, WAX, 5, 5, 1.2); }
        return true;
      // Gold leaf, a pinch of it, and then only the stone.
      case News.Name: { const q = g.dungeon.notice?.niches[c], y = q?.y ?? 1.4; p.burst(goldMote, 5, x, y, z, 0.2, 0.25, -0.5); p.spawn(wisp, x, y, z, 0, 0.3, 0); return true; }
      // One breath, and the light goes down to where nothing is seen by it.
      case News.Forgets: for (let k = 0; k < 7; k++) p.spawn(k < 3 ? wisp : smoke, x + spread(0.06), 0.9 + k * 0.03, z + spread(0.06), 0, 0.4, 0, 0.8, k * 0.16); p.burst(ash, 10, x, 0.9, z, 0.1, 0.3, 0.2); p.ring(dust, 6, x, 0.12, z, 0.25, 0.8, 0.2, 0.7); fx.stamp(D.Dark, x, 0, z, 2, 0, 1, 0, WHITE, 0, 0.5, 2.6); return true;
      case News.Gift: {
        const fromX = x + dx, fromZ = z + dz, own = thread[c]!;
        for (let k = 0; k < 64; k++) { const a = k * 0.55; p.spawn(own, fromX + Math.cos(a) * 0.07, 0.95 + Math.sin(a) * 0.07, fromZ + Math.sin(a) * 0.07, -dx * 0.22 + spread(0.12), 0.9, -dz * 0.22 + spread(0.12), 1, k * 0.032); }
        for (let k = 0; k < 3; k++) fx.stamp(D.Ripple, x, 0, z, 1.3 + k * 0.5, 0, 1, 0, OWN[c]!, 0.8 - k * 0.2, 0, 0.9, 1.5 + k * 0.22);
        fx.lights.flash(fromX, 1, fromZ, OWN[c]!, 4, 5, 1.6); return true;
      }
      case News.Does: this.does(g, c, b.a[i]!, x, z, v, dx, dz); return true;
      case News.HelpedUp: p.burst(c >= 0 ? bit[c]! : mote, 16, x, 0.8, z, 0.3, 1.2, 1.4); fx.stamp(D.Glow, x, 0, z, 1.8, 0, 1, 0, c >= 0 ? OWN[c]! : WAX, 0.8, 0, 1, 0.3); return true;
      case News.Beat: {
        // What went: out of her, over the floor and into the candle, slower than one could run after it.
        const q = g.dungeon.notice?.spots.osmer[Room.Keeping] ?? g.dungeon.boss, tx = q.x - x, tz = q.z - z, first = c >= Held.Gift ? bit[c - Held.Gift]! : null;
        for (let k = 0; k < 34; k++) { const s = 0.5 + (k % 5) * 0.03; p.spawn(taken, x + spread(0.12), 1.15 + spread(0.12), z + spread(0.12), tx / 1.35 + spread(0.2), s, tz / 1.35 + spread(0.2), 1, k * 0.024); }
        if (first) p.burst(first, 18, x, 1.2, z, 0.3, 1.4, 1); fx.stamp(D.Dark, x, 0, z, 1.7, 0, 1, 0, WHITE, 0, 0.35, 1.5); return true;
      }
      case News.Last: for (let k = 0; k < 10; k++) p.spawn(k & 1 ? wisp : smoke, x + spread(0.2), 0.8 + k * 0.06, z + spread(0.2), 0, 0.4, 0, 1, k * 0.14); return true;
      case News.Step: p.ring(dust, 4, x, 0.1, z, 0.15, 0.5, 0.1, 0.5); return true;
      default: return true;
    }
  }
  /** A gift does what it does, in the colour of whoever left it. */
  private does(g: Game, cls: number, a: number, x: number, z: number, v: number, dx: number, dz: number) {
    const { fx } = this, p = fx.parts, own = OWN[cls] ?? WAX, spec = bit[cls] ?? mote;
    switch (cls) {
      case ClassId.Mourner: p.burst(spec, 12, x, 0.8, z, 0.25, 3.2, 1.4); for (let k = 0; k < 3; k++) p.spawn(fireSmall, x + spread(0.3), 0.6, z + spread(0.3), 0, 0.6, 0, 1.5); fx.stamp(D.Shock, x, 0, z, Math.max(1, v), 0, 1, 0.3, own, 0.8, 0, 0.45); return;
      case ClassId.Ringer: fx.stamp(D.Ripple, x, 0, z, Math.max(1, v), 0, 1, 0, own, 0.9, 0, 0.55); p.ring(spec, 8, x, 1, z, 0.3, 3.4, 0.3, 0.9); return;
      case ClassId.Sexton: p.ring(dust, 8, x, 0.15, z, 0.3, 1, 0.5, 0.8); fx.stamp(D.Cracks, x, 0, z, 0.9, 0, 1, 0, own, 0, 0.7, 3); return;
      case ClassId.Teller: { const d = Math.sqrt(dx * dx + dz * dz) || 1, t = Math.max(0.2, d / 16); for (let k = 0; k < 5; k++) p.spawn(bee, x + spread(0.15), 1.2 + spread(0.2), z + spread(0.15), dx / t + spread(1.2), spread(0.6), dz / t + spread(1.2), 1, k * 0.03); return; }
      case ClassId.Bidder: fx.stamp(D.Shock, x, 0, z, Math.max(1, v), 0, 1, 0.2, own, 0.55, 0, 0.4); p.ring(dust, 10, x, 0.15, z, 0.4, 2.6, 0.2, 0.7); return;
      default: { const e = a >= 0 && g.world.isAlive(a) ? a : g.player; if (e >= 0) p.burst(spec, 5, Transform.x[e]!, 1.1, Transform.z[e]!, 0.3, 0.7, -0.6); }
    }
  }
  frame(v: View, g: Game, alpha: number, warm: boolean) {
    this.hall.frame(v, g, alpha, warm);
    if (!notice.on || g.player < 0) return;
    const { fx } = this, p = fx.parts, dt = fx.dt, { five, held } = notice; this.round = (this.round + dt * TURN) % 6.2832;
    // What she carries goes round her, each in its own place, for as long as she can hold on to it.
    if ((this.tail -= dt) <= 0 && notice.stage < Stage.Dark) {
      this.tail = 0.05; const x = Transform.x[g.player]!, z = Transform.z[g.player]!; let n = 0, k = 0; for (let c = 0; c < CLASS_COUNT; c++) n += held[Held.Gift + c]!;
      for (let c = 0; c < CLASS_COUNT; c++) if (held[Held.Gift + c]) { const a = this.round * 2 + (k++ / n) * 6.2832; p.spawn(carried[c]!, x + Math.cos(a) * WIDE, 1.05 + Math.sin(a * 1.5) * 0.16, z + Math.sin(a) * WIDE); }
    }
    // By the wall: a grey ember, while she still has what was theirs, and after that not even that.
    if ((this.low -= dt) <= 0) {
      this.low = 0.28; for (let i = 0; i < FIVE; i++) { const c = five.cls[i]!, e = five.is[i] === Is.Forgotten && c >= 0 && held[Held.Gift + c] ? g.world.deref(five.ref[i]!) : -1; if (e >= 0) p.spawn(ash, Transform.x[e]! + spread(0.05), 0.75, Transform.z[e]! + spread(0.05)); }
    }
  }
}
