/**
 * What the small jobs show of their own (docs/JOBS.md). One class for each that needs one, made only when she is on it; `forJob` picks it. All of it goes
 * through the meshes that are there already, so there is nothing new to warm up. They read Ev.Job from c = 10 on, and what a job keeps for whoever draws it.
 */
import { damp, saturate } from '../../core/math.ts';
import type { View } from '../../engine/view.ts';
import { JobId, QUARRY, TOLL } from '../../game/data/jobs.ts';
import type { Game } from '../../game/game.ts';
import { QuarryNews } from '../../game/jobs/quarry.ts';
import { coins, COINS, fires, TollNews } from '../../game/jobs/toll.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import { DAWN, DUST, FLAME, HOME, type Rgb } from '../palette.ts';
import { rnd, spread, type Spec } from '../particles.ts';
import { dust, ember, flare, glint, goldMote, ironSpark, smoke } from '../recipes.ts';
import { S } from '../solids.ts';

export interface JobFx {
  /** True when the event was one of its own. */
  event(g: Game, i: number): boolean;
  frame(v: View, g: Game, warm: boolean): void;
}

const PENNY: Rgb = [0.72, 0.34, 0.12], WOOD: Rgb = [0.2, 0.125, 0.07], STONE: Rgb = [0.27, 0.27, 0.285], PALE: Rgb = [0.46, 0.45, 0.44];
const stoneDust: Spec = { ...dust, color: PALE, life: 1.9, size: 0.5, end: 2.1, cover: 0.42, drag: 2.4 };
const grit: Spec = { ...dust, color: PALE, life: 0.9, size: 0.12, end: 0.4, cover: 0.4 };

/** Pennies on the road that glint, a gate that is mended and struck, and how far each fire is felt. */
class TollFx implements JobFx {
  private readonly fx: Fx; private readonly near = new Float32Array(2); private at = 0;
  constructor(fx: Fx) { this.fx = fx; }
  event(g: Game, i: number): boolean {
    const b = g.events, { fx } = this, p = fx.parts, x = b.x[i]!, z = b.z[i]!, c = b.c[i]!;
    if (c === TollNews.Coin) { p.spawn(glint, x, 0.3, z, 0, 0, 0, 1.2, 0.25); return true; }
    const m = g.dungeon.job!.marks[0]!;
    if (c === TollNews.Mends) {
      // Out of her hand and into the wood.
      p.spawn(glint, x, 0.5, z, 0, 0, 0, 1.6); p.burst(goldMote, 8, x, 0.4, z, 0.15, 1.1, 1.4);
      p.ring(goldMote, 14, m.x, 0.4, m.z, 1.4, -0.4, 1.7, 1.3, 0.15); fx.stamp(D.Shock, m.x, 0, m.z, 2.4, 0, 1, 0.25, HOME, 0.5, 0, 0.6, 0.12); fx.lights.flash(m.x, 1.3, m.z, HOME, 2.4, 5, 0.45);
      return true;
    }
    if (c === TollNews.Struck) {
      const away = Math.sin(m.rot), out = Math.cos(m.rot), s = spread(1.3), X = m.x + out * s - away * 0.7, Z = m.z - away * s - out * 0.7;
      fx.solids.chips(WOOD, 0, 5, X, 1, Z, 0, away * 1.6, out * 1.6, 1.8, 2.6, 0.09); p.burst(dust, 3, X, 0.9, Z, 0.25, 0.9, 0.5, away, out, 0.8); p.burst(ironSpark, 2, X, 1.1, Z, 0.1, 1.8, 1.4);
      return true;
    }
    if (c === TollNews.Falls) { fx.solids.chips(WOOD, 0, 26, x, 1, z, 0, 0, 0, 3.6, 4.2, 0.2, 4); for (let k = 0; k < 14; k++) p.spawn(dust, x + spread(1.8), 0.3 + rnd(), z + spread(0.7), spread(1.4), 0.7, spread(1.4), 2); fx.stamp(D.Shock, x, 0, z, 4.5, 0, 1, 0.3, DUST, 0.8, 0.2, 0.9); return true; }
    return false;
  }
  frame(_v: View, g: Game) {
    const { fx } = this, t = g.time, q = fx.solids.q, d = fx.decals;
    this.at += fx.dt;
    for (let i = 0; i < COINS; i++) {
      const left = coins.till[i]! - t; if (left <= 0) continue;
      const age = t - coins.from[i]!, up = age < 0.35 ? 0.55 * Math.sin(age / 0.35 * Math.PI) : 0.05 + 0.035 * Math.sin(t * 2.6 + i), on = left < 3 && (t * 6) % 2 < 0.7 ? 0.25 : 1, x = coins.x[i]!, z = coins.z[i]!;
      d.push(D.Glow, x, 0, z, 0.62, 0, 1, 0, HOME, 0.42 * on, 0, 0);
      const a = t * 1.9 + i * 1.7;
      q[0] = x; q[1] = 0.17 + up; q[2] = z; q[3] = q[4] = 0.15; q[5] = 0.03; q[6] = 0; q[7] = 1; q[8] = 0; q[9] = 1.9 * on; q[10] = 0.02; q[11] = a; q[12] = i * 0.13; fx.solids.put(S.Plate, PENNY);
    }
    for (let i = 0; i < 2 && i < g.level.arenaLamps.length; i++) {
      const l = g.level.arenaLamps[i]!, k = (this.near[i] = damp(this.near[i]!, l.lit ? saturate((fires.till[i]! - t) / 3 + 0.25) : 0, 3, fx.dt));
      if (k > 0.02) { d.push(D.Shock, l.x, 0, l.z, TOLL.fire.reach, 0, 1, 0.06, FLAME, 0.17 * k * (0.9 + 0.1 * Math.sin(t * 3 + i)), 0, 0.02); d.push(D.Glow, l.x, 0, l.z, TOLL.fire.reach, 0, 1, 0, FLAME, 0.10 * k, 0, 0); }
      // One that is out asks for it: a breath of smoke, and warmth that gathers while she stands by.
      if (!l.lit && l.progress > 0) { d.push(D.Shock, l.x, 0, l.z, TOLL.fire.near + 0.2, 0, 1, 0.12, DAWN, 0.5 * l.progress, 0, 0.02); if (rnd() < fx.dt * 30 * l.progress) fx.parts.spawn(ember, l.x + spread(0.2), 1.1, l.z + spread(0.2), 0, 1.2, 0, 0.8); }
      else if (!l.lit && rnd() < fx.dt * 1.6) fx.parts.spawn(smoke, l.x + spread(0.1), 1.05, l.z + spread(0.1), 0, 0.5, 0, 0.6);
    }
  }
}

