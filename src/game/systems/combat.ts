/**
 * Hit shapes, projectiles, floor zones and travelling waves. Everything here works for either side:
 * whoever owns a shot or a patch hurts the other side.
 *
 *   fireProjectile(g, skill, side, owner, x, y, z, vx, vy, vz, radius, life, damage, pierce)
 *   addZone(g, skill, side, owner, x, z, radius, life, dps, dx, dz, len)
 *   addWave(g, skill, owner, x, z, radius, speed, damage, push, stun, flags, delay, inward)
 *
 * Damage is what it is given: multiply by the owner's power before calling. What a shot or a patch does
 * besides (push, fire, slowness, how it falls, what it leaves behind) is in SHOTS and PATCHES in
 * data/skills.ts, by SkillId. Nothing here allocates while the game runs.
 */
import { brushWalkers } from '../jobs/longway.ts';
import { road } from '../jobs/road.ts';
import { MAX_ENTITIES, type Query } from '../../core/ecs.ts';
import { Ev, HitFlag } from '../../core/events.ts';
import { angleDelta, clamp } from '../../core/math.ts';
import { Corpse, Fighter, Model, Motion, Projectile, Status, Transform, Zone } from '../components.ts';
import { burn, damage, slow, stun } from '../damage.ts';
import { EFFECT, EffectBit, hasEffect } from '../data/items.ts';
import { HITSTOP, PATCHES, PLAYER, POISE, SHOTS, isBoss } from '../data/skills.ts';
import { burnsFor, staysFor } from '../foes.ts';
import type { Game, System } from '../game.ts';
import { Side, SKILL_COUNT, SkillId } from '../ids.ts';
import { kit } from '../player/state.ts';
import { fighters } from '../spatial.ts';

/** Widest body in the game, so that a search by centres misses nobody. */
const WIDEST = 1.6;
const HITS_KEPT = 16;

/** Bodies found by the last collect* call. */
export const hits = new Int32Array(256);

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
  // The open hood: the darker her lantern, the harder she hits.
  if (src === g.player && hasEffect(g.ps, EffectBit.openHood)) a *= 1 + EFFECT.openHood.most * (1 - clamp(g.ps.flame / g.ps.flameMax, 0, 1));
  if (src === g.player && g.rng.next() < PLAYER.critChance + g.ps.stats[8]! / 100) { a *= PLAYER.critDamage; flags |= HitFlag.Crit; push *= 1.5; }
  const dealt = damage(g, target, src, a, flags, dx, dz, push);
  if (dealt > 0) {
    if (flags & (HitFlag.Heavy | HitFlag.Crit)) Fighter.poiseLeft[target] = Fighter.poiseLeft[target]! - dealt * (POISE.heavy - 1);
    if (flags & HitFlag.Crit) { hitStop(g, HITSTOP.heavy); shake(g, 0.14, 0.12); }
    else if (src === g.player && g.world.has(target, Corpse)) hitStop(g, HITSTOP.finish);
  }
  return dealt;
}

