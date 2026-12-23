import { inDark } from './dark.ts';
import { angleDelta, clamp, facing, turn } from '../../core/math.ts';
import { clipLength, play } from '../anim.ts';
import { Anim, Brain, Corpse, Model, Motion, Transform } from '../components.ts';
import { CROWD, ENEMIES, SLOW_WAX } from '../data/enemies.ts';
import type { Game } from '../game.ts';
import { Clip, ModelId } from '../ids.ts';
import { fighters } from '../spatial.ts';
import { ctx, her, isTallowed, Mind } from './mind.ts';

const out = new Float32Array(2);

/** How much of its speed one of them has: its own, tonight's, and the Kitchen Lamp's slow wax. Slow and stun from Status act on Motion in the status system, not here. */
export function pace(e: number): number {
  const own = ctx.speed * Mind.quick[e]! * inDark[e]!;
  if (!ctx.slowWax) return own;
  const x = Transform.x[e]! - her.x, z = Transform.z[e]! - her.z;
  return x * x + z * z < ctx.lantern * ctx.lantern ? SLOW_WAX * own : own;
}

/** What `move` was asked for: direction, speed, acceleration, air. In an array because loose numbers between functions end up on the heap; whoever moves on every step fills it in and calls `steer` directly. */
export const wish = new Float64Array(5);
/** Unit direction away from the bodies that are too close, with its strength 0..2. */
const push = new Float64Array(2);
function crowding(g: Game, e: number) {
  // Somebody who keeps no distance at all is still pushed out of another body, but not without end.
  const air = wish[4]!, soft = air > 0 ? air : CROWD.air, x = Transform.x[e]!, z = Transform.z[e]!, r = Motion.radius[e]!, n = fighters.near(x, z, r + 1.1 + air);
  let pushX = 0, pushZ = 0;
  for (let i = 0; i < n; i++) {
    const o = fighters.found[i]!;
    if (o === e || o === g.player || o === ctx.target || g.world.has(o, Corpse)) continue;
    const dx = x - Transform.x[o]!, dz = z - Transform.z[o]!, reach = r + Motion.radius[o]! + air, d2 = dx * dx + dz * dz;
    if (d2 >= reach * reach) continue;
    const d = Math.sqrt(d2);
    // Heavier ones do not give way, lighter ones give way more.
    const w = ((reach - d) / soft) * Math.min(1.6, Motion.mass[o]! / Motion.mass[e]!);
    if (d > 1e-3) { pushX += (dx / d) * w; pushZ += (dz / d) * w; }
    else { pushX += Math.sin(e); pushZ += Math.cos(e); }
  }
  const l = Math.sqrt(pushX * pushX + pushZ * pushZ);
  const k = l > 2 ? 2 / l : 1;
  push[0] = pushX * k; push[1] = pushZ * k;
}

/**
 * Turns a wish (direction and speed) into smooth movement intent: gives way to neighbours, does not
 * overshoot, and leans into a new direction instead of snapping to it.
 */
export function move(g: Game, e: number, dirX: number, dirZ: number, speed: number, accel: number, air: number = CROWD.air) {
  wish[0] = dirX; wish[1] = dirZ; wish[2] = speed; wish[3] = accel; wish[4] = air;
  steer(g, e);
}
export function steer(g: Game, e: number) {
  const dirX = wish[0]!, dirZ = wish[1]!, speed = wish[2]!, accel = wish[3]!, k = pace(e);
  crowding(g, e);
  let pushX = push[0]!, pushZ = push[1]!;
  let wx = dirX * speed, wz = dirZ * speed;
  const wishing = speed > 0.05;
  const crowd = Math.sqrt(pushX * pushX + pushZ * pushZ);
  if (wishing) {
    // Slide past whoever is in front: drop the part of the push that only slows us down, keep the sideways part.
    const against = pushX * dirX + pushZ * dirZ;
    if (against < 0) { pushX -= dirX * against * 0.6; pushZ -= dirZ * against * 0.6; }
    const s = Math.max(0.9, speed * 0.55);
    wx += pushX * s; wz += pushZ * s;
    const l = Math.sqrt(wx * wx + wz * wz), top = speed * 1.12;
    if (l > top) { wx *= top / l; wz *= top / l; }
  } else if (crowd > 0.7) {
    // Standing still, only real pressing moves anyone. The gap to 0.7 is what keeps a full ring from trembling.
    const s = (crowd - 0.7) * 0.9 / crowd;
    wx = pushX * s; wz = pushZ * s;
  }
  const dx = wx - Mind.vx[e]!, dz = wz - Mind.vz[e]!, l = Math.sqrt(dx * dx + dz * dz), step = accel * ctx.dt;
  if (l > step) { Mind.vx[e] = Mind.vx[e]! + (dx / l) * step; Mind.vz[e] = Mind.vz[e]! + (dz / l) * step; }
  else { Mind.vx[e] = wx; Mind.vz[e] = wz; }
  Motion.vx[e] = Mind.vx[e]! * k; Motion.vz[e] = Mind.vz[e]! * k;
}

/** Moves without asking the neighbours: leaps, lunges. */
export function dash(e: number, dirX: number, dirZ: number, speed: number) {
  Mind.vx[e] = Motion.vx[e] = dirX * speed; Mind.vz[e] = Motion.vz[e] = dirZ * speed;
}
export function halt(e: number, rate = 14) {
  const k = Math.max(0, 1 - rate * ctx.dt);
  Motion.vx[e] = Mind.vx[e] = Mind.vx[e]! * k; Motion.vz[e] = Mind.vz[e] = Mind.vz[e]! * k;
}

