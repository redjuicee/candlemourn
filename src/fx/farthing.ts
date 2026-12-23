/** What there is to see about Farthing besides himself: the pennies that roll off, earth, water, a bark, and what comes off a dog that is petted. Nothing here is drawn with anything new. */
import { Ev } from '../core/events.ts';
import { Model, Transform } from '../game/components.ts';
import { DogNews, Nose } from '../game/data/farthing.ts';
import type { Game } from '../game/game.ts';
import { AreaId } from '../game/ids.ts';
import { bodyOf, Do, farthing as H, rolled } from '../game/systems/farthing.ts';
import { D } from './decals.ts';
import type { Fx } from './index.ts';
import type { Rgb } from './palette.ts';
import { P, rnd, spread, type Spec } from './particles.ts';
import { drop, dust, wisp } from './recipes.ts';
import { S } from './solids.ts';

const COPPER: Rgb = [1.3, 0.74, 0.3], HEARTH: Rgb = [1.0, 0.52, 0.17], WATER: Rgb = [0.42, 0.52, 0.54], EARTH: Rgb = [0.11, 0.075, 0.045], COLD: Rgb = [0.34, 0.42, 0.55];
/** Hairs and dust with the lantern in them. */
const down: Spec = { kind: P.Glow, color: [0.95, 0.52, 0.2], life: 1.7, size: 0.028, end: 0.012, gravity: -0.28, drag: 1.6, wobble: 0.42, vary: 0.5 };
const earth: Spec = { ...drop, color: EARTH, life: 0.6, size: 0.045, end: 0.03, gravity: 10, vary: 0.6 };
const spray: Spec = { ...drop, color: WATER, life: 0.6, size: 0.034, end: 0.022, gravity: 9, vary: 0.55 };
const breath: Spec = { kind: P.Glow, color: [0.085, 0.1, 0.11], life: 1.1, size: 0.06, end: 0.28, gravity: -0.12, drag: 1.9, wobble: 0.1, soft: 0.2, vary: 0.25 };
const glint: Spec = { kind: P.Flare, color: [1.6, 1.0, 0.45], life: 0.28, size: 0.1, end: 0.16, vary: 0.2 };

