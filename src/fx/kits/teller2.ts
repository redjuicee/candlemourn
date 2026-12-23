/** What the Teller's other ways look like (player/kits/teller2.ts says what the events mean). The swarm is the one of teller.ts. */
import { lerp, saturate, smooth, TAU } from '../../core/math.ts';
import { LightFlag } from '../../engine/lights.ts';
import { Corpse, Motion, Transform } from '../../game/components.ts';
import { COURT, PACKED, SMEARED } from '../../game/data/teller.ts';
import type { Game } from '../../game/game.ts';
import { SkillId } from '../../game/ids.ts';
import { court, pack, shroud, smear, stuckTill, tie2 } from '../../game/player/kits/teller2.ts';
import { fighters } from '../../game/spatial.ts';
import { A, type Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';
import { S } from '../solids.ts';
import { shed, swarm, tallOf, w } from './teller.ts';

/** The green of her other coat: rings, threads and flashes of these ways are never the gold of the first. */
const GOLD: Rgb = [1.15, 1.6, 0.3], PALE: Rgb = [1.55, 1.8, 1.0], HONEY: Rgb = [1.9, 0.98, 0.1], COMB: Rgb = [1.35, 1.25, 0.36], AMBER: Rgb = [0.75, 0.4, 0.05], BODY: Rgb = [0.075, 0.05, 0.028], RIBBON: Rgb = [0.1, 0.075, 0.15], GREY: Rgb = [0.4, 0.42, 0.46], NONE: Rgb = [0, 0, 0];

const dart: Spec = { kind: P.Spark, color: [1.5, 2.1, 0.45], life: 0.28, size: 0.02, end: 0.006, gravity: 3, drag: 3.5, stretch: 0.035, vary: 0.4 };
const stray: Spec = { kind: P.Drop, color: BODY, life: 0.7, size: 0.05, end: 0.03, gravity: -1.6, drag: 1.4, wobble: 0.7, vary: 0.4, soft: 0.08 };
const mote: Spec = { kind: P.Glow, color: [0.95, 1.35, 0.25], life: 0.4, size: 0.036, end: 0.008, drag: 2, wobble: 0.12, vary: 0.4 };
/** Thick and near: it has to hide somebody. */
const veil: Spec = { kind: P.Smoke, color: [0.34, 0.5, 0.46], life: 1.2, size: 0.5, end: 1.1, gravity: -0.25, drag: 1.2, spin: 0.7, cover: 0.62, wobble: 0.3, soft: 0.35 };
const torn: Spec = { ...veil, life: 0.8, size: 0.3, end: 1.2, cover: 0.45, drag: 2.6 };
const carried: Spec = { ...veil, life: 1.3, size: 0.35, end: 1.15, cover: 0.34 };
const drip: Spec = { kind: P.Drop, color: [0.95, 0.52, 0.06], life: 0.75, size: 0.055, end: 0.035, gravity: 11, drag: 0.6, vary: 0.5, soft: 0.08 };
const string: Spec = { ...drip, life: 0.5, size: 0.04, gravity: 7, stretch: 0.02 };

/** Honey going round her once, as it is poured on. */
const pour: Swing = { kind: A.Wax, color: [0.85, 0.46, 0.05], gain: 1, cover: 0.95, from: 2.6, to: -4, r0: 0.34, h0: 1.75, r1: 0.52, h1: 1.1, roll: 0.1, sweep: 0.4, linger: 0.35, tail: 0.7 };

/** Where the Queen is: she flies there herself. */
const her = { x: 0, y: 0, z: 0, yaw: 0, out: 0 };
/** How much of the ribbon is there to be seen, and how it was last felt. */
const line = { on: 0, felt: 0 };

export function impact2(fx: Fx, g: Game, i: number) {
  const b = g.events, p = fx.parts, x = b.x[i]!, z = b.z[i]!, e = b.a[i]!, y = e >= 0 ? Transform.y[e]! : 0, r = b.v[i]!, what = b.b[i]!, dx = b.dx[i]!, dz = b.dz[i]!;
  switch (b.c[i]) {
    case SkillId.SmokeWay:
      if (what === 0) { p.ring(torn, 16, x, y + 0.5, z, 1.9, -2.2, 0.3, 1, 0); p.burst(veil, 12, x, y + 0.95, z, 0.4, 0.5, 0.2); fx.stamp(D.Shock, x, y, z, 1.7, 0, 1, 0.3, GREY, 0.35, 0.12, 0.5); }
      else if (what === 1) { p.ring(torn, 15, x, y + 0.8, z, 0.3, 4.4, 0.4, 1.1); p.burst(dart, 10, x, y + 1.1, z, 0.3, 2.4, 0.5); }
      else if (what === 2) p.burst(torn, 6, x, y + 1.2, z, 0.3, 0.5, 0.8);
      else { p.ring(carried, 12, x, y + 0.6, z, 0.3, r * 1.4, 0.3); p.burst(carried, 5, x, y + 1, z, 0.3, 0.7, 0.4); p.burst(dart, 22, x, y + 1.1, z, 0.2, 4, 1.2); p.spawn(R.paleFlare, x, y + 1.15, z, 0, 0, 0, 1.6); fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.3, GOLD, 0.5, 0.15, 0.4); fx.lights.flash(x, y + 1.3, z, GOLD, 1.8, 4, 0.25); }
      break;
    case SkillId.SkepWay:
      if (what === 0) { p.ring(dart, 26, x, y + 1, z, 2.2, -5.5, 0.6); p.ring(stray, 16, x, y + 0.9, z, 1.8, -3.4, 0.6); fx.stamp(D.Shock, x, y, z, PACKED.reach * 0.6, 0, 1, 0.4, GOLD, 0.2, 0.04, 0.5); fx.lights.flash(x, y + 1.4, z, GOLD, 1.6, 4.5, 0.35); }
      else if (what === 1) p.burst(dart, 3 * r, x - Math.sin(Transform.rot[g.player]!) * 0.35, y + 1.3, z - Math.cos(Transform.rot[g.player]!) * 0.35, 0.12, 2, 0.8);
      else { p.burst(stray, 26, x, y + 1.2, z, 0.4, 2, 2); p.burst(dart, 10, x, y + 1.2, z, 0.3, 2, 1.5); }
      break;
    case SkillId.HoneyWay:
      if (what === 0) {
        fx.arcs.play(pour, x, y, z, Transform.rot[g.player]!, 1, 0, g.world.ref(g.player));
        p.ring(drip, 22, x, y + 1.5, z, 0.35, 1.7, 1.6, 1.2); p.burst(dart, 8, x, y + 1.4, z, 0.3, 2, 1); fx.stamp(D.Shock, x, y, z, 1.5, 0, 1, 0.2, HONEY, 0.45, 0.1, 0.4); fx.lights.flash(x, y + 1.4, z, HONEY, 2, 4.5, 0.35);
      } else if (what === 1) {
        // Pulled out into strings between the two of them.
        const hx = Transform.x[g.player]! - x, hz = Transform.z[g.player]! - z;
        for (let s = 0; s < 12 * p.share; s++) { const k = 0.2 + 0.7 * rnd(); p.spawn(string, x + hx * k + spread(0.1), y + 1.2 + spread(0.2), z + hz * k + spread(0.1), -hx * 0.7, 0.6 + rnd(), -hz * 0.7); }
        p.ring(drip, 14, x, y + 0.4, z, r, 1.6, 2.6, 1.2); p.burst(dart, 12, x, y + 1, z, 0.25, 2.8, 1); p.burst(stray, 5, x, y + 1, z, 0.3, 1.4, 0.6); fx.lights.flash(x, y + 1.1, z, HONEY, 1.6, 3.4, 0.22);
      } else p.burst(drip, 12, x, y + 0.9, z, 0.35, 0.8, 0.5);
      break;
    case SkillId.CrapeWay:
      if (what === 0 || what === 1) {
        const n = 9; for (let s = 0; s <= n; s++) { const k = s / n; p.spawn(s & 1 ? stray : dart, x - dx * k, y + 1.1 + 0.5 * Math.sin(k * 3.14), z - dz * k, dx * 1.2, 0.3, dz * 1.2, 1.1, 0.02 * (n - s)); }
        p.burst(dart, 12, x, y + 1, z, 0.35, 2.4, 0.6); fx.lights.flash(x, y + 1.3, z, GOLD, 1.4, 3.6, 0.25); line.felt = 1;
      } else if (what === 2) { line.felt = Math.min(0.6, line.felt + 0.15); p.burst(dart, 1, x, y + 1, z, 0.25, 2, 0.6); }
      else for (let s = 0; s < 8; s++) p.spawn(stray, x + spread(0.4), y + 1 + spread(0.4), z + spread(0.4), spread(1), 0.4, spread(1));
      break;
    case SkillId.QueenWay:
      if (what === 0) {
        her.x = x; her.y = y + 3.6; her.z = z; her.out = 0;
        p.spawn(R.paleFlare, x, y + 2.4, z, 0, 0, 0, 2.4); p.ring(dart, 40, x, y + 1.4, z, 3.2, -6.5, 1.2, 1.3); p.ring(stray, 24, x, y + 1, z, 2.6, -4, 1); fx.stamp(D.Shock, x, y, z, 3.6, 0, 1, 0.3, GOLD, 0.8, 0.15, 0.55); fx.lights.flash(x, y + 2, z, GOLD, 4, 7, 0.45);
      } else if (what === 1 || what === 2) {
        const big = what === 2, k = big ? 2.4 : 1;
        // Down on him, and up again.
        her.x = x; her.y = y + 1.25; her.z = z;
        p.spawn(R.paleFlare, x, y + 1.25, z, 0, 0, 0, 0.9 * k); p.burst(dart, 9 * k, x, y + 1.2, z, 0.1, 3 * Math.sqrt(k), 0.8, -dx * 0.3, -dz * 0.3, k > 1 ? 1.3 : 1); p.burst(stray, 3 * k, x, y + 1.2, z, 0.2, 1.4, 0.4);
        const far = Math.sqrt(dx * dx + dz * dz); if (far > 1) for (let s = 0; s < 7 * p.share; s++) { const q = rnd() * 0.8; p.spawn(mote, x + dx * q, y + 1.4 + spread(0.1), z + dz * q, -dx * 0.6, 0, -dz * 0.6, 1.2); }
        fx.stamp(D.Shock, x, y, z, 1.6 * k, 0, 1, 0.3, GOLD, 0.3 * k, 0.06, 0.3);
        if (big) { p.ring(dart, 36, x, y + 0.8, z, 0.4, 7, 2, 1.5); p.burst(stray, 30, x, y + 1, z, 0.6, 4, 2.2, 0, 0, 1.2); p.ring(R.dust, 10, x, y + 0.15, z, 0.5, 4, 0.4); fx.lights.flash(x, y + 1.6, z, GOLD, 4, 7, 0.45); } else fx.lights.flash(x, y + 1.4, z, GOLD, 1.1, 3, 0.16);
      } else if (what === 4) {
        // A thread of light from one to the next.
        for (let s = 0; s < 6; s++) { const k = s / 5; p.spawn(mote, x - dx * (1 - k), y + 1.2 + Math.sin(k * 3.14) * 0.25, z - dz * (1 - k), dx * 0.7, 0, dz * 0.7, 1.4, r * 0.03 + k * 0.03); }
        p.burst(dart, 4, x, y + 1.15, z, 0.1, 2.2, 0.5);
      } else { p.burst(stray, 24, her.x, her.y, her.z, 0.4, 1.6, 3); p.burst(dart, 12, her.x, her.y, her.z, 0.3, 1.5, 3); }
      break;
  }
}

