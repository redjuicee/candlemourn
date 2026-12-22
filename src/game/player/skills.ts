/** The seven skills and the Chrism: when each may start, what it does while it lasts, and what it does when it lands. */
import { Ev, HitFlag } from '../../core/events.ts';
import { clamp } from '../../core/math.ts';
import { play, playFor } from '../anim.ts';
import { Corpse, Fighter, Health, Model, Motion, Projectile, Transform, Zone } from '../components.ts';
import { damage } from '../damage.ts';
import { AFFIX_IDS, EFFECT, EffectBit, hasEffect } from '../data/items.ts';
import { CENSER, CHRISM, DAWNFALL, HITSTOP, LANCE, LANTERN, PLAYER, REAP, SNUFF, VIGIL, WICKSTEP, isBoss } from '../data/skills.ts';
import type { Game } from '../game.ts';
import { Clip, ModelId, Side, SkillId } from '../ids.ts';
import { fighters } from '../spatial.ts';
import { addWave, addZone, collectArc, collectCircle, fireProjectile, hitStop, hits, shake, strike } from '../systems/combat.ts';
import { P, fireMul, gainFlame } from './state.ts';

const CHRISM_STAT = AFFIX_IDS.indexOf('chrism');

/** Seconds from the start of each action until its blow lands and until it is over, by SkillId. Reap has its own table. */
const contact = new Float32Array(16), total = new Float32Array(16);
contact[SkillId.Lance] = LANCE.contact; total[SkillId.Lance] = LANCE.total;
contact[SkillId.Snuff] = SNUFF.contact; total[SkillId.Snuff] = SNUFF.total;
contact[SkillId.Vigil] = VIGIL.contact; total[SkillId.Vigil] = VIGIL.total;
contact[SkillId.Dawnfall] = DAWNFALL.contact; total[SkillId.Dawnfall] = DAWNFALL.total;
contact[SkillId.Chrism] = CHRISM.contact; total[SkillId.Chrism] = CHRISM.total;
const clips = new Uint8Array(16);
clips[SkillId.Lance] = Clip.lance; clips[SkillId.Snuff] = Clip.snuff; clips[SkillId.Vigil] = Clip.vigil; clips[SkillId.Dawnfall] = Clip.dawnfall; clips[SkillId.Chrism] = Clip.drink;
const REAPS = [Clip.reap1, Clip.reap2, Clip.reap3] as const;

const contactOf = (skill: number) => (skill === SkillId.Reap ? REAP.contact[P.swing]! : contact[skill]!);
const totalOf = (skill: number) => (skill === SkillId.Reap ? REAP.total[P.swing]! : total[skill]!);

/** Whether what she is doing now lets `skill` begin. The step cancels anything; the rest wait for the blow to land. */
export function canInterrupt(skill: number): boolean {
  if (P.act === SkillId.None) return true;
  if (P.act === SkillId.Wickstep) return false;
  if (skill === SkillId.Wickstep) return true;
  if (P.act === SkillId.Censer) return P.t >= CENSER.shortest && skill !== SkillId.Censer;
  return P.fired;
}
/** Whether walking may end what she is doing now. */
export const canWalkOff = () => P.act === SkillId.None || (P.fired && P.act !== SkillId.Censer && P.act !== SkillId.Wickstep);

export const Ready = { Yes: 0, Soon: 1, No: 2 } as const;
/** Yes, or Soon when only the clock stands in the way and it will be over within `wait` seconds. */
export function readiness(g: Game, skill: number, wait: number): number {
  const { ps } = g;
  if (!ps.unlocked[skill]) return Ready.No;
  if (skill === SkillId.Reap) return g.time >= P.reapReady ? Ready.Yes : Ready.Soon;
  if (skill === SkillId.Wickstep) return ps.stepCharges > 0 ? Ready.Yes : ps.cooldown[skill]! <= wait ? Ready.Soon : Ready.No;
  if (skill === SkillId.Chrism && (ps.chrism <= 0 || Health.hp[g.player]! >= Health.max[g.player]!)) return Ready.No;
  if (!ps.godMode && ps.flame < ps.cost[skill]!) return Ready.No;
  if (skill === SkillId.Lance) return g.time >= P.lanceReady ? Ready.Yes : Ready.Soon;
  return ps.cooldown[skill]! <= 0 ? Ready.Yes : ps.cooldown[skill]! <= wait ? Ready.Soon : Ready.No;
}