/** Stops the world for up to `seconds`, less when it has been stopping a lot. */
export function hitStop(g: Game, seconds: number) {
  const s = Math.min(seconds, stopBucket) - Math.max(0, g.hitStopFor);
  if (s < HITSTOP.least) return;
  stopBucket -= s;
  g.hitStopFor = Math.max(0, g.hitStopFor) + s;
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

/**
 * Fires a shot with a velocity in m/s. `pierce`: how many bodies it passes through before it stops.
 * A skill with gravity in SHOTS flies in an arc over everybody and only acts where it comes down;
 * a shot with no damage is only for the eye. Returns the entity, or -1 when the world is full.
 */
export function fireProjectile(g: Game, skill: number, side: number, owner: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, radius: number, life: number, damage: number, pierce: number): number {
  const { world } = g, e = world.spawn();
  if (e < 0) return -1;
  world.add(e, Transform); world.add(e, Projectile);
  Transform.x[e] = Transform.px[e] = x; Transform.y[e] = Transform.py[e] = y; Transform.z[e] = Transform.pz[e] = z;
  Transform.rot[e] = Transform.prot[e] = Math.atan2(vx, vz);
  Projectile.skill[e] = skill; Projectile.side[e] = side; Projectile.owner[e] = world.ref(owner);
  Projectile.vx[e] = vx; Projectile.vy[e] = vy; Projectile.vz[e] = vz;
  Projectile.life[e] = life; Projectile.radius[e] = radius; Projectile.damage[e] = damage; Projectile.pierce[e] = pierce;
  Projectile.data[e] = 1; alreadyCount[e] = 0;
  return e;
}

function hasHit(g: Game, shot: number, target: number) {
  const h = g.world.ref(target), at = shot * HITS_KEPT, n = Math.min(alreadyCount[shot]!, HITS_KEPT);
  for (let i = 0; i < n; i++) if (already[at + i] === h) return true;
  return false;
}
function remember(g: Game, shot: number, target: number) { already[shot * HITS_KEPT + (alreadyCount[shot]!++ % HITS_KEPT)] = g.world.ref(target); }

/** Ends a shot at its present place, with its splash and its puddle. */
function land(g: Game, e: number, owner: number) {
  const skill = Projectile.skill[e]!, how = SHOTS[skill]!, x = Transform.x[e]!, y = Math.max(0, Transform.y[e]!), z = Transform.z[e]!, side = Projectile.side[e]!, amount = Projectile.damage[e]!;
  if (amount > 0 && how.splash > 0) {
    if (road.on && side === Side.Dead) brushWalkers(g, x, z, how.splash);
    const n = collectCircle(g, side, x, z, how.splash);
    for (let i = 0; i < n; i++) {
      const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (strike(g, owner, t, amount, how.flags, dx / d, dz / d, how.push) > 0 && how.burnFor > 0) burn(g, t, owner, how.burnDps * Projectile.data[e]!, how.burnFor);
    }
    g.events.emit(Ev.Impact, owner, -1, skill, x, y, z, how.splash);
  }
  if (amount > 0 && how.leaves !== 0) addZone(g, how.leaves, side, owner, x, z, how.leavesRadius, how.leavesLife, how.leavesDps * Projectile.data[e]!, 0, 0, 0);
  g.events.emit(Ev.ProjectileEnd, e, owner, skill, x, y, z);
  g.world.kill(e);
}

function stepProjectile(g: Game, e: number, dt: number) {
  if (!g.world.isAlive(e)) return;
  const skill = Projectile.skill[e]!, how = SHOTS[skill]!, owner = g.world.deref(Projectile.owner[e]!), x0 = Transform.x[e]!, z0 = Transform.z[e]!;
  let mx = Projectile.vx[e]! * dt, mz = Projectile.vz[e]! * dt, stop = false;
  Projectile.life[e] = Projectile.life[e]! - dt;
  // Walls first: shorten the move to the last clear point, so nothing behind the wall is hit.
  if (!g.nav.sight(x0, z0, x0 + mx, z0 + mz)) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (g.nav.sight(x0, z0, x0 + mx * m, z0 + mz * m)) lo = m; else hi = m; }
    mx *= lo; mz *= lo; stop = true;
  }
  Transform.x[e] = x0 + mx; Transform.z[e] = z0 + mz;
  if (how.gravity > 0) {
    // Half a step of gravity either side of the move keeps the arc exact, so it lands where it was aimed.
    Transform.y[e] = Transform.y[e]! + Projectile.vy[e]! * dt - 0.5 * how.gravity * dt * dt;
    Projectile.vy[e] = Projectile.vy[e]! - how.gravity * dt;
    if (Transform.y[e]! <= 0.02 && Projectile.vy[e]! < 0) { Transform.y[e] = 0; stop = true; }
    if (stop) land(g, e, owner);
    return;
  }
  if (road.on && Projectile.side[e] === Side.Dead && Projectile.damage[e]! > 0 && brushWalkers(g, Transform.x[e]!, Transform.z[e]!, Projectile.radius[e]!)) { land(g, e, owner); return; }
  // Everything touched on the way, nearest first, so a shot that stops stops at the right body.
  if (Projectile.damage[e]! > 0) {
    const len = Math.sqrt(mx * mx + mz * mz), v = Math.sqrt(Projectile.vx[e]! ** 2 + Projectile.vz[e]! ** 2) || 1, ux = Projectile.vx[e]! / v, uz = Projectile.vz[e]! / v;
    const n = collectLine(g, Projectile.side[e]!, x0, z0, ux, uz, len, Projectile.radius[e]!);
    for (let i = 0; i < n; i++) reach[i] = clamp((Transform.x[hits[i]!]! - x0) * ux + (Transform.z[hits[i]!]! - z0) * uz, 0, len);
    for (let k = 0; k < n; k++) {
      let best = -1;
      for (let i = 0; i < n; i++) if (reach[i]! >= 0 && (best < 0 || reach[i]! < reach[best]!)) best = i;
      const t = hits[best]!, at = reach[best]!;
      reach[best] = -1;
      if (hasHit(g, e, t)) continue;
      if (strike(g, owner, t, Projectile.damage[e]!, how.flags, ux, uz, how.push) <= 0) continue;
      remember(g, e, t);
      const finished = g.world.has(t, Corpse);
      if (owner === g.player) kit.shotHit?.(g, e, t);
      if (!finished && how.burnFor > 0) burn(g, t, owner, how.burnDps * Projectile.data[e]!, how.burnFor);
      const splits = finished && skill === SkillId.Lance && owner === g.player && Projectile.lastHit[e] === 0 && hasEffect(g.ps, EffectBit.lanceFork);
      if (splits || Projectile.pierce[e]! <= 0) {
        Transform.x[e] = x0 + ux * at; Transform.z[e] = z0 + uz * at;
        if (splits) fork(g, e, owner, ux, uz); else land(g, e, owner);
        return;
      }
      Projectile.pierce[e] = Projectile.pierce[e]! - 1;
      if (how.through < 1) { Projectile.damage[e] = Projectile.damage[e]! * how.through; Projectile.data[e] = Projectile.data[e]! * how.through; }
    }
  }
  if (stop || Projectile.life[e]! <= 0) land(g, e, owner);
}