export function frame2(fx: Fx, g: Game, alpha: number) {
  const p = fx.parts, me = g.player, x = fx.px, y = fx.py, z = fx.pz, dt = fx.dt;
  if (me < 0) return;
  const rot = Transform.rot[me]!, s = Math.sin(rot), c = Math.cos(rot);

  if (shroud.until > g.time) {
    const left = saturate((shroud.until - g.time) / 0.7);
    fx.decals.push(D.Dark, x, y, z, 1.7, 0, 1, 0, NONE, 0, 0.45 * left, 0, 0.3);
    // It goes round and round her, low and at the height of her face, and hangs behind where she has been.
    for (let n = dt * 60 * p.share + rnd(); n >= 1; n--) { const a = rnd() * TAU, d = 0.45 + 0.6 * rnd(); p.spawn(veil, x + Math.cos(a) * d, y + 0.25 + rnd() * 1.35, z + Math.sin(a) * d, -Math.sin(a) * 1.3, 0.12, Math.cos(a) * 1.3, (0.75 + rnd() * 0.45) * (0.5 + 0.5 * left)); }
    p.show(P.Glow, GREY, 0.1 * left, x, y + 1, z, 0, 1, 0, 1.2, 1.2, 0.5, 0.5);
  }

  if (pack.until > g.time) {
    const up = smooth(0, 0.4, g.time - pack.from), end = saturate((pack.until - g.time) / 0.8), k = up * (0.4 + 0.6 * end), bx = x - s * 0.34, bz = z - c * 0.34;
    w[0] = bx; w[1] = y + 1.25; w[2] = bz; w[3] = 0.75; w[4] = 0.55; w[5] = Math.round(22 * k); w[6] = 0.47; w[7] = 4.2; w[8] = w[9] = w[10] = 0; swarm(fx); shed(fx, 14);
    p.show(P.Glow, HONEY, 0.13 * k, bx, y + 1.3, bz, 0, 1, 0, 0.8, 0.8, 0.4, 0.4);
    // The edge of what they mind.
    fx.decals.push(D.Vigil, x, y, z, PACKED.reach, 0, 1, 0, GOLD, 0.09 * k, 0, 0.5 * k, 0.6);
    fx.lights.hold(3902, bx, y + 1.4, bz, HONEY, 0.45 * k, 3.4, LightFlag.NoShadow);
  }

  if (smear.until > g.time) {
    const on = smooth(0.1, 0.5, g.time - smear.from), left = saturate((smear.until - g.time) / 1), k = on * (0.35 + 0.65 * left);
    // A coat of it that never quite stops coming down, lumps on her shoulders, and it gets on the floor.
    for (let i = 0; i < 6; i++) { const a = rot + i * 1.047 + 0.4, t = (fx.time * 0.22 + i * 0.37) % 1, d = 0.24 + 0.12 * t, sz = 0.09 * k * (1 - 0.5 * t); fx.solids.show(S.Glob, AMBER, 1.2, 0.12, x + Math.sin(a) * d, y + 1.55 - t * 0.95, z + Math.cos(a) * d, sz, sz * (1.3 + t), sz, 0, 1, 0, a, i * 0.16); }
    fx.arcs.show(A.Wax, AMBER, 0.55 * k, 0.75 * k, x, y, z, fx.time * 0.5, 0, 7, 0.36, 1.42 + 0.03 * Math.sin(fx.time * 2), 0.5, 0.75, 0.05, 0.03, 1, 40, k, 0.4);
    fx.decals.push(D.Puddle, x, y, z, 0.75 * k, 0, 1, 0, COMB, 0.6 * k, 0.8 * k, 0.32, 0.44, 2);
    if (rnd() < dt * 16 * p.share) p.spawn(drip, x + spread(0.35), y + 0.9 + rnd() * 0.5, z + spread(0.35), 0, -0.2, 0);
    p.show(P.Glow, HONEY, 0.05 * k, x, y + 1.1, z, 0, 1, 0, 0.8, 1, 0.4, 0.4);
    fx.lights.hold(3903, x, y + 1.2, z, HONEY, 0.28 * k, 3, LightFlag.NoShadow);
  }
  // Whoever stands in it.
  const near = fighters.near(x, z, SMEARED.hand + 4);
  for (let i = 0; i < near; i++) {
    const e = fighters.found[i]!, left = stuckTill[e]! - g.time;
    if (left <= 0 || g.world.has(e, Corpse)) continue;
    const k = saturate(left / 0.4), ex = Transform.x[e]!, ez = Transform.z[e]!;
    fx.decals.push(D.Puddle, ex, Transform.y[e]!, ez, Motion.radius[e]! + 0.45, 0, 1, 0, COMB, 0.75 * k, 0.94 * k, 0.32, (e * 0.137) % 1, 2);
    for (let n = 0; n < 3; n++) { const a = n * 2.09 + e; fx.solids.show(S.Glob, AMBER, 1.4, 0.3, ex + Math.sin(a) * Motion.radius[e]! * 0.9, Transform.y[e]! + 0.12 + 0.3 * k, ez + Math.cos(a) * Motion.radius[e]! * 0.9, 0.09, 0.26 * k, 0.09, 0, 1, 0, a, n * 0.3); }
  }

  line.on = tie2.until > g.time ? Math.min(1, line.on + dt * 6) : Math.max(0, line.on - dt * 5); line.felt = Math.max(0, line.felt - dt * 3);
  if (tie2.until > g.time) ribbon(fx, g, alpha);
  if (court.until > g.time) queenAtHerSide(fx, g, x + c * 0.7 - s * 0.2, y + 2.05, z - s * 0.7 - c * 0.2);
}