export function face(e: number, x: number, z: number, rate = 1) {
  const dx = x - Transform.x[e]!, dz = z - Transform.z[e]!;
  if (dx * dx + dz * dz < 1e-4) return;
  turnTo(e, facing(dx, dz), rate);
}
export function facePlayer(e: number, rate = 1) { aim[0] = Math.atan2(ctx.px - Transform.x[e]!, ctx.pz - Transform.z[e]!); aim[1] = rate; turnBody(e); }
export function turnTo(e: number, rot: number, rate = 1) { aim[0] = rot; aim[1] = rate; turnBody(e); }
const aim = new Float64Array(2);
function turnBody(e: number) {
  const rot = aim[0]!, max = ENEMIES[Brain.kind[e]!]!.turn * aim[1]!, d = Math.abs(angleDelta(Transform.rot[e]!, rot));
  // Ease in to the last few degrees, so nobody clicks into place.
  Transform.rot[e] = turn(Transform.rot[e]!, rot, Math.min(max, d * 9) * ctx.dt);
}
export function faceTravel(e: number, rate = 1) {
  const vx = Mind.vx[e]!, vz = Mind.vz[e]!;
  if (vx * vx + vz * vz > 0.04) { aim[0] = Math.atan2(vx, vz); aim[1] = rate; turnBody(e); }
}

/** Walk, run or stand, with the clip's rate matched to the ground speed so feet do not slide. */
export function gait(e: number, still: number = Clip.idle) {
  const s = ENEMIES[Brain.kind[e]!]!, v = Math.sqrt(Motion.vx[e]! * Motion.vx[e]! + Motion.vz[e]! * Motion.vz[e]!);
  const moving = Anim.clip[e] === Clip.walk || Anim.clip[e] === Clip.run || Anim.clip[e] === Clip.circle;
  if (v < (moving ? 0.18 : 0.34)) { play(e, still, 1, 0.22, true); Anim.rate[e] = 0.85 + Model.seed[e]! * 0.3; return; }
  const running = s.runClip > s.walkClip * 1.5 && v > (Anim.clip[e] === Clip.run ? s.walkClip * 1.5 : s.walkClip * 2);
  // The rate is set afterwards: a worked-out number handed to `play` would be boxed for everybody on every step.
  play(e, running ? Clip.run : Clip.walk, 1, 0.18, true);
  Anim.rate[e] = clamp(v / (running ? s.runClip : s.walkClip), 0.4, 2.1);
}

/** The Tallowed do not walk evenly: they fall forward and catch themselves, twice a stride. Leaves the share of their speed in Mind.gait. */
export function lurch(e: number) {
  if (!isTallowed(Brain.kind[e]!) || Brain.kind[e] === ModelId.Gleaner) { Mind.gait[e] = 1; return; }
  const len = clipLength[Model.id[e]!]![Clip.walk]!;
  Mind.gait[e] = 0.7 + 0.6 * Math.abs(Math.sin((Math.PI * 2 * Anim.time[e]!) / Math.max(0.2, len)));
}

/**
 * Heads for the player, or for where she will be `lead` seconds from now: straight when the way is clear, along the flow
 * field otherwise. Leaves the unit direction in `heading`, and in `heading.left` the distance still to go.
 */
export const heading = { x: 0.5, z: 0.5, left: 0.5 };
export function towards(g: Game, e: number, lead: number) {
  const x = Transform.x[e]!, z = Transform.z[e]!, dx = ctx.px + ctx.pvx * lead - x, dz = ctx.pz + ctx.pvz * lead - z, d = Math.sqrt(dx * dx + dz * dz);
  if (!Mind.direct[e]) {
    const w = g.nav.flow(x, z, out);
    if (w >= 0) { heading.x = out[0]!; heading.z = out[1]!; heading.left = Math.max(d, w); return; }
  }
  heading.x = d > 1e-4 ? dx / d : 0; heading.z = d > 1e-4 ? dz / d : 0; heading.left = d;
}

/** Picks the best way to get away from the player: open floor, not back past them, not too sharp a turn. Result in `heading`. */
export function wayOut(g: Game, e: number, far: number, bias: number): boolean {
  const x = Transform.x[e]!, z = Transform.z[e]!, ax = x - ctx.px, az = z - ctx.pz, away = facing(ax, az), r = Motion.radius[e]!;
  let best = -1e9, found = false;
  for (let i = 0; i < 12; i++) {
    const a = away + bias + ((i & 1) ? 1 : -1) * Math.ceil(i / 2) * 0.5, sx = Math.sin(a), sz = Math.cos(a);
    if (!g.nav.free(x + sx * 0.8, z + sz * 0.8, r) || !g.nav.lineClear(x, z, x + sx * far, z + sz * far, r)) continue;
    const px = x + sx * far - ctx.px, pz = z + sz * far - ctx.pz;
    const s = Math.min(9, Math.sqrt(px * px + pz * pz)) - Math.abs(angleDelta(Mind.heading[e]!, a)) * 0.5;
    if (s > best) { best = s; heading.x = sx; heading.z = sz; found = true; }
  }
  return found;
}
