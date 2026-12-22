/** What the river does under Hester Quill's key, her wheel and her hands. The warnings are drawn like everybody else's; this is what lands. */
import type { Game } from '../game/game.ts';
import { Transform } from '../game/components.ts';
import { ARC_DEPTH, SkillId, TelegraphShape } from '../game/ids.ts';
import { A, type Swing } from './arcs.ts';
import { D } from './decals.ts';
import type { Fx } from './index.ts';
import { DUST, FLAME, FLAME_HOT, type Rgb } from './palette.ts';
import { P, rnd, spread, type Spec } from './particles.ts';
import { drop, dust } from './recipes.ts';

/** River water at night: what little light there is, and a green in it. */
const FOAM: Rgb = [0.34, 0.45, 0.4], SPRAY: Rgb = [0.2, 0.42, 0.42];
const splash: Spec = { ...drop, color: FOAM, life: 0.8, size: 0.095, end: 0.05, gravity: 10, vary: 0.5 };
const spray: Spec = { ...dust, color: SPRAY, life: 0.85, size: 0.42, end: 1.35, gravity: 0.8, drag: 2.4, cover: 0.5 };
const iron: Swing = { kind: A.Wax, color: FOAM, gain: 0.55, cover: 0.55, from: 1.45, to: -1.45, r0: 0.5, h0: 0.25, r1: 1, h1: 0.75, sweep: 0.26, linger: 0.4, tail: 0.75 };
const palm: Swing = { kind: A.Wax, color: FOAM, gain: 0.6, cover: 0.4, from: 1.2, to: -1.2, r0: 0.45, h0: 1.5, r1: 1, h1: 0.8, sweep: 0.12, linger: 0.24, tail: 0.85 }, palmBack: Swing = { ...palm, from: -1.2, to: 1.2 };
const wall: Swing = { kind: A.Wax, color: FOAM, gain: 0.7, cover: 0.7, from: 0, to: 6.2832, r0: 0.17, h0: 0, r1: 0.215, h1: 0.95, sweep: 0.01, linger: 0.75, tail: 50, grow: 4 };
let left = false;

/** A run of water along the floor: from (x, z) towards (dx, dz), `long` metres, thrown up as it goes. `late` seconds a metre. */
function run(fx: Fx, x: number, y: number, z: number, dx: number, dz: number, long: number, half: number, late: number, up: number) {
  const p = fx.parts, n = Math.ceil(long * 4 * p.share);
  for (let s = 0; s < n; s++) {
    const d = rnd() * long, off = spread(half), px = x + dx * d + dz * off, pz = z + dz * d - dx * off;
    p.spawn(splash, px, y + 0.06, pz, dx * 1.6 + spread(0.7), up * (0.5 + rnd() * 0.7), dz * 1.6 + spread(0.7), 1.2, d * late);
    if (s % 3 === 0) p.spawn(spray, px, y + 0.15, pz, dx * 0.9, up * 0.4, dz * 0.9, 1, d * late);
  }
}

