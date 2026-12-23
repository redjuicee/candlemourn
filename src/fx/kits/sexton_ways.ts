/** The Sexton's other ways (game/ways.ts): the same earth, but frozen. What was moss-green about him is the pale blue of a hard winter. */
import { smooth } from '../../core/math.ts';
import { LightFlag } from '../../engine/lights.ts';
import { Transform, Zone } from '../../game/components.ts';
import { OLD_ROAD, SENT, WAIST } from '../../game/data/ways_sexton.ts';
import type { Game } from '../../game/game.ts';
import { SkillId } from '../../game/ids.ts';
import { stoneOnItsWay } from '../../game/player/kits/sexton_ways.ts';
import { D } from '../decals.ts';
import type { Fx } from '../index.ts';
import type { Rgb } from '../palette.ts';
import { P, rnd, spread, type Spec } from '../particles.ts';
import * as R from '../recipes.ts';

const FROST: Rgb = [0.5, 0.86, 1.25], ICE: Rgb = [1.0, 1.45, 1.8], EARTH: Rgb = [0.125, 0.105, 0.09], CLAY: Rgb = [0.2, 0.19, 0.185], STONE: Rgb = [0.25, 0.265, 0.28], BLACK: Rgb = [0, 0, 0];
const clod: Spec = { ...R.dust, color: [0.17, 0.155, 0.145], life: 0.8, size: 0.24, end: 0.62, cover: 0.55, gravity: 5 };
const crumb: Spec = { ...R.drop, color: [0.15, 0.125, 0.105], life: 0.7, size: 0.055, end: 0.045, gravity: 11, drag: 0.5 };
const rime: Spec = { kind: P.Spark, color: [1.0, 1.6, 2.1], life: 0.6, size: 0.026, end: 0.01, gravity: 4, drag: 2.4, stretch: 0.03, vary: 0.45 };
const mote: Spec = { ...R.mote, color: [0.55, 0.95, 1.4], life: 1.5, size: 0.032, end: 0.012, gravity: -0.4 };
const breath: Spec = { ...R.smoke, color: [0.3, 0.36, 0.42], life: 1.3, size: 0.3, end: 0.85, gravity: -0.2, drag: 1.6, cover: 0.24 };
const glint: Spec = { ...R.flare, color: ICE, life: 0.16, size: 0.6, end: 0.8 };
const gone = { x: 0, z: 0, on: false };