/** Between each two of them a band of crape, thrown into waves, with the swarm running along it. */
function ribbon(fx: Fx, g: Game, alpha: number) {
  const p = fx.parts, r = fx.arcs.w;
  for (let i = 0; i < tie2.n; i++) {
    const e = g.world.deref(tie2.ref[i]!);
    if (e < 0) continue;
    const x = lerp(Transform.px[e]!, Transform.x[e]!, alpha), z = lerp(Transform.pz[e]!, Transform.z[e]!, alpha), y = Transform.y[e]!, tall = tallOf(e), body = Motion.radius[e]!, a = fx.time * 1.6 + i;
    // Wound about him, like the first way's.
    r[0] = x; r[1] = y; r[2] = z; r[8] = 0; r[11] = 0.1; r[12] = 1; r[13] = 1; r[14] = 1.02; r[15] = 60; r[16] = line.on;
    r[3] = a; r[9] = TAU * 1.05; r[4] = body + 0.05; r[5] = tall * 0.58; r[6] = body + 0.1; r[7] = tall * 0.7; r[10] = 0.14; r[17] = 0.2; fx.arcs.lay(A.Blade, RIBBON);
    p.show(P.Glow, GOLD, 0.06 + 0.12 * line.felt, x, y + tall * 0.65, z, 0, 1, 0, 0.7, 0.7, 0.4, 0.4);
    w[0] = x; w[1] = y + tall * 0.6; w[2] = z; w[3] = body + 0.25; w[4] = tall * 0.3; w[5] = 12; w[6] = 0.2 + i * 0.3; w[7] = 6; w[8] = w[9] = w[10] = 0; swarm(fx);
    if (i === 0) continue;
    const o = g.world.deref(tie2.ref[i - 1]!);
    if (o < 0) continue;
    const ox = lerp(Transform.px[o]!, Transform.x[o]!, alpha), oz = lerp(Transform.pz[o]!, Transform.z[o]!, alpha), oy = Transform.y[o]! + tallOf(o) * 0.62, ty = y + tall * 0.62, dx = x - ox, dz = z - oz, d = Math.sqrt(dx * dx + dz * dz);
    if (d < 0.3) continue;
    // Two shallow bends, one after the other: together a wave that never stands still.
    const ux = dx / d, uz = dz / d, half = d / 2, wave = Math.sin(fx.time * 3.1);
    for (let k = 0; k < 2; k++) {
      const bow = (k ? -1 : 1) * (0.16 + 0.1 * wave) * Math.min(1, half) * (1 - 0.5 * line.felt), side = bow >= 0 ? 1 : -1, b = Math.max(0.03, Math.abs(bow)), R0 = (half * half * 0.25 + b * b) / (2 * b), mx = ox + ux * half * (k + 0.5), mz = oz + uz * half * (k + 0.5), nx = uz * side, nz = -ux * side;
      const cx = mx - nx * (R0 - b), cz = mz - nz * (R0 - b), span = 2 * Math.asin(Math.min(1, half * 0.5 / R0)), h = lerp(oy, ty, (k + 0.5) / 2);
      r[0] = cx; r[1] = 0; r[2] = cz; r[3] = Math.atan2(nx, nz); r[8] = -span / 2; r[9] = span; r[4] = R0 - 0.02; r[5] = h - 0.17; r[6] = R0 + 0.12; r[7] = h + 0.15; r[10] = r[11] = 0; r[12] = 1; r[13] = 1; r[14] = 1.02; r[15] = 60; r[16] = line.on; r[17] = 0.3 + k * 0.3;
      fx.arcs.lay(A.Blade, RIBBON);
    }
    p.show(P.Thread, GOLD, 0.16 + 0.8 * line.felt, ox, oy, oz, dx, ty - oy, dz, 0.16 + 0.1 * line.felt, Math.sqrt(d * d + (ty - oy) * (ty - oy)), 0.3 + i * 0.2, 0.15, 0.5);
    if (rnd() < dt60(fx) * 0.8) p.spawn(mote, ox + dx * rnd(), lerp(oy, ty, 0.5) + spread(0.15), oz + dz * rnd(), ux * 2, 0.1, uz * 2);
    const go = (fx.time * 1.4) % 1, back = i & 1 ? go : 1 - go;
    w[0] = ox + dx * back; w[1] = lerp(oy, ty, back) + 0.1; w[2] = oz + dz * back; w[3] = 0.16; w[4] = 0.12; w[5] = 8; w[6] = 0.7; w[7] = 9; w[8] = ux; w[9] = uz; w[10] = 0.8; swarm(fx);
  }
  if (tie2.n > 0) fx.lights.hold(3904, tie2.x[0]!, 1.8, tie2.z[0]!, GOLD, 0.6 + line.felt, 3.4, LightFlag.NoShadow);
}
const dt60 = (fx: Fx) => fx.dt * 60 * fx.parts.share;

