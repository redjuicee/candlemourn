/** What the Bidder's other ways look like (player/kits/bidder2.ts says what the events mean): ivory where the first ways are cold, like a lamp in a hall. */
import { saturate } from '../../core/math.ts';
import { Corpse, Model, Transform } from '../../game/components.ts';
import { CARRIED, ONEBYONE } from '../../game/data/bidder.ts';
import type { Game } from '../../game/game.ts';
import { SkillId } from '../../game/ids.ts';
import { litter, saddle, village } from '../../game/player/kits/bidder2.ts';
import { guestAt, GUESTS, isGreat, row } from '../../game/player/kits/guests.ts';
import { A, type Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import { DUST, type Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';

const IVORY: Rgb = [1.55, 1.32, 0.86], LAMP: Rgb = [1.7, 1.25, 0.62], FAINT: Rgb = [0.75, 0.66, 0.48], BLACK: Rgb = [0, 0, 0];
const spark: Spec = { ...R.paleMote, color: IVORY, life: 0.9, size: 0.035, gravity: -0.4 };
const flare: Spec = { ...R.paleFlare, color: [1.9, 1.6, 1.0] };
const dust: Spec = { ...R.dust, life: 0.9, size: 0.34, end: 1.1, cover: 0.36 };
const dark: Spec = { ...R.soot, color: [0.012, 0.01, 0.012], life: 0.7, size: 0.3, end: 0.75, cover: 0.55, gravity: -0.3 };
const beam: Spec = { kind: P.Beam, color: [0.62, 0.5, 0.3], life: 0.6, size: 0.5, end: 3.2, vary: 0 };
/** His arm coming round. */
const haymaker: Swing = { ...R.reap1, color: IVORY, gain: 1.2, cover: 0.08, from: 1.5, to: -1.5, r0: 0.5, h0: 1.5, h1: 1.1, linger: 0.24 };
const wall: Swing = { ...R.dawnWall, color: [0.6, 0.5, 0.32], gain: 0.9, cover: 0.12, r0: 0.3, r1: 0.36, h1: 1.05, linger: 0.42, grow: 2.1 };

export function impact2(fx: Fx, g: Game, i: number) {
  const b = g.events, p = fx.parts, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, r = b.v[i]!, what = b.b[i]!, dx = b.dx[i]!, dz = b.dz[i]!, y = e >= 0 && g.world.isAlive(e) && e !== g.player ? Transform.y[e]! : 0;
  switch (b.c[i]) {
    case SkillId.AskWay:
      if (r === 0) { p.spawn(beam, x, y, z, 0, 0, 0, 1.7); fx.stamp(D.Shock, x, y, z, 2.2, 0, 1, 0.16, LAMP, 1, 0.05, 0.6); p.ring(dust, 9, x, y + 0.1, z, 0.5, 1.8, 0.3); p.burst(spark, 14, x, y + 1.4, z, 0.5, 0.7, 0.6); fx.lights.flash(x, y + 2, z, LAMP, 0.9, 5, 0.5); }
      else if (r === 1) { p.spawn(flare, x, y + 1.1, z, 0, 0, 0, 1.3); p.ring(dust, 6, x, y + 0.2, z, 0.3, 2, 0.4); p.burst(spark, 5, x, y + 1.1, z, 0.2, 2.4, 0.6); fx.stamp(D.Shock, x, y, z, 1.7, 0, 1, 0.2, FAINT, 0.7, 0.05, 0.3); fx.arcs.play(haymaker, Transform.x[e]!, Transform.y[e]!, Transform.z[e]!, Transform.rot[e]!, 2.1); }
      else {
        // Both fists.
        fx.arcs.play(wall, x, y, z, 0, r * 0.95); fx.stamp(D.Shock, x, y, z, r * 1.25, 0, 1, 0.26, IVORY, 1.2, 0.12, 0.5); fx.stamp(D.Cracks, x, y, z, r * 0.85, 0, 1, 0, BLACK, 0, 0.75, 4.5);
        p.ring(dust, 15, x, y + 0.15, z, 0.5, 4, 0.6); p.burst(spark, 12, x, y + 0.5, z, 0.3, 2.2, 2.2); p.spawn(flare, x, y + 0.5, z, 0, 0, 0, 2); fx.solids.chips(DUST, 0, 12, x, y + 0.2, z, y, 0, 0, 3, 4.6, 0.09); fx.lights.flash(x, y + 1.4, z, LAMP, 1.2, 6, 0.28);
      }
      break;
    case SkillId.LiftWay:
      if (what === 0) { fx.stamp(D.Shock, x, y, z, r * 1.2, 0, 1, 0.2, LAMP, 1.1, 0.06, 0.5); p.ring(dust, 12, x, y + 0.15, z, 0.4, 2, 1.2); p.burst(spark, 16, x, y + 0.6, z, 0.5, 0.8, 3); }
      else if (what === 1) { p.ring(R.dust, 8, x, y + 0.12, z, r * 0.45, 1.6, 0.3, 0.8); fx.stamp(D.Shock, x, y, z, r, 0, 1, 0.12, FAINT, 0.45, 0.03, 0.28); }
      break;
    case SkillId.CloseRanksWay: {
      const s = dz, c = -dx;
      if (what === 0) for (let k = -4; k <= 4; k++) { const o = (k / 4) * r; if (!g.nav.free(x + s * o, z + c * o, 0.1)) continue; p.spawn(beam, x + s * o, y, z + c * o, 0, 0, 0, 0.7, Math.abs(k) * 0.03); p.burst(dust, 2, x + s * o, y + 0.15, z + c * o, 0.2, 0.7, 0.3, dx, dz); fx.stamp(D.Shock, x + s * o, y, z + c * o, 0.8, 0, 1, 0.12, LAMP, 0.7, 0, 0.4, Math.abs(k) * 0.03); }
      else if (what === 1) for (let k = 0; k < GUESTS; k++) { const w = guestAt(g, k); if (w < 0 || rnd() < 0.4) continue; const wx = Transform.x[w]! + dx * 0.8, wz = Transform.z[w]! + dz * 0.8; p.burst(R.dust, 1, wx, 0.4, wz, 0.15, 0.8, 0.4, dx * 2.2, dz * 2.2, 0.8); if (rnd() < 0.5) p.spawn(flare, wx, 1, wz, 0, 0, 0, 0.6); }
      break;
    }
    case SkillId.BlackHorseWay:
      if (what === 0) { fx.stamp(D.Dark, x, y, z, 2.4, 0, 1, 0, BLACK, 0, 0.8, 0.8); p.burst(dark, 16, x, y + 0.9, z, 0.6, 0.9, 0.4, dx, dz, 1.3); p.ring(dust, 12, x, y + 0.12, z, 0.5, 2.6, 0.4); fx.stamp(D.Shock, x, y, z, 2.6, 0, 1, 0.16, LAMP, 1.2, 0, 0.5); fx.lights.flash(x, y + 2, z, LAMP, 0.8, 5, 0.4); }
      else if (what === 1) { p.spawn(flare, x, y + 0.9, z, 0, 0, 0, 1.2); p.burst(dust, 4, x, y + 0.4, z, 0.3, 1.6, 0.8, dx * 3, dz * 3); p.burst(spark, 8, x, y + 0.9, z, 0.2, 2.6, 1.2, dx * 4, dz * 4); fx.lights.flash(x, y + 1.2, z, LAMP, 0.7, 4, 0.18); }
      else { p.ring(R.dust, 8, x, y + 0.12, z, 0.3, 1.6, 0.3); }
      break;
    case SkillId.WholeVillageWay:
      if (what === 0) { for (let k = 0; k < 2; k++) fx.stamp(D.Shock, x, y, z, r * (1.2 + k * 0.9), 0, 1, 0.2, k ? FAINT : LAMP, 1.2, 0.06, 0.7 + k * 0.25); p.ring(R.dust, 16, x, y + 0.2, z, 0.8, 2.4, 0.3); p.burst(spark, 24, x, y + 1.2, z, 1.4, 0.8, 0.9); fx.lights.flash(x, y + 2, z, LAMP, 1.5, 9, 0.7); }
      else if (what === 1) {
        // A door opens beside whoever was knocked at, and somebody comes out with his fist first.
        const d = Math.sqrt(dx * dx + dz * dz) || 1, tx = x + dx, tz = z + dz;
        p.spawn(beam, x, y, z, 0, 0, 0, 1.1); p.spawn(flare, tx, y + 1.15, tz, 0, 0, 0, 1.1); p.burst(spark, 8, tx, y + 1.1, tz, 0.15, 2.4, 0.6, dx / d * 3, dz / d * 3); fx.stamp(D.Shock, tx, y, tz, r, 0, 1, 0.18, LAMP, 0.7, 0.05, 0.3); fx.lights.flash(x, y + 1.3, z, LAMP, 0.75, 3.6, 0.22);
      }
      break;
  }
}

const owed = new Float64Array(3);
export function frame2(fx: Fx, g: Game, alpha: number) {
  const p = fx.parts, dt = fx.dt, x = fx.px, z = fx.pz;
  if (g.player < 0) return;
  // The great one has a ring of his own, that burns down like theirs.
  for (let i = 0; i < GUESTS; i++) {
    const e = guestAt(g, i);
    if (e < 0 || !isGreat(e) || g.world.has(e, Corpse)) continue;
    const ex = Transform.px[e]! + (Transform.x[e]! - Transform.px[e]!) * alpha, ez = Transform.pz[e]! + (Transform.z[e]! - Transform.pz[e]!) * alpha, there = 1 - Model.dissolve[e]!;
    fx.decals.push(D.Hearth, ex, Transform.y[e]!, ez, 1.25, 0, 1, 0, IVORY, 0.55 * there, 0.12, 0, 3);
  }
  if (litter.until > g.time) {
    const left = saturate((litter.until - g.time) / CARRIED.life), k = saturate((g.time - litter.from) * 4);
    fx.decals.push(D.Life, x, 0, z, CARRIED.radius * 0.72, Math.SQRT1_2, Math.SQRT1_2, 0, LAMP, 0.7 * k, 0.3 * k, left, 0, left);
    if (rnd() < dt * 9 * p.share) p.spawn(spark, x + spread(0.6), 0.6 + rnd(), z + spread(0.6), 0, 0.8, 0);
  }
  if (row.until > g.time) {
    // The floor in front of each of them, a low bar of light that walks.
    const left = saturate((row.until - g.time) * 2), s = row.dz, c = -row.dx;
    owed[0] = Math.min(4, owed[0]! + dt * 26 * p.share);
    for (let i = 0; i < GUESTS; i++) {
      const e = guestAt(g, i);
      if (e < 0 || g.world.has(e, Corpse)) continue;
      const ex = Transform.x[e]! + row.dx * 0.75, ez = Transform.z[e]! + row.dz * 0.75;
      fx.decals.push(D.Glow, ex, 0, ez, 0.55, s, c, 0.5, LAMP, 0.26 * left, 0, 0, 0.3);
      fx.arcs.show(A.Blade, IVORY, 0.5 * left, 0.1, Transform.x[e]!, 0, Transform.z[e]!, Math.atan2(row.dx, row.dz), -0.7, 1.4, 0.72, 0.06, 0.84, 0.1, 0, 0, 1.02, 60, left, (i * 0.19) % 1);
      if (owed[0]! >= 1 && rnd() < 0.5) { owed[0] = owed[0]! - 1; p.spawn(R.dust, ex + s * spread(0.5), 0.15, ez + c * spread(0.5), row.dx * 1.8, 0.4, row.dz * 1.8, 0.8); }
    }
  }
  if (saddle.on) {
    const s = Math.sin(saddle.yaw), c = Math.cos(saddle.yaw);
    owed[1] = Math.min(6, owed[1]! + dt * 50 * p.share);
    while (owed[1]! >= 1) { owed[1] = owed[1]! - 1; const o = spread(0.45), back = rnd() * 1.4; p.spawn(dust, x - s * back + c * o, 0.12, z - c * back - s * o, -s + spread(0.6), 0.7, -c + spread(0.6), 0.85); p.spawn(dark, x - s * (0.6 + back) + c * o, 0.8 + rnd() * 0.6, z - c * (0.6 + back) - s * o, s * 2, 0.1, c * 2, 1); if (rnd() < 0.5) p.spawn(spark, x + spread(0.5), 0.9 + rnd(), z + spread(0.5), s * 4, 0.3, c * 4); }
    owed[2] = owed[2]! + dt * 10.5;
    if (owed[2]! >= 1.3) { owed[2] = 0; fx.stamp(D.Shock, x + s * 0.7, 0, z + c * 0.7, 1.1, 0, 1, 0.14, LAMP, 0.8, 0, 0.35); fx.stamp(D.Glow, x - s * 0.6, 0, z - c * 0.6, 1.1, 0, 1, 0, LAMP, 0.35, 0, 0.7); }
    fx.lights.hold(4101, x + s * 0.8, 2.1, z + c * 0.8, LAMP, 1.2, 5);
  }
  if (village.until > g.time) {
    // Doors somewhere behind him: a slow ring of lamps on the floor, one going out for every second and a bit that is over.
    const left = (village.until - g.time) / ONEBYONE.life, n = Math.ceil(left * 12);
    for (let i = 0; i < n; i++) { const a = (i / 12) * 6.2832 + 0.4, r = 1.35; p.show(P.Glow, LAMP, 0.7 + 0.2 * Math.sin(fx.time * 6 + i * 2), x + Math.sin(a) * r, 0.12, z + Math.cos(a) * r, 0, 1, 0, 0.09, 0.09, i / 13, 0.1); }
  }
}