function spend(g: Game, n: number) { if (!g.ps.godMode) g.ps.flame = Math.max(0, g.ps.flame - n); }
function cool(g: Game, skill: number) { g.ps.cooldown[skill] = g.ps.godMode ? 0 : g.ps.cooldownMax[skill]!; }

const foe = (g: Game, e: number) => e >= 0 && g.world.isAlive(e) && Fighter.side[e] === Side.Dead && g.world.has(e, Health) && !g.world.has(e, Corpse);

/** The enemy nearest to (x, z) whose body is within `r` of it, or -1. */
export function nearestFoe(g: Game, x: number, z: number, r: number): number {
  const n = fighters.near(x, z, r + 1.6);
  let best = -1, bestGap = r;
  for (let i = 0; i < n; i++) {
    const e = fighters.found[i]!;
    if (!foe(g, e)) continue;
    const gap = Math.sqrt((Transform.x[e]! - x) ** 2 + (Transform.z[e]! - z) ** 2) - Motion.radius[e]!;
    if (gap < bestGap || (gap === bestGap && best < 0)) { bestGap = gap; best = e; }
  }
  return best;
}
export { foe as isFoe };

/** Turns the action towards a point. Keeps the old direction when the point is on top of her. */
export function aimAt(g: Game, x: number, z: number) {
  const dx = x - Transform.x[g.player]!, dz = z - Transform.z[g.player]!, d = Math.sqrt(dx * dx + dz * dz);
  if (d > 0.15) { P.dirX = dx / d; P.dirZ = dz / d; }
}

/** Begins a skill. The caller has checked canInterrupt and readiness, and set the direction with aimAt. */
export function startSkill(g: Game, skill: number) {
  const e = g.player, { events } = g, x = Transform.x[e]!, z = Transform.z[e]!;
  if (P.act !== SkillId.None) endAction(g);
  P.act = skill; P.t = 0; P.fired = false;
  P.twice = hasEffect(g.ps, EffectBit.lateGuest) && g.time - P.stillSince >= EFFECT.lateGuest.still;
  P.glideX = Motion.vx[e]!; P.glideZ = Motion.vz[e]!;
  let length = 0;
  if (skill === SkillId.Reap) {
    P.swing = g.time <= P.chainUntil ? (P.swing + 1) % 3 : 0;
    P.reapReady = g.time + REAP.total[P.swing]!;
    P.chainUntil = P.reapReady + REAP.memory;
    length = REAP.range[P.swing]!;
    playFor(e, ModelId.Mourner, REAPS[P.swing]!, REAP.total[P.swing]!, 0.05);
  } else if (skill === SkillId.Censer) {
    length = CENSER.radius; P.nextTick = CENSER.first;
    spend(g, CENSER.cost);
    play(e, Clip.censer, 1, 0.08, true, true);
  } else if (skill === SkillId.Wickstep) {
    startStep(g, x, z);
    length = WICKSTEP.length;
  } else {
    if (skill === SkillId.Lance) { P.lanceReady = g.time + LANCE.total; length = LANCE.speed * LANCE.life; }
    else if (skill === SkillId.Snuff) length = SNUFF.radius;
    else if (skill === SkillId.Vigil) length = VIGIL.radius;
    else if (skill === SkillId.Dawnfall) length = DAWNFALL.radius;
    playFor(e, ModelId.Mourner, clips[skill]!, total[skill]!, 0.06);
  }
  const i = events.emit(Ev.Cast, e, skill === SkillId.Reap ? P.swing : -1, skill, x, 1.1, z, length);
  events.dx[i] = P.dirX; events.dz[i] = P.dirZ; events.w[i] = skill === SkillId.Censer ? CENSER.first : skill === SkillId.Wickstep ? 0 : contactOf(skill);
}

