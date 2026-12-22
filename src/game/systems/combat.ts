/**
 * Hit shapes, projectiles, floor zones and travelling waves. Everything here works for either side:
 * whoever owns a shot or a patch hurts the other side.
 *
 *   fireProjectile(g, SPEC, owner, x, y, z, dirX, dirZ)       a straight shot
 *   lobProjectile(g, SPEC, owner, x, y, z, toX, toZ)          an arc that lands on a point and may leave a zone
 *   addZone(g, SPEC, owner, x, z)                             a round patch; give dx, dz, len for a line
 *   addWave(g, skill, owner, x, z, radius, speed, damage...)  a ring that grows and hits each body once
 *
 * A spec is a constant that lives in a data file. Nothing here allocates while the game runs.
 */
import { MAX_ENTITIES, type Query } from '../../core/ecs.ts';
import { Ev, HitFlag } from '../../core/events.ts';
import { angleDelta, clamp } from '../../core/math.ts';
import { Corpse, Fighter, Model, Motion, Projectile, Transform, Zone } from '../components.ts';
import { burn, damage, slow, stun } from '../damage.ts';
import { EFFECT, EffectBit, hasEffect } from '../data/items.ts';
import { HITSTOP, PLAYER, POISE, VIGIL, isBoss } from '../data/skills.ts';
import type { Game, System } from '../game.ts';
import { ModelId, Side, SkillId } from '../ids.ts';
import { fighters } from '../spatial.ts';

export interface ZoneSpec {
  readonly skill: SkillId;
  readonly radius: number; readonly life: number;
  /** Damage per second at power 1, dealt every `every` seconds. */
  readonly dps: number; readonly every: number;
  /** Speed multiplier for those inside, or 0. */
  readonly slow: number;
  /** Sets fire to those inside, or 0. */
  readonly burnDps: number; readonly burnFor: number;
  /** Tallowed within this distance walk to it, or 0. */
  readonly draw: number;
}

export interface ProjectileSpec {
  readonly skill: SkillId;
  readonly speed: number; readonly radius: number; readonly life: number;
  readonly damage: number; readonly push: number; readonly flags: number;
  /** How many bodies it passes through before it stops. */
  readonly pierce: number;
  /** m/s^2. Above 0 it flies over bodies and only does anything where it lands. */
  readonly gravity: number;
  readonly burnDps: number; readonly burnFor: number;
  /** Radius of the damage where it lands or stops, or 0. */
  readonly splash: number;
  /** Left on the floor where it lands. */
  readonly zone: ZoneSpec | null;
}

/** Widest body in the game, so that a search by centres misses nobody. */
const WIDEST = 1.6;
const HITS_KEPT = 16;

/** Bodies found by the last collect* call. */
export const hits = new Int32Array(256);

const zoneSpec: (ZoneSpec | null)[] = new Array<null>(MAX_ENTITIES).fill(null);
const shotSpec: (ProjectileSpec | null)[] = new Array<null>(MAX_ENTITIES).fill(null);
/** Who each shot has already hit: a small ring of handles per shot. */
const already = new Int32Array(MAX_ENTITIES * HITS_KEPT);
const alreadyCount = new Uint16Array(MAX_ENTITIES);
const reach = new Float32Array(256);

let shots: Query, zones: Query;
let stopBucket: number = HITSTOP.bucket;
let shakeUntil = 0, shakeStrength = 0;

// ------------------------------------------------------------------------------------------ blows

/**
 * One blow: spread, critical hits, poise, damage. `amount` already includes the attacker's power.
 * Returns the damage dealt, 0 when it did nothing.
 */
export function strike(g: Game, src: number, target: number, amount: number, flags: number, dx: number, dz: number, push: number): number {
  let a = amount * g.rng.range(1 - PLAYER.spread, 1 + PLAYER.spread);
  if (src === g.player && g.rng.next() < PLAYER.critChance + g.ps.stats[8]! / 100) { a *= PLAYER.critDamage; flags |= HitFlag.Crit; push *= 1.5; }
  const dealt = damage(g, target, src, a, flags, dx, dz, push);
  if (dealt > 0) {
    if (flags & (HitFlag.Heavy | HitFlag.Crit)) Fighter.poiseLeft[target] = Fighter.poiseLeft[target]! - dealt * (POISE.heavy - 1);
    if (flags & HitFlag.Crit) { hitStop(g, HITSTOP.heavy); shake(g, 0.14, 0.12); }
  }
  return dealt;
}

