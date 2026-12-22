/** What the river does under Hester Quill's key, her wheel and her hands. The warnings are drawn like everybody else's; this is what lands. */
import type { Game } from '../game/game.ts';
import { Transform } from '../game/components.ts';
import { waterAt } from '../game/water.ts';
import { ARC_DEPTH, SkillId, TelegraphShape } from '../game/ids.ts';
import { A, type Swing } from './arcs.ts';
import { D } from './decals.ts';
import type { Fx } from './index.ts';
import { DUST, FLAME, FLAME_HOT } from './palette.ts';
import { P, rnd, spread } from './particles.ts';
import { FOAM, splash, spray } from './places/weir.ts';

const iron: Swing = { kind: A.Water, color: FOAM, gain: 0.95, cover: 0.7, from: 1.45, to: -1.45, r0: 0.5, h0: 0.25, r1: 1, h1: 0.75, sweep: 0.26, linger: 0.4, tail: 0.75 };
const palm: Swing = { kind: A.Water, color: FOAM, gain: 1, cover: 0.6, from: 1.2, to: -1.2, r0: 0.45, h0: 1.5, r1: 1, h1: 0.8, sweep: 0.12, linger: 0.24, tail: 0.85 }, palmBack: Swing = { ...palm, from: -1.2, to: 1.2 };
const wall: Swing = { kind: A.Water, color: FOAM, gain: 1, cover: 0.85, from: 0, to: 6.2832, r0: 0.17, h0: 0, r1: 0.215, h1: 0.95, sweep: 0.01, linger: 0.75, tail: 50, grow: 4 };
let left = false;
/** A piece of a ring standing up out of the floor, by half its angle. Made once for each angle she uses. */
const PIECE: Swing = { kind: A.Water, color: FOAM, gain: 1.05, cover: 0.85, from: 1, to: -1, r0: 0.95, h0: 0, r1: 1.05, h1: 1.05, sweep: 0.01, linger: 0.55, tail: 50, grow: 0.1 }, pieces: Swing[] = [];
function piece(half: number): Swing {
  for (let i = 0; i < pieces.length; i++) if (Math.abs(pieces[i]!.from - half) < 0.02) return pieces[i]!;
  const s: Swing = { ...PIECE, from: half, to: -half }; // alloc-ok: once for each angle
  pieces.push(s); // alloc-ok: once for each angle
  return s;
}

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
      // A low wall stands up where the ring is, and only there: its ends are the gaps.
      fx.arcs.play(piece(wide), x, y, z, yaw, mid);
      for (let s = 0; s < (3 + r * 0.9) * p.share; s++) { const a = yaw + spread(wide * 0.95), q = Math.sin(a), c = Math.cos(a), d = mid + spread(ARC_DEPTH * 0.4); p.spawn(splash, x + q * d, y + 0.06, z + c * d, q * 1.8, 2 + rnd() * 2, c * 1.8, 1.3, rnd() * 0.08); if (s % 3 === 0) p.spawn(spray, x + q * d, y + 0.12, z + c * d, q * 1.4, 0.8, c * 1.4, 0.9); }
      if (r <= ARC_DEPTH) fx.stamp(D.Cracks, x, y, z, 2.2, 0, 1, 0, DUST, 0.5, 0.7, 5);
      break;
    }
    case SkillId.HesterWave:
      // The wall of water itself is places/weir.ts; this is what it leaves behind.
      run(fx, x, y, z, dx, dz, r, wide * 0.8, 0, 1.7);
      for (let d = 1.8; d < r; d += 4.6) if (waterAt(g, x + dx * d, z + dz * d) > 0.15) fx.stamp(D.Ripple, x + dx * d + spread(1), y, z + dz * d + spread(1), 2.4, 0, 1, 0.7, FOAM, 0.4, 0.3, 1.1);
      break;
    case SkillId.HesterWheel: run(fx, x, y, z, dx, dz, r, wide * 0.8, 0.006, 4.2); for (let d = 5; d < r; d += 7) if (waterAt(g, x + dx * d, z + dz * d) > 0.15) fx.stamp(D.Ripple, x + dx * d, y, z + dz * d, 3, 0, 1, 0.9, FOAM, 0.6, 0.3, 1.1); break;
    case SkillId.HesterRush: run(fx, x, y, z, dx, dz, r, 0.7, 0.01, 1.8); break;
    case SkillId.HesterHands: fx.smear((left = !left) ? palm : palmBack, x, y, z, yaw, r, who); p.burst(splash, 6, x + dx * r * 0.6, y + 0.15, z + dz * r * 0.6, 0.6, 1.4, 1.6, dx, dz); break;
  }
}

/** She changes: the river answers. */
export function hesterPhase(fx: Fx, e: number, phase: number) {
  const p = fx.parts, x = Transform.x[e]!, y = Transform.y[e]!, z = Transform.z[e]!;
  fx.stamp(D.Shock, x, y, z, phase === 2 ? 13 : 9, 0, 1, 0.25, FOAM, 0.8, 0.3, 1.3);
  for (let i = 0; i < 2; i++) fx.stamp(D.Shock, x, y, z, 9 - i * 2.5, 0, 1, 0.3, FOAM, 0.6, 0.3, 1.4, 0.35 + i * 0.4);
  // The last part: she lets the river go, and it runs out past her.
  if (phase >= 3) for (let i = 0; i < 260 * p.share; i++) { const a = rnd() * 6.2832, d = 3 + rnd() * 9, c = Math.cos(a), q = Math.sin(a), late = rnd() * 3.2; p.spawn(i % 5 === 0 ? spray : splash, x + c * d, y + 0.08, z + q * d, -c * 3.4 - q * 2.2, 0.6 + rnd(), -q * 3.4 + c * 2.2, 0.9, late); }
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