/** Stops whatever is going on, landed or not. A skill cut short before its blow costs nothing. */
export function endAction(g: Game) {
  if (P.act === SkillId.Wickstep) Motion.ghost[g.player] = 0;
  if (P.act === SkillId.Censer) cool(g, SkillId.Censer);
  P.act = SkillId.None;
}

function startStep(g: Game, x: number, z: number) {
  const e = g.player, { ps } = g;
  if (!ps.godMode) {
    if (ps.stepCharges === ps.stepChargesMax) ps.cooldown[SkillId.Wickstep] = ps.cooldownMax[SkillId.Wickstep]!;
    ps.stepCharges--;
  }
  P.dashLeft = WICKSTEP.length; P.lastX = x; P.lastZ = z;
  Motion.ghost[e] = 2; Motion.kx[e] = 0; Motion.kz[e] = 0;
  Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + WICKSTEP.time + WICKSTEP.grace + (hasEffect(ps, EffectBit.sureFoot) ? EFFECT.sureFoot.grace : 0));
  Transform.rot[e] = Math.atan2(P.dirX, P.dirZ);
  const line = addZone(g, SkillId.Wickstep, Side.Mourner, e, x, z, WICKSTEP.fireWidth, WICKSTEP.fireLife * (hasEffect(g.ps, EffectBit.danceFire) ? EFFECT.danceFire.life : 1), WICKSTEP.fireDps * Fighter.power[e]! * fireMul(g), P.dirX, P.dirZ, 0.01);
  P.fire = g.world.ref(line); P.fireX = x; P.fireZ = z;
  playFor(e, ModelId.Mourner, Clip.dash, WICKSTEP.time, 0.04);
}

/** Stretches the fire line behind her. Also runs one step after the dash, when the last move has been made. */
export function trailFire(g: Game) {
  const line = g.world.deref(P.fire);
  if (line < 0) return;
  const dx = Transform.x[g.player]! - P.fireX, dz = Transform.z[g.player]! - P.fireZ;
  Zone.len[line] = clamp(dx * Zone.dx[line]! + dz * Zone.dz[line]!, 0.01, WICKSTEP.length);
  if (P.act !== SkillId.Wickstep) P.fire = 0;
}

/** Moves the present action on by one step and sets her speed. Call only while `P.act` is set. */
export function stepAction(g: Game, dt: number) {
  const e = g.player;
  P.t += dt;
  if (P.act === SkillId.Wickstep) { stepDash(g, dt); return; }
  if (P.act === SkillId.Censer) { stepCenser(g, dt); return; }
  // What is left of her run carries into the swing, and the swing itself steps in.
  const glide = Math.max(0, 1 - P.t / 0.12) * 0.45;
  let vx = P.glideX * glide, vz = P.glideZ * glide;
  if (!P.fired) {
    let step = 0;
    if (P.act === SkillId.Reap) step = REAP.step[P.swing]!;
    else if (P.act === SkillId.Snuff) step = lungeSpeed(g);
    if (step > 0 && roomAhead(g) > 0.35) { vx += P.dirX * step; vz += P.dirZ * step; }
  }
  Motion.vx[e] = vx; Motion.vz[e] = vz;
  if (!P.fired && P.t >= contactOf(P.act) - 1e-4) { P.fired = true; land(g); }
  if (P.act !== SkillId.None && P.t >= totalOf(P.act) - 1e-4) endAction(g);
}

