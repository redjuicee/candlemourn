/** What the Wake looks like: the bier under its candle that grows a ring at a time, the lych gate, and wax that comes to her hand. Reads `wake`, `drips` (jobs/wake.ts) and Ev.Job. */
import { Hill } from './hill.ts';
import { Ev } from '../../core/events.ts';
import type { View } from '../../engine/view.ts';
import { WAKE as W } from '../../game/data/jobs3.ts';
import type { Game } from '../../game/game.ts';
import { DRIPS, drips, wake, WakeNews as News } from '../../game/jobs/wake.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import type { JobFx } from '../jobs.ts';
import { Props } from '../nights/props.ts';
import { DAWN, FLAME, HOME, type Rgb } from '../palette.ts';
import { P, rnd, spread } from '../particles.ts';
import { ember, flash, glint, goldMote, smoke } from '../recipes.ts';
import { makeNoise } from '../textures.ts';
import { bierGeometry, dripGeometry, FOOT, footGeometry, lychGeometry, RING, ringGeometry } from './wakeart.ts';

const WHITE: Rgb = [1, 1, 1];
/** Rings it has before anybody brings any; the most that are drawn. */
const STUB = 2, MOST = 26;

export class WakeFx implements JobFx {
  private readonly fx: Fx; private readonly lych: Props; private readonly bier: Props; private readonly foot: Props; private readonly rings: Props; private readonly wax: Props; private readonly hill: Hill;
  /** How high the candle is drawn, in rings; how it flares; which light is its. */
  private high = STUB; private flare = 0; private x = 0; private z = 0; private turn = 0; private cx = 0; private cz = 0;
  constructor(fx: Fx, v: View) {
    this.fx = fx; const n = makeNoise();
    this.lych = new Props('fx lych gate', lychGeometry(), 1, n, true); this.bier = new Props('fx bier', bierGeometry(), 1, n, true); this.foot = new Props('fx candle foot', footGeometry(), 1, n, true);
    this.rings = new Props('fx candle rings', ringGeometry(), MOST, n, true); this.wax = new Props('fx wax', dripGeometry(), DRIPS, n, false);
    for (const p of [this.lych, this.bier, this.foot, this.rings, this.wax]) p.add(v.scene);
    this.hill = new Hill(n); this.hill.add(v.scene);
  }
  attach(g: Game) {
    const m = g.dungeon.job!.marks, dx = m[3]!.x - m[0]!.x, dz = m[3]!.z - m[0]!.z, d = Math.hypot(dx, dz) || 1;
    this.x = m[0]!.x; this.z = m[0]!.z; this.turn = Math.atan2(-dx, -dz); this.cx = this.x + dx / d * 1.6; this.cz = this.z + dz / d * 1.6; this.high = STUB + wake.rings; this.flare = 0; this.hill.lay(this.cx, this.cz);
  }
  event(g: Game, i: number): boolean {
    const b = g.events; if (b.type[i] !== Ev.Job || b.c[i]! < News.Drip) return false;
    const { fx } = this, p = fx.parts, x = b.x[i]!, z = b.z[i]!, top = this.top();
    switch (b.c[i]) {
      case News.Drip: p.spawn(glint, x, 0.3, z, 0, 0, 0, 1, 0.2); return true;
      case News.Got: p.spawn(ember, fx.px + spread(0.2), 1.2, fx.pz + spread(0.2), 0, 1.4, 0, 0.8); p.spawn(goldMote, this.cx, top, this.cz, 0, 0.6, 0, 1); return true;
      case News.Ring:
        this.flare = 1; p.spawn(flash, this.cx, top + 0.3, this.cz, 0, 0, 0, 2.4); p.burst(goldMote, 40, this.cx, top, this.cz, 0.3, 2.6, 2.4); p.ring(goldMote, 26, this.cx, 0.3, this.cz, 0.8, 3.4, 0.6, 1.2);
        fx.stamp(D.Shock, this.cx, 0, this.cz, 9, 0, 1, 0.4, HOME, 0.9, 0, 0.9); fx.lights.flash(this.cx, top + 0.4, this.cz, FLAME, 16, 12, 0.9); return true;
      case News.Took: this.flare = 1; p.ring(goldMote, 34, x, 0.4, z, 0.6, 5, 0.7, 1.2); fx.stamp(D.Shock, x, 0, z, W.gives.reach, 0, 1, 0.5, HOME, 1.1, 0, 0.6); fx.lights.flash(x, 1.6, z, HOME, 9, 9, 0.6); return true;
      case News.Out: for (let k = 0; k < 6; k++) p.spawn(smoke, x + spread(0.15), 1.1, z + spread(0.15), 0, 0.7, 0, 0.8); return true;
      default: return true;
    }
  }
  private top() { return FOOT + this.high * RING; }
  frame(_v: View, g: Game, _alpha: number, warm: boolean) {
    const { fx, lych, bier, foot, rings, wax } = this, p = fx.parts, d = fx.decals, t = fx.time, dt = fx.dt, over = g.ps.dead;
    lych.begin(); bier.begin(); foot.begin(); rings.begin(); wax.begin();
    const m = g.dungeon.job!.marks[3]!, k = 13 / 18.4;
    let q = lych.q; q[0] = this.x + (m.x - this.x) * k; q[1] = 0; q[2] = this.z + (m.z - this.z) * k; q[3] = 1; q[4] = this.turn + 6.2832; q[5] = 0; lych.put(WHITE);
    q = bier.q; q[0] = this.x; q[1] = 0; q[2] = this.z; q[3] = 1; q[4] = this.turn + 6.2832; q[5] = 0; bier.put(WHITE);
    q = foot.q; q[0] = this.cx; q[1] = 0; q[2] = this.cz; q[3] = 1; q[4] = 0; q[5] = 0; foot.put(WHITE);
    // As full as the ring that is being made: it is seen to rise with every drip.
    const want = STUB + wake.rings + Math.min(1, wake.wax / wake.need) * 0.98; this.high += (want - this.high) * Math.min(1, dt * 5); this.flare = Math.max(0, this.flare - dt * 1.1);
    const n = Math.min(MOST, Math.ceil(this.high));
    for (let i = 0; i < n; i++) { q = rings.q; q[0] = this.cx; q[1] = FOOT + (i === n - 1 ? this.high - 1 : i) * RING; q[2] = this.cz; q[3] = 1 + 0.03 * Math.sin(i * 2.7); q[4] = (i * 1.37) % 6.283; q[5] = over ? 0.02 : 0.10 + 0.55 * Math.max(0, 1 - (n - 1 - i) * 0.4) + this.flare * 0.3; rings.put(WHITE); }
    const y = this.top(), f = 1 + this.flare * 0.9;
    if (!over) {
      p.show(P.Flame, FLAME, 1.3, this.cx, y + 0.22 * f, this.cz, 0, 1, 0, 0.2 * f, 0.62 * f, 0.37, 0.05, 0.2); p.show(P.Glow, HOME, 0.22 + 0.25 * this.flare, this.cx, y + 0.2, this.cz, 0, 1, 0, 2.2 * f, 2.2 * f, 0.1, 0.4);
      if (rnd() < dt * 3) p.spawn(ember, this.cx + spread(0.05), y + 0.4, this.cz + spread(0.05), 0, 1, 0, 0.6);
    } else if (rnd() < dt * 9) p.spawn(smoke, this.cx, y + 0.1, this.cz, 0, 0.7, 0, 0.6);
    for (let i = 0; i < DRIPS; i++) {
      const w = drips.n[i]!; if (w === 0) continue;
      const age = g.time - drips.from[i]!, left = W.drip.lies - age, goes = drips.goes[i]!, up = age < 0.35 ? 0.5 * Math.sin(age / 0.35 * Math.PI) : goes > 0 ? Math.min(0.9, goes * 3) : 0, size = (0.85 + 0.22 * Math.min(6, w)) * Math.min(1, left / 2), x = drips.x[i]!, z = drips.z[i]!;
      q = wax.q; q[0] = x; q[1] = up; q[2] = z; q[3] = size; q[4] = (i * 0.7) % 6.283; q[5] = 0.42 + 0.12 * Math.sin(t * 4 + i); wax.put(WHITE);
      const o = d.q; o[0] = x; o[2] = z; o[3] = 0.5 + 0.12 * Math.min(6, w); o[7] = 0.4 * Math.min(1, left / 2); d.pool(D.Glow, HOME);
    }
    for (let i = 0; i < g.level.arenaLamps.length; i++) {
      const l = g.level.arenaLamps[i]!;
      if (l.lit) { const k = Math.min(1, (wake.till[i]! - g.time) / 3); d.push(D.Shock, l.x, 0, l.z, W.lamp.reach, 0, 1, 0.05, FLAME, 0.2 * k, 0, 0.02); d.push(D.Glow, l.x, 0, l.z, W.lamp.reach, 0, 1, 0, FLAME, 0.10 * k, 0, 0); }
      else if (l.progress > 0) d.push(D.Shock, l.x, 0, l.z, W.lamp.near + 0.2, 0, 1, 0.12, DAWN, 0.5 * l.progress, 0, 0.02);
      else if (rnd() < dt * 1.4) p.spawn(smoke, l.x + spread(0.1), 1.05, l.z + spread(0.1), 0, 0.5, 0, 0.6);
    }
    lych.end(warm); bier.end(warm); foot.end(warm); rings.end(warm); wax.end(warm);
  }
}