/** Her blows, by the shape that was announced. */
export function hesterBlow(fx: Fx, g: Game, skill: number, shape: number, e: number, x: number, y: number, z: number, dx: number, dz: number, r: number, wide: number) {
  const p = fx.parts, yaw = Math.atan2(dx, dz), who = e >= 0 ? g.world.ref(e) : 0;
  switch (skill) {
    case SkillId.HesterMow:
      fx.smear(iron, x, y, z, yaw, r, who);
      for (let s = 0; s < 24 * p.share; s++) { const a = yaw + spread(1.15), q = Math.sin(a), c = Math.cos(a); p.spawn(splash, x + q * r * 0.85, y + 0.1 + rnd() * 0.4, z + c * r * 0.85, q * 3 + c * 1.5, 1.4 + rnd() * 1.8, c * 3 - q * 1.5, 1, rnd() * 0.14); }
      break;
    case SkillId.HesterThrust: run(fx, x, y, z, dx, dz, r, 0.45, 0.012, 3); fx.lights.flash(x + dx * 2, y + 0.8, z + dz * 2, FLAME, 1, 4, 0.2); break;
    case SkillId.HesterKey: {
      if (shape !== TelegraphShape.Arc) break;
      const mid = r - ARC_DEPTH / 2;
      for (let s = 0; s < (3 + r * 0.9) * p.share; s++) { const a = yaw + spread(wide * 0.95), q = Math.sin(a), c = Math.cos(a), d = mid + spread(ARC_DEPTH * 0.4); p.spawn(splash, x + q * d, y + 0.06, z + c * d, q * 1.8, 2 + rnd() * 2, c * 1.8, 1.3, rnd() * 0.08); if (s % 3 === 0) p.spawn(spray, x + q * d, y + 0.12, z + c * d, q * 1.4, 0.8, c * 1.4, 0.9); }
      if (r <= ARC_DEPTH) fx.stamp(D.Cracks, x, y, z, 2.2, 0, 1, 0, DUST, 0.5, 0.7, 5);
      break;
    }
    case SkillId.HesterWave:
      run(fx, x, y, z, dx, dz, r, wide * 0.8, 0, 2.8);
      for (let d = 1.8; d < r; d += 3.4) fx.stamp(D.Shock, x + dx * d, y, z + dz * d, 2.6, 0, 1, 0.35, FOAM, 0.45, 0.3, 0.7);
      break;
    case SkillId.HesterWheel: run(fx, x, y, z, dx, dz, r, wide * 0.8, 0.006, 4.2); fx.stamp(D.Shock, x + dx * r * 0.5, y, z + dz * r * 0.5, 3, 0, 1, 0.3, FOAM, 0.5, 0.3, 0.6); break;
    case SkillId.HesterRush: run(fx, x, y, z, dx, dz, r, 0.7, 0.01, 1.8); break;
    case SkillId.HesterHands: fx.smear((left = !left) ? palm : palmBack, x, y, z, yaw, r, who); p.burst(splash, 6, x + dx * r * 0.6, y + 0.15, z + dz * r * 0.6, 0.6, 1.4, 1.6, dx, dz); break;
  }
}

/** She changes: the river answers. */
export function hesterPhase(fx: Fx, e: number, phase: number) {
  const p = fx.parts, x = Transform.x[e]!, y = Transform.y[e]!, z = Transform.z[e]!;
  fx.stamp(D.Shock, x, y, z, phase === 2 ? 13 : 9, 0, 1, 0.25, FOAM, 0.8, 0.3, 1.3);
  fx.arcs.play(wall, x, y, z, 0, phase === 2 ? 6 : 4);
  p.ring(splash, 40, x, y + 0.15, z, 0.8, 5.5, 4.2, 1.3); p.ring(spray, 18, x, y + 0.2, z, 0.8, 3.2, 0.7, 1.4);
  fx.lights.flash(x, y + 2, z, FLAME_HOT, 6, 10, 0.7, true);
}

/** Her one flame, and what drips from her sleeves. */
export function hesterFlame(fx: Fx, g: Game, e: number, x: number, y: number, z: number, k: number, burning: number, dt: number) {
  const p = fx.parts, fierce = g.level.bossPhase >= 3 ? 1.35 : 1;
  p.boss.value.set(x, y, z);
  fx.flame(x, y, z, 0.1 * k * fierce, 0.36 * k * fierce * burning, 1, 0.37);
  p.show(P.Glow, FLAME, 0.22 * burning, x, y, z, 0, 1, 0, 0.6, 0.6, 0.37, 0.4);
  if (rnd() < dt * 7 * p.share) p.spawn(splash, Transform.x[e]! + spread(0.5), y - 0.9 - rnd() * 0.8, Transform.z[e]! + spread(0.5), 0, 0, 0, 0.7);
}