/** Free space between her and the first body straight ahead, up to 3 m. */
function roomAhead(g: Game): number {
  const x = Transform.x[g.player]!, z = Transform.z[g.player]!, n = fighters.near(x, z, 4);
  let room = 3;
  for (let i = 0; i < n; i++) {
    const t = fighters.found[i]!;
    if (!foe(g, t)) continue;
    const dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, along = dx * P.dirX + dz * P.dirZ, off = Math.abs(dx * P.dirZ - dz * P.dirX);
    if (along > 0 && off < Motion.radius[t]! + 0.3) room = Math.min(room, along - Motion.radius[t]! - PLAYER.radius);
  }
  return room;
}

let lungeTo = 0;
/** Snuff steps in to whoever the pointer is near, so that a slightly early press still lands. */
export function setLunge(g: Game, target: number) { lungeTo = g.world.ref(target); }
function lungeSpeed(g: Game): number {
  const t = g.world.deref(lungeTo);
  if (t < 0) return 0;
  const dx = Transform.x[t]! - Transform.x[g.player]!, dz = Transform.z[t]! - Transform.z[g.player]!;
  const gap = Math.sqrt(dx * dx + dz * dz) - Motion.radius[t]! - PLAYER.radius;
  return gap > 0.5 ? clamp((gap - 0.4) / Math.max(0.06, SNUFF.contact - P.t), 0, 8) : 0;
}

