import { MAX_ENTITIES, type Query } from '../../core/ecs.ts';
import { Ev } from '../../core/events.ts';
import { Corpse, Fighter, Model, Motion, Status, Transform } from '../components.ts';
import type { Game, System } from '../game.ts';
import { fighters } from '../spatial.ts';
import { wade } from '../water.ts';
import { ICE, SNOW } from '../data/snowdead.ts';
import { brick } from './brick.ts';
import { iceAt, minds, snow, snowAt } from './snow.ts';

/** Share of its speed a knockback keeps after a second is e^-KNOCK_DECAY, so a push of v m/s carries a body v / KNOCK_DECAY metres. */
const KNOCK_DECAY = 9;
/** Bodies may overlap by this much before anything pushes, and then part of the rest is undone per step. Both keep a crowd still. */
const SLOP = 0.04, SOFT = 0.35;
/** Within this distance of touching, the one behind walks no faster than the one in front; CALM is how much it cares. */
const QUEUE = 0.25, CALM = 0.95;
/** Fastest that bodies push each other apart, m/s. */
const PART = 3.2;
/** Longest stretch moved before looking at the walls again, metres. */
const HOP = 0.24;
/**
 * A body broader than BROAD that wedges itself between two benches pulls in its elbows, at SQUEEZE metres a second, until it is through. Down to
 * FIT: the way field is worked out for bodies that wide (world/navcore.ts), and a gap of just a metre used to hold a Monitor for good.
 */
const BROAD = 0.5, FIT = 0.42, SQUEEZE = 0.6;

const shiftX = new Float32Array(MAX_ENTITIES), shiftZ = new Float32Array(MAX_ENTITIES), touching = new Uint16Array(MAX_ENTITIES);
/** Velocity wanted this step after slows, stuns and queueing, and the one really made in the last step. */
const wantX = new Float32Array(MAX_ENTITIES), wantZ = new Float32Array(MAX_ENTITIES), madeX = new Float32Array(MAX_ENTITIES), madeZ = new Float32Array(MAX_ENTITIES);
const walked = new Float32Array(MAX_ENTITIES), foot = new Uint8Array(MAX_ENTITIES), height = new Float32Array(MAX_ENTITIES), narrow = new Float32Array(MAX_ENTITIES), slidX = new Float32Array(MAX_ENTITIES), slidZ = new Float32Array(MAX_ENTITIES);
const out = new Float32Array(2);
/** From one body to the other: x, z, distance squared, how near 0..1. For yieldTo. */
const pair = new Float64Array(4);
let bodies: Query;

/** For whoever puts a body somewhere else by hand: it stands on level floor there, at y = 0. */
export function onLevelFloor(e: number) { height[e] = 0; narrow[e] = 0; madeX[e] = 0; madeZ[e] = 0; slidX[e] = 0; slidZ[e] = 0; }

/** For a body that has just been made, where some of the floor is under water: it stands in it from the first moment. */
export function stepIn(g: Game, e: number) {
  const { ground, w } = g.dungeon;
  onLevelFloor(e);
  if (ground) Transform.y[e] = Transform.py[e] = height[e] = ground[Math.floor(Transform.z[e]!) * w + Math.floor(Transform.x[e]!)] ?? 0;
}

/** Moves everything with a Motion: walls stop and turn it, others push it aside, slowed and stunned bodies obey. */
export const movementSystem: System = {
  name: 'movement',
  init(g) { bodies = g.world.query(Transform, Motion); walked.fill(0); height.fill(0); narrow.fill(0); madeX.fill(0); madeZ.fill(0); },
  step(g, dt) { crowd(g); walk(g, dt); },
};

/**
 * Works out how far every body should give way, and lets nobody press on into a neighbour faster than
 * the neighbour moves on. That second part is what makes a jam stand still instead of boiling.
 * Nothing moves yet, so the order of bodies does not matter.
 */
