/**
 * What the Top Orchard looks like: the trees in blossom, their lanterns, apples on the ground, in her arms, in their aprons and in the cart, the
 * frost, and what happens to all of them. Reads `picking` (game/jobs/orchard.ts) and Ev.Job with OrchardDoes.
 */
import { Ev } from '../../core/events.ts';
import { lerp, smooth, TAU } from '../../core/math.ts';
import type { View } from '../../engine/view.ts';
import { Model, Transform } from '../../game/components.ts';
import { ORCHARD as K } from '../../game/data/jobs2.ts';
import type { Game } from '../../game/game.ts';
import { Apple, coldAt, OrchardDoes as Does, picking as O } from '../../game/jobs/orchard.ts';
import { Tile } from '../../world/types.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import { Props } from '../nights/props.ts';
import { small } from '../nights/small.ts';
import type { Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import { flash, goldMote, hotSpark, wisp } from '../recipes.ts';
import { makeNoise } from '../textures.ts';
import { appleGeometry, Frost, HANGS, lanternGeometry, Trees, TRUNK } from './orchardart.ts';

const RED: Rgb = [0.62, 0.05, 0.035], RUSSET: Rgb = [0.66, 0.17, 0.05], GOLDEN: Rgb = [0.62, 0.40, 0.09], WHITE: Rgb = [1, 1, 1], ICE: Rgb = [0.42, 0.62, 0.85], PETAL: Rgb = [0.72, 0.58, 0.58], WARM: Rgb = [2.0, 0.95, 0.30], FLAME: Rgb = [2.6, 1.15, 0.34], DARKEN: Rgb = [0, 0, 0];
const SKINS: readonly Rgb[] = [RED, RUSSET, RED, GOLDEN];
const petal: Spec = { kind: P.Straw, color: PETAL, life: 4.2, size: 0.085, end: 0.075, gravity: 0.42, drag: 1.4, spin: 3, wobble: 0.7, cover: 1, vary: 0.35, soft: 0.05 };
const rime: Spec = { kind: P.Glow, color: [0.30, 0.46, 0.66], life: 2.2, size: 0.03, end: 0.012, gravity: -0.10, drag: 0.8, wobble: 0.45, vary: 0.5 };
const breath: Spec = { kind: P.Smoke, color: [0.55, 0.64, 0.74], life: 2.6, size: 0.5, end: 1.7, gravity: -0.03, drag: 1.2, cover: 0.09, wobble: 0.2, soft: 0.7 };
const shiver: Spec = { kind: P.Spark, color: [0.7, 0.95, 1.25], life: 0.5, size: 0.02, end: 0.008, gravity: 7, drag: 2, stretch: 0.03, vary: 0.4 };
const L = O.lit.length;
/** Where apples lie in the cart, metres from its middle, along it, across and up: rows of a heap. */
const HEAP: readonly (readonly [number, number, number])[] = [];
{ const h = HEAP as (readonly [number, number, number])[]; for (const [n, m, y, s] of [[5, 3, 0, 0.27], [4, 2, 0.19, 0.27], [3, 1, 0.36, 0.27]] as const) for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) h.push([(i - (n - 1) / 2) * s, (k - (m - 1) / 2) * s, y]); for (let i = 0; h.length < K.goal; i++) h.push([Math.sin(i * 2.4) * (0.55 + (i % 3) * 0.12), Math.cos(i * 2.4) * 0.42, 0.05 + (i % 2) * 0.12]); }
/** Height of its boards, and which way it stands (world/jobs.ts). */
export const CART = { floor: 0.98 };

export class OrchardFx {
  private readonly fx: Fx; private readonly frost: Frost; private readonly trees: Trees; private readonly lanterns: Props; private readonly apples: Props;
  /** How bright each lantern is, and how it swings since somebody was at it; how cold each tree. */
  private readonly shine = new Float32Array(L); private readonly swing = new Float32Array(L); private readonly cold = new Float32Array(L);
  /** When each apple in the cart got there. Rime, petals and breath still owed to the air. */
  private readonly put = new Float32Array(K.goal + 8); private readonly owed = new Float32Array(3); private seen = 0; private turn = 0;
  private laid = false;

  constructor(fx: Fx, v: View) {
    this.fx = fx;
    const noise = makeNoise();
    this.frost = new Frost(noise); this.trees = new Trees(noise, L);
    this.lanterns = new Props('fx lanterns', lanternGeometry(), L, noise, true); this.apples = new Props('fx apples', appleGeometry(), 96, noise, true);
    this.frost.add(v.scene); this.trees.add(v.scene); this.lanterns.add(v.scene); this.apples.add(v.scene);
  }
  attach(g: Game) { this.laid = false; this.shine.fill(0); this.swing.fill(0); this.cold.fill(0); this.put.fill(-9); this.seen = 0; this.turn = g.dungeon.job?.marks[0]?.rot ?? 0; }