/** Stops the world for up to `seconds`, less when it has been stopping a lot. */
export function hitStop(g: Game, seconds: number) {
  const s = Math.min(seconds, stopBucket) - Math.max(0, g.hitStopFor);
  if (s < HITSTOP.least) return;
  stopBucket -= s;
  g.hitStopFor = Math.max(0, g.hitStopFor) + s;
  g.hitStop = HITSTOP.scale;
}

/** Shakes the screen. A weaker shake during a stronger one is dropped, so a crowd does not turn it into a buzz. */
export function shake(g: Game, strength: number, seconds: number) {
  if (g.time < shakeUntil && g.time >= shakeUntil - 2 && strength <= shakeStrength) return;
  shakeUntil = g.time + seconds + 0.15; shakeStrength = strength;
  const i = g.events.emit(Ev.Shake, -1, -1, 0, 0, 0, 0, strength);
  g.events.w[i] = seconds;
}

/** Whether `e` can be hit by `side` at all. */
const isFoe = (g: Game, e: number, side: number) => Fighter.side[e] !== side && g.world.isAlive(e) && !g.world.has(e, Corpse);

/** Bodies of the other side touching a circle, in sight of its centre. */
export function collectCircle(g: Game, side: number, x: number, z: number, radius: number): number {
  const n = fighters.near(x, z, radius + WIDEST);
  let m = 0;
  for (let i = 0; i < n; i++) {
    const e = fighters.found[i]!;
    if (!isFoe(g, e, side)) continue;
    const dx = Transform.x[e]! - x, dz = Transform.z[e]! - z, r = radius + Motion.radius[e]!;
    if (dx * dx + dz * dz <= r * r && g.nav.sight(x, z, Transform.x[e]!, Transform.z[e]!)) hits[m++] = e;
  }
  return m;
}

/** Bodies of the other side in a sector. `half` is half its angle in radians. */
export function collectArc(g: Game, side: number, x: number, z: number, rot: number, radius: number, half: number): number {
  const n = collectCircle(g, side, x, z, radius);
  let m = 0;
  for (let i = 0; i < n; i++) {
    const e = hits[i]!, dx = Transform.x[e]! - x, dz = Transform.z[e]! - z, d = Math.sqrt(dx * dx + dz * dz), r = Motion.radius[e]!;
    // A body is as wide as it looks from here; one that touches you is always in front of you.
    if (d <= r || Math.abs(angleDelta(rot, Math.atan2(dx, dz))) <= half + Math.asin(r / d)) hits[m++] = e;
  }
  return m;
}

/** Bodies of the other side touching a thick line. */
export function collectLine(g: Game, side: number, x: number, z: number, dx: number, dz: number, len: number, radius: number): number {
  const n = fighters.near(x + dx * len * 0.5, z + dz * len * 0.5, len * 0.5 + radius + WIDEST);
  let m = 0;
  for (let i = 0; i < n; i++) {
    const e = fighters.found[i]!;
    if (!isFoe(g, e, side)) continue;
    const ex = Transform.x[e]! - x, ez = Transform.z[e]! - z, t = clamp(ex * dx + ez * dz, 0, len);
    const ox = ex - dx * t, oz = ez - dz * t, r = radius + Motion.radius[e]!;
    if (ox * ox + oz * oz <= r * r) hits[m++] = e;
  }
  return m;
}

// ------------------------------------------------------------------------------------ projectiles

const powerOf = (g: Game, owner: number) => (owner >= 0 && g.world.has(owner, Fighter) ? Fighter.power[owner]! : 1);
const sideOf = (g: Game, owner: number) => (owner >= 0 && g.world.has(owner, Fighter) ? Fighter.side[owner]! : Side.Dead);