/** Blocks that crack, lean, go over and come down from the rim. */
class QuarryFx implements JobFx {
  private readonly fx: Fx; private readonly cracks = new Float32Array(8); private readonly falls = new Float64Array(8);
  constructor(fx: Fx) { this.fx = fx; }
  private cloud(x: number, z: number, n: number, wide: number) { const p = this.fx.parts; for (let k = 0; k < n; k++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * wide; p.spawn(stoneDust, x + Math.sin(a) * r, 0.25 + rnd() * 0.7, z + Math.cos(a) * r, Math.sin(a) * 1.6, 0.5 + rnd() * 0.5, Math.cos(a) * 1.6, 0.8 + rnd() * 0.6, rnd() * 0.08); } }
  event(g: Game, i: number): boolean {
    const b = g.events, { fx } = this, p = fx.parts, x = b.x[i]!, z = b.z[i]!, c = b.c[i]!, k = b.b[i]!, dx = b.dx[i]!, dz = b.dz[i]!;
    switch (c) {
      case QuarryNews.Cracks:
        this.cracks[k] = b.v[i]!;
        fx.solids.chips(STONE, 0, 9 + 5 * b.v[i]!, x, 1.1, z, 0, 0, 0, 3.2, 3.4, 0.13); p.burst(grit, 8, x, 1, z, 0.8, 1.6, 0.8); p.burst(ironSpark, 8, x, 1.1, z, 0.6, 3, 2);
        fx.stamp(D.Shock, x, 0, z, 1.9, 0, 1, 0.25, DUST, 0.7, 0.1, 0.4);
        return true;
      case QuarryNews.Leans: for (let n = 0; n < 10; n++) p.spawn(grit, x + spread(1), 0.1 + rnd() * 1.4, z + spread(1), dx * 1.4, 0.4, dz * 1.4, 1.2, rnd() * 0.4); return true;
      case QuarryNews.Goes:
        this.cracks[k] = 0; this.cloud(x, z, 16, b.v[i]! * 0.8);
        fx.solids.chips(STONE, 0, 26, x - dx, 1.3, z - dz, 0, dx * 4, dz * 4, 2.6, 3.4, 0.34, 6); fx.solids.chips(STONE, 0, 16, x, 0.6, z, 0, 0, 0, 4.6, 4, 0.16, 4);
        fx.stamp(D.Shock, x, 0, z, b.v[i]! + 1, 0, 1, 0.3, DUST, 1.1, 0.25, 0.7); fx.stamp(D.Dark, x, 0, z, b.v[i]!, 0, 1, 0, STONE, 0, 0.4, 14);
        return true;
      case QuarryNews.Above: this.falls[k] = g.time + b.w[i]!; for (let n = 0; n < 14; n++) p.spawn(grit, x + spread(0.8), 5.5 + rnd() * 2, z + spread(0.8), 0, -5, 0, 1, rnd() * b.w[i]! * 0.7); return true;
      case QuarryNews.Lands: this.cloud(x, z, 18, 1.8); fx.solids.chips(STONE, 0, 18, x, 0.4, z, 0, 0, 0, 5, 4, 0.18, 4); p.spawn(flare, x, 0.3, z, 0, 0, 0, 1.4); fx.stamp(D.Shock, x, 0, z, 3.6, 0, 1, 0.3, DUST, 1.2, 0.25, 0.7); return true;
      default: return false;
    }
  }
  frame(_v: View, g: Game) {
    const { fx } = this, marks = g.dungeon.job!.marks;
    for (let i = 0; i < 8; i++) {
      const m = marks[i]!, n = this.cracks[i]!, up = g.level.stones?.[i] ?? 0;
      // Its shadow, before it is there itself.
      const left = this.falls[i]! - g.time; if (left > 0 && left < QUARRY.stone.falls) { const k = 1 - left / QUARRY.stone.falls; fx.decals.push(D.Dark, m.x, 0, m.z, 0.9 + 0.9 * k, 0, 1, 0, STONE, 0, 0.25 + 0.5 * k, 0); }
      // One more and it goes: it creaks, and lets go of some dust.
      if (n >= QUARRY.stone.holds - 1 && up === 0 && rnd() < fx.dt * 9) fx.parts.spawn(grit, m.x + spread(1), 0.5 + rnd() * 1.1, m.z + spread(1), 0, 0.2, 0);
    }
  }
}

export function forJob(fx: Fx, job: number): JobFx | null {
  switch (job) { case JobId.Toll: return new TollFx(fx); case JobId.Quarry: return new QuarryFx(fx); default: return null; }
}