  event(g: Game, i: number): boolean {
    const b = g.events; if (b.type[i] !== Ev.Job || b.c[i]! < Does.Lit) return false;
    const fx = this.fx, p = fx.parts, x = b.x[i]!, z = b.z[i]!, n = b.b[i]!;
    switch (b.c[i]) {
      case Does.Lit:
        this.swing[n] = 1; p.burst(hotSpark, 12, x, HANGS, z, 0.1, 1.8, 1.6); p.burst(goldMote, 16, x, HANGS, z, 0.4, 1.5, 0.8); p.spawn(flash, x, HANGS, z, 0, 0, 0, 1.4);
        p.burst(petal, 12, x + TRUNK * 0.6, 2.3, z + TRUNK * 0.6, 0.9, 0.9, 0.4);
        fx.stamp(D.Shock, x, 0, z, K.warm, 0, 1, 0.5, WARM, 0.5, 0, 0.7); fx.lights.flash(x, HANGS, z, FLAME, 9, 7, 0.5);
        return true;
      case Does.Out:
        this.swing[n] = 1; for (let k = 0; k < 6; k++) p.spawn(wisp, x + spread(0.05), HANGS + 0.1, z + spread(0.05), spread(0.1), 0.5, spread(0.1), 1.8, k * 0.12);
        p.burst(rime, 14, x, HANGS, z, 0.5, 0.8, 0.2); fx.stamp(D.Dark, x, 0, z, 2.6, 0, 1, 0, DARKEN, 0, 0.35, 0.8);
        return true;
      case Does.Falls: p.burst(petal, 7, x, 1.9, z, 0.4, 0.5, 0.1); return true;
      case Does.Picked: p.burst(goldMote, 6, x, 0.3, z, 0.12, 0.9, 1.3); fx.stamp(D.Shock, x, 0, z, 0.7, 0, 1, 0.3, WARM, 0.35, 0, 0.3); return true;
      case Does.InCart: { const k = Math.min(n - 1, K.goal - 1); if (k >= 0) this.put[k] = fx.time; p.burst(goldMote, 5, x, 1.5, z, 0.35, 0.8, 1.1); if (n % 10 === 0) { p.burst(goldMote, 26, x, 1.5, z, 0.7, 2, 1.6); fx.stamp(D.Shock, x, 0, z, 3.4, 0, 1, 0.5, WARM, 0.6, 0, 0.7); } return true; }
      case Does.Knocked: p.burst(petal, 3, x, 1.2, z, 0.2, 1.4, 1.2); p.burst(hotSpark, 3, x, 1.1, z, 0.1, 1.5, 1.5); return true;
      case Does.Stolen: p.burst(rime, 5, x, 0.6, z, 0.2, 0.7, 0.8); fx.stamp(D.Shock, x, 0, z, 0.9, 0, 1, 0.3, ICE, 0.4, 0, 0.35); return true;
      case Does.Lost: p.ring(breath, 5, x, 0.5, z, 0.3, 0.8, 0.3); p.burst(rime, 10, x, 0.8, z, 0.4, 1, 0.8); return true;
      case Does.Bites: p.burst(shiver, 7, x, 0.4, z, 0.35, 1.3, 1.6); p.spawn(breath, x, 1.5, z, spread(0.1), 0.3, spread(0.1), 0.5); return true;
      case Does.Won: p.burst(goldMote, 60, x, 1.5, z, 1, 3.2, 2.4); fx.lights.flash(x, 2, z, FLAME, 26, 16, 1.6); fx.stamp(D.Shock, x, 0, z, O.r, 0, 1, 0.3, WARM, 0.8, 0, 1.6); return true;
      case Does.Frozen: for (let k = 0; k < 70; k++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * O.r; p.spawn(rime, x + Math.sin(a) * r, 0.2, z + Math.cos(a) * r, 0, 0.6 + rnd(), 0, 1.7, rnd() * 0.8); } return true;
      default: return true;
    }
  }

  private apple(x: number, y: number, z: number, size: number, skin: number, turn: number) { const q = this.apples.q; q[0] = x; q[1] = y; q[2] = z; q[3] = size; q[4] = turn; q[5] = 0; this.apples.put(SKINS[skin & 3]!); }