/** The blow of the present action. */
function land(g: Game) {
  const e = g.player, { ps, events } = g, x = Transform.x[e]!, z = Transform.z[e]!, power = Fighter.power[e]!, act = P.act;
  let ex = x, ez = z, size = 0;
  switch (act) {
    case SkillId.Reap: {
      const s = P.swing;
      size = REAP.range[s]!;
      const n = collectArc(g, Side.Mourner, x, z, Math.atan2(P.dirX, P.dirZ), REAP.range[s]!, REAP.arc[s]!);
      let struck = 0;
      nearestFirst(n, x, z, REAP.full[s]!);
      for (let i = 0; i < n; i++) {
        const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
        if (strike(g, e, t, REAP.damage[s]! * power * (i < REAP.full[s]! ? 1 : REAP.rest[s]!), s === 2 ? HitFlag.Heavy : 0, dx / d, dz / d, REAP.push[s]!) > 0) struck++;
      }
      if (struck > 0) {
        gainFlame(g, REAP.flame + (struck - 1) * REAP.flameRest);
        hitStop(g, s === 2 ? HITSTOP.heavy : HITSTOP.light);
        if (s === 2) shake(g, 0.12, 0.12);
        if (s === 2 && hasEffect(ps, EffectBit.warmHands)) Health.hp[e] = Math.min(Health.max[e]!, Health.hp[e]! + Health.max[e]! * EFFECT.warmHands.share * Math.min(struck, EFFECT.warmHands.most));
      }
      if (s === 2 && hasEffect(ps, EffectBit.reapWave)) {
        const W = EFFECT.reapWave;
        launch(g, SkillId.Reap, 0.4, 0.6, W.speed, W.radius, W.life, W.damage);
      }
      break;
    }
    case SkillId.Lance: {
      spend(g, ps.cost[SkillId.Lance]!);
      launch(g, SkillId.Lance, 0.7, LANCE.height, LANCE.speed, LANCE.radius, LANCE.life, LANCE.damage);
      if (P.twice) launch(g, SkillId.Lance, 0.3, LANCE.height, LANCE.speed * EFFECT.lateGuest.lance, LANCE.radius, LANCE.life / EFFECT.lateGuest.lance, LANCE.damage);
      return; // The bolt speaks for itself: it is a Projectile, and ends with ProjectileEnd.
    }
    case SkillId.Vigil: {
      spend(g, ps.cost[SkillId.Vigil]!); cool(g, SkillId.Vigil);
      size = VIGIL.radius;
      ex = x + P.dirX * VIGIL.ahead; ez = z + P.dirZ * VIGIL.ahead;
      if (!g.nav.free(ex, ez, 0.2)) { ex = x; ez = z; }
      if (hasEffect(ps, EffectBit.vigilTwin)) {
        const o = EFFECT.vigilTwin.apart / 2;
        plant(g, ex, ez, P.dirZ * o, -P.dirX * o); plant(g, ex, ez, -P.dirZ * o, P.dirX * o);
      } else plant(g, ex, ez, 0, 0);
      break;
    }
    case SkillId.Snuff: {
      spend(g, ps.cost[SkillId.Snuff]!); cool(g, SkillId.Snuff);
      size = SNUFF.radius;
      ex = x + P.dirX * SNUFF.ahead; ez = z + P.dirZ * SNUFF.ahead;
      const n = collectCircle(g, Side.Mourner, ex, ez, SNUFF.radius);
      let struck = 0, finished = 0;
      nearestFirst(n, ex, ez, 1);
      for (let i = 0; i < n; i++) {
        const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
        const got = snuffOne(g, t, SNUFF.damage * power * (i === 0 ? 1 : SNUFF.beside), dx / d, dz / d);
        if (got > 0) struck++;
        if (got === 2) { finished++; P.chainX = Transform.x[t]!; P.chainZ = Transform.z[t]!; }
      }
      if (struck > 0) { hitStop(g, HITSTOP.heavy); shake(g, 0.28, 0.2); }
      for (let i = 0; i < finished; i++) refund(g);
      if (finished > 0 && hasEffect(ps, EffectBit.snuffChain)) { P.chainLeft = EFFECT.snuffChain.most; P.chainAt = g.time + EFFECT.snuffChain.every; }
      break;
    }
    case SkillId.Dawnfall: {
      const flame = Math.max(ps.flame, DAWNFALL.least), amount = flame * DAWNFALL.damagePerFlame * fireMul(g) * power;
      spend(g, ps.flame); cool(g, SkillId.Dawnfall);
      P.gutterUntil = g.time + LANTERN.gutter;
      Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + 0.4);
      addWave(g, SkillId.Dawnfall, e, x, z, DAWNFALL.radius, DAWNFALL.waveSpeed, amount, DAWNFALL.push, DAWNFALL.stun, HitFlag.Heavy);
      if (hasEffect(ps, EffectBit.dawnEcho)) addWave(g, SkillId.Dawnfall, e, x, z, EFFECT.dawnEcho.radius, DAWNFALL.waveSpeed, amount * EFFECT.dawnEcho.damage, DAWNFALL.push * 0.6, 0, HitFlag.Heavy, EFFECT.dawnEcho.after);
      hitStop(g, HITSTOP.heavy); shake(g, 0.6, 0.45);
      return; // The wave announces itself.
    }
    case SkillId.Chrism: {
      if (!ps.godMode) ps.chrism--;
      cool(g, SkillId.Chrism);
      const heal = Math.min(Health.max[e]! - Health.hp[e]!, Health.max[e]! * CHRISM.heal * (1 + ps.stats[CHRISM_STAT]! / 100));
      Health.hp[e] = Health.hp[e]! + heal;
      if (hasEffect(ps, EffectBit.secondCup)) gainFlame(g, EFFECT.secondCup.flame, false);
      events.emit(Ev.Heal, e, -1, SkillId.Chrism, x, 1.1, z, heal);
      return;
    }
  }
  const i = events.emit(Ev.Impact, e, act === SkillId.Reap ? P.swing : -1, act, ex, 0, ez, size);
  events.dx[i] = P.dirX; events.dz[i] = P.dirZ;
  if (P.twice && (act === SkillId.Reap || act === SkillId.Snuff)) { P.againAt = g.time + EFFECT.lateGuest.after; again.act = act; again.swing = P.swing; again.x = ex; again.z = ez; again.dx = P.dirX; again.dz = P.dirZ; }
}