/** Fires a shot along the unit direction (dirX, dirZ). Returns the entity, or -1 when the world is full. `scale` multiplies its damage. */
export function fireProjectile(g: Game, spec: ProjectileSpec, owner: number, x: number, y: number, z: number, dirX: number, dirZ: number, scale = 1): number {
  const { world } = g, e = world.spawn();
  if (e < 0) return -1;
  world.add(e, Transform); world.add(e, Projectile);
  Transform.x[e] = Transform.px[e] = x; Transform.y[e] = Transform.py[e] = y; Transform.z[e] = Transform.pz[e] = z;
  Transform.rot[e] = Transform.prot[e] = Math.atan2(dirX, dirZ);
  Projectile.skill[e] = spec.skill; Projectile.side[e] = sideOf(g, owner); Projectile.owner[e] = world.ref(owner);
  Projectile.vx[e] = dirX * spec.speed; Projectile.vz[e] = dirZ * spec.speed;
  Projectile.life[e] = spec.life; Projectile.radius[e] = spec.radius; Projectile.pierce[e] = spec.pierce; Projectile.flags[e] = spec.flags;
  Projectile.damage[e] = spec.damage * powerOf(g, owner) * scale;
  Projectile.data[e] = scale;
  shotSpec[e] = spec; alreadyCount[e] = 0;
  return e;
}

/** Throws a shot so that it comes down on (toX, toZ). The spec needs gravity above 0. Returns the entity; its flight time is `Projectile.life`. */
export function lobProjectile(g: Game, spec: ProjectileSpec, owner: number, x: number, y: number, z: number, toX: number, toZ: number, scale = 1): number {
  const dx = toX - x, dz = toZ - z, d = Math.sqrt(dx * dx + dz * dz), t = Math.max(0.45, d / spec.speed);
  const e = fireProjectile(g, spec, owner, x, y, z, d > 1e-3 ? dx / d : 0, d > 1e-3 ? dz / d : 1, scale);
  if (e < 0) return -1;
  Projectile.vx[e] = dx / t; Projectile.vz[e] = dz / t;
  Projectile.vy[e] = (0.5 * spec.gravity * t * t - y) / t;
  Projectile.life[e] = t;
  return e;
}

function hasHit(g: Game, shot: number, target: number) {
  const h = g.world.ref(target), at = shot * HITS_KEPT, n = Math.min(alreadyCount[shot]!, HITS_KEPT);
  for (let i = 0; i < n; i++) if (already[at + i] === h) return true;
  return false;
}
function remember(g: Game, shot: number, target: number) { already[shot * HITS_KEPT + (alreadyCount[shot]!++ % HITS_KEPT)] = g.world.ref(target); }

/** Ends a shot at its present place, with its splash and its puddle. */
function land(g: Game, e: number, spec: ProjectileSpec, owner: number) {
  const x = Transform.x[e]!, y = Math.max(0, Transform.y[e]!), z = Transform.z[e]!, side = Projectile.side[e]!;
  if (spec.splash > 0) {
    const n = collectCircle(g, side, x, z, spec.splash);
    for (let i = 0; i < n; i++) {
      const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (strike(g, owner, t, Projectile.damage[e]!, spec.flags, dx / d, dz / d, spec.push) > 0 && spec.burnFor > 0) burn(g, t, owner, spec.burnDps * powerOf(g, owner) * Projectile.data[e]!, spec.burnFor);
    }
  }
  if (spec.gravity > 0 || spec.splash > 0) g.events.emit(Ev.Impact, owner, -1, spec.skill, x, y, z, Math.max(spec.splash, spec.radius));
  if (spec.zone) { const p = addZone(g, spec.zone, owner, x, z); if (p >= 0) Zone.side[p] = side; }
  g.events.emit(Ev.ProjectileEnd, e, owner, spec.skill, x, y, z);
  g.world.kill(e);
}