function crowd(g: Game) {
  const { ids, count } = bodies, { world, time } = g;
  for (let i = 0; i < count; i++) {
    const e = ids[i]!;
    shiftX[e] = 0; shiftZ[e] = 0; touching[e] = 0;
    let vx = Motion.vx[e]!, vz = Motion.vz[e]!;
    if (world.has(e, Status)) {
      if (Status.stunUntil[e]! > time) { vx = 0; vz = 0; }
      else if (Status.slowUntil[e]! > time && Status.slow[e]! > 0) { vx *= Status.slow[e]!; vz *= Status.slow[e]!; }
    }
    if (g.dungeon.water !== undefined && (vx !== 0 || vz !== 0) && Motion.ghost[e] === 0) { const k = wade(g, world.has(e, Model) ? Model.id[e]! : -1, Transform.x[e]!, Transform.z[e]!); vx *= k; vz *= k; }
    if (snow.on) {
      if ((vx !== 0 || vz !== 0) && Motion.ghost[e] === 0) { const deep = snowAt(Transform.x[e]!, Transform.z[e]!); if (deep > 0 && (e === g.player ? time >= brick.till : minds(world.has(e, Model) ? Model.id[e]! : 0))) { const k = 1 - (1 - SNOW.slow) * Math.min(1, deep / SNOW.full); vx *= k; vz *= k; } }
    }
    wantX[e] = vx; wantZ[e] = vz;
  }
  for (let i = 0; i < count; i++) {
    const a = ids[i]!;
    if (Motion.ghost[a]! > 0 || world.has(a, Corpse)) continue;
    const ra = Motion.radius[a]!, ma = Math.max(0.05, Motion.mass[a]!), x = Transform.x[a]!, z = Transform.z[a]!;
    // Every pair is found from its lighter end with the wider reach, and counted once.
    const n = fighters.near(x, z, ra + 1.6);
    for (let k = 0; k < n; k++) {
      const b = fighters.found[k]!;
      if (b <= a || Motion.ghost[b]! > 0 || world.has(b, Corpse) || !world.has(b, Motion)) continue;
      // She walks through her own company, and they never stand in her way.
      if ((a === g.player || b === g.player) && Fighter.side[a] === Fighter.side[b]) continue;
      let dx = Transform.x[b]! - x, dz = Transform.z[b]! - z;
      const gap = ra + Motion.radius[b]! - SLOP, d2 = dx * dx + dz * dz;
      if (d2 >= (gap + QUEUE) * (gap + QUEUE)) continue;
      if (d2 > 1e-6) {
        // Fades in over the last stretch: a hard edge here would make a queue twitch.
        pair[0] = dx; pair[1] = dz; pair[2] = d2; pair[3] = Math.min(1, (gap + QUEUE - Math.sqrt(d2)) / QUEUE);
        if (a !== g.player) yieldTo(a, b);
        pair[0] = -dx; pair[1] = -dz;
        if (b !== g.player) yieldTo(b, a);
      }
      if (d2 >= gap * gap) continue;
      let d = Math.sqrt(d2);
      // Two on one spot part along a direction of their own.
      if (d < 1e-3) { const t = (a * 7 + b * 13) % 6.28; dx = Math.sin(t); dz = Math.cos(t); d = 1; }
      const mb = Math.max(0.05, Motion.mass[b]!), push = (gap - Math.min(gap, Math.sqrt(d2))) * SOFT / d, wa = mb / (ma + mb), wb = ma / (ma + mb);
      shiftX[a] = shiftX[a]! - dx * push * wa; shiftZ[a] = shiftZ[a]! - dz * push * wa; touching[a]!++;
      shiftX[b] = shiftX[b]! + dx * push * wb; shiftZ[b] = shiftZ[b]! + dz * push * wb; touching[b]!++;
    }
  }
}

/** Takes from a's wanted velocity what would only press on b, unless a is heavy enough to shove. The player always shoves: standing in line is not a skill. */
function yieldTo(a: number, b: number) {
  if (Motion.mass[a]! > Motion.mass[b]! * 2.5) return;
  const dx = pair[0]!, dz = pair[1]!, d2 = pair[2]!, near = pair[3]!;
  const into = wantX[a]! * dx + wantZ[a]! * dz;
  if (into <= 0) return;
  const over = into - Math.max(0, madeX[b]! * dx + madeZ[b]! * dz);
  if (over <= 0) return;
  wantX[a] = wantX[a]! - dx * over * CALM * near / d2; wantZ[a] = wantZ[a]! - dz * over * CALM * near / d2;
}

