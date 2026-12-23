/** The Ringer's other ways (game/ways.ts): the same rings of sound, but heather, the colour of a bell cooling; copper would lie too near the red of a warning. */
import { saturate, smooth } from '../../core/math.ts';
import { LightFlag } from '../../engine/lights.ts';
import { Transform, Zone } from '../../game/components.ts';
import { CAST, LANE, ROPE_UP } from '../../game/data/ways_ringer.ts';
import type { Game } from '../../game/game.ts';
import { SkillId } from '../../game/ids.ts';
import { bellOnBack, isUp, lanes, ringsOn } from '../../game/player/kits/ringer_ways.ts';
import { A, type Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import { DUST, type Rgb } from '../palette.ts';
import { rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';

const HEATHER: Rgb = [1.62, 0.56, 1.12], HOT: Rgb = [2.5, 1.3, 2.05], LEATHER: Rgb = [0.42, 0.17, 0.32], STONE: Rgb = [0.13, 0.125, 0.12], BLACK: Rgb = [0, 0, 0];
const TAU = Math.PI * 2;
const spark: Spec = { ...R.spark, color: HOT, life: 0.42, size: 0.024 }, flare: Spec = { ...R.flare, color: HOT, life: 0.2 }, mote: Spec = { ...R.mote, color: [1.1, 0.45, 0.85], life: 0.9, size: 0.03 };
const wave: Swing = { kind: A.Blade, color: HEATHER, gain: 1.9, cover: 0.12, from: 0, to: 7.1, r0: 0.166, h0: 0.95, r1: 0.196, h1: 0.95, sweep: 0.01, linger: 0.42, tail: 50, grow: 4.1 }, low: Swing = { ...wave, h0: 0.35, h1: 0.28, gain: 0.8, linger: 0.48 };
/** A piece of a ring, on its way down a lane. */
const front: Swing = { kind: A.Blade, color: HEATHER, gain: 1.35, cover: 0.1, from: 0.95, to: -0.95, r0: 0.72, h0: 1.15, r1: 1.05, h1: 0.75, sweep: 0.01, linger: 0.26, tail: 30, grow: 0.12 };
const frontLow: Swing = { ...front, h0: 0.4, h1: 0.22, gain: 0.7, linger: 0.32 };
const laneAt = new Float32Array(LANE.most);
let owed = 0;

function ring(fx: Fx, x: number, y: number, z: number, r: number, k: number) {
  const yaw = rnd() * TAU;
  fx.arcs.play(wave, x, y, z, yaw, r); if (k > 0.3) fx.arcs.play(low, x, y, z, yaw + 2, r * 0.97);
  fx.stamp(D.Shock, x, y, z, r * 1.05, 0, 1, 0.24, HEATHER, 0.35 + 0.6 * k, 0.12 + 0.12 * k, 0.42 + 0.12 * k);
}

/** Ev.Impact of one of these. */
export function wayImpact(fx: Fx, i: number, g: Game) {
  const b = g.events, p = fx.parts, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, y = e >= 0 ? Transform.y[e]! : 0, r = b.v[i]!, kind = b.b[i]!;
  switch (b.c[i]) {
    case SkillId.PassingBellWay: ring(fx, x, y, z, r, 0.3); p.spawn(flare, x, y + 1.3, z, 0, 0, 0, 1); p.ring(spark, 8, x, y + 1.1, z, 0.3, r * 1.4, 0.8); fx.lights.flash(x, y + 1.4, z, HEATHER, 2.2, r * 1.5, 0.3); break;
    case SkillId.MuffleWay:
      if (kind === 0) { fx.stamp(D.Dark, x, y, z, r * 1.2, 0, 1, 0, BLACK, 0, 0.6, 0.6); p.ring(R.dust, 18, x, y + 0.2, z, r, -r * 1.3, 0.4, 1); p.ring(mote, 16, x, y + 0.8, z, r * 0.9, -r, 0.3); break; }
      ring(fx, x, y, z, r, 1); p.ring(R.dust, 24, x, y + 0.2, z, 0.6, r * 2, 0.6, 1.2); p.ring(spark, 30, x, y + 0.9, z, 0.5, r * 2.2, 2.2); p.spawn(flare, x, y + 1.2, z, 0, 0, 0, 1.5); fx.lights.flash(x, y + 1.5, z, HEATHER, 3.6, r * 1.9, 0.4, true);
      break;
    case SkillId.SallyWay:
      ring(fx, x, y, z, r * 1.25, 0.8); fx.stamp(D.Cracks, x, y, z, r * 1.05, 0, 1, 0, HEATHER, 0.8, 0.85, 5); fx.stamp(D.Shock, x, y, z, r * 1.6, 0, 1, 0.24, DUST, 0.5, 0.4, 0.45);
      p.ring(R.dust, 26, x, y + 0.2, z, 0.5, 4.2, 0.8, 1.3); p.ring(spark, 26, x, y + 0.4, z, 0.2, 5, 3); p.spawn(flare, x, y + 0.7, z, 0, 0, 0, 1.7);
      fx.solids.chips(STONE, 0, 14, x, y + 0.1, z, y, 0, 0, 3.8, 5, 0.14, 3); fx.lights.flash(x, y + 1.1, z, HOT, 3.6, 7.5, 0.3);
      break;
    case SkillId.NineTailorsWay: { const k = saturate((r - CAST.from) / (CAST.to - CAST.from)), last = k > 0.99; ring(fx, x, y, z, r, last ? 1 : 0.35 + 0.3 * k); p.spawn(flare, x, y + 1.7, z, 0, 0, 0, 0.8 + 0.8 * k); p.ring(spark, 8 + 22 * k * k, x, y + 1.1, z, 0.4, r * 1.6, 1.4); fx.lights.flash(x, y + 2, z, HEATHER, 2 + 2 * k, r * 1.5, last ? 0.6 : 0.3, last); if (last) fx.stamp(D.Cracks, x, y, z, 2.4, 0, 1, 0, HEATHER, 1, 0.7, 6); break; }
  }
}
/** Ev.WayDone. */
export function wayDone(fx: Fx, i: number, g: Game) {
  const b = g.events, p = fx.parts, x = b.x[i]!, z = b.z[i]!, y = fx.py, dx = b.dx[i]!, dz = b.dz[i]!, kind = b.b[i]!;
  switch (b.c[i]) {
    case SkillId.PealWay:
      if (kind === 0) { p.spawn(flare, x + dx, y + 1.1, z + dz, 0, 0, 0, 1.4); fx.lights.flash(x, y + 1.6, z, HOT, 2.6, 6, 0.3); fx.arcs.play(low, x, y, z, rnd() * TAU, 1.6); break; }
      // It rings against the wall.
      p.spawn(flare, x, y + 1.1, z, 0, 0, 0, 1.8); p.burst(spark, 16, x, y + 1, z, 0.2, 4, 2, dx * 3, dz * 3); p.burst(R.dust, 6, x, y + 0.5, z, 0.4, 1, 0.8); fx.solids.chips(STONE, 0, 6, x, y + 1.1, z, y, dx * 2, dz * 2, 1.6, 2, 0.09); fx.lights.flash(x, y + 1.2, z, HOT, 2.8, 6, 0.25); fx.stamp(D.Shock, x, y, z, 1.6, 0, 1, 0.3, HEATHER, 0.8, 0.1, 0.35);
      break;
    case SkillId.PassingBellWay: p.ring(R.dust, 8, x, y + 0.15, z, 0.3, 1.4, 0.4); p.burst(mote, 8, x, y + 1.2, z, 0.3, 0.9, 1); break;
    case SkillId.SallyWay: p.ring(R.dust, 14, x, y + 0.15, z, 0.3, 2.6, 0.6); p.burst(spark, 10, x, y + 0.3, z, 0.2, 1.5, 4); fx.stamp(D.Shock, x, y, z, 1.6, 0, 1, 0.3, DUST, 0.5, 0.3, 0.35); fx.stamp(D.Glow, x + dx * b.v[i]!, y, z + dz * b.v[i]!, ROPE_UP.radius, 0, 1, 0, HEATHER, 0.4, 0, ROPE_UP.time * 1.6); break;
    case SkillId.NineTailorsWay:
      if (kind === 0) break;
      p.ring(spark, kind === 1 ? 14 : 24, x, y + 1.1, z, 0.6, 3.4, 1.8); p.spawn(flare, x, y + 1.1, z, 0, 0, 0, kind === 1 ? 1.1 : 0.7); fx.arcs.play(front, x, y, z, rnd() * TAU, 1); fx.lights.flash(x, y + 1.2, z, HEATHER, 2, 4, 0.2);
      break;
  }
}
/** The leathers on the ground: dull rings lying in one another, and nothing stirs over them. */
export function wayPatch(fx: Fx, e: number) {
  const s0 = fx.spot, x = s0[0]!, y = s0[1]!, z = s0[2]!, age = s0[3]!, left = s0[4]!;
  const r = Zone.radius[e]!, k = smooth(0, 0.3, age) * smooth(0, 0.4, left), id = (e * 0.137) % 1, q = fx.arcs.q;
  fx.decals.push(D.Dark, x, y, z, r * 1.2, 0, 1, 0, BLACK, 0, 0.42 * k, 0); fx.decals.push(D.Vigil, x, y, z, r * (0.4 + 0.6 * k), 0, 1, 0, HEATHER, 0.62, 0.12, k, id);
  for (let s = 0; s < 3; s++) { const w = r * (0.42 + 0.26 * s) + 0.05 * Math.sin(fx.time * 2 + s); q[0] = x; q[1] = y; q[2] = z; q[3] = w - 0.16; q[4] = w + 0.03; q[5] = 0.12 + 0.05 * s; q[6] = q[7] = 0; q[8] = fx.time * (s & 1 ? 0.5 : -0.4) + s; q[9] = 0.5 * k; q[10] = 0.3 * k; fx.arcs.ring(LEATHER); }
  fx.lights.hold(e + 3001, x, y + 0.8, z, HEATHER, 0.8 * k, r * 1.7, LightFlag.NoShadow);
  if (rnd() < fx.dt * 8 * fx.parts.share) fx.parts.spawn(mote, x + spread(r * 0.8), y + 1.4, z + spread(r * 0.8), 0, -0.6, 0, 0.8);
}
export function wayFrame(fx: Fx, g: Game) {
  const p = fx.parts, t = fx.time;
  for (let i = 0; i < LANE.most; i++) {
    if (!lanes.on[i]) { laneAt[i] = 0; continue; }
    const x = lanes.x[i]!, z = lanes.z[i]!, yaw = Math.atan2(lanes.dx[i]!, lanes.dz[i]!), k = 1 + 0.15 * lanes.leg[i]!;
    if (t - laneAt[i]! > 0.035 || t < laneAt[i]!) { laneAt[i] = t; fx.arcs.play(front, x - lanes.dx[i]! * 0.9, fx.py, z - lanes.dz[i]! * 0.9, yaw, LANE.half * k); fx.arcs.play(frontLow, x - lanes.dx[i]! * 0.9, fx.py, z - lanes.dz[i]! * 0.9, yaw, LANE.half * k); }
    if (rnd() < fx.dt * 70 * p.share) p.spawn(rnd() < 0.5 ? spark : R.dust, x + spread(0.6), fx.py + 0.2 + rnd(), z + spread(0.6), lanes.dx[i]! * 4, 0.4, lanes.dz[i]! * 4, 0.7);
    fx.lights.hold(4010 + i, x, fx.py + 1.1, z, HOT, 2.2, 5.5, LightFlag.NoShadow);
  }
  if (g.ps.dead) return;
  if (bellOnBack(g) > 0) fx.lights.hold(4014, fx.px, fx.py + 1.5, fx.pz, HEATHER, 0.7, 3.5, LightFlag.NoShadow);
  if (isUp()) { owed += fx.dt * 60 * p.share; while (owed >= 1) { owed--; p.spawn(rnd() < 0.5 ? spark : mote, fx.px + spread(0.3), fx.py + 0.3 + rnd(), fx.pz + spread(0.3), 0, -1.5, 0, 0.9); } }
  // The strokes he wears.
  const n = ringsOn(g), q = fx.arcs.q;
  for (let s = 0; s < n; s++) { const a = t * (s & 1 ? 1.5 : -1.2) + s * 0.7, r = 0.62 + 0.05 * Math.sin(s * 1.7); q[0] = fx.px; q[1] = fx.py; q[2] = fx.pz; q[3] = r - 0.07; q[4] = r + 0.02; q[5] = 0.18 + s * 0.19; q[6] = 0.05 * Math.sin(a); q[7] = 0.05 * Math.cos(a); q[8] = a; q[9] = 0.9; q[10] = 0.2; fx.arcs.ring(HEATHER); }
}
