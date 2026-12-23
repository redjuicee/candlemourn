/** What there is to see of whoever comes along (systems/company.ts), each in the colour their class has: a swing, a ring, a line, a cloud. Nothing here is drawn with anything new. */
import { Ev } from '../core/events.ts';
import { Transform } from '../game/components.ts';
import { CompanyNews as News, Shape, THIRDS, WAYS_ALONG } from '../game/data/company.ts';
import type { Game } from '../game/game.ts';
import { ClassId } from '../game/ids.ts';
import type { Swing } from './arcs.ts';
import { D } from './decals.ts';
import type { Fx } from './index.ts';
import type { Rgb } from './palette.ts';
import { P, rnd, spread, type Spec } from './particles.ts';
import { dust, mote, reap1, reap2, smoke } from './recipes.ts';

/** By ClassId: madder and fire, verdigris, moss, honey, bone white, sour plum. Less of it than hers. */
const OWN: readonly Rgb[] = [[1.25, 0.42, 0.2], [0.42, 0.95, 0.66], [0.5, 0.72, 0.28], [1.3, 0.85, 0.25], [0.72, 0.84, 1.05], [0.85, 0.42, 0.8]];
const BLACK: Rgb = [0, 0, 0];
const SWING: readonly Swing[] = OWN.map((color, c) => ({ ...(c & 1 ? reap1 : reap2), color, gain: 0.85, linger: 0.14 }));
const bit: readonly Spec[] = OWN.map((color) => ({ kind: P.Glow, color, life: 0.4, size: 0.045, end: 0.015, gravity: 1.2, drag: 2.4, vary: 0.5 }));
/** Slower to fall than a spark, and there for as long as it takes to look. */
const bee: Spec = { ...bit[ClassId.Teller]!, life: 1.1, size: 0.075, end: 0.045, gravity: 0, drag: 0 };
const cloud: Spec = { ...smoke, color: [0.2, 0.19, 0.15], life: 2.2, size: 0.5, end: 1.3, gravity: -0.12, cover: 0.3 };