function stepProjectile(g: Game, e: number, dt: number) {
  const spec = shotSpec[e];
  if (!spec || !g.world.isAlive(e)) return;
  const owner = g.world.deref(Projectile.owner[e]!), x0 = Transform.x[e]!, z0 = Transform.z[e]!;
  let mx = Projectile.vx[e]! * dt, mz = Projectile.vz[e]! * dt, stop = false;
  Projectile.life[e] = Projectile.life[e]! - dt;
  // Walls first: shorten the move to the last clear point, so nothing behind the wall is hit.
  if (!g.nav.sight(x0, z0, x0 + mx, z0 + mz)) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (g.nav.sight(x0, z0, x0 + mx * m, z0 + mz * m)) lo = m; else hi = m; }
    mx *= lo; mz *= lo; stop = true;
  }
  Transform.x[e] = x0 + mx; Transform.z[e] = z0 + mz;
  if (spec.gravity > 0) {
    Projectile.vy[e] = Projectile.vy[e]! - spec.gravity * dt;
    Transform.y[e] = Transform.y[e]! + Projectile.vy[e]! * dt;
    if (Transform.y[e]! <= 0.02 && Projectile.vy[e]! < 0) { Transform.y[e] = 0; stop = true; }
    if (stop) land(g, e, spec, owner);
    return;
  }
  // Everything touched on the way, nearest first, so a shot that stops stops at the right body.
  const len = Math.sqrt(mx * mx + mz * mz), ux = len > 1e-6 ? mx / len : 0, uz = len > 1e-6 ? mz / len : 0;
  const n = collectLine(g, Projectile.side[e]!, x0, z0, ux, uz, len, Projectile.radius[e]!);
  for (let i = 0; i < n; i++) reach[i] = clamp((Transform.x[hits[i]!]! - x0) * ux + (Transform.z[hits[i]!]! - z0) * uz, 0, len);
  for (let k = 0; k < n; k++) {
    let best = -1;
    for (let i = 0; i < n; i++) if (reach[i]! >= 0 && (best < 0 || reach[i]! < reach[best]!)) best = i;
    const t = hits[best]!, at = reach[best]!;
    reach[best] = -1;
    if (hasHit(g, e, t)) continue;
    const v = Math.sqrt(Projectile.vx[e]! ** 2 + Projectile.vz[e]! ** 2) || 1, dx = Projectile.vx[e]! / v, dz = Projectile.vz[e]! / v;
    if (strike(g, owner, t, Projectile.damage[e]!, spec.flags, dx, dz, spec.push) <= 0) continue;
    remember(g, e, t);
    const finished = g.world.has(t, Corpse);
    if (!finished && spec.burnFor > 0) burn(g, t, owner, spec.burnDps * powerOf(g, owner) * Projectile.data[e]!, spec.burnFor);
    if (finished && spec.skill === SkillId.Lance && owner === g.player && Projectile.lastHit[e] === 0 && hasEffect(g.ps, EffectBit.lanceFork)) {
      Transform.x[e] = x0 + ux * at; Transform.z[e] = z0 + uz * at;
      fork(g, e, spec, owner, dx, dz);
      return;
    }
    if (Projectile.pierce[e]! <= 0) { Transform.x[e] = x0 + ux * at; Transform.z[e] = z0 + uz * at; land(g, e, spec, owner); return; }
    Projectile.pierce[e] = Projectile.pierce[e]! - 1;
  }
  if (stop || Projectile.life[e]! <= 0) land(g, e, spec, owner);
}

/** The Hobleys' Toasting Fork: one bolt becomes two. They remember who the first one hit. */
function fork(g: Game, e: number, spec: ProjectileSpec, owner: number, dx: number, dz: number) {
  for (let s = -1; s <= 1; s += 2) {
    const a = Math.atan2(dx, dz) + s * EFFECT.lanceFork.angle;
    const f = fireProjectile(g, spec, owner, Transform.x[e]!, Transform.y[e]!, Transform.z[e]!, Math.sin(a), Math.cos(a), Projectile.data[e]! * EFFECT.lanceFork.damage);
    if (f < 0) continue;
    // `lastHit` marks a half, which does not split again.
    Projectile.lastHit[f] = 1;
    for (let i = 0; i < HITS_KEPT; i++) already[f * HITS_KEPT + i] = already[e * HITS_KEPT + i]!;
    alreadyCount[f] = Math.min(alreadyCount[e]!, HITS_KEPT);
  }
  g.events.emit(Ev.ProjectileEnd, e, owner, spec.skill, Transform.x[e], Transform.y[e], Transform.z[e]);
  g.world.kill(e);
}