/** She is as long as a hand, and has company. She hangs at the Teller's shoulder until she is told whom, and then she is there. */
function queenAtHerSide(fx: Fx, g: Game, sx: number, sy: number, sz: number) {
  const p = fx.parts, t = g.world.deref(court.target), busy = t >= 0 && g.time - court.stungAt < COURT.every + 0.12, a = fx.time * 5;
  const tx = busy ? Transform.x[t]! + Math.sin(a) * 0.6 : sx, ty = busy ? Transform.y[t]! + tallOf(t) + 0.45 + 0.15 * Math.sin(fx.time * 7) : sy + 0.1 * Math.sin(fx.time * 4), tz = busy ? Transform.z[t]! + Math.cos(a) * 0.6 : sz;
  const k = 1 - Math.exp(-fx.dt * 11), vx = tx - her.x, vz = tz - her.z;
  her.x += vx * k; her.y += (ty - her.y) * k; her.z += vz * k; her.out = Math.min(1, her.out + fx.dt * 3);
  if (vx * vx + vz * vz > 0.01) her.yaw = Math.atan2(vx, vz);
  const x = her.x, y = her.y, z = her.z, s = Math.sin(her.yaw), c = Math.cos(her.yaw), end = saturate((court.until - g.time) / 0.4);
  fx.solids.show(S.Glob, BODY, 1.2, 0.1, x, y, z, 0.12, 0.11, 0.26, 0, 1, 0, her.yaw, 0.4);
  fx.solids.show(S.Glob, AMBER, 1.7, 0.6, x - s * 0.16, y - 0.01, z - c * 0.16, 0.135, 0.12, 0.17, 0, 1, 0, her.yaw, 0.7);
  // Wings, and the light she carries about with her.
  const beat = 0.5 + 0.5 * Math.sin(fx.time * 57);
  for (let i = -1; i <= 1; i += 2) p.show(P.Spark, PALE, 0.8 + 0.8 * beat, x + c * 0.12 * i, y + 0.1, z - s * 0.12 * i, c * i, 0.6, -s * i, 0.11, 0.26, 0.3 + i * 0.1);
  p.show(P.Glow, GOLD, 0.45 * her.out, x, y, z, 0, 1, 0, 0.85, 0.85, 0.3, 0.5); p.show(P.Flare, PALE, 0.4 + 0.2 * Math.sin(fx.time * 9), x, y + 0.08, z, 0, 1, 0, 0.5, 0.5, 0.3, 0.3);
  w[0] = x; w[1] = y; w[2] = z; w[3] = 0.4; w[4] = 0.28; w[5] = 18; w[6] = 0.83; w[7] = 7.5; w[8] = s; w[9] = c; w[10] = busy ? 0.5 : 0; swarm(fx); shed(fx, busy ? 60 : 16);
  if (busy) fx.decals.push(D.Vigil, Transform.x[t]!, Transform.y[t]!, Transform.z[t]!, 1.5, 0, 1, 0, GOLD, 0.4, 0.05, 0.8 * end, 0.2);
  fx.lights.hold(3905, x, y + 0.3, z, GOLD, (1 + 0.5 * (1 - end)) * her.out, 5, LightFlag.NoShadow);
}
