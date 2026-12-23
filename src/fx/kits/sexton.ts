/** Wet earth, moss, green-grey ash. His light is dim and cold-green; what is dark on the floor is a hole. Never the orange of a warning. */
import { MAX_ENTITIES } from '../../core/ecs.ts';
import { smooth, TAU } from '../../core/math.ts';
import { Fighter, Health, Model, Transform, Zone } from '../../game/components.ts';
import { FILL, GRAVE, LYCH, SPADEFUL, STONE, UNDER } from '../../game/data/sexton.ts';
import type { Game } from '../../game/game.ts';
import { ModelId, SkillId } from '../../game/ids.ts';
import { clearOf } from '../../world/build.ts';
import { A, type Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';
import { S } from '../solids.ts';
import type { KitFx } from './kit.ts';
import { wayFrame, wayImpact, wayPatch } from './sexton_ways.ts';

// Reflectances first, then light.
const EARTH: Rgb = [0.115, 0.075, 0.046], CLAY: Rgb = [0.17, 0.125, 0.08], STONE_: Rgb = [0.25, 0.26, 0.235], TURF: Rgb = [0.085, 0.115, 0.045], BLACK: Rgb = [0, 0, 0];
const MOSS: Rgb = [0.5, 0.78, 0.3], PALE: Rgb = [0.82, 1.0, 0.66], SPADE: Rgb = [0.72, 0.84, 0.62], RIM: Rgb = [0.2, 0.27, 0.12], ASHLIGHT: Rgb = [1.0, 1.15, 0.7];

const soil: Spec = { ...R.dust, color: [0.165, 0.155, 0.125], life: 0.95, size: 0.26, end: 0.8, cover: 0.42 };
const ashCloud: Spec = { ...R.smoke, color: [0.62, 0.66, 0.54], life: 0.95, size: 0.32, end: 1.15, gravity: -0.25, drag: 3.2, cover: 0.62, spin: 1.2 };
const ashFleck: Spec = { kind: P.Spark, color: [1.5, 1.8, 0.95], life: 0.55, size: 0.028, end: 0.01, gravity: 5, drag: 2.6, stretch: 0.03, vary: 0.45 };
const crumb: Spec = { ...R.drop, color: [0.16, 0.11, 0.07], life: 0.7, size: 0.05, end: 0.04, gravity: 11, drag: 0.5 };
const spore: Spec = { ...R.mote, color: [0.75, 1.1, 0.42], life: 1.7, size: 0.032, end: 0.012, gravity: -0.45 };
const breath: Spec = { ...R.smoke, color: [0.2, 0.235, 0.18], life: 1.7, size: 0.3, end: 0.85, gravity: -0.22, drag: 1.4, cover: 0.2 };
const glint: Spec = { ...R.flare, color: [1.1, 1.3, 0.85], life: 0.14, size: 0.5, end: 0.7 };
const thump: Spec = { ...R.flash, color: [0.55, 0.75, 0.36], life: 0.16, size: 0.9, end: 1.5 };
/** What shows for a moment through the broken road. */
const gleam: Spec = { ...thump, color: [0.14, 0.2, 0.085], life: 0.2, size: 0.5, end: 0.7 };

const cut1: Swing = { ...R.reap1, color: SPADE, gain: 1.15, cover: 0.2, from: 1.15, to: -1.15, h0: 1.05, h1: 0.7, roll: 0.14 };
const cut2: Swing = { ...cut1, from: -1.15, to: 1.15, roll: -0.14 };
const stampDown: Swing = { ...R.snuffDown, color: SPADE, gain: 1.2, from: 1.9, to: -0.55, sweep: 0.12, linger: 0.18 };
const toss: Swing = { ...cut1, color: [0.62, 0.7, 0.5], gain: 0.8, from: 0.9, to: -0.7, h0: 0.7, h1: 0.85, sweep: 0.1 };
/** Earth going up in a ring, and falling in. */
const wall: Swing = { kind: A.Wax, color: [0.09, 0.11, 0.05], gain: 0.5, cover: 0.85, from: 0, to: 6.2832, r0: 0.78, h0: 0, r1: 0.98, h1: 0.42, sweep: 0.01, linger: 0.34, tail: 50, grow: 0.12 };

/** The road under way: from where, which way, how far it has come, how far it goes. */
const road = { on: false, x: 0, y: 0, z: 0, dx: 0, dz: 0, at: 0, front: 0, len: 0, side: 1 };
/** Stones that stand: their handles, and since when. */
const stood = new Int32Array(4), since = new Float64Array(4);
let nextStone = 0;
function remember(fx: Fx, g: Game, x: number, z: number) {
  // The nearest that isn't known yet: one that is sent on ahead has gone a little way by now.
  let to = -1, best = 1.5;
  for (let e = 0; e < MAX_ENTITIES; e++) if (g.world.isAlive(e) && g.world.has(e, Fighter) && Model.id[e] === ModelId.Headstone && !stood.includes(g.world.ref(e))) {
    const d = Math.abs(Transform.x[e]! - x) + Math.abs(Transform.z[e]! - z); if (d < best) { best = d; to = e; }
  }
  if (to >= 0) { stood[nextStone] = g.world.ref(to); since[nextStone] = fx.time; nextStone = (nextStone + 1) % 4; }
}
/** The ground a stone holds, as far as it will burst, and what makes it hard to look away from. */
function stand(fx: Fx, g: Game, i: number) {
  const e = g.world.deref(stood[i]!), p = fx.parts;
  if (e < 0 || Model.id[e] !== ModelId.Headstone) { stood[i] = 0; return; }
  const x = Transform.x[e]!, z = Transform.z[e]!, y = Math.max(0, Transform.y[e]!), k = smooth(0.05, 0.4, fx.time - since[i]!), worn = Health.hp[e]! / Math.max(1, Health.max[e]!), id = (e * 0.137) % 1;
  fx.decals.push(D.Vigil, x, y, z, STONE.burst.radius * (0.6 + 0.4 * k), 0, 1, 0, MOSS, 0.62, 0.12, k, id);
  fx.lights.hold(e + 3001, x, y + 1.7, z, PALE, 1.15 * k, 4.2, 0);
  if (rnd() < fx.dt * 12 * p.share) { const a = rnd() * TAU; p.spawn(spore, x + Math.cos(a) * 0.55, y + 0.2 + rnd(), z + Math.sin(a) * 0.55, 0, 0.6, 0, 1.2); }
  // The more of it is broken off, the more comes down.
  if (rnd() < fx.dt * 14 * (1 - worn) * p.share) p.spawn(crumb, x + spread(0.35), y + 0.6 + rnd() * 0.7, z + spread(0.35), spread(0.8), 0.6, spread(0.8), 0.9);
}

/** Clods on the rim of a grave: the turn and the size of each, the same for all of them. */
const CLODS = 9;

/** One yard of the old road coming up. */
function heave(fx: Fx, s: number) {
  const { parts: p } = fx, side = (road.side = -road.side), x = road.x + road.dx * s, y = road.y, z = road.z + road.dz * s, ox = road.dz * side, oz = -road.dx * side;
  if (side > 0) fx.stamp(D.Cracks, x + ox * 0.12, y, z + oz * 0.12, LYCH.half * 1.15, road.dx, road.dz, 0, MOSS, 0.55, 0.9, 3.6);
  fx.solids.chips(rnd() < 0.6 ? STONE_ : CLAY, 0, 4, x, y + 0.1, z, y, ox * 1.4 + road.dx, oz * 1.4 + road.dz, 1.2, 5.4, 0.27, 2.4);
  fx.stamp(D.Scorch, x, y, z, LYCH.half * 1.05, 0, 1, 0, BLACK, 0.01, 0.7, 3.4);
  if (side > 0) p.spawn(gleam, x, y + 0.2, z);
  p.burst(soil, 3, x, y + 0.25, z, 0.35, 0.8, 1.9, road.dx * 1.4, road.dz * 1.4, 1.1);
  p.burst(crumb, 5, x, y + 0.15, z, 0.3, 1.6, 4.6);
  if (rnd() < 0.6) p.burst(spore, 2, x, y + 0.3, z, 0.4, 0.5, 1);
}

/** Earth thrown up out of a spot of this size. */
function dugUp(fx: Fx, x: number, y: number, z: number, r: number, chips: number, up: number) {
  const { parts: p } = fx;
  p.ring(soil, 10 + r * 5, x, y + 0.18, z, r * 0.8, 1.7 + r * 0.4, 0.5, 1 + r * 0.12); p.ring(crumb, 12 + r * 5, x, y + 0.15, z, r * 0.7, 1.6, up);
  fx.solids.chips(EARTH, 0, chips, x, y + 0.15, z, y, 0, 0, 1.2 + r, up, 0.17, 2.4);
}

/** The one all round him, as wide as it can open without a lamp, a desk or a bench left standing on nothing: worked out once for each. */
const wide = { x: NaN, z: NaN, r: 0 };

/** A hole: black to its edge, earth and turf round it. `k` 0 to 1 as it opens and shuts. */
/** Every open grave asks this in every frame, so its numbers lie in an array and go on in one: x, y, z, how wide, how far open, seed. */
const hole = new Float64Array(6);
function pit(fx: Fx) {
  // A disc of nothing, hard at the edge, and the shade that lies round it.
  const q = fx.decals.q, r = hole[3]!, k = hole[4]!; q[0] = hole[0]!; q[1] = hole[1]!; q[2] = hole[2]!; q[4] = 0; q[5] = 1; q[6] = 0;
  q[3] = r * 1.5 * k; q[7] = 0; q[8] = 0.8 * k; q[9] = 0; q[10] = 0; q[11] = 1; fx.decals.lay(D.Dark, BLACK);
  q[3] = r * k; q[7] = 0.16; q[8] = 1.15; q[9] = 1; q[10] = hole[5]!; q[11] = 0.15; fx.decals.lay(D.WarnCircle, RIM);
}

export const sexton: KitFx = {
  cast(fx, g, i, yaw, wait) {
    const b = g.events, p = fx.parts, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, y = e >= 0 ? Transform.y[e]! : 0, dx = Math.sin(yaw), dz = Math.cos(yaw), lands = b.w[i]! > 0 ? b.w[i]! : wait;
    switch (b.c[i]) {
      case SkillId.Dig: {
        const s = b.b[i]!;
        fx.arcs.play(s === 0 ? cut1 : s === 1 ? cut2 : stampDown, x, y, z, yaw, s === 2 ? 2.1 : b.v[i]!, lands - 0.06, e >= 0 ? g.world.ref(e) : 0);
        break;
      }
      case SkillId.Spadeful: fx.arcs.play(toss, x, y, z, yaw, 2, lands - 0.05, e >= 0 ? g.world.ref(e) : 0); break;
      case SkillId.LychWay: for (let s = 0; s < 6; s++) p.burst(soil, 1, x + dx * (0.8 + s * 0.3), y + 0.15, z + dz * (0.8 + s * 0.3), 0.15, 0.3, 0.7, 0, 0, 0.6, s * 0.05); break;
      case SkillId.FillIn:
        // The floor sags round him before it goes: grit runs in from all sides.
        for (let s = 0; s < 3; s++) p.ring(crumb, 16, x, y + 0.12, z, FILL.radius * (0.95 - s * 0.16), -2.6, 1.2, 1, s * lands * 0.28);
        p.ring(soil, 14, x, y + 0.15, z, FILL.radius, -2.4, 0.2, 1.1);
        fx.stamp(D.Dark, x, y, z, FILL.radius * 1.25, 0, 1, 0, BLACK, 0, 0.6, lands + 0.1);
        break;
      case SkillId.GoUnder:
        dugUp(fx, x, y, z, 0.7, 6, 3.2);
        fx.stamp(D.Shock, x, y, z, 1.7, 0, 1, 0.3, MOSS, 0.4, 0.3, 0.35);
        // A mole's run to where he comes up.
        for (let s = 1; s < 9; s++) { const d = (s / 9) * UNDER.length, t = (s / 9) * UNDER.time; p.burst(soil, 1, x + dx * d, y + 0.12, z + dz * d, 0.12, 0.3, 0.5, 0, 0, 0.75, t); p.burst(crumb, 2, x + dx * d, y + 0.1, z + dz * d, 0.12, 0.7, 2.2, 0, 0, 1, t); fx.stamp(D.Scorch, x + dx * d, y, z + dz * d, 0.42, 0, 1, 0, BLACK, 0.01, 0.55, 1.8, t); }
        break;
    }
  },

  impact(fx, g, i) {
    const b = g.events, p = fx.parts, x = b.x[i]!, y = b.y[i]!, z = b.z[i]!, dx = b.dx[i]!, dz = b.dz[i]!, r = b.v[i]!, kind = b.b[i]!;
    switch (b.c[i]) {
      case SkillId.Dig:
        if (kind < 2) { const s = kind === 0 ? -1 : 1; p.burst(crumb, 5, x + dx * 1.5, y + 0.5, z + dz * 1.5, 0.25, 1.4, 1.6, dx * 1.6 + dz * s * 2, dz * 1.6 - dx * s * 2); break; }
        fx.stamp(D.Cracks, x, y, z, r * 0.8, 0, 1, 0, MOSS, 0.35, 0.8, 2.4);
        fx.stamp(D.Shock, x, y, z, r * 1.12, 0, 1, 0.24, PALE, 0.42, 0.35, 0.36);
        p.ring(soil, 11, x, y + 0.14, z, 0.45, 3, 0.4, 0.9); p.ring(crumb, 10, x, y + 0.12, z, 0.35, 2.2, 3);
        fx.solids.chips(CLAY, 0, 5, x, y + 0.1, z, y, 0, 0, 2, 3, 0.11, 1.5);
        break;
      case SkillId.Spadeful: {
        const yaw = Math.atan2(dx, dz);
        for (let s = 0; s < 30 * p.share; s++) { const a = yaw + spread(SPADEFUL.arc), q = Math.sin(a), c = Math.cos(a), v = 6 + rnd() * 9; p.spawn(ashCloud, x + q * 0.7, y + 0.95 + spread(0.2), z + c * 0.7, q * v, 0.3 + rnd() * 0.5, c * v, 0.75 + rnd() * 0.5, rnd() * 0.05); }
        for (let s = 0; s < 30 * p.share; s++) { const a = yaw + spread(SPADEFUL.arc), q = Math.sin(a), c = Math.cos(a), v = 6 + rnd() * 10; p.spawn(s % 3 === 0 ? R.spark : ashFleck, x + q * 0.7, y + 1, z + c * 0.7, q * v, 0.6 + rnd() * 1.6, c * v, 1, rnd() * 0.06); }
        fx.solids.chips(EARTH, 0.1, 5, x + dx * 0.9, y + 0.8, z + dz * 0.9, y, dx * 9, dz * 9, 1, 1.6, 0.08, 1.4);
        for (let s = 0; s < 3; s++) { const d = 1.5 + s * 1.3; fx.stamp(D.Scorch, x + dx * d, y, z + dz * d, 0.55 + d * 0.24, 0, 1, 0, MOSS, 0.22, 0.42, 2.2, d * 0.025); }
        fx.lights.flash(x + dx * 1.6, y + 1.1, z + dz * 1.6, ASHLIGHT, 1.4, 4.5, 0.2);
        break;
      }
      case SkillId.OpenGrave:
        dugUp(fx, x, y, z, r, 12, 4.4);
        fx.stamp(D.Shock, x, y, z, r * 1.5, 0, 1, 0.3, CLAY, 1.1, 0.5, 0.4);
        fx.stamp(D.Cracks, x, y, z, r * 1.55, 0, 1, 0, MOSS, 0.12, 0.7, GRAVE.life);
        break;
      case SkillId.Headstone:
        if (kind === 0) {
          remember(fx, g, x, z);
          fx.stamp(D.Cracks, x, y, z, r * 1.05, 0, 1, 0, MOSS, 0.7, 0.9, STONE.life);
          fx.stamp(D.Shock, x, y, z, r * 1.3, 0, 1, 0.26, PALE, 0.8, 0.35, 0.4);
          dugUp(fx, x, y, z, 0.6, 8, 4.8); p.burst(spore, 8, x, y + 0.8, z, 0.35, 0.8, 1);
          fx.lights.flash(x, y + 1.1, z, MOSS, 2, 5, 0.3);
        } else {
          p.spawn(thump, x, y + 0.7, z, 0, 0, 0, 1.6); p.spawn(glint, x, y + 0.8, z, 0, 0, 0, 2.4);
          fx.solids.chips(STONE_, 0, 22, x, y + 0.7, z, y, 0, 0, 5.4, 4.2, 0.24, 3);
          fx.stamp(D.Shock, x, y, z, r * 1.1, 0, 1, 0.26, PALE, 1, 0.4, 0.45); fx.stamp(D.Cracks, x, y, z, r * 0.75, 0, 1, 0, MOSS, 0.7, 0.8, 4);
          p.ring(ashCloud, 16, x, y + 0.4, z, 0.4, r * 2, 0.6, 1.2); p.burst(ashFleck, 24, x, y + 0.7, z, 0.25, 6, 2.5); p.burst(soil, 6, x, y + 0.4, z, 0.4, 1, 1.4, 0, 0, 1.4);
          fx.lights.flash(x, y + 1.1, z, PALE, 3, 6.5, 0.28);
        }
        break;
      case SkillId.LychWay:
        road.on = true; road.x = x; road.y = y; road.z = z; road.dx = dx; road.dz = dz; road.at = 0.4; road.front = 0; road.len = r;
        p.ring(soil, 8, x, y + 0.15, z, 0.4, 2.2, 0.4);
        fx.lights.flash(x + dx * 2, y + 0.9, z + dz * 2, MOSS, 1.8, 6, 0.4);
        break;
      case SkillId.FillIn:
        if (kind === 0) { // it opens
          fx.stamp(D.Cracks, x, y, z, r * 1.25, 0, 1, 0, MOSS, 0.9, 0.95, 5);
          p.ring(soil, 26, x, y + 0.2, z, r * 0.92, 1.8, 0.7, 1.5); fx.solids.chips(EARTH, 0, 14, x, y + 0.2, z, y, 0, 0, r * 1.1, 4, 0.2, 2);
        } else shuts(fx, x, y, z, r, kind === 2);
        break;
      case SkillId.GoUnder:
        dugUp(fx, x, y, z, 0.7, 7, 4.4);
        fx.stamp(D.Shock, x, y, z, 1.8, 0, 1, 0.3, MOSS, 0.45, 0.35, 0.35); fx.stamp(D.Cracks, x, y, z, 1.1, 0, 1, 0, MOSS, 0.2, 0.8, 2.2);
        break;
      default: wayImpact(fx, i, g);
    }
  },

  patch(fx, g, e) {
    const s0 = fx.spot, x = s0[0]!, y = s0[1]!, z = s0[2]!, age = s0[3]!, left = s0[4]!;
    const p = fx.parts, r = Zone.radius[e]!, id = (e * 0.137) % 1;
    if (Zone.skill[e] === SkillId.LychWayWay) { wayPatch(fx, e); return; }
    hole[0] = x; hole[1] = y; hole[2] = z; hole[5] = id;
    if (Zone.skill[e] === SkillId.GoUnder) { hole[3] = r * 0.62; hole[4] = smooth(0, 0.08, age) * smooth(0, 0.4, left); pit(fx); return; }
    const big = Zone.skill[e] === SkillId.FillIn, k = smooth(0, big ? 0.12 : GRAVE.opening, age) * smooth(0, GRAVE.closing, left); hole[3] = r; hole[4] = k;
    if (big) {
      if (wide.x !== x || wide.z !== z) { wide.x = x; wide.z = z; wide.r = Math.max(UNDER.hole, clearOf(g.dungeon.solids, x, z, r)); }
      // Where it can't open the floor is broken all the same, as far as it reaches.
      if (wide.r < r) { fx.decals.push(D.Dark, x, y, z, r * 1.3 * k, 0, 1, 0, BLACK, 0, 0.62 * k, 0); fx.decals.push(D.Scorch, x, y, z, r * 1.08 * k, 0, 1, 0, BLACK, 0.01, 0.8 * k, 0.2, id); }
      hole[3] = wide.r; pit(fx);
      return;
    }
    pit(fx);
    // Clods and turf on the rim.
    const q = fx.solids.q; q[1] = y + 0.05; q[6] = 0; q[7] = 1; q[8] = 0; q[9] = 1; q[10] = 0;
    for (let i = 0; i < CLODS; i++) {
      const u = (i * 0.618 + id) % 1, a = (i / CLODS) * TAU + id * 6 + u * 0.35, c = Math.cos(a), s = Math.sin(a), d = r * (1.02 + 0.09 * u) * k, w = (0.15 + 0.13 * u) * k;
      q[0] = x + c * d; q[2] = z + s * d; q[3] = w * 1.5; q[4] = w * 0.75; q[5] = w * 1.1; q[11] = -a + u; q[12] = u; fx.solids.put(S.Shard, i % 3 === 0 ? TURF : i % 3 === 1 ? CLAY : EARTH);
    }
    // Cold air comes up out of it, and grit runs down into it.
    if (rnd() < fx.dt * 5 * p.share) p.spawn(breath, x + spread(r * 0.6), y + 0.1, z + spread(r * 0.6), spread(0.15), 0.25, spread(0.15), 1);
    if (rnd() < fx.dt * 5 * p.share) p.spawn(spore, x + spread(r * 0.8), y + 0.1, z + spread(r * 0.8), 0, 0.5, 0, 1);
    if (rnd() < fx.dt * 9 * p.share) { const a = rnd() * TAU, c = Math.cos(a), s = Math.sin(a); p.spawn(crumb, x + c * r, y + 0.16, z + s * r, -c * 1.3, 0.5, -s * 1.3, 0.8); }
    const l = fx.lights.q; l[0] = x; l[1] = y + 0.35; l[2] = z; l[3] = 0.5 * k; l[4] = r * 1.9; fx.lights.keep(e + 3001, MOSS, 0);
  },

  frame(fx, g) {
    for (let i = 0; i < 4; i++) if (stood[i] !== 0) stand(fx, g, i);
    wayFrame(fx, g);
    if (!road.on) return;
    road.front = Math.min(road.len, road.front + LYCH.speed * fx.dt);
    while (road.at + 0.5 <= road.front) { road.at += 0.5; heave(fx, road.at); }
    if (road.front >= road.len) road.on = false;
  },
};

/** Earth falls in on all of them at once. */
function shuts(fx: Fx, x: number, y: number, z: number, r: number, big: boolean) {
  const p = fx.parts, k = big ? 1.6 : 1;
  fx.arcs.play(wall, x, y, z, rnd() * TAU, r);
  p.ring(soil, (big ? 34 : 14), x, y + 0.5, z, r * 0.95, -r * 1.9, 1.4, 1.5 * k); p.burst(soil, big ? 16 : 7, x, y + 0.3, z, r * 0.6, 1.2, 2.6, 0, 0, 1.5 * k);
  p.ring(crumb, big ? 50 : 20, x, y + 0.3, z, r * 0.8, -1.4, 6); p.burst(ashFleck, big ? 40 : 12, x, y + 0.4, z, r * 0.5, 3, 4.5);
  fx.solids.chips(EARTH, 0, big ? 30 : 12, x, y + 0.2, z, y, 0, 0, r * 0.9, big ? 7 : 5, big ? 0.3 : 0.2, 2.8);
  fx.stamp(D.Shock, x, y, z, r * (big ? 1.5 : 1.4), 0, 1, 0.24, PALE, big ? 1.3 : 0.8, 0.5, big ? 0.55 : 0.4);
  fx.stamp(D.Scorch, x, y, z, r * 1.05, 0, 1, 0, BLACK, 0.01, 0.75, 6);
  fx.stamp(D.Cracks, x, y, z, r * 1.2, 0, 1, 0, MOSS, 0.5, 0.7, 5);
  p.spawn(thump, x, y + 0.5, z, 0, 0, 0, big ? 3.4 : 1.6);
  if (big) { p.ring(soil, 24, x, y + 0.2, z, r * 0.9, 4.2, 0.6, 1.8, 0.06); p.burst(spore, 26, x, y + 0.5, z, r * 0.6, 1, 1.6, 0, 0, 1.2, 0.15); }
  fx.lights.flash(x, y + 1.6, z, PALE, big ? 5 : 2.4, r * 2.2, big ? 0.45 : 0.25, big);
}