// ------------------------------------------------------------------------------------------ zones

/** Puts a patch on the floor. With `len` it is a line from (x, z) along the unit direction (dx, dz). `scale` multiplies its damage. Returns the entity or -1. */
export function addZone(g: Game, spec: ZoneSpec, owner: number, x: number, z: number, dx = 0, dz = 0, len = 0, scale = 1): number {
  const { world } = g, e = world.spawn();
  if (e < 0) return -1;
  world.add(e, Transform); world.add(e, Zone);
  Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z;
  Transform.rot[e] = Transform.prot[e] = Math.atan2(dx, dz);
  Zone.skill[e] = spec.skill; Zone.side[e] = sideOf(g, owner); Zone.owner[e] = world.ref(owner);
  Zone.radius[e] = spec.radius; Zone.len[e] = len; Zone.dx[e] = dx; Zone.dz[e] = dz;
  Zone.life[e] = Zone.max[e] = spec.life; Zone.dps[e] = spec.dps * powerOf(g, owner) * scale; Zone.tick[e] = 0;
  zoneSpec[e] = spec;
  return e;
}

/** Zones of one kind overlap (two candles, a crossed fire line, a floor full of wax) but hurt only once per tick. By [side] and entity. */
const lastTick: readonly Float32Array[] = [new Float32Array(MAX_ENTITIES * 40), new Float32Array(MAX_ENTITIES * 40)];

function stepZone(g: Game, e: number, dt: number) {
  const spec = zoneSpec[e];
  if (!spec || !g.world.isAlive(e)) return;
  Zone.life[e] = Zone.life[e]! - dt;
  if (Zone.life[e]! <= 0) { g.world.kill(e); return; }
  const x = Transform.x[e]!, z = Transform.z[e]!, side = Zone.side[e]!;
  if (spec.draw > 0) drawTo(g, x, z, spec.draw, side);
  Zone.tick[e] = Zone.tick[e]! - dt;
  if (Zone.tick[e]! > 0) return;
  Zone.tick[e] = Zone.tick[e]! + spec.every;
  const owner = g.world.deref(Zone.owner[e]!), seen = lastTick[side === Side.Mourner ? 0 : 1]!;
  const n = Zone.len[e]! > 0 ? collectLine(g, side, x, z, Zone.dx[e]!, Zone.dz[e]!, Zone.len[e]!, Zone.radius[e]!) : collectCircle(g, side, x, z, Zone.radius[e]!);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, k = t * 40 + spec.skill;
    if (spec.slow > 0) slow(g, t, spec.slow, spec.every + 0.1);
    if (g.time - seen[k]! < spec.every * 0.9 && g.time >= seen[k]!) continue;
    seen[k] = g.time;
    if (Zone.dps[e]! > 0) damage(g, t, owner, Zone.dps[e]! * spec.every, HitFlag.Burn, 0, 0, 0);
    if (spec.burnFor > 0) burn(g, t, owner, spec.burnDps, spec.burnFor);
  }
}

/** Vigil calls the weaker dead: their wish to walk is turned towards the candle, unless the Mourner is right beside them. */
function drawTo(g: Game, x: number, z: number, r: number, side: number) {
  const n = fighters.near(x, z, r), px = g.player >= 0 ? Transform.x[g.player]! : 1e6, pz = g.player >= 0 ? Transform.z[g.player]! : 1e6;
  for (let i = 0; i < n; i++) {
    const e = fighters.found[i]!, m = Model.id[e]!;
    if ((m !== ModelId.TallowedA && m !== ModelId.TallowedB) || !isFoe(g, e, side)) continue;
    const vx = Motion.vx[e]!, vz = Motion.vz[e]!, v = Math.sqrt(vx * vx + vz * vz);
    // Whoever stands still is asleep, striking or staggered: leave them be. So is anyone lunging.
    if (v < 0.2 || v > 4) continue;
    const ex = Transform.x[e]!, ez = Transform.z[e]!;
    if ((ex - px) ** 2 + (ez - pz) ** 2 < VIGIL.leash * VIGIL.leash) continue;
    const dx = x - ex, dz = z - ez, d = Math.sqrt(dx * dx + dz * dz), k = d > 0.9 ? v / d : 0;
    Motion.vx[e] = dx * k; Motion.vz[e] = dz * k;
    if (d > 0.3) Transform.rot[e] = Math.atan2(dx, dz);
  }
}

