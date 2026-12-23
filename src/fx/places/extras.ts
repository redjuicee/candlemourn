/**
 * What the rooms that are only there on some nights look like, over and above what the kit has put there (data/extras.ts): what stands in them and
 * was made in code (extraart.ts), what moves when somebody touches it, and the water, chaff, frost and music. Reads `extras` and Ev.Room (systems/extras.ts).
 * There is one of these only in a level that has such a room, with two draws for each.
 */
import { Ev } from '../../core/events.ts';
import { smooth, TAU } from '../../core/math.ts';
import type { View } from '../../engine/view.ts';
import { EXTRA as K, Extra, MARKS } from '../../game/data/extras.ts';
import type { Game } from '../../game/game.ts';
import { extras as X, RoomNews } from '../../game/systems/extras.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import { Props } from '../nights/props.ts';
import { burn } from '../nights/small.ts';
import { FLAME, type Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import { drop, dust, ember, goldMote, hotSpark, smoke } from '../recipes.ts';
import { makeNoise } from '../textures.ts';
import { laid, moving, MOVING, standing } from './extraart.ts';

const WHITE: Rgb = [1, 1, 1], BURNT: Rgb = [0.10, 0.08, 0.07], COLD: Rgb = [0.4, 0.58, 0.8], FOAM: Rgb = [0.42, 0.62, 0.66], WARM: Rgb = [1.7, 0.9, 0.35], HOT: Rgb = [1.5, 0.8, 0.3], BLACK: Rgb = [0, 0, 0];
const breeze: Spec = { kind: P.Smoke, color: [0.34, 0.42, 0.54], life: 0.9, size: 0.2, end: 0.75, gravity: 0, drag: 0.5, spin: 0.6, cover: 0.12, wobble: 0.2, soft: 0.4 };
const flake: Spec = { kind: P.Straw, color: [0.75, 0.82, 0.95], life: 0.9, size: 0.035, end: 0.03, gravity: 0.4, drag: 0.3, spin: 6, wobble: 0.6, cover: 1, vary: 0.5, soft: 0.05 };
const water: Spec = { ...drop, color: [0.26, 0.46, 0.5], life: 0.8, size: 0.075, end: 0.04, gravity: 10, vary: 0.55 };
const chaff: Spec = { kind: P.Straw, color: [0.6, 0.45, 0.2], life: 1.9, size: 0.07, end: 0.06, gravity: 0.5, drag: 1.7, spin: 5, wobble: 0.9, cover: 1, vary: 0.5, soft: 0.05 };
const wax: Spec = { ...chaff, color: [0.7, 0.6, 0.42], life: 1.1, gravity: 9, drag: 0.8, size: 0.06, end: 0.05 };
const splinter: Spec = { ...chaff, color: [0.34, 0.24, 0.13], life: 0.9, gravity: 9, drag: 0.8, size: 0.09, end: 0.08 };
const rime: Spec = { kind: P.Glow, color: [0.35, 0.52, 0.72], life: 1.6, size: 0.035, end: 0.012, gravity: -0.1, drag: 1.2, wobble: 0.5, vary: 0.5 };

export class ExtrasFx {
  private readonly fx: Fx;
  private readonly still: (Props | null)[] = []; private readonly live: (Props | null)[] = [];
  /** Seconds since the last of what comes by itself, for each room. */
  private readonly owed = new Float32Array(4);

  constructor(fx: Fx, v: View, g: Game) {
    this.fx = fx;
    const noise = makeNoise();
    for (const e of g.dungeon.extras!) {
      const a = standing(e.kind), b = moving(e.kind), n = MOVING[e.kind] ?? 0;
      const s = a ? new Props('fx room', laid(a, e.t), 1, noise, true) : null, l = b && n ? new Props('fx room parts', b, n, noise, true) : null;
      s?.add(v.scene); l?.add(v.scene); this.still.push(s); this.live.push(l);
    }
  }
  attach() { this.owed.fill(0); }
  private wx(i: number, x: number, z: number) { return X.x[i]! + X.sx[i]! * x + X.ux[i]! * z; }
  private wz(i: number, x: number, z: number) { return X.z[i]! + X.sz[i]! * x + X.uz[i]! * z; }
  /** One moving part, in the metres of the room; `turn` the same way round. */
  private put(p: Props, i: number, x: number, y: number, z: number, size: number, turn: number, glow: number, own: Rgb) {
    const q = p.q; q[0] = this.wx(i, x, z); q[1] = y; q[2] = this.wz(i, x, z); q[3] = size; q[4] = X.ux[i] ? Math.PI / 2 - turn : turn; q[5] = glow; p.put(own);
  }

  event(g: Game, n: number): boolean {
    const b = g.events; if (b.type[n] !== Ev.Room) return false;
    const fx = this.fx, p = fx.parts, i = b.b[n]!, kind = X.kind[i]!, c = b.c[n]!, ux = X.ux[i]!, uz = X.uz[i]!, x = b.x[n]!, z = b.z[n]!;
    if (c === RoomNews.Gust) { const wx = this.wx(i, 1, -3.6), wz = this.wz(i, 1, -3.6); for (let k = 0; k < 18; k++) p.spawn(breeze, wx + spread(0.8) * uz, 0.3 + rnd() * 1.4, wz + spread(0.8) * ux, ux * (5 + rnd() * 3), spread(0.2), uz * (5 + rnd() * 3), 1, rnd() * 0.8); for (let k = 0; k < 26; k++) p.spawn(flake, wx + spread(0.8) * uz, 0.3 + rnd() * 1.5, wz + spread(0.8) * ux, ux * (6 + rnd() * 4), spread(0.4), uz * (6 + rnd() * 4), 1, rnd() * 0.9); return true; }
    if (c === RoomNews.Warn) { const wx = this.wx(i, 1, 0), wz = this.wz(i, 1, 0); fx.stamp(D.WarnLine, this.wx(i, 1, -3.8), 0, this.wz(i, 1, -3.8), K.gust.half, ux, uz, 9, COLD, 0.55, 0, K.gust.warn); p.burst(flake, 6, this.wx(i, 1, -3.4), 1.7, this.wz(i, 1, -3.4), 0.4, 1, 0.2); void wx; void wz; return true; }
    if (c === RoomNews.Mark) { const m = MARKS[b.v[n]!]!, mx = this.wx(i, m[0], m[1]), mz = this.wz(i, m[0], m[1]); p.burst(goldMote, 14, mx, 0.4, mz, 0.3, 1, 1.3); fx.stamp(D.Shock, mx, 0, mz, 1.3, 0, 1, 0.25, WARM, 0.7, 0, 0.6); fx.lights.flash(mx, 0.8, mz, FLAME, 6, 5, 0.5); return true; }
    if (c === RoomNews.Lands) {
      const lx = this.wx(i, K.loft.x, K.loft.z), lz = this.wz(i, K.loft.x, K.loft.z);
      for (let k = 0; k < 60; k++) p.spawn(wax, lx + spread(2.2), 0.3 + rnd() * 0.4, lz + spread(1.8), spread(3), 1.5 + rnd() * 3, spread(3));
      p.ring(dust, 22, lx, 0.2, lz, 1.4, 3, 0.5, 1.2); fx.stamp(D.Shock, lx, 0, lz, 3.4, 0, 1, 0.3, WARM, 0.5, 0.3, 0.5); fx.stamp(D.Cracks, lx, 0, lz, 2, 0, 1, 0, BLACK, 0, 0.7, 7); return true;
    }
    if (c !== RoomNews.Done) return true;
    switch (kind) {
      case Extra.Infirmary: p.burst(goldMote, 18, x, 1, z, 0.8, 0.8, 0.7); fx.lights.flash(x, 1.6, z, FLAME, 7, 9, 1.2); break;
      case Extra.Eels: p.burst(water, 34, this.wx(i, 0, -3.1), 0.6, this.wz(i, 0, -3.1), 0.9, 2.4, 2.6, ux * 2.5, uz * 2.5); fx.stamp(D.Ripple, this.wx(i, 0, -1), 0, this.wz(i, 0, -1), 3.4, 0, 1, 0.8, FOAM, 0.6, 0.4, 2.2); break;
      case Extra.Chaff: p.burst(hotSpark, 16, this.wx(i, -2.2, -0.2), 0.4, this.wz(i, -2.2, -0.2), 0.3, 2.2, 1.4); for (let k = 0; k < 40; k++) p.spawn(chaff, this.wx(i, 0.6 + spread(2.2), 0.2 + spread(2.2)), 0.15, this.wz(i, 0.6 + spread(2.2), 0.2 + spread(2.2)), spread(1.4), 1.5 + rnd() * 2.4, spread(1.4), 1, 0.35 + rnd() * 0.4); fx.stamp(D.Scorch, this.wx(i, 0.6, 0.2), 0, this.wz(i, 0.6, 0.2), 2.8, 0, 1, 0, HOT, 0.9, 0.9, 9, 0.5); break;
      case Extra.Well: p.burst(water, 16, this.wx(i, 0, -1.3), 1, this.wz(i, 0, -1.3), 0.25, 1.4, 1.6); fx.stamp(D.Shock, x, 0, z, 4.5, 0, 1, 0.2, COLD, 0.5, 0, 0.9); break;
      case Extra.Maps: for (let k = 0; k < 40; k++) p.spawn(goldMote, this.wx(i, spread(3), spread(2.4)), 0.1, this.wz(i, spread(3), spread(2.4)), 0, 0.6 + rnd(), 0, 1.2, rnd() * 0.6); fx.lights.flash(X.x[i]!, 1.6, X.z[i]!, FLAME, 14, 10, 1.4); break;
      case Extra.Music: fx.stamp(D.Shock, x, 0, z, K.music.reach, 0, 1, 0.2, WARM, 0.6, 0, 1.1); break;
      case Extra.Font: {
        const fx0 = this.wx(i, 0, -1.35), fz0 = this.wz(i, 0, -1.35);
        p.burst(rime, 30, fx0, 1, fz0, 0.4, 2, 1.4); p.burst(water, 14, fx0, 1, fz0, 0.3, 1.6, 2.4); fx.stamp(D.Cracks, X.x[i]!, 0, X.z[i]!, 3.6, 0, 1, 0, BLACK, 0, 0.8, 9); fx.stamp(D.Shock, fx0, 0, fz0, K.font.reach + 1, 0, 1, 0.22, COLD, 0.9, 0, 0.7); fx.lights.flash(fx0, 1.4, fz0, COLD, 9, 8, 0.7);
        for (let k = 0; k < 50; k++) p.spawn(rime, this.wx(i, spread(3.4), spread(3.2)), 0.05, this.wz(i, spread(3.4), spread(3.2)), 0, 0.4 + rnd() * 0.7, 0, 1.3, rnd() * 0.5); break;
      }
      case Extra.Logs: p.burst(splinter, 24, this.wx(i, 0, -2.6), 0.9, this.wz(i, 0, -2.6), 0.6, 2, 2, ux * 2, uz * 2); break;
    }
    return true;
  }

  frame(_v: View, g: Game, alpha: number, warm: boolean) {
    void alpha;
    const fx = this.fx, p = fx.parts, t = fx.time;
    for (let i = 0; i < X.count; i++) {
      const kind = X.kind[i]!, s = this.still[i], l = this.live[i], at = X.at[i]!, since = at < 0 ? -1 : g.time - at, near = Math.abs(X.x[i]! - fx.px) < 20 && Math.abs(X.z[i]! - fx.pz) < 20;
      // The chaff is black when it has burnt.
      if (s) { s.begin(); if (near || warm) { const q = s.q; q[0] = X.x[i]!; q[1] = 0; q[2] = X.z[i]!; q[3] = 1; q[4] = 0; q[5] = kind === Extra.Music ? (since >= 0 ? 1.7 : 0.9) : 0.8; s.put(kind === Extra.Chaff && since > 1.2 ? BURNT : WHITE); } s.end(warm); }
      if (l) { l.begin(); if (near || warm) this.moves(l, i, kind, g, since); l.end(warm); }
      if (!near) continue;
      this.owed[i] = this.owed[i]! + fx.dt;
      if (kind === Extra.Chaff && since > K.chaff.warn - 0.2 && since < K.chaff.lasts + 0.4) {
        const up = smooth(K.chaff.warn - 0.2, K.chaff.warn + 0.5, since) * (1 - smooth(K.chaff.lasts - 0.8, K.chaff.lasts + 0.4, since)), q = p.q;
        for (let k = 0; k < 26; k++) { const a = k * 2.4, r = 2.6 * Math.sqrt((k + 0.5) / 26), h = up * (0.7 + 0.9 * ((k * 0.618) % 1)) * (0.8 + 0.3 * Math.sin(t * 7 + k)); q[0] = this.wx(i, 0.6 + Math.sin(a) * r, 0.2 + Math.cos(a) * r); q[1] = 0.05; q[2] = this.wz(i, 0.6 + Math.sin(a) * r, 0.2 + Math.cos(a) * r); q[3] = 0; q[5] = 0; q[6] = 0.42 * h; q[7] = 1.5 * h; q[8] = 0.8 * up; q[9] = (k * 0.37) % 1; burn(fx, HOT); }
        fx.lights.hold(7700 + i, this.wx(i, 0.6, 0.2), 1.6, this.wz(i, 0.6, 0.2), FLAME, 16 * up, 10);
        if (this.owed[i]! > 0.05) { this.owed[i] = 0; p.spawn(ember, this.wx(i, 0.6 + spread(2.4), 0.2 + spread(2.4)), 0.8, this.wz(i, 0.6 + spread(2.4), 0.2 + spread(2.4)), spread(0.5), 1.5 + rnd(), spread(0.5)); p.spawn(smoke, this.wx(i, 0.6 + spread(2), 0.2 + spread(2)), 1.3, this.wz(i, 0.6 + spread(2), 0.2 + spread(2)), 0, 1, 0); }
      } else if (kind === Extra.Music && since >= 0 && since < K.music.sits && this.owed[i]! > 0.14) { this.owed[i] = 0; p.spawn(goldMote, this.wx(i, -1 + spread(0.6), -3.3), 1.6, this.wz(i, -1 + spread(0.6), -3.3), X.ux[i]! * 0.6 + spread(0.3), 0.7, X.uz[i]! * 0.6 + spread(0.3), 1.5); }
      else if (kind === Extra.Lock && X.front[i]! >= 0 && this.owed[i]! > 0.03) { this.owed[i] = 0; const f = X.front[i]! - 4, w = f > 4 ? 1.8 : 3.3; for (let k = 0; k < 5; k++) p.spawn(water, this.wx(i, spread(w), f + 0.4), 0.5 + rnd() * 0.4, this.wz(i, spread(w), f + 0.4), X.ux[i]! * 4 + spread(1), 1.5 + rnd() * 2, X.uz[i]! * 4 + spread(1)); if (rnd() < 0.4) fx.stamp(D.Ripple, this.wx(i, spread(w * 0.7), f - 0.6), 0, this.wz(i, spread(w * 0.7), f - 0.6), 1.6, 0, 1, 0.9, FOAM, 0.6, 0.4, 1.6); }
      else if (kind === Extra.Logs && X.front[i]! >= 0 && this.owed[i]! > 0.05) { this.owed[i] = 0; const f = X.front[i]! - 4; p.spawn(dust, this.wx(i, spread(1.5), f), 0.2, this.wz(i, spread(1.5), f), 0, 0.3, 0); p.spawn(splinter, this.wx(i, spread(1.3), f), 0.4, this.wz(i, spread(1.3), f), spread(2), 2, spread(2)); }
      else if (kind === Extra.Loft && since < 0 && this.owed[i]! > 1.7) { this.owed[i] = 0; p.spawn(drop, this.wx(i, spread(1.8), 0.2 + spread(1.5)), 2.7, this.wz(i, spread(1.8), 0.2 + spread(1.5)), 0, 0, 0); }
    }
  }

  private moves(l: Props, i: number, kind: number, g: Game, since: number) {
    const t = this.fx.time;
    switch (kind) {
      case Extra.Infirmary: {
        // They stand open and tremble, bang wide in the gust, and are shut for good when she has been at them.
        const k = g.time - X.gust[i]!, blow = k > K.gust.warn && k < K.gust.warn + K.gust.blows ? 1 : 0, coming = k < K.gust.warn ? k / K.gust.warn : 0;
        const open = since >= 0 ? 2.5 * (1 - smooth(0, 0.35, since)) : 2.5 + 0.06 * Math.sin(t * 1.7) + coming * 0.16 * Math.sin(t * 31) - blow * (0.3 + 0.14 * Math.sin(t * 40)), other = X.ux[i] ? Math.PI : 0;
        this.put(l, i, 0.35, 1.78, -3.72, 1, other - open, 0, WHITE); this.put(l, i, 1.65, 1.78, -3.72, 1, Math.PI + other + open, 0, WHITE); break;
      }
      case Extra.Loft: { const f = K.loft.falls, k = since < 0 ? 0 : Math.min(1, since / f), y = 3.0 - 2.72 * k * k; this.put(l, i, K.loft.x, y, K.loft.z, 1, 0.012 * Math.sin(t * 0.9) * (1 - k) + (k >= 1 ? 0.05 : 0), 0, WHITE); break; }
      case Extra.Eels: {
        if (since < 0) { for (let k = 0; k < 4; k++) this.put(l, i, -1.05 + k * 0.7, 0.42 + 0.03 * Math.sin(t * 2 + k * 2), -3.3, 0.55, 1.57 + 0.25 * Math.sin(t * 1.3 + k), 0, WHITE); break; }
        if (since > 9) break;
        for (let k = 0; k < 22; k++) {
          const a = -1.25 + 2.5 * ((k * 0.618) % 1), go = Math.max(0, since - k * 0.035), r = Math.min(8.5, go * (2.3 + 1.6 * ((k * 0.37) % 1))), wig = 0.35 * Math.sin(since * 11 + k * 1.9);
          const x = Math.max(-3.5, Math.min(3.5, Math.sin(a) * r)), z = -2.9 + Math.cos(a) * r * 0.95, away = z > 3.6 ? 1 : 0;
          this.put(l, i, away ? x * 0.42 : x, 0.02, z, (0.95 + 0.3 * ((k * 0.77) % 1)) * (1 - smooth(6, 9, since)), a * 0.7 + wig, 0, WHITE);
        }
        break;
      }
      case Extra.Lock: {
        const f = X.front[i]!; if (f < 0) break;
        const z = f - 4, size = smooth(0.5, 2, f) * (1 - smooth(10.5, 13, f));
        for (let k = 0; k < 7; k++) { const x = -3 + k, out = z > 3.7 && Math.abs(x) > 1.4; if (!out) this.put(l, i, x, -0.02, z + 0.14 * Math.sin(k * 2.1 + t * 6), size * (0.96 + 0.13 * Math.sin(k * 1.7 + t * 9)), 0, 0, WHITE); if (z > -2 && !(z - 1.5 > 3.7 && Math.abs(x) > 1.4)) this.put(l, i, x, -0.04, z - 1.35, size * 0.6, 0, 0, WHITE); }
        break;
      }
      case Extra.Well: { const k = since < 0 ? 0 : smooth(0, 0.5, since); this.put(l, i, 0, 0.32 + 0.5 * k + 0.02 * Math.sin(t * 1.4), -1.35, 1, 0.3 * Math.sin(t * 0.7), 0, WHITE); break; }
      case Extra.Maps: for (let k = 0; k < MARKS.length; k++) { const m = MARKS[k]!, on = (X.marks[i]! >> k) & 1; this.put(l, i, m[0], 0.02, m[1], 1.25, k, on, WHITE); if (on) { const q = this.fx.parts.q; q[0] = this.wx(i, m[0], m[1]); q[1] = 0.32; q[2] = this.wz(i, m[0], m[1]); q[3] = 0; q[5] = 0; q[6] = 0.075; q[7] = 0.24; q[8] = 1; q[9] = k * 0.19; burn(this.fx, HOT); this.fx.lights.hold(7710 + i * 8 + k, q[0]!, 0.6, q[2]!, FLAME, 1.6, 3); } } break;
      case Extra.Font: { const k = since < 0 ? 0 : smooth(0, 0.3, since), gone = since < 0 ? 0 : smooth(1.5, 6, since); for (let n = 0; n < 6; n++) { const a = (n / 6) * TAU, own = (n * 0.618) % 1, r = k * (0.02 + 0.09 * own); this.put(l, i, Math.sin(a + 0.52) * r, 0.955 - 0.03 * k - 0.05 * gone, -1.35 + Math.cos(a + 0.52) * r, 1 - k * (0.14 + 0.2 * own) - 0.3 * gone, a + (X.ux[i] ? TAU / 6 : 0) + k * (own - 0.5) * 0.9, 0, WHITE); } break; }
      case Extra.Logs: {
        const f = X.front[i]!;
        if (since >= 0 && f < 0) { this.put(l, i, 0.1, 0.21, -3.6, 1, 0.07, 0, WHITE); break; }
        // Three, two between them, and three again: eight, and the last of the lowest row stays.
        for (let n = 0, row = 0; row < 3; row++) for (let k = 0; k < (row === 1 ? 2 : 3); k++, n++) {
          const z0 = -2.78 - k * 0.42 - (row === 1 ? 0.21 : 0), y0 = 0.21 + row * 0.36;
          if (since < 0) { this.put(l, i, 0.05 * ((n * 7) % 3) - 0.05, y0, z0, 1, 0.02 * ((n % 3) - 1), 0, WHITE); continue; }
          if (n === 2) { this.put(l, i, 0.1, 0.21, -3.6, 1, 0.07, 0, WHITE); continue; }
          const z = f - 4 - n * 0.62, z1 = Math.max(z0, z), roll = z1 > z0 ? 1 : 0, fall = Math.max(0.21, y0 - Math.max(0, z1 - z0) * 0.9), hop = roll * 0.12 * Math.abs(Math.sin(z1 * 2.1 + n));
          this.put(l, i, 0.1 * Math.sin(n * 2.4), fall + hop, z1, z1 > 3 ? 0.98 - 0.98 * smooth(6.5, 7.9, z1) : 1, 0.12 * Math.sin(z1 * 0.8 + n) * roll + (roll && Math.floor(z1 * 1.5 + n) % 2 ? Math.PI : 0), 0, WHITE);
        }
        break;
      }
    }
  }
}
