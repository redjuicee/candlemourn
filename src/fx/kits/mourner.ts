/**
 * The Mourner's other ways (game/ways.ts). Her own skills are in ../index.ts, in lamp fire; whatever she does another way burns rose,
 * the first light of a morning, so that one look says which of the two it is.
 */
import { lerp, smooth } from '../../core/math.ts';
import { LightFlag } from '../../engine/lights.ts';
import { Model, Transform, Zone } from '../../game/components.ts';
import { PLACE, ROUND } from '../../game/data/ways_mourner.ts';
import { SkillId } from '../../game/ids.ts';
import { chainNow, goingHome, goingRound, homeSpot, placeKept, roundAt } from '../../game/player/kits/mourner_ways.ts';
import { A, type Swing } from '../arcs.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import { SOUL, WAX, type Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';
import { S } from '../solids.ts';
import type { KitFx } from './kit.ts';

const ROSE: Rgb = [2.3, 0.5, 0.62], ROSE_HOT: Rgb = [3.4, 1.35, 1.3], PETAL: Rgb = [1.7, 0.62, 0.8], NIGHT: Rgb = [0.02, 0.02, 0.03];
const TAU = Math.PI * 2;
const roseFire: Spec = { ...R.fireSmall, color: ROSE }, roseSpark: Spec = { ...R.hotSpark, color: ROSE_HOT }, roseFlash: Spec = { ...R.flash, color: ROSE_HOT }, roseFlare: Spec = { ...R.flare, color: ROSE_HOT }, roseMote: Spec = { ...R.mote, color: PETAL }, roseColumn: Spec = { ...R.column, color: [1.7, 0.6, 0.7] };
const roseWall: Swing = { ...R.dawnWall, color: ROSE }, blindSwing: Swing = { ...R.reap1, color: SOUL, from: 1.5, to: -1.5, gain: 0.9 };
/** Sparks owed by the second: the lantern on its round, the wick on its way. */
const owed = new Float32Array(2);

/** Where she stands now and where she will: rings, and light running from the one to the other. */
function gone(fx: Fx, x: number, y: number, z: number, dx: number, dz: number, far: number, from: boolean) {
  const p = fx.parts;
  fx.stamp(D.Shock, x, y, z, PLACE.blast * 1.1, 0, 1, 0.28, ROSE, 0.9, 0.1, 0.42);
  p.spawn(roseFlash, x, y + 1, z, 0, 0, 0, 1.2); p.spawn(roseFlare, x, y + 1.1, z, 0, 0, 0, 1.8); p.ring(roseFire, 14, x, y + 0.3, z, 0.4, PLACE.blast * 1.8, 0.8); p.ring(roseSpark, 14, x, y + 0.8, z, 0.3, PLACE.blast * 2, 2.2);
  fx.lights.flash(x, y + 1.2, z, ROSE_HOT, 3.4, 6, 0.3);
  if (from) for (let s = 0; s < 16; s++) p.spawn(roseMote, x + dx * far * (s / 16), y + 0.9 + spread(0.35), z + dz * far * (s / 16), dx * 2.5, 0.15, dz * 2.5, 1.1, s * 0.008);
}

