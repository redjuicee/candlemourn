/**
 * What the Long Way Home looks like beside the kit of its place: a finger post in every lane with an arm for each gate, Tobit's cart, and the houses at
 * the top, whose windows come on when somebody has gone in. Nothing here moves by itself but the cart's lantern and the windows' light.
 */
import type { View } from '../../engine/view.ts';
import { AreaId } from '../../game/ids.ts';
import type { Game } from '../../game/game.ts';
import { DOOR } from '../../world/roadnet.ts';
import type { Fx } from '../index.ts';
import type { JobFx } from '../jobs.ts';
import { LongwayFx } from '../longway.ts';
import { Props } from '../nights/props.ts';
import type { Rgb } from '../palette.ts';
import { rnd, spread } from '../particles.ts';
import { smoke } from '../recipes.ts';
import { makeNoise } from '../textures.ts';
import { ARM, armGeometry, beyondGeometry, cartGeometry, houseGeometry, moundGeometry, postGeometry } from './roadart.ts';

const WHITE: Rgb = [1, 1, 1];
/** By AreaId: slates, tiles from the kiln by the weir, thatch, lead, snow. */
const ROOFS: readonly Rgb[] = [[0.085, 0.095, 0.115], [0.17, 0.085, 0.06], [0.125, 0.092, 0.048], [0.11, 0.115, 0.125], [0.42, 0.48, 0.57]];
/** What lies beyond the hedges: earth, nothing (there is the river), a field at night, the river, nothing (there is snow). */
const BEYOND: readonly (Rgb | null)[] = [[0.050, 0.054, 0.058], null, [0.070, 0.078, 0.036], null, null];
/** What the hill is made of. */
const EARTH: readonly Rgb[] = [[0.055, 0.060, 0.062], [0.060, 0.066, 0.046], [0.070, 0.078, 0.036], [0.062, 0.064, 0.056], [0.50, 0.57, 0.68]];
/** Farther than that nobody sees them. Tiles of what lies beyond, and how low it lies. */
const FAR = 30, HOUSES = 5, TILE = 16, TILES = 36, LOW = -0.22;

export class RoadFx implements JobFx {
  private readonly fx: Fx; private readonly post: Props; private readonly arm: Props; private readonly cart: Props; private readonly house: Props; private readonly beyond: Props; private readonly mound: Props;
  /** Whoever walks, what crosses, and how bright each window is: the one who draws the people (fx/longway.ts). */
  private readonly folk: LongwayFx;
  constructor(fx: Fx, v: View) {
    this.fx = fx; this.folk = new LongwayFx(fx, v); const n = makeNoise();
    this.post = new Props('fx finger post', postGeometry(), 8, n, true); this.arm = new Props('fx finger post arms', armGeometry(), 24, n, true); this.cart = new Props('fx cart', cartGeometry(), 1, n, true); this.house = new Props('fx houses', houseGeometry(), HOUSES, n, true);
    this.beyond = new Props('fx beyond', beyondGeometry(), TILES, n, false);
    this.mound = new Props('fx mound', moundGeometry(), 1, n, false);
    for (const p of [this.beyond, this.mound, this.post, this.arm, this.cart, this.house]) p.add(v.scene);
  }
  attach(g: Game) { this.folk.attach(g); }
  event(g: Game, i: number) { return this.folk.event(g, i); }
  frame(v: View, g: Game, alpha: number, warm: boolean) {
    this.folk.frame(v, g, alpha, warm);
    const { fx, post, arm, cart, house, beyond, mound } = this, r = g.dungeon.road; if (!r) return;
    const p = fx.parts, x = fx.px, z = fx.pz;
    post.begin(); arm.begin(); cart.begin(); house.begin(); beyond.begin(); mound.begin();
    const ground = BEYOND[g.dungeon.area ?? 0];
    if (ground) for (let tz = Math.floor((z - FAR) / TILE); tz <= Math.floor((z + FAR) / TILE); tz++) for (let tx = Math.floor((x - FAR) / TILE); tx <= Math.floor((x + FAR) / TILE); tx++) { const q = beyond.q; q[0] = (tx + 0.5) * TILE; q[1] = LOW; q[2] = (tz + 0.5) * TILE; q[3] = 1; q[4] = 0; q[5] = 0; beyond.put(ground); }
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
    if (near) { const h = r.hill, along = h.d > h.w, q = mound.q; q[0] = h.x + (along ? 0 : h.w / 2); q[1] = 0; q[2] = h.z + (along ? h.d / 2 : 0); q[3] = 1; q[4] = along ? 0 : Math.PI / 2; q[5] = 0; mound.put(EARTH[g.dungeon.area ?? 0] ?? EARTH[0]!); }
    if (near) for (let i = 0; i < r.hill.homes.length; i++) {
      const h = r.hill.homes[i]!, k = this.folk.panes[i]!, s = Math.sin(h.rot), c = Math.cos(h.rot), d = g.dungeon, y = d.ground![Math.floor(h.z) * d.w + Math.floor(h.x)]!, X = h.x + c * DOOR - s * 0.72, Z = h.z - s * DOOR - c * 0.72;
      const q = house.q; q[0] = X; q[1] = y; q[2] = Z; q[3] = 1; q[4] = h.rot + 6.2832; q[5] = k * (0.92 + 0.06 * Math.sin(fx.time * 5.1 + i * 2)); house.put(ROOFS[g.dungeon.area ?? 0] ?? ROOFS[AreaId.Abbey]!);
      // Somebody has seen to the fire as well.
      if (k > 0.3 && rnd() < fx.dt * 2.2 * k) p.spawn(smoke, X + c * 1.25 - s * 1.7 + spread(0.05), y + 5.2, Z - s * 1.25 - c * 1.7 + spread(0.05), 0.15, 0.7, 0.05, 1.2);
    }
    post.end(warm); arm.end(warm); cart.end(warm); house.end(warm); beyond.end(warm); mound.end(warm);
  }
}
