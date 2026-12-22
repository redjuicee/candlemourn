import { MAX_ENTITIES, type Query } from '../../core/ecs.ts';
import { Ev } from '../../core/events.ts';
import { Corpse, Motion, Status, Transform } from '../components.ts';
import type { Game, System } from '../game.ts';
import { fighters } from '../spatial.ts';

/** Share of its speed a knockback keeps after a second is e^-KNOCK_DECAY, so a push of v m/s carries a body v / KNOCK_DECAY metres. */
const KNOCK_DECAY = 9;
/** Bodies may overlap by this much before anything pushes, and then part of the rest is undone per step. Both keep a crowd still. */
const SLOP = 0.04, SOFT = 0.35;
/** Fastest that bodies push each other apart, m/s. */
const PART = 3.2;
/** Longest stretch moved before looking at the walls again, metres. */
const HOP = 0.24;

const shiftX = new Float32Array(MAX_ENTITIES), shiftZ = new Float32Array(MAX_ENTITIES), touching = new Uint16Array(MAX_ENTITIES);
const walked = new Float32Array(MAX_ENTITIES), foot = new Uint8Array(MAX_ENTITIES), height = new Float32Array(MAX_ENTITIES);
const out = new Float32Array(2);
let bodies: Query;

/** Moves everything with a Motion: walls stop and turn it, others push it aside, slowed and stunned bodies obey. */
export const movementSystem: System = {
  name: 'movement',
  init(g) { bodies = g.world.query(Transform, Motion); walked.fill(0); height.fill(0); },
  step(g, dt) { crowd(g); walk(g, dt); },
};

/** Works out how far every body should give way. Nothing moves yet, so the order of bodies does not matter. */
function crowd(g: Game) {
  const { ids, count } = bodies, { world } = g;
  for (let i = 0; i < count; i++) { const e = ids[i]!; shiftX[e] = 0; shiftZ[e] = 0; touching[e] = 0; }
  for (let i = 0; i < count; i++) {
    const a = ids[i]!;
    if (Motion.ghost[a]! > 0 || world.has(a, Corpse)) continue;
    const ra = Motion.radius[a]!, ma = Math.max(0.05, Motion.mass[a]!), x = Transform.x[a]!, z = Transform.z[a]!;
    // Every pair is found from its lighter end with the wider reach, and counted once.
    const n = fighters.near(x, z, ra + 1.6);
    for (let k = 0; k < n; k++) {
      const b = fighters.found[k]!;
      if (b <= a || Motion.ghost[b]! > 0 || world.has(b, Corpse) || !world.has(b, Motion)) continue;
      let dx = Transform.x[b]! - x, dz = Transform.z[b]! - z;
      const gap = ra + Motion.radius[b]! - SLOP, d2 = dx * dx + dz * dz;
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

function walk(g: Game, dt: number) {
  const { ids, count } = bodies, { nav, events, time, world } = g, ground = g.dungeon.ground, W = g.dungeon.w, keep = Math.exp(-KNOCK_DECAY * dt);
  for (let i = 0; i < count; i++) {
    const e = ids[i]!;
    let vx = Motion.vx[e]!, vz = Motion.vz[e]!;
    if (world.has(e, Status)) {
      if (Status.stunUntil[e]! > time) { vx = 0; vz = 0; }
      else if (Status.slowUntil[e]! > time && Status.slow[e]! > 0) { vx *= Status.slow[e]!; vz *= Status.slow[e]!; }
    }
    const own = Math.sqrt(vx * vx + vz * vz) * dt, kx = Motion.kx[e]!, kz = Motion.kz[e]!, r = Motion.radius[e]!;
    let dx = (vx + kx) * dt, dz = (vz + kz) * dt;
    if (kx !== 0 || kz !== 0) {
      const v = kx * kx + kz * kz;
      Motion.kx[e] = v < 0.01 ? 0 : kx * keep; Motion.kz[e] = v < 0.01 ? 0 : kz * keep;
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
    if (len < 1e-5) continue;
    const x0 = Transform.x[e]!, z0 = Transform.z[e]!, hops = Math.ceil(len / HOP);
    let x = x0, z = z0;
    for (let k = 0; k < hops; k++) {
      x += dx / hops; z += dz / hops;
      if (nav.resolve(x, z, r, out)) { x = out[0]!; z = out[1]!; }
    }
    Transform.x[e] = x; Transform.z[e] = z;
    const mx = x - x0, mz = z - z0;
    if (own > 1e-4) {
      // How much of the wanted way was made. Sliding along a wall is not being blocked.
      const along = (mx * vx + mz * vz) * dt / own;
      if (along < own * 0.3) Motion.blocked[e] = 1;
      const went = Math.sqrt(mx * mx + mz * mz), stride = 0.55 + r * 0.6;
      walked[e] = walked[e]! + Math.min(went, own);
      if (walked[e]! >= stride && Motion.ghost[e] !== 2) {
        walked[e] = walked[e]! % stride; foot[e] = foot[e]! ^ 1;
        events.emit(Ev.Step, e, -1, foot[e], x, Transform.y[e], z, Math.min(1.5, 0.4 + Motion.mass[e]! * 0.2));
      }
    }
    if (ground) {
      // Adds only the change, so that whoever lifts a body off the floor for a leap still can.
      const h = ground[Math.floor(z) * W + Math.floor(x)] ?? 0;
      if (h !== height[e]) {
        const was = height[e]!, now = was + (h - was) * Math.min(1, dt * 14);
        height[e] = Math.abs(h - now) < 0.004 ? h : now;
        Transform.y[e] = Transform.y[e]! + height[e]! - was;
      }
    }
  }
}