  frame(_v: View, g: Game, alpha: number, warm: boolean) {
    const fx = this.fx, p = fx.parts, t = fx.time, dt = fx.dt, { frost, trees, lanterns, apples } = this;
    if (!this.laid) { this.laid = true; const d = g.dungeon; frost.lay((x, z) => { const k = d.tile[Math.floor(z) * d.w + Math.floor(x)]; return k === Tile.Floor || k === Tile.Gate; }); for (let i = 0; i < L; i++) this.shine[i] = O.lit[i]!; } // alloc-ok: once, the first picture of it
    frost.frame(dt);
    (trees.hero.value as { set(x: number, y: number, z: number): void }).set(fx.px, 1, fx.pz); trees.time.value = t;
    lanterns.begin(); apples.begin();
    for (let i = 0; i < L; i++) {
      const x = O.tx[i]!, z = O.tz[i]!, lit = O.lit[i] === 1, warmth = O.warm[i]!, kindle = O.kindled[i]!, out = O.snuffed[i]!;
      // It gutters while somebody is at it, and as the frost gets to it.
      const flutter = 1 - 0.25 * Math.max(out, 1 - warmth) * (1 + Math.sin(t * 23 + i * 5) * Math.sin(t * 9.1 + i)), want = lit ? (0.35 + 0.65 * warmth) * (1 - 0.5 * out) * flutter : kindle * 0.35;
      this.shine[i] = this.shine[i]! + (want - this.shine[i]!) * Math.min(1, dt * 9);
      this.cold[i] = this.cold[i]! + ((coldAt(x + TRUNK, z + TRUNK) ? 1 : 0) - this.cold[i]!) * Math.min(1, dt * 0.8);
      if (out > 0 && lit) this.swing[i] = Math.max(this.swing[i]!, 0.6);
      this.swing[i] = Math.max(0.12, this.swing[i]! - dt * 0.7);
      const s = this.shine[i]!, w = this.swing[i]! * 0.14, sx = Math.sin(t * 3.1 + i) * w, sz = Math.cos(t * 2.7 + i * 2) * w;
      trees.put(i, x, z, ((i * 37) % 11) * 0.028 - 0.14, 0.94 + ((i * 7) % 5) * 0.035, s, this.cold[i]!);
      const q = lanterns.q; q[0] = x + sx; q[1] = HANGS; q[2] = z + sz; q[3] = 1; q[4] = 0.5 + i; q[5] = s * 1.9; lanterns.put(WHITE);
      if (s > 0.05) { small(fx, x + sx, HANGS - 0.1, z + sz, 0.13 * s + 0.03, 0.34 * s + 0.05, 1.5, 0.1 + i * 0.07, 0, 0, FLAME); p.show(P.Glow, WARM, 0.17 * s, x + sx, HANGS, z + sz, 0, 1, 0, 1.15, 1.15, 0.3 + i, 0.35); fx.decals.push(D.Glow, x, 0, z, K.warm * 0.95, 0, 1, 0, WARM, 0.05 * s, 0, 0); }
      // How far she is with it, and how far somebody else is.
      if (!lit) { fx.decals.push(D.Hearth, x, 0, z, 0.85, 0, 1, 0, ICE, 0.35 + 0.15 * Math.sin(t * 3 + i), 0, 0); if (kindle > 0.01) fx.decals.push(D.Progress, x, 0, z, 1.25, 0, 1, 0, WARM, 1.2, 0, kindle); }
      else if (out > 0.02) fx.over.push(D.Progress, x, 0, z, 1.35, 0, 1, 0, ICE, 1.5, 0, 1 - out);
    }
    trees.end(L);
    this.lie(g, alpha, t);
    this.heap(t);
    this.air(g, dt);
    lanterns.end(warm); apples.end(warm);
  }