/** The blow that is to land a second time: which, where from and which way. */
const again = { act: 0, swing: 0, x: 0, z: 0, dx: 0, dz: 0 };
/** The late guest knocks once more: the same blow in the same place. It costs nothing, gives nothing, and only hurts. */
export function stepSecondBlow(g: Game) {
  if (P.againAt === 0 || g.time < P.againAt) return;
  P.againAt = 0;
  const e = g.player, reap = again.act === SkillId.Reap, s = again.swing, size = reap ? REAP.range[s]! : SNUFF.radius, power = Fighter.power[e]!;
  const n = reap ? collectArc(g, Side.Mourner, again.x, again.z, Math.atan2(again.dx, again.dz), size, REAP.arc[s]!) : collectCircle(g, Side.Mourner, again.x, again.z, size);
  const full = reap ? REAP.full[s]! : 1, rest = reap ? REAP.rest[s]! : SNUFF.beside, amount = (reap ? REAP.damage[s]! : SNUFF.damage) * power;
  nearestFirst(n, again.x, again.z, full);
  for (let i = 0; i < n; i++) strike(g, e, hits[i]!, amount * (i < full ? 1 : rest), HitFlag.Heavy, again.dx, again.dz, reap ? REAP.push[s]! : SNUFF.push);
  const i = g.events.emit(Ev.Impact, e, reap ? s : -1, again.act, again.x, 0, again.z, size);
  g.events.dx[i] = again.dx; g.events.dz[i] = again.dz;
}

/** Moves the `k` nearest of the first `n` hits to the front. */
function nearestFirst(n: number, x: number, z: number, k: number) {
  for (let i = 0; i < k && i < n; i++) {
    let best = i, bestD = Infinity;
    for (let j = i; j < n; j++) { const t = hits[j]!, d = (Transform.x[t]! - x) ** 2 + (Transform.z[t]! - z) ** 2; if (d < bestD) { bestD = d; best = j; } }
    const t = hits[i]!; hits[i] = hits[best]!; hits[best] = t;
  }
}

/** A shot of fire from her hand, `ahead` metres in front if no wall is that near. Goes through everybody. */
function launch(g: Game, skill: number, ahead: number, height: number, speed: number, radius: number, life: number, amount: number) {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, d = g.nav.sight(x, z, x + P.dirX * ahead, z + P.dirZ * ahead) ? ahead : 0, scale = Fighter.power[e]! * fireMul(g);
  const shot = fireProjectile(g, skill, Side.Mourner, e, x + P.dirX * d, height, z + P.dirZ * d, P.dirX * speed, 0, P.dirZ * speed, radius, life, amount * scale, 99);
  if (shot >= 0) Projectile.data[shot] = scale;
}

function plant(g: Game, x: number, z: number, ox: number, oz: number) {
  const ok = g.nav.free(x + ox, z + oz, 0.2);
  addZone(g, SkillId.Vigil, Side.Mourner, g.player, ok ? x + ox : x, ok ? z + oz : z, VIGIL.radius, VIGIL.life, VIGIL.dps * Fighter.power[g.player]! * fireMul(g), 0, 0, 0);
}

/** Snuff's blow on one body: 0 nothing, 1 hurt, 2 finished. Whatever would be left with too little is finished in the same blow. */
function snuffOne(g: Game, t: number, amount: number, dx: number, dz: number): number {
  const keep = 1 - Health.armor[t]!;
  if (isBoss(Model.id[t]!) || Health.hp[t]! - amount * keep >= SNUFF.finish * Health.max[t]!) {
    if (strike(g, g.player, t, amount, HitFlag.Heavy, dx, dz, SNUFF.push) <= 0) return 0;
    return g.world.has(t, Corpse) ? 2 : 1;
  }
  return damage(g, t, g.player, Health.hp[t]! / Math.max(0.05, keep) + 1, HitFlag.Heavy | HitFlag.Crit, dx, dz, SNUFF.push) > 0 ? 2 : 0;
}
function refund(g: Game) {
  gainFlame(g, g.ps.cost[SkillId.Snuff]!, false);
  g.ps.cooldown[SkillId.Snuff] = Math.max(0, g.ps.cooldown[SkillId.Snuff]! - g.ps.cooldownMax[SkillId.Snuff]! * 0.5);
}