export class FarthingFx {
  private readonly fx: Fx; private next = 0;
  constructor(fx: Fx) { this.fx = fx; }
  event(g: Game, i: number): boolean {
    const b = g.events;
    if (b.type[i] !== Ev.Farthing) return false;
    const { fx } = this, p = fx.parts, x = b.x[i]!, z = b.z[i]!, c = b.c[i]!, e = b.a[i]!, r = e >= 0 && g.world.isAlive(e) ? Transform.rot[e]! : 0, s = Math.sin(r), k = Math.cos(r), y = e >= 0 && g.world.isAlive(e) ? Transform.y[e]! : 0;
    switch (c) {
      case DogNews.Comes: if (b.v[i]! > 0) p.ring(dust, 6, x, y + 0.15, z, 0.3, 0.9, 0.3, 0.8); break;
      case DogNews.Barks: {
        const o = b.b[i]!; fx.stamp(D.Ripple, x + s * 0.7, y, z + k * 0.7, 0.75, 0, 1, 0, HEARTH, 0.5, 0, 0.4, 0.7);
        for (let q = 0; q < 5; q++) p.spawn(breath, x + s * 0.6, y + 0.72, z + k * 0.6, s * 2 + spread(0.5), 0.2, k * 2 + spread(0.5), 1, (q > 2 ? 0.48 : 0.22) + q * 0.02);
        if (o >= 0 && g.world.isAlive(o)) p.show(P.Flare, COLD, 1.2, Transform.x[o]!, Transform.y[o]! + 2.1, Transform.z[o]!, 0, 1, 0, 0.16, 0.16, 0, 0.1);
        break;
      }
      case DogNews.Down: p.ring(dust, 8, x, y + 0.12, z, 0.3, 1.2, 0.3, 0.9); break;
      case DogNews.Takes: if (b.b[i]! < 0) p.burst(glint, 1, x + s * 0.6, y + 0.15, z + k * 0.6, 0.05, 0.2, 0.2); break;
      case DogNews.Brings: p.ring(dust, 4, x + s * 0.4, y + 0.1, z + k * 0.4, 0.15, 0.6, 0.2, 0.6); break;
      case DogNews.Petted: for (let q = 0; q < 16 * p.share; q++) p.spawn(down, x + spread(0.32), y + 0.35 + rnd() * 0.45, z + spread(0.32), spread(0.3), 0.35 + rnd() * 0.3, spread(0.3), 0.8 + rnd() * 0.7, rnd() * 0.9); break;
      case DogNews.Shakes: for (let q = 0; q < 46 * p.share; q++) { const a = rnd() * 6.283, v = 1.4 + rnd() * 1.9, along = spread(0.4); p.spawn(spray, x + s * along, y + 0.45 + rnd() * 0.2, z + k * along, Math.cos(a) * v, 1 + rnd() * 1.4, Math.sin(a) * v, 1, 0.14 + rnd() * 0.8); } break;
      case DogNews.Dig: p.burst(earth, 5, x + s * 0.4, y + 0.1, z + k * 0.4, 0.1, 1.2, 2, -s * 1.8, -k * 1.8); p.burst(dust, 1, x + s * 0.3, y + 0.1, z + k * 0.3, 0.1, 0.4, 0.3, -s, -k); break;
      case DogNews.Digs: fx.stamp(D.Cracks, x + s * 0.5, y, z + k * 0.5, 0.42, 0, 1, 0, EARTH, 0, 0.7, 8, 0.5); p.burst(glint, 4, x + s * 0.5, y + 0.25, z + k * 0.5, 0.15, 0.6, 0.8); break;
      case DogNews.Warns: { const o = b.b[i]!; if (o >= 0 && g.world.isAlive(o)) fx.stamp(D.Glow, Transform.x[o]!, Transform.y[o]!, Transform.z[o]!, 1.5, 0, 1, 0, COLD, 0.9, 0, 3.2, 0.5); break; }
      case DogNews.Points: if (b.v[i]! !== Nose.Remembered) p.spawn(wisp, x + s * 0.6, y + 0.62, z + k * 0.6, s * 0.5, 0.05, k * 0.5, 0.6); break;
      case DogNews.Learned: p.burst(down, 24, x, y + 0.5, z, 0.3, 0.8, 0.6); break;
      case DogNews.Rolls: p.burst(glint, 1, x, y + 0.08, z, 0.02, 0.1, 0.2); break;
    }
    return true;
  }
  frame(g: Game) {
    const { fx } = this, p = fx.parts, t = fx.time;
    for (let i = 0; i < rolled.on.length; i++) {
      if (rolled.on[i] !== 1) continue;
      const x = rolled.x[i]!, z = rolled.z[i]!, age = g.time - rolled.at[i]!; if (Math.abs(x - fx.px) > 17 || Math.abs(z - fx.pz) > 17) continue;
      // It goes round on its edge for a moment, and then it lies.
      const flat = Math.min(1, age * 1.4), a = age * 9 * (1 - flat * 0.7); fx.solids.show(S.Plate, COPPER, 0.34, 0.1, x, 0.02 + 0.06 * (1 - flat), z, 0.065, 0.065, 0.013, Math.cos(a), 0, Math.sin(a), -Math.PI / 2 * flat, 0.6);
      const w = Math.sin(t * 1.3 + i * 2.1); if (w > 0.94) p.show(P.Flare, COPPER, (w - 0.94) * 14, x, 0.07, z, 0, 1, 0, 0.12, 0.12, i * 0.3, 0.1);
    }
    const e = bodyOf(g); if (e < 0 || Model.dissolve[e]! > 0.5) return;
    const x = Transform.x[e]!, y = Transform.y[e]!, z = Transform.z[e]!, r = Transform.rot[e]!, s = Math.sin(r), k = Math.cos(r);
    if (H.has < 0) fx.solids.show(S.Plate, COPPER, 0.34, 0.14, x + s * 0.6, y + 0.6, z + k * 0.6, 0.065, 0.065, 0.013, k, 0, -s, 0.3, 0.6);
    // On her feet: a little of the hearth goes with him.
    if (H.warms) { const d = fx.decals.q, on = 0.75 + 0.25 * Math.sin(t * 1.9); d[0] = (x + fx.px) / 2; d[1] = y; d[2] = (z + fx.pz) / 2; d[3] = 1.35; d[4] = 0; d[5] = 1; d[6] = 0; d[7] = 0.34 * on; d[8] = d[9] = 0; d[10] = 0.3; d[11] = 1; fx.decals.lay(D.Glow, HEARTH); if (rnd() < fx.dt * 5) p.spawn(down, (x + fx.px) / 2 + spread(0.6), y + 0.1, (z + fx.pz) / 2 + spread(0.6), 0, 0.4, 0, 1); }
    if (g.home.inside || (g.run.area !== AreaId.School && g.run.area !== AreaId.Weir)) return;
    if ((this.next -= fx.dt) <= 0) { this.next = (H.doing === Do.Sleep || H.doing === Do.Lie ? 2.4 : 1.1) + rnd() * 0.6; p.spawn(breath, x + s * 0.6, y + 0.66, z + k * 0.6, s * 0.6, 0.05, k * 0.6, 0.6); }
  }
}