// ------------------------------------------------------------------------------------------ waves

class Wave {
  live = false; skill = 0; side = 0; owner = 0; x = 0; z = 0; r = 0; max = 0; speed = 0; amount = 0; push = 0; stun = 0; flags = 0; delay = 0;
  readonly done = new Uint8Array(MAX_ENTITIES);
}
const waves = [new Wave(), new Wave(), new Wave(), new Wave(), new Wave(), new Wave()];

/**
 * A ring that grows from (x, z) and hits every body once as it passes. `amount` is multiplied by the owner's power.
 * Emits Impact when it starts, with v = radius and w = seconds to get there. False when all six rings are in use.
 */
export function addWave(g: Game, skill: SkillId, owner: number, x: number, z: number, radius: number, speed: number, amount: number, push: number, stunFor: number, flags: number, delay = 0): boolean {
  for (let i = 0; i < waves.length; i++) {
    const w = waves[i]!;
    if (w.live) continue;
    w.live = true; w.skill = skill; w.side = sideOf(g, owner); w.owner = g.world.ref(owner);
    w.x = x; w.z = z; w.r = 0; w.max = radius; w.speed = speed; w.amount = amount * powerOf(g, owner);
    w.push = push; w.stun = stunFor; w.flags = flags; w.delay = delay;
    w.done.fill(0);
    if (delay <= 0) announce(g, w);
    return true;
  }
  return false;
}
function announce(g: Game, w: Wave) {
  const i = g.events.emit(Ev.Impact, g.world.deref(w.owner), -1, w.skill, w.x, 0, w.z, w.max);
  g.events.w[i] = w.max / w.speed;
}

function stepWave(g: Game, w: Wave, dt: number) {
  if (w.delay > 0) { w.delay -= dt; if (w.delay > 0) return; announce(g, w); }
  const before = w.r;
  w.r = Math.min(w.max, w.r + w.speed * dt);
  const n = collectCircle(g, w.side, w.x, w.z, w.r), owner = g.world.deref(w.owner);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, dx = Transform.x[t]! - w.x, dz = Transform.z[t]! - w.z, d = Math.sqrt(dx * dx + dz * dz);
    // Someone who stepped over the ring is behind it, and safe.
    if (w.done[t] || d + Motion.radius[t]! < before - 0.2) continue;
    if (strike(g, owner, t, w.amount, w.flags, d > 1e-3 ? dx / d : 0, d > 1e-3 ? dz / d : 1, w.push) <= 0) continue;
    w.done[t] = 1;
    if (w.stun > 0 && !isBoss(Model.id[t]!)) stun(g, t, w.stun);
  }
  if (w.r >= w.max) w.live = false;
}

// ----------------------------------------------------------------------------------------- system

export const combatSystem: System = {
  name: 'combat',
  init(g) {
    shots = g.world.query(Transform, Projectile);
    zones = g.world.query(Transform, Zone);
    stopBucket = HITSTOP.bucket; shakeUntil = 0;
    lastTick[0]!.fill(-10); lastTick[1]!.fill(-10);
    for (let i = 0; i < waves.length; i++) waves[i]!.live = false;
    shotSpec.fill(null); zoneSpec.fill(null);
  },
  step(g, dt) {
    stopBucket = Math.min(HITSTOP.bucket, stopBucket + HITSTOP.refill * dt);
    for (let i = shots.count - 1; i >= 0; i--) stepProjectile(g, shots.ids[i]!, dt);
    for (let i = zones.count - 1; i >= 0; i--) stepZone(g, zones.ids[i]!, dt);
    for (let i = 0; i < waves.length; i++) if (waves[i]!.live) stepWave(g, waves[i]!, dt);
  },
};