/** Last Orders: one look, then the next man. */
export function stepSnuffChain(g: Game) {
  if (P.chainLeft <= 0 || g.time < P.chainAt) return;
  const E = EFFECT.snuffChain, n = fighters.near(P.chainX, P.chainZ, E.reach);
  let best = -1, bestD = Infinity;
  for (let i = 0; i < n; i++) {
    const t = fighters.found[i]!;
    if (!foe(g, t) || isBoss(Model.id[t]!) || Health.hp[t]! >= Health.max[t]! * E.weak) continue;
    const d = (Transform.x[t]! - P.chainX) ** 2 + (Transform.z[t]! - P.chainZ) ** 2;
    if (d < bestD) { bestD = d; best = t; }
  }
  if (best < 0) { P.chainLeft = 0; return; }
  const x = Transform.x[best]!, z = Transform.z[best]!, d = Math.sqrt(bestD) || 1;
  damage(g, best, g.player, Health.hp[best]! / Math.max(0.05, 1 - Health.armor[best]!) + 1, HitFlag.Heavy | HitFlag.Crit, (x - P.chainX) / d, (z - P.chainZ) / d, SNUFF.push);
  g.events.emit(Ev.Impact, g.player, -1, SkillId.Snuff, x, 0, z, SNUFF.radius * 0.7);
  gainFlame(g, E.refund, false);
  P.chainX = x; P.chainZ = z; P.chainLeft--; P.chainAt = g.time + E.every;
}

function stepDash(g: Game, dt: number) {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, speed = WICKSTEP.length / WICKSTEP.time;
  // Ends a step late, so that the last move still passes through bodies.
  if (P.dashLeft <= 1e-4) { endAction(g); Motion.vx[e] = 0; Motion.vz[e] = 0; return; }
  // A wall ends the step: she covered much less than she should have since the last one.
  if (P.t > dt * 1.5) {
    const went = (x - P.lastX) * P.dirX + (z - P.lastZ) * P.dirZ;
    if (went < 0.25 * speed * dt && P.dashLeft < WICKSTEP.length - speed * dt * 1.5) P.dashLeft = 0;
  }
  P.lastX = x; P.lastZ = z;
  const d = Math.min(P.dashLeft, speed * dt);
  P.dashLeft -= d;
  Motion.vx[e] = P.dirX * (d / dt); Motion.vz[e] = P.dirZ * (d / dt);
}

function stepCenser(g: Game, dt: number) {
  const e = g.player, { ps } = g;
  if (!ps.godMode) ps.flame = Math.max(0, ps.flame - CENSER.perSecond * dt);
  if (P.t >= P.nextTick) {
    P.nextTick += CENSER.every;
    P.fired = true;
    const x = Transform.x[e]!, z = Transform.z[e]!, amount = CENSER.damage * Fighter.power[e]! * fireMul(g), pull = hasEffect(ps, EffectBit.censerPull);
    const n = collectCircle(g, Side.Mourner, x, z, CENSER.radius);
    nearestFirst(n, x, z, CENSER.full);
    for (let i = 0; i < n; i++) {
      const t = hits[i]!, bite = i < CENSER.full ? amount : amount * CENSER.rest, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (pull && !isBoss(Model.id[t]!)) strike(g, e, t, bite, 0, -dx / d, -dz / d, d - Motion.radius[t]! > EFFECT.censerPull.stop ? EFFECT.censerPull.speed : 0);
      else strike(g, e, t, bite, 0, dx / d, dz / d, CENSER.push);
    }
    g.events.emit(Ev.Impact, e, -1, SkillId.Censer, x, 0, z, CENSER.radius);
  }
}
/** Whether the lantern must come in: let go, too long, or nothing left to burn. */
export const censerOver = (g: Game, held: boolean) => (P.t >= CENSER.shortest && !held) || P.t >= CENSER.longest || (g.ps.flame <= 0 && !g.ps.godMode);