/** Ev.Impact of one of these. */
export function wayImpact(fx: Fx, i: number, _g: Game) {
  const b = _g.events, p = fx.parts, x = b.x[i]!, y = b.y[i]!, z = b.z[i]!, dx = b.dx[i]!, dz = b.dz[i]!, r = b.v[i]!;
  switch (b.c[i]) {
    case SkillId.SpadefulWay: {
      // A wall of it, low and heavy, that lies where it falls.
      const yaw = Math.atan2(dx, dz);
      for (let s = 0; s < 26 * p.share; s++) { const a = yaw + spread(WAIST.arc), v = 5 + rnd() * 7; p.spawn(clod, x + Math.sin(a) * 0.8, y + 0.7 + spread(0.2), z + Math.cos(a) * 0.8, Math.sin(a) * v, 1.6 + rnd() * 1.4, Math.cos(a) * v, 0.8 + rnd() * 0.7); }
      for (let s = 0; s < 30 * p.share; s++) { const a = yaw + spread(WAIST.arc), v = 6 + rnd() * 8; p.spawn(s % 3 ? crumb : rime, x + Math.sin(a) * 0.8, y + 0.8, z + Math.cos(a) * 0.8, Math.sin(a) * v, 1.5 + rnd() * 2, Math.cos(a) * v, 1.2); }
      fx.solids.chips(CLAY, 0, 14, x + dx * 0.9, y + 0.6, z + dz * 0.9, y, dx * 8, dz * 8, 2.4, 2.6, 0.17, WAIST.hold);
      for (let s = 0; s < 3; s++) { const d = 1.3 + s * 1.15, w = 0.6 + d * 0.26; fx.stamp(D.Scorch, x + dx * d, y, z + dz * d, w, 0, 1, 0, BLACK, 0.01, 0.62, WAIST.hold + 0.4, d * 0.02); fx.stamp(D.Cracks, x + dx * d, y, z + dz * d, w * 1.1, 0, 1, 0, FROST, 0.16, 0.6, WAIST.hold, d * 0.02); }
      fx.lights.flash(x + dx * 1.8, y + 1, z + dz * 1.8, FROST, 1.3, 4.5, 0.2);
      break;
    }
    case SkillId.OpenGraveWay:
      p.ring(rime, 9, x, y + 0.2, z, r * 0.9, 0.8, 2.6); p.burst(breath, 3, x, y + 0.2, z, r * 0.5, 0.4, 0.5);
      fx.stamp(D.Shock, x, y, z, r * 1.7, 0, 1, 0.24, FROST, 0.7, 0.3, 0.4);
      if (b.b[i] === 1) fx.lights.flash(x, y + 1, z, FROST, 2, 6, 0.3);
      break;
    case SkillId.HeadstoneWay:
      gone.on = true; gone.x = x; gone.z = z;
      p.ring(clod, 10, x, y + 0.2, z, 0.5, 2.6, 0.6); p.burst(rime, 18, x - dx * 0.4, y + 0.6, z - dz * 0.4, 0.3, 3, 2, -dx * 3, -dz * 3);
      fx.stamp(D.Shock, x, y, z, 1.8, 0, 1, 0.24, FROST, 1, 0.3, 0.35); p.spawn(glint, x, y + 1, z, 0, 0, 0, 1.8); fx.lights.flash(x, y + 1.1, z, ICE, 2.4, 6, 0.25);
      break;
    case SkillId.LychWayWay: fx.lights.flash(x + dx * 2, y + 1, z + dz * 2, FROST, 2.4, 7, 0.4); fx.stamp(D.Shock, x, y, z, 1.8, 0, 1, 0.24, FROST, 0.9, 0.3, 0.4); break;
    case SkillId.FillInWay:
      // A shove from below: the floor domes, and lets go.
      fx.solids.chips(rnd() < 0.5 ? STONE : EARTH, 0, 9, x, y + 0.1, z, y, 0, 0, 1.8, 6, 0.24, 2.6);
      p.ring(clod, 8, x, y + 0.2, z, 0.35, 1.7, 2.6, 1.1); p.burst(crumb, 9, x, y + 0.2, z, 0.3, 1.2, 6); p.burst(rime, 8, x, y + 0.3, z, 0.3, 1.6, 5); p.burst(breath, 2, x, y + 0.3, z, 0.3, 0.4, 1.4);
      fx.stamp(D.Cracks, x, y, z, r * 1.15, 0, 1, 0, FROST, 1.3, 0.85, 3.4); fx.stamp(D.Shock, x, y, z, r * 1.5, 0, 1, 0.24, FROST, 0.9, 0.25, 0.32); fx.stamp(D.Scorch, x, y, z, r * 0.7, 0, 1, 0, BLACK, 0.01, 0.8, 3.4);
      p.spawn(glint, x, y + 0.5, z, 0, 0, 0, 1.2); fx.lights.flash(x, y + 1, z, ICE, 2.2, 5, 0.22);
      break;
  }
}
/** The old road while it lies open: broken ground with the cold standing in it, and all of it going one way. */
export function wayPatch(fx: Fx, e: number) {
  const s0 = fx.spot, x = s0[0]!, y = s0[1]!, z = s0[2]!, age = s0[3]!, left = s0[4]!;
  const dx = Zone.dx[e]!, dz = Zone.dz[e]!, len = Zone.len[e]!, k = smooth(0.1, 0.6, age) * smooth(0, 0.7, left), p = fx.parts, id = (e * 0.137) % 1;
  for (let s = 0.7; s < len; s += 1.35) fx.decals.push(D.Scorch, x + dx * s, y, z + dz * s, OLD_ROAD.half * 1.05, 0, 1, 0, BLACK, 0.01, 0.62 * k, 0.2, (id + s * 0.31) % 1);
  // Two ruts, and something that runs down them all the time.
  for (let o = -1; o <= 1; o += 2) {
    const ox = dz * o * OLD_ROAD.half * 0.55, oz = -dx * o * OLD_ROAD.half * 0.55, half = len / 2;
    fx.decals.push(D.FireLine, x + dx * half + ox, y, z + dz * half + oz, 0.13, dx, dz, half, FROST, 0.24 * k, 0, 0.35, id);
    for (let s = 0; s < 4; s++) { const u = (fx.time * OLD_ROAD.carries / len + s / 4 + (o > 0 ? 0.11 : 0)) % 1, f = k * smooth(0, 0.12, u) * smooth(1, 0.85, u); fx.decals.push(D.FireLine, x + dx * u * len + ox, y, z + dz * u * len + oz, 0.2, dx, dz, 0.55, FROST, 0.75 * f, 0, 0.1, (id + s * 0.2) % 1); }
  }
  fx.decals.push(D.Vigil, x + dx * len, y, z + dz * len, OLD_ROAD.half * 0.9, 0, 1, 0, ICE, 0.7 * k, 0.1, k, id);
  for (let s = 0; s < 2; s++) if (rnd() < fx.dt * 26 * p.share) { const at = rnd() * len, o = spread(OLD_ROAD.half); p.spawn(s ? mote : rime, x + dx * at + dz * o, y + 0.15, z + dz * at - dx * o, dx * 2.4, 0.5, dz * 2.4, 1); }
  if (rnd() < fx.dt * 9 * p.share) { const at = rnd() * len; p.spawn(breath, x + dx * at, y + 0.15, z + dz * at, dx * 1.6, 0.2, dz * 1.6, 1); }
  for (let s = 0; s < 2; s++) fx.lights.hold(e * 2 + 9001 + s, x + dx * len * (0.28 + 0.46 * s), y + 0.7, z + dz * len * (0.28 + 0.46 * s), FROST, 0.95 * k, 4.4, LightFlag.NoShadow);
}
export function wayFrame(fx: Fx, g: Game) {
  const e = stoneOnItsWay(g), p = fx.parts;
  if (e < 0) { gone.on = false; return; }
  const x = Transform.x[e]!, z = Transform.z[e]!, y = fx.py;
  if (!gone.on) { gone.on = true; gone.x = x; gone.z = z; }
  // The furrow it leaves, half a metre at a time.
  let ox = x - gone.x, oz = z - gone.z, d = Math.sqrt(ox * ox + oz * oz);
  while (d > 0.45) {
    ox /= d; oz /= d; gone.x += ox * 0.45; gone.z += oz * 0.45; d -= 0.45;
    fx.stamp(D.Scorch, gone.x, y, gone.z, 0.72, 0, 1, 0, BLACK, 0.01, 0.8, 4); fx.stamp(D.Glow, gone.x, y, gone.z, 0.9, 0, 1, 0, FROST, 0.55, 0, 0.5);
    p.burst(clod, 2, gone.x, y + 0.2, gone.z, 0.4, 1.4, 2, 0, 0, 1); p.burst(rime, 4, gone.x, y + 0.4, gone.z, 0.4, 1.8, 2.4);
    fx.solids.chips(CLAY, 0, 2, gone.x, y + 0.15, gone.z, y, oz * 2 * (rnd() < 0.5 ? 1 : -1), 0, 1.4, 3, 0.15, 2);
    ox = x - gone.x; oz = z - gone.z;
  }
  fx.lights.hold(4020, x, y + 1.2, z, ICE, 2.3, 5.5, LightFlag.NoShadow);
  fx.decals.push(D.Vigil, x, y, z, SENT.half * 1.15, 0, 1, 0, FROST, 0.8, 0.1, 1, 0.3);
}