export class CompanyFx {
  private readonly fx: Fx;
  constructor(fx: Fx) { this.fx = fx; }
  event(g: Game, i: number): boolean {
    const b = g.events;
    if (b.type[i] !== Ev.Company) return false;
    const { fx } = this, p = fx.parts, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, alive = e >= 0 && g.world.isAlive(e), y = alive ? Transform.y[e]! : 0;
    switch (b.c[i]) {
      case News.Does: if (b.b[i] === 2) this.third(g, i, e, x, 0, z, b.w[i]! | 0); else if (alive) this.does(g, i, e, x, y, z); break;
      case News.Comes: case News.Goes: p.ring(dust, 6, x, y + 0.15, z, 0.3, 0.9, 0.3, 0.8); break;
      case News.Down: p.ring(dust, 8, x, y + 0.12, z, 0.3, 1.1, 0.3, 0.9); p.burst(smoke, 3, x, y + 1, z, 0.1, 0.3, 0.6); break;
      case News.Together: this.both(g, i); break;
      case News.Up: p.burst(mote, 14, x, y + 0.7, z, 0.35, 0.7, 1.2); fx.stamp(D.Glow, x, y, z, 1.5, 0, 1, 0, OWN[g.run.with] ?? OWN[0]!, 0.6, 0, 0.9, 0.4); break;
    }
    return true;
  }
  /** Struck together: a spark of hers and one of theirs, crossed, and a ring on the floor. */
  private both(g: Game, i: number) {
    const { fx } = this, b = g.events, p = fx.parts, x = b.x[i]!, y = b.y[i]!, z = b.z[i]!, own = OWN[b.b[i]!] ?? OWN[0]!;
    p.burst(bit[b.b[i]!] ?? bit[0]!, 9, x, y, z, 0.1, 4.2, 1.2); p.burst(bit[g.ps.cls]!, 9, x, y, z, 0.1, 4.2, 1.2);
    fx.stamp(D.Ripple, x, 0, z, 1.5, 0, 1, 0, own, 0.9, 0, 0.35, 0.7);
  }
  private third(g: Game, i: number, e: number, x: number, y: number, z: number, c: number) {
    const b = g.events, { fx } = this, p = fx.parts, d = THIRDS[c]!, own = OWN[c]!, spec = bit[c]!, dx = b.dx[i]!, dz = b.dz[i]!, at = e >= 0 && g.world.isAlive(e), ex = at ? Transform.x[e]! : x, ez = at ? Transform.z[e]! : z;
    switch (d.shape) {
      case Shape.Light: case Shape.Clean: {
        // Over to her, or off her and over to them.
        const out = d.shape === Shape.Light, fx0 = out ? ex : x, fz0 = out ? ez : z, vx = (out ? x - ex : ex - x) / 0.4, vz = (out ? z - ez : ez - z) / 0.4;
        for (let k = 0; k < 14; k++) p.spawn(spec, fx0 + spread(0.15), y + 1.1 + spread(0.2), fz0 + spread(0.15), vx + spread(0.5), 0.8, vz + spread(0.5), 1.5, k * 0.02);
        fx.stamp(D.Glow, x, y, z, 1.3, 0, 1, 0, own, 0.6, 0, 0.7, 0.4); break;
      }
      case Shape.Rings: for (let k = 0; k < 3; k++) fx.stamp(D.Ripple, x, y, z, d.size * (0.6 + k * 0.3), 0, 1, 0, own, 0.9 - k * 0.2, 0, 0.6 + k * 0.25, 0.7); p.ring(spec, 26, x, y + 0.6, z, 0.5, 6, 0.6, 1.4); p.burst(mote, 16, x, y + 0.8, z, 0.4, 0.9, 1.3); break;
      case Shape.Trench: for (let k = -2; k <= 2; k++) { const at1 = k * d.size * 0.42; fx.stamp(D.Dark, x + dx * at1, y, z + dz * at1, 1.05, 0, 1, 0, BLACK, 0, 0.85, d.slowFor + 0.3); fx.stamp(D.Cracks, x + dx * at1, y, z + dz * at1, 1.05, 0, 1, 0, own, 0.3, 0.8, d.slowFor + 0.6); p.ring(dust, 5, x + dx * at1, y + 0.12, z + dz * at1, 0.3, 1.3, 0.7, 1); } break;
      case Shape.Finds: {
        const far = Math.sqrt((x - ex) ** 2 + (z - ez) ** 2), t = Math.max(0.4, far / 11);
        for (let k = 0; k < 16; k++) p.spawn(bee, ex + spread(0.2), y + 1.3 + spread(0.25), ez + spread(0.2), (x - ex) / t + spread(0.7), spread(0.4), (z - ez) / t + spread(0.7), 1, k * 0.03);
        for (let k = 0; k < 18; k++) p.spawn(bee, x + spread(0.7), y + 0.7 + rnd() * 0.7, z + spread(0.7), spread(1), 0.2, spread(1), 1.2, t + k * 0.13);
        fx.stamp(D.Glow, x, y, z, 1.6, 0, 1, 0, own, 0.9, 0, 3.6, 0.5); break;
      }
      case Shape.Word: fx.stamp(D.Ripple, x, y, z, d.size, 0, 1, 0, own, 0.75, 0, 0.7, 0.8); p.ring(spec, 16, x, y + 0.9, z, 0.6, 3.4, 0.3, 1); break;
    }
  }
  private does(g: Game, i: number, e: number, x: number, y: number, z: number) {
    const b = g.events, { fx } = this, p = fx.parts, c = b.w[i]! | 0, second = b.b[i] === 1, d = second ? WAYS_ALONG[c]!.two : WAYS_ALONG[c]!.one, dx = b.dx[i]!, dz = b.dz[i]!, ex = Transform.x[e]!, ez = Transform.z[e]!, own = OWN[c]!, spec = bit[c]!;
    switch (d.shape) {
      case Shape.Arc: fx.arcs.play(SWING[c]!, ex, y, ez, Transform.rot[e]!, d.size * 0.92, 0, g.world.ref(e)); break;
      case Shape.Round: fx.stamp(D.Ripple, x, y, z, d.size, 0, 1, 0, own, 0.55, 0, 0.6, 0.7); p.ring(spec, 12, x, y + 0.5, z, 0.6, 4, 0.4, 1); break;
      case Shape.Line: for (let k = 0; k < 16; k++) { const at = (k + rnd()) / 16 * d.size; p.spawn(spec, ex + dx * at + spread(0.1), y + 1 + spread(0.1), ez + dz * at + spread(0.1), dx * 3, spread(0.5), dz * 3, 1.3, k * 0.006); } break;
      case Shape.One: {
        // On its way from the hand to whoever is meant.
        const ox = x - ex, oz = z - ez, n = c === ClassId.Teller ? 9 : 5, t = c === ClassId.Teller ? 0.26 : 0.16;
        for (let k = 0; k < n; k++) { const at = 0.35 + 0.65 * (k / n); p.spawn(spec, ex + ox * at + spread(0.12), y + 1.15 + Math.sin(at * 3.1) * 0.25 + spread(0.1), ez + oz * at + spread(0.12), ox / t * 0.12 + spread(0.6), spread(0.6), oz / t * 0.12 + spread(0.6), 1, at * 0.05); }
        p.burst(spec, 5, x, y + 1.1, z, 0.12, 1.4, 0.8);
        break;
      }
      case Shape.There: for (let k = 0; k < 9 * p.share; k++) p.spawn(cloud, x + spread(d.size * 0.7), y + 0.35 + rnd() * 0.4, z + spread(d.size * 0.7), spread(0.4), 0.15, spread(0.4), 1, rnd() * 0.2); break;
      case Shape.Stone: p.ring(dust, 10, x, y + 0.15, z, 0.3, 1.6, 0.5, 1); fx.stamp(D.Cracks, x, y, z, 1.0, 0, 1, 0, own, 0, 0.6, 5, 0.6); break;
      case Shape.Mend: for (let k = 0; k < 8; k++) { const at = k / 8; p.spawn(spec, x + (ex - x) * at, y + 1.1 + Math.sin(at * 3.1) * 0.5, z + (ez - z) * at, (ex - x) * 0.8, 0.2, (ez - z) * 0.8, 1.2, at * 0.12); } break;
    }
  }
}