export const mourner: KitFx = {
  cast() { /* the same hands: ../index.ts */ },

  impact(fx, g, i) {
    const b = g.events, p = fx.parts, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, y = e >= 0 ? Transform.y[e]! : 0, dx = b.dx[i]!, dz = b.dz[i]!, r = b.v[i]!, kind = b.b[i]!;
    switch (b.c[i]) {
      case SkillId.LanceWay:
        if (kind === 0) { p.spawn(roseFlare, x, y + 0.7, z, 0, 0, 0, 1.6); p.burst(roseSpark, 12, x, y + 0.6, z, 0.1, 3, 2, dx * 3, dz * 3); fx.stamp(D.Scorch, x, y, z, 0.8, 0, 1, 0, ROSE, 1, 0.5, 3); break; }
        p.spawn(roseFlash, x, y + 1, z, 0, 0, 0, 0.7); p.burst(roseMote, 10, x, y + 1, z, 0.25, 0.7, 1.2); fx.lights.flash(x, y + 1.2, z, ROSE_HOT, 2, 5, 0.25);
        break;
      case SkillId.CenserWay: p.burst(roseFire, 5, x, y + 0.9, z, 0.15, 1.2, 0.6); p.burst(roseSpark, 7, x, y + 0.9, z, 0.1, 3, 1.4); p.spawn(roseFlare, x, y + 0.95, z, 0, 0, 0, 0.8); break;
      case SkillId.SnuffWay: {
        const tall = y + 1.7 * (e >= 0 ? Model.scale[e]! : 1);
        if (kind === 0) {
          fx.stamp(D.Dark, x, y, z, 2.1, 0, 1, 0, NIGHT, 0, 0.8, 0.6); p.spawn(R.paleFlare, x, tall, z, 0, 0, 0, 1.3);
          for (let s = 0; s < 8; s++) p.spawn(R.wisp, x + spread(0.06), tall, z + spread(0.06), spread(0.08), 0.5, spread(0.08), 1.5, s * 0.07);
          p.ring(R.soot, 8, x, y + 1.2, z, 0.9, -2.2, 0.4, 0.8);
        } else if (kind === 1) { fx.arcs.play(blindSwing, x, y, z, Math.atan2(dx, dz), r, 0, e >= 0 ? g.world.ref(e) : 0); p.burst(R.dust, 4, x + dx * 0.8, y + 0.2, z + dz * 0.8, 0.3, 0.9, 0.3); }
        else { p.spawn(R.flare, x, tall, z, 0, 0, 0, 0.8); p.burst(R.ember, 3, x, tall, z, 0.05, 0.6, 0.8); }
        break;
      }
      case SkillId.VigilWay: fx.arcs.play(roseWall, x, 0, z, rnd() * TAU, r * 0.9); break;
      case SkillId.DawnfallWay:
        fx.arcs.play(roseWall, x, y, z, rnd() * TAU, r * 0.95);
        fx.stamp(D.Shock, x, y, z, r * 1.15, 0, 1, 0.3, ROSE_HOT, 0.7, 0.1, 0.45); fx.stamp(D.Glow, x, y, z, r * 1.2, 0, 1, 0, ROSE, 0.2, 0, 0.5); fx.stamp(D.Scorch, x, y, z, r * 0.8, 0, 1, 0, ROSE, 1.1, 0.6, 5);
        p.spawn(roseColumn, x, y, z, 0, 5, 0, 1.3); p.spawn(roseFlare, x, y + 0.9, z, 0, 0, 0, 2); p.ring(roseFire, 12, x, y + 0.3, z, 0.4, r * 1.9, 1.2, 1.2); p.ring(roseSpark, 16, x, y + 0.6, z, 0.3, r * 2, 3.5);
        fx.lights.flash(x, y + 1.5, z, ROSE_HOT, 3, r * 2.4, 0.35);
        break;
    }
  },
  done(fx, g, i) {
    const b = g.events, p = fx.parts, e = b.a[i]!, x = b.x[i]!, z = b.z[i]!, y = e >= 0 ? Transform.y[e]! : 0;
    if (b.b[i] === 0) { fx.stamp(D.Shock, x, y, z, b.v[i]!, 0, 1, 0.22, ROSE, 0.7, 0.1, 0.55); p.burst(roseSpark, 12, x, y + 0.9, z, 0.05, 2.2, 1.8); fx.lights.flash(x, y + 1.3, z, ROSE_HOT, 3, 6, 0.35); return; }
    gone(fx, x, y, z, b.dx[i]!, b.dz[i]!, b.v[i]!, b.b[i] === 1);
  },
  ended(fx, g, i) { const b = g.events, y = b.y[i]!; fx.parts.burst(roseSpark, 7, b.x[i]!, y, b.z[i]!, 0.06, 2.4, 1.2); fx.parts.spawn(roseFlash, b.x[i]!, y, b.z[i]!, 0, 0, 0, 0.6); },

  shot(fx, e, x, y, z, dx, dz) {
    const p = fx.parts;
    p.show(P.Flame, ROSE, 0.95, x + dx * 0.25, y, z + dz * 0.25, -dx, 0.02, -dz, 0.22, 1.35, 0.33, 0.35, 0.25); p.show(P.Flame, ROSE_HOT, 1, x + dx * 0.3, y, z + dz * 0.3, -dx, 0, -dz, 0.1, 0.9, 0.71, 0.2, 0);
    if (rnd() < fx.dt * 60 * p.share) p.spawn(roseFire, x + spread(0.07), y + spread(0.07), z + spread(0.07), dx * 2, 0.3, dz * 2, 0.8);
    fx.lights.hold(e + 1025, x, y + 0.25, z, ROSE_HOT, 2.8, 7, LightFlag.Dynamic);
  },

  patch(fx, _g, e, x, y, z, age, left) {
    const p = fx.parts, r = Zone.radius[e]!, id = (e * 0.137) % 1, k = smooth(0, 0.14, age) * smooth(0, 0.4, left);
    if (Zone.len[e]! > 0) {
      const len = Zone.len[e]!, dx = Zone.dx[e]!, dz = Zone.dz[e]!, half = len * 0.5, n = Math.min(14, Math.ceil(len / 0.5));
      fx.decals.push(D.FireLine, x + dx * half, y, z + dz * half, r, dx, dz, half, ROSE, 1.2 * k, 0.5, 1 - k, id);
      for (let s = 0; s < n; s++) { const u = (s * 0.618 + id) % 1, d = ((s + 0.5) / n) * len, o = (u - 0.5) * r; fx.flame(x + dx * d + dz * o, y, z + dz * d - dx * o, 0.13, (0.3 + 0.4 * u) * k, 0.85 * k, u, 0.1 * dx, 0.1 * dz, ROSE); }
      fx.lights.hold(e + 3001, x + dx * half, y + 0.6, z + dz * half, ROSE, 1.4 * k, 5, LightFlag.Flicker);
      return;
    }
    if (Zone.skill[e] === SkillId.LanceWay) {
      // The wick stands upright in a crack, and breathes a little faster when it is nearly out.
      const beat = 1 + 0.12 * Math.sin(fx.time * (left < 2 ? 17 : 6));
      fx.solids.show(S.Candle, WAX, 0.9, 0.2, x, y + 0.3, z, 0.035, 0.3 * k, 0.035, 0, 1, 0, id * 6, id);
      fx.flame(x, y + 0.55, z, 0.12 * k, 0.55 * k * beat, 1.1, id, 0, 0, ROSE); p.show(P.Glow, ROSE, 0.3 * k * beat, x, y + 0.8, z, 0, 1, 0, 0.8, 0.8, id, 0.4);
      fx.decals.push(D.Vigil, x, y, z, r * 0.9, 0, 1, 0, ROSE, 0.6, 0.08, k, id); fx.lights.hold(e + 3001, x, y + 1, z, ROSE_HOT, 1.8 * k, 4.5, LightFlag.Flicker);
      if (rnd() < fx.dt * 8 * p.share) p.spawn(roseMote, x + spread(0.15), y + 0.8, z + spread(0.15), spread(0.2), 0.6, spread(0.2), 0.7);
      return;
    }
    const h = 0.42;
    fx.solids.show(S.Candle, WAX, 1.1, 0.2, x, y + h * k, z, 0.15, h * k, 0.15, 0, 1, 0, id * 6, id);
    fx.flame(x, y + h * 2 * k, z, 0.15 * k, 0.6 * k, 1.1, id, 0, 0, ROSE); p.show(P.Glow, ROSE, 0.25 * k, x, y + h * 2 + 0.2, z, 0, 1, 0, 0.9, 0.9, id, 0.5);
    fx.decals.push(D.Vigil, x, y, z, r * k, 0, 1, 0, ROSE, 0.8, 0.1, k, id); fx.lights.hold(e + 3001, x, y + h * 2 + 0.45, z, ROSE_HOT, 3.4 * k, r * 2.4, LightFlag.Dynamic | LightFlag.CharacterShadows | LightFlag.Flicker);
  },

  frame(fx, g, alpha) {
    const p = fx.parts, x = fx.px, y = fx.py, z = fx.pz;
    if (g.ps.dead) return;
    const round = goingRound(g);
    if (round > 0) {
      const k = smooth(0, 0.35, round) * smooth(0, 0.2, ROUND.life - round + 0.06), r = chainNow(g) * (0.35 + 0.65 * k), a = roundAt(), s = Math.sin(a), c = Math.cos(a), lx = x + s * r, lz = z + c * r, h = y + 0.95 + 0.1 * Math.sin(a * 2);
      p.show(P.Thread, PETAL, 0.55 * k, x, y + 1.15, z, lx - x, h - y - 1.15, lz - z, 0.05, r, 0.3, 0.1, 0.12);
      p.show(P.Glow, ROSE_HOT, 0.75 * k, lx, h, lz, 0, 1, 0, 0.55, 0.55, 0.3, 0.5); p.show(P.Flame, ROSE_HOT, 0.9 * k, lx, h, lz, -c * 0.95, 0.25, s * 0.95, 0.26, 0.95, 0.71, 0.3, 0.2);
      fx.arcs.show(A.Fire, ROSE, 0.95 * k, 0.14, x, y, z, a - TAU, 0, TAU, r * 0.86, 0.98, r * 1.12, 0.88, 0, 0.04, 1, 0.45, 1, 0.37);
      owed[0] = owed[0]! + fx.dt * 55 * p.share;
      while (owed[0]! >= 1) { owed[0] = owed[0]! - 1; p.spawn(rnd() < 0.5 ? roseFire : roseSpark, lx, h + spread(0.1), lz, c * 3 + s, 0.4, -s * 3 + c); }
      fx.lights.hold(2003, lx, h + 0.35, lz, ROSE_HOT, 2.4 * k, 6.5, LightFlag.Dynamic); fx.decals.push(D.Vigil, x, y, z, r * 1.08, 0, 1, 0, ROSE, 0.22 * k, 0, k, 0.4);
    }
    if (goingHome()) {
      const hx = homeSpot.homeX, hz = homeSpot.homeZ;
      p.show(P.Flame, ROSE_HOT, 1, hx, y + 0.35, hz, homeSpot.fromX - hx, 0.1, homeSpot.fromZ - hz, 0.3, 1.6, 0.4, 0.3, 0.2); p.show(P.Glow, ROSE_HOT, 0.8, hx, y + 0.5, hz, 0, 1, 0, 0.7, 0.7, 0.2, 0.4);
      owed[1] = owed[1]! + fx.dt * 160 * p.share;
      while (owed[1]! >= 1) { owed[1] = owed[1]! - 1; p.spawn(rnd() < 0.6 ? roseFire : roseSpark, hx + spread(0.5), y + 0.2 + rnd() * 0.5, hz + spread(0.5), spread(1), 0.9, spread(1)); }
      fx.lights.hold(2004, hx, y + 0.8, hz, ROSE_HOT, 3, 6, LightFlag.Dynamic);
    }
    const kept = placeKept(g);
    // A thread from her to the candle that keeps her place.
    if (kept >= 0) { const cx = lerp(Transform.px[kept]!, Transform.x[kept]!, alpha), cz = lerp(Transform.pz[kept]!, Transform.z[kept]!, alpha), dx = cx - x, dz = cz - z, d = Math.sqrt(dx * dx + dz * dz); if (d > 1 && d < PLACE.far) p.show(P.Thread, PETAL, 0.4, x, y + 0.9, z, dx, 0, dz, 0.045, d, 0.7, 0.1, 0.5); }
  },
};