/** The Hobleys' Toasting Fork: one bolt becomes two. They remember who the first one hit. */
function fork(g: Game, e: number, owner: number, ux: number, uz: number) {
  const x = Transform.x[e]!, y = Transform.y[e]!, z = Transform.z[e]!, v = Math.sqrt(Projectile.vx[e]! ** 2 + Projectile.vz[e]! ** 2), F = EFFECT.lanceFork;
  for (let s = -1; s <= 1; s += 2) {
    const a = Math.atan2(ux, uz) + s * F.angle;
    const f = fireProjectile(g, SkillId.Lance, Projectile.side[e]!, owner, x, y, z, Math.sin(a) * v, 0, Math.cos(a) * v, Projectile.radius[e]!, F.life, Projectile.damage[e]! * F.damage, Projectile.pierce[e]!);
    if (f < 0) continue;
    // `lastHit` marks a half, which does not split again.
    Projectile.lastHit[f] = 1; Projectile.data[f] = Projectile.data[e]! * F.damage;
    for (let i = 0; i < HITS_KEPT; i++) already[f * HITS_KEPT + i] = already[e * HITS_KEPT + i]!;
    alreadyCount[f] = Math.min(alreadyCount[e]!, HITS_KEPT);
  }
  g.events.emit(Ev.ProjectileEnd, e, owner, SkillId.Lance, x, y, z);
  g.world.kill(e);
}

// ------------------------------------------------------------------------------------------ zones

/** Puts a patch on the floor. With `len` above 0 it is a line from (x, z) along the unit direction (dx, dz). Returns the entity or -1. */
export function addZone(g: Game, skill: number, side: number, owner: number, x: number, z: number, radius: number, life: number, dps: number, dx: number, dz: number, len: number): number {
  const { world } = g, e = world.spawn();
  if (e < 0) return -1;
  world.add(e, Transform); world.add(e, Zone);
  Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z;
  Transform.rot[e] = Transform.prot[e] = Math.atan2(dx, dz);
  Zone.skill[e] = skill; Zone.side[e] = side; Zone.owner[e] = world.ref(owner);
  Zone.radius[e] = radius; Zone.len[e] = len; Zone.dx[e] = dx; Zone.dz[e] = dz;
  // On a warm night what burns goes on burning.
  if (PATCHES[skill]!.fire && !PATCHES[skill]!.lures || skill === SkillId.WaxPuddle) life *= burnsFor(g);
  if (side === Side.Dead) life *= staysFor(g);
  Zone.life[e] = Zone.max[e] = life; Zone.dps[e] = dps; Zone.tick[e] = 0;
  return e;
}

/** Patches of one kind overlap (two candles, a crossed fire line, a floor full of wax) but hurt a body only once per tick. By body and skill. */
const lastTick = new Float32Array(MAX_ENTITIES * SKILL_COUNT);
/** When a body last stood in fire on the floor. */
const scorched = new Float32Array(MAX_ENTITIES);

/** Whether one of the dead is on fire within `r` of a spot: lit by a Lance, or standing in her fire. */
export function burningNear(g: Game, x: number, z: number, r: number): boolean {
  const n = fighters.near(x, z, r), since = g.time - 0.4;
  for (let i = 0; i < n; i++) {
    const e = fighters.found[i]!;
    if (isFoe(g, e, Side.Mourner) && (Status.burnUntil[e]! > g.time || scorched[e]! > since)) return true;
  }
  return false;
}