  /** On the ground, on the way down, and in somebody's apron. */
  private lie(g: Game, alpha: number, t: number) {
    const fx = this.fx;
    for (let k = 0; k < O.is.length; k++) {
      const is = O.is[k]!; if (is === Apple.None) continue;
      const x = O.ax[k]!, z = O.az[k]!, age = g.time - O.from[k]!;
      if (is === Apple.Falling) {
        const rolls = O.tree[k]! < 0, u = Math.min(1, age / (rolls ? K.apples.again : K.apples.falls));
        this.apple(lerp(O.fx[k]!, x, u), rolls ? 0.13 + Math.sin(u * 3.14) * 1.1 : 0.13 + (1 - u * u) * 2.1, lerp(O.fz[k]!, z, u), 1.1, k, u * 7);
      } else if (is === Apple.Lies) {
        const hop = O.tree[k]! >= 0 ? Math.max(0, Math.sin(Math.min(1, (age - K.apples.falls) * 4) * 3.14)) * 0.16 : 0;
        this.apple(x, 0.13 + hop, z, 1.15, k, k);
        fx.decals.push(D.Glow, x, 0, z, 0.62, 0, 1, 0, WARM, 0.20 + 0.07 * Math.sin(t * 2.6 + k), 0, 0);
      } else {
        const e = g.world.deref(O.by[k]!); if (e < 0) continue;
        const a = Transform.rot[e]!, ex = lerp(Transform.px[e]!, Transform.x[e]!, alpha), ez = lerp(Transform.pz[e]!, Transform.z[e]!, alpha);
        this.apple(ex + Math.sin(a) * 0.35, Transform.y[e]! + 1.0 * Model.scale[e]!, ez + Math.cos(a) * 0.35, 1.25, k, a);
        fx.over.push(D.Hearth, ex, 0, ez, 0.8, 0, 1, 0, RED_LINE, 0.9 + 0.3 * Math.sin(t * 9), 0, 0);
      }
    }
    // Hers go in the crook of the arm, one on the other.
    const a = Transform.rot[g.player]!, fxx = Math.sin(a), fz = Math.cos(a), stride = Math.sin(t * 9) * 0.015;
    for (let i = 0; i < O.carried; i++) { const side = -0.20 - (i % 2) * 0.17, f = 0.30 + (i % 2) * 0.03, y = 1.12 + (i >> 1) * 0.19 + stride; this.apple(fx.px + fxx * f + fz * side, fx.py + y, fx.pz + fz * f - fxx * side, 0.92, i, a + i); }
  }
  /** In the cart: each comes in from her arms in a small arc. */
  private heap(t: number) {
    const fx = this.fx, c = Math.cos(this.turn), s = Math.sin(this.turn), n = Math.min(O.cart, HEAP.length);
    if (n < this.seen) for (let i = n; i < this.seen; i++) this.put[i] = -9;
    this.seen = n;
    for (let i = 0; i < n; i++) {
      const h = HEAP[i]!, u = smooth(0, 0.28, t - this.put[i]!), x = O.cartX + h[1] * c + h[0] * s, z = O.cartZ - h[1] * s + h[0] * c, y = CART.floor + 0.13 + h[2];
      if (u >= 1) this.apple(x, y, z, 1, i, i * 1.7); else this.apple(lerp(fx.px, x, u), lerp(fx.py + 1.1, y, u) + Math.sin(u * 3.14) * 0.7, lerp(fx.pz, z, u), 1, i, u * 6);
    }
    if (O.carried > 0 && O.over === 0) { const k = 0.75 + 0.25 * Math.sin(t * 4); fx.decals.push(D.Hearth, O.cartX, 0, O.cartZ, K.apples.cart, 0, 1, 0, WARM, 0.55 * k * (0.4 + 0.15 * O.carried), 0, 0); }
  }
  /** Rime along the edge of the frost, petals out of the trees, and her breath. */
  private air(g: Game, dt: number) {
    const p = this.fx.parts, o = this.owed, fx = this.fx;
    o[0] = Math.min(6, o[0]! + dt * 34 * p.share); o[1] = Math.min(4, o[1]! + dt * 7 * p.share); o[2] = o[2]! + dt;
    while (o[0]! >= 1) {
      o[0] = o[0]! - 1; const a = rnd() * TAU, r = O.ring + rnd() * rnd() * 5, x = O.x + Math.sin(a) * r, z = O.z + Math.cos(a) * r;
      if ((x - fx.px) ** 2 + (z - fx.pz) ** 2 > 260 || !coldAt(x, z)) continue;
      p.spawn(rime, x, 0.08 + rnd() * 0.5, z, spread(0.15), 0.15 + rnd() * 0.3, spread(0.15)); if (rnd() < 0.16) p.spawn(breath, x, 0.25, z, -Math.sin(a) * 0.35, 0.02, -Math.cos(a) * 0.35);
    }
    while (o[1]! >= 1) { o[1] = o[1]! - 1; const i = Math.floor(rnd() * L); p.spawn(petal, O.tx[i]! + TRUNK + spread(1.4), 1.9 + rnd() * 0.9, O.tz[i]! + TRUNK + spread(1.4), 0.25 + spread(0.2), 0, 0.15 + spread(0.2)); }
    if (o[2]! > 1.9 && !g.ps.dead) { o[2] = 0; const a = Transform.rot[g.player]!; p.spawn(breath, fx.px + Math.sin(a) * 0.3, fx.py + 1.62, fx.pz + Math.cos(a) * 0.3, Math.sin(a) * 0.4, 0.15, Math.cos(a) * 0.4, 0.28); }
  }
}
const RED_LINE: Rgb = [1.4, 0.32, 0.10];
