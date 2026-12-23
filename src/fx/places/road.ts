/**
 * What the Long Way Home looks like beside the kit of its place: a finger post in every lane with an arm for each gate, Tobit's cart, and the houses at
 * the top, whose windows come on when `level.arenaLamps[i].lit` says so. Nothing here moves by itself but the cart's lantern and the windows' light.
 */
import { clamp, damp } from '../../core/math.ts';
import type { View } from '../../engine/view.ts';
import { AreaId } from '../../game/ids.ts';
import type { Game } from '../../game/game.ts';
import type { Fx } from '../index.ts';
import type { JobFx } from '../jobs.ts';
import { Props } from '../nights/props.ts';
import { HOME, type Rgb } from '../palette.ts';
import { P, rnd, spread } from '../particles.ts';
import { smoke } from '../recipes.ts';
import { makeNoise } from '../textures.ts';
import { ARM, armGeometry, cartGeometry, houseGeometry, postGeometry } from './roadart.ts';

const WHITE: Rgb = [1, 1, 1];
/** By AreaId: slates, tiles from the kiln by the weir, thatch, lead, snow. */
const ROOFS: readonly Rgb[] = [[0.085, 0.095, 0.115], [0.17, 0.085, 0.06], [0.24, 0.185, 0.10], [0.11, 0.115, 0.125], [0.55, 0.62, 0.72]];
/** Farther than that nobody sees them. */
const FAR = 30, HOUSES = 5;

export class RoadFx implements JobFx {
  private readonly fx: Fx; private readonly post: Props; private readonly arm: Props; private readonly cart: Props; private readonly house: Props;
  /** How bright each window is. */
  private readonly shine = new Float32Array(HOUSES);
  constructor(fx: Fx, v: View) {
    this.fx = fx; const n = makeNoise();
    this.post = new Props('fx finger post', postGeometry(), 8, n, true); this.arm = new Props('fx finger post arms', armGeometry(), 24, n, true); this.cart = new Props('fx cart', cartGeometry(), 1, n, true); this.house = new Props('fx houses', houseGeometry(), HOUSES, n, true);
    for (const p of [this.post, this.arm, this.cart, this.house]) p.add(v.scene);
  }
  attach() { this.shine.fill(0); }
  event() { return false; }
  frame(_v: View, g: Game, _alpha: number, warm: boolean) {
    const { fx, post, arm, cart, house } = this, r = g.dungeon.road; if (!r) return;
    const p = fx.parts, x = fx.px, z = fx.pz;
    post.begin(); arm.begin(); cart.begin(); house.begin();
    for (let i = 0; i < r.lanes.length; i++) {
      const l = r.lanes[i]!, a = l.post; if (!warm && Math.max(Math.abs(a.x - x), Math.abs(a.z - z)) > FAR) continue;
      let q = post.q; q[0] = a.x; q[1] = 0; q[2] = a.z; q[3] = 1; q[4] = 0; q[5] = 0; post.put(WHITE);
      for (let k = 0; k < l.to.length; k++) { const t = l.to[k]!; q = arm.q; q[0] = a.x; q[1] = ARM.high - k * ARM.lower; q[2] = a.z; q[3] = 1; q[4] = Math.atan2(t.x - a.x, t.z - a.z) + 6.2832; q[5] = 0; arm.put(WHITE); }
    }
    for (let i = 0; i < r.rooms.length; i++) {
      const o = r.rooms[i]!; if (o.kind !== 'cart' || (!warm && Math.max(Math.abs(o.x - x), Math.abs(o.z - z)) > FAR)) continue;
      const t = o.wait.rot, q = cart.q; q[0] = o.wait.x - Math.sin(t) * 2; q[1] = 0; q[2] = o.wait.z - Math.cos(t) * 2; q[3] = 1; q[4] = t + 6.2832; q[5] = 0.75 + 0.1 * Math.sin(fx.time * 7.3) * Math.sin(fx.time * 3.1); cart.put(WHITE);
    }
    const near = warm || Math.max(Math.abs(r.hill.x - x), Math.abs(r.hill.z - z)) < FAR + 8;
    if (near) for (let i = 0; i < r.hill.homes.length; i++) {
      const h = r.hill.homes[i]!, lit = g.level.arenaLamps[i]?.lit ? 1 : 0, k = this.shine[i] = damp(this.shine[i]!, lit, 2.4, fx.dt), s = Math.sin(h.rot), c = Math.cos(h.rot), d = g.dungeon, y = d.ground![Math.floor(h.z) * d.w + Math.floor(h.x)]!, X = h.x - s * 1.02, Z = h.z - c * 1.02;
      const q = house.q; q[0] = X; q[1] = y; q[2] = Z; q[3] = 1; q[4] = h.rot + 6.2832; q[5] = clamp(k * (0.92 + 0.06 * Math.sin(fx.time * 5.1 + i * 2)), 0, 1.9); house.put(ROOFS[g.dungeon.area ?? 0] ?? ROOFS[AreaId.Abbey]!);
      if (k > 0.05) {
        p.show(P.Glow, HOME, 0.16 * k, X + c * 0.95 + s * 0.2, y + 1.5, Z - s * 0.95 + c * 0.2, 0, 1, 0, 2.4, 2.4, 0.1, 0.5);
        // Somebody has seen to the fire as well.
        if (rnd() < fx.dt * 2.2 * k) p.spawn(smoke, X + c * 1.25 - s * 1.7 + spread(0.05), y + 5.2, Z - s * 1.25 - c * 1.7 + spread(0.05), 0.15, 0.7, 0.05, 1.2);
      }
    }
    post.end(warm); arm.end(warm); cart.end(warm); house.end(warm);
  }
}