function stepZone(g: Game, e: number, dt: number) {
  if (!g.world.isAlive(e)) return;
  Zone.life[e] = Zone.life[e]! - dt;
  if (Zone.life[e]! <= 0) { g.world.kill(e); return; }
  Zone.tick[e] = Zone.tick[e]! - dt;
  if (Zone.tick[e]! > 0) return;
  const skill = Zone.skill[e]!, how = PATCHES[skill]!, side = Zone.side[e]!, x = Transform.x[e]!, z = Transform.z[e]!, owner = g.world.deref(Zone.owner[e]!);
  Zone.tick[e] = Zone.tick[e]! + how.every;
  const n = Zone.len[e]! > 0 ? collectLine(g, side, x, z, Zone.dx[e]!, Zone.dz[e]!, Zone.len[e]!, Zone.radius[e]!) : collectCircle(g, side, x, z, Zone.radius[e]!);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, k = t * SKILL_COUNT + skill;
    if (how.slow > 0) slow(g, t, how.slow, how.every + 0.1);
    if (g.time - lastTick[k]! < how.every * 0.9) continue;
    if (Zone.dps[e]! > 0 && damage(g, t, owner, Zone.dps[e]! * how.every, HitFlag.Burn, 0, 0, 0) > 0) { lastTick[k] = g.time; if (how.fire) scorched[t] = g.time; }
  }
}

// ------------------------------------------------------------------------------------------ waves

class Wave {
  live = false; skill = 0; side = 0; owner = 0; x = 0; z = 0; r = 0; max = 0; speed = 0; amount = 0; push = 0; stun = 0; flags = 0; delay = 0; inward = false;
  readonly done = new Uint8Array(MAX_ENTITIES);
}
const waves = Array.from({ length: 14 }, () => new Wave());

/**
 * A ring that grows from (x, z) and hits every body of the other side once as it passes.
 * Emits Impact when it starts, with v = radius and w = seconds to get there. False when all fourteen rings are in use.
 * `inward`: it comes from the edge to the middle instead, and whoever sends it says so himself.
 */
export function addWave(g: Game, skill: SkillId, owner: number, x: number, z: number, radius: number, speed: number, amount: number, push: number, stunFor: number, flags: number, delay = 0, inward = false): boolean {
  for (let i = 0; i < waves.length; i++) {
    const w = waves[i]!;
    if (w.live) continue;
    w.live = true; w.skill = skill; w.side = owner >= 0 && g.world.has(owner, Fighter) ? Fighter.side[owner]! : Side.Dead; w.owner = g.world.ref(owner);
    w.x = x; w.z = z; w.r = inward ? radius : 0; w.inward = inward; w.max = radius; w.speed = speed; w.amount = amount;
    w.push = push; w.stun = stunFor; w.flags = flags; w.delay = delay;
    w.done.fill(0);
    if (delay <= 0) announce(g, w);
    return true;
  }
  return false;
}
function announce(g: Game, w: Wave) {
  if (w.inward) return;
  const i = g.events.emit(Ev.Impact, g.world.deref(w.owner), -1, w.skill, w.x, 0, w.z, w.max);
  g.events.w[i] = w.max / w.speed;
}

function stepWave(g: Game, w: Wave, dt: number) {
  if (w.delay > 0) { w.delay -= dt; if (w.delay > 0) return; announce(g, w); }
  const before = w.r;
  w.r = w.inward ? Math.max(0, w.r - w.speed * dt) : Math.min(w.max, w.r + w.speed * dt);
  const n = collectCircle(g, w.side, w.x, w.z, w.inward ? w.max : w.r), owner = g.world.deref(w.owner);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, dx = Transform.x[t]! - w.x, dz = Transform.z[t]! - w.z, d = Math.sqrt(dx * dx + dz * dz);
    // Someone who stepped over the ring is behind it, and safe.
    if (w.done[t] || d + Motion.radius[t]! < (w.inward ? w.r : before - 0.2)) continue;
    if (strike(g, owner, t, w.amount, w.flags, d > 1e-3 ? dx / d : 0, d > 1e-3 ? dz / d : 1, w.push) <= 0) continue;
    w.done[t] = 1;
    if (owner === g.player) kit.waveHit?.(g, w.skill, t, w.inward);
    if (w.stun > 0 && !isBoss(Model.id[t]!)) stun(g, t, w.stun);
  }
  if (w.inward ? w.r <= 0 : w.r >= w.max) w.live = false;
}

// ----------------------------------------------------------------------------------------- system

export const combatSystem: System = {
  name: 'combat',
  init(g) {
    shots = g.world.query(Transform, Projectile);
    zones = g.world.query(Transform, Zone);
    stopBucket = HITSTOP.bucket; shakeUntil = 0;
    lastTick.fill(-10); scorched.fill(-10);
    for (let i = 0; i < waves.length; i++) waves[i]!.live = false;
  },
  step(g, dt) {
    stopBucket = Math.min(HITSTOP.bucket, stopBucket + HITSTOP.refill * dt);
    for (let i = shots.count - 1; i >= 0; i--) stepProjectile(g, shots.ids[i]!, dt);
    for (let i = zones.count - 1; i >= 0; i--) stepZone(g, zones.ids[i]!, dt);
    for (let i = 0; i < waves.length; i++) if (waves[i]!.live) stepWave(g, waves[i]!, dt);
  },
};