function walk(g: Game, dt: number) {
  const { ids, count } = bodies, { nav, events, world } = g, ground = g.dungeon.ground, W = g.dungeon.w, keep = Math.exp(-KNOCK_DECAY * dt), keepIce = Math.exp(-ICE.knock * dt), keepHer = Math.exp(-ICE.knockHer * dt);
  for (let i = 0; i < count; i++) {
    const e = ids[i]!;
    const icy = g.dungeon.ice !== undefined && iceAt(g.dungeon, Transform.x[e]!, Transform.z[e]!);
    if (g.dungeon.ice !== undefined) slide(e, icy && Motion.ghost[e] === 0, dt);
    const vx = wantX[e]!, vz = wantZ[e]!;
    const own = Math.sqrt(vx * vx + vz * vz) * dt, kx = Motion.kx[e]!, kz = Motion.kz[e]!, r = Motion.radius[e]!;
    let dx = (vx + kx) * dt, dz = (vz + kz) * dt;
    if (kx !== 0 || kz !== 0) {
      const v = kx * kx + kz * kz, left = icy ? (e === g.player ? keepHer : keepIce) : keep;
      Motion.kx[e] = v < 0.01 ? 0 : kx * left; Motion.kz[e] = v < 0.01 ? 0 : kz * left;
    }
    if (touching[e]! > 0) {
      // Many small pushes at once would add up to a jolt.
      const share = 1 / Math.sqrt(touching[e]!);
      let sx = shiftX[e]! * share, sz = shiftZ[e]! * share;
      const l = Math.sqrt(sx * sx + sz * sz), most = PART * dt;
      if (l > most) { sx *= most / l; sz *= most / l; }
      dx += sx; dz += sz;
    }
    const len = Math.sqrt(dx * dx + dz * dz);
    Motion.blocked[e] = 0;
    if (len < 1e-5) { madeX[e] = madeX[e]! * 0.8; madeZ[e] = madeZ[e]! * 0.8; if (g.dungeon.water !== undefined && ground) { const h = ground[Math.floor(Transform.z[e]!) * W + Math.floor(Transform.x[e]!)] ?? 0; if (h !== height[e]) stand(e, h, dt); } continue; }
    const x0 = Transform.x[e]!, z0 = Transform.z[e]!, hops = Math.ceil(len / HOP);
    let x = x0, z = z0;
    for (let k = 0; k < hops; k++) {
      x += dx / hops; z += dz / hops;
      if (nav.resolve(x, z, r - narrow[e]!, out)) { x = out[0]!; z = out[1]!; }
    }
    Transform.x[e] = x; Transform.z[e] = z;
    const mx = x - x0, mz = z - z0;
    // Smoothed, or two neighbours would answer each other's last twitch for ever.
    madeX[e] = madeX[e]! * 0.8 + mx / dt * 0.2; madeZ[e] = madeZ[e]! * 0.8 + mz / dt * 0.2;
    if (own > 1e-4) {
      // How much of the wanted way was made. Sliding along a wall is not being blocked.
      const along = (mx * vx + mz * vz) * dt / own;
      if (along < own * 0.3) {
        Motion.blocked[e] = 1;
        if (r > BROAD && !world.has(e, Corpse)) narrow[e] = Math.min(r - FIT, narrow[e]! + SQUEEZE * dt);
      }
      // Straight again only once there is a little more room than `free` forgives, or it would never get narrow at all.
      else if (narrow[e]! > 0 && nav.free(x, z, r + 0.04)) narrow[e] = 0;
      const went = Math.sqrt(mx * mx + mz * mz), stride = 0.55 + r * 0.6;
      walked[e] = walked[e]! + Math.min(went, own);
      if (walked[e]! >= stride && Motion.ghost[e] !== 2) {
        walked[e] = walked[e]! % stride; foot[e] = foot[e]! ^ 1;
        events.emit(Ev.Step, e, -1, foot[e], x, Transform.y[e], z, Math.min(1.5, 0.4 + Motion.mass[e]! * 0.2));
      }
    }
    if (ground) {
      // Adds only the change, so that whoever lifts a body off the floor for a leap still can.
      // Asked here and not in there: nearly always there is nothing to do, and a fraction handed over is a fraction made.
      const h = ground[Math.floor(z) * W + Math.floor(x)] ?? 0;
      if (h !== height[e]) stand(e, h, dt);
    }
  }
}
/**
 * On ice a body only comes round to what it wants, quickly while it wants something and slowly once it wants nothing: she turns nearly as
 * well as ever, and goes on for a moment after she has stopped. Off it, what it wants is what it does.
 */
function slide(e: number, icy: boolean, dt: number) {
  if (icy) {
    const wx = wantX[e]!, wz = wantZ[e]!, k = Math.min(1, dt * (wx * wx + wz * wz > 0.04 ? ICE.grip : ICE.glide));
    let x = slidX[e]! + (wx - slidX[e]!) * k, z = slidZ[e]! + (wz - slidZ[e]!) * k;
    const v = Math.sqrt(x * x + z * z);
    if (v > ICE.most && v * v > wx * wx + wz * wz) { x *= ICE.most / v; z *= ICE.most / v; }
    if (v < 0.05) { x = wx; z = wz; }
    wantX[e] = x; wantZ[e] = z;
  }
  slidX[e] = wantX[e]!; slidZ[e] = wantZ[e]!;
}
function stand(e: number, h: number, dt: number) {
  if (h === height[e]) return;
  const was = height[e]!, now = was + (h - was) * Math.min(1, dt * 14);
  height[e] = Math.abs(h - now) < 0.004 ? h : now;
  Transform.y[e] = Transform.y[e]! + height[e]! - was;
}
