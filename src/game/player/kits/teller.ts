/**
 * The Teller: keeps away and lets the bees do it. Her bees are Projectiles without a damage of their own, so that the walls stop them and
 * nobody in between does; this file turns them after whoever they are meant for and lands them. Everything else she leaves about (smoke,
 * honey, hives, the swarm on a Black Ribbon, the Queen) is looked after in `before`, every step.
 */
import { MAX_ENTITIES, type Query, type World } from '../../../core/ecs.ts';
import { Ev, HitFlag } from '../../../core/events.ts';
import { angleDelta, clamp } from '../../../core/math.ts';
import { play, playFor } from '../../anim.ts';
import { Anim, Fighter, Health, Model, Motion, Projectile, Status, Transform, Zone } from '../../components.ts';
import { damage, slow } from '../../damage.ts';
import { FIND, Find, worth as wearing } from '../../data/finds.ts';
import { EFFECT, EffectBit, hasEffect } from '../../data/items.ts';
import { KNACK, Knack, knack, lasts } from '../../data/trade.ts';
import { KINDNESS, Kind } from '../../data/nights.ts';
import { CHRISM, HITSTOP, PLAYER, isBoss } from '../../data/skills.ts';
import { BEE, COURT, CRAPE, DRIFT, HONEY, PACKED, QUEEN, SHROUD, SKEP, SMEARED, SMOKE, TELL, TELLER, TIED } from '../../data/teller.ts';
import { STEP, type Game } from '../../game.ts';
import { Bar, ClassId, Clip, ModelId, Side, SkillId } from '../../ids.ts';
import { fighters } from '../../spatial.ts';
import { addZone, collectCircle, fireProjectile, hitStop, hits, shake, strike } from '../../systems/combat.ts';
import { mul } from '../boons.ts';
import type { Kit } from '../kit.ts';
import { burnAll, cool, isFoe as foe, lateGuest, nearestFirst, pointed, reachTo, spend, warmHands } from '../skills.ts';
import { P, fireMul, gainFlame } from '../state.ts';
import { way } from '../way.ts';
import { askHer, courtTarget, died2, drawRound, foundOut, hidden, reset2, show, smearOn, step2, takeUp, tieBetween, untie } from './teller2.ts';

const KNOCKS = [Clip.reap1, Clip.reap2, Clip.reap3] as const;
/** Hers first, then the small ones a ribbon leaves, and the last place is for her third (Three Skeps). */
const HIVES = SKEP.most + SKEP.small + KINDNESS.threeSkeps.more, THIRD = HIVES - 1;
/** Whether the hive in this place is one of hers, and not a small one. */
export const isHers = (i: number) => i < SKEP.most || i === THIRD;
const has = (g: Game, k: number) => g.run.gifts[k]! > 0;

/** What only she has to remember. `hives`, `ribbons` and `queen` are read by the effects as well. */
const M = {
  /** Where a skill is to land, found when it does. */
  x: 0, z: 0,
  /** A knock that is heard twice (Late Guest): when, which one, and whom it is about. */
  againAt: 0, againSwing: 0, againFor: 0,
  /** Counts her steps, so that nobody is stung twice by one. */
  drift: 0,
};
const clean = { ...M };

/** Hives by place: see `isHers`. */
export const hives = { ref: new Int32Array(HIVES), until: new Float64Array(HIVES), from: new Float64Array(HIVES), next: new Float64Array(HIVES), x: new Float32Array(HIVES), z: new Float32Array(HIVES) };
/** Swarms on a ribbon: whom they are on (0: looking), where they are, until when, how often they may still move. */
export const ribbons = { on: new Uint8Array(CRAPE.most), ref: new Int32Array(CRAPE.most), x: new Float32Array(CRAPE.most), z: new Float32Array(CRAPE.most), until: new Float64Array(CRAPE.most), next: new Float64Array(CRAPE.most), moves: new Uint8Array(CRAPE.most), there: new Uint8Array(CRAPE.most) };
export const queen = { on: false, x: 0, z: 0, from: 0, next: 0, n: 0, each: 0, /** Seconds she stays. */ life: QUEEN.life as number };

/** By body: until when it smells of smoke, until when it is stung, when that hurts next. */
export const smokedUntil = new Float64Array(MAX_ENTITIES);
const stungUntil = new Float64Array(MAX_ENTITIES), nextSting = new Float64Array(MAX_ENTITIES), drifted = new Int32Array(MAX_ENTITIES);
/** By shot: whom it is after, and what it is worth. Kind: Projectile.flags. */
const after = new Int32Array(MAX_ENTITIES), bornAt = new Float64Array(MAX_ENTITIES);
export const Bee = { Free: 1, Third: 2, /** It left out of the smoke she has drawn round herself. */ Unseen: 4, /** Clover Mabb's Round Gloves: how often it still goes on, times this. */ On: 8 } as const;

let world: World | null = null, shots: Query, zones: Query, bodies: Query;

/** What crits and the Open Hood are worth on the average, for the many small stings that do not roll for themselves. */
export function luck(g: Game): number {
  const hood = hasEffect(g.ps, EffectBit.openHood) ? 1 + EFFECT.openHood.most * (1 - clamp(g.ps.flame / g.ps.flameMax, 0, 1)) : 1;
  return hood * (1 + (PLAYER.critChance + g.ps.stats[8]! / 100) * (PLAYER.critDamage - 1));
}
export const smoked = (g: Game, e: number) => smokedUntil[e]! > g.time;
export const keener = (g: Game, e: number) => (smokedUntil[e]! > g.time ? SMOKE.harder + 0.1 * wearing(g.ps, Find.smokedHoney) + (mul[Bar.Second]! - 1) * 0.5 : 1);
export const sees = (g: Game, x: number, z: number, e: number) => g.nav.sight(x, z, Transform.x[e]!, Transform.z[e]!);

/** Whom the bees at (x, z) go for within `r`: the smoked first, then the nearest; never `not`. -1 for nobody. */
export function choose(g: Game, x: number, z: number, r: number, not: number): number {
  const n = fighters.near(x, z, r + 1.6);
  let best = -1, least = Infinity;
  for (let i = 0; i < n; i++) {
    const e = fighters.found[i]!;
    if (e === not || !foe(g, e)) continue;
    const dx = Transform.x[e]! - x, dz = Transform.z[e]! - z, gap = Math.sqrt(dx * dx + dz * dz) - Motion.radius[e]!, score = gap - (smokedUntil[e]! > g.time ? 100 : 0);
    if (gap <= r && score < least && sees(g, x, z, e)) { least = score; best = e; }
  }
  return best;
}

/** Lets one bee go. `worth`: damage at power 1. */
export function send(g: Game, skill: number, x: number, z: number, angle: number, speed: number, reach: number, target: number, worth: number, flags: number, no = 0) {
  const shot = fireProjectile(g, skill, Side.Mourner, g.player, x, BEE.height, z, Math.sin(angle) * speed, 0, Math.cos(angle) * speed, BEE.touch, reach / speed, 0, 0);
  if (shot < 0) return;
  // One that comes out of nowhere hits harder, but the hive's own do not count as hers.
  if (skill === SkillId.Tell && hidden(g)) { flags |= Bee.Unseen; worth *= SHROUD.first; }
  Projectile.data[shot] = worth * Fighter.power[g.player]!; Projectile.flags[shot] = flags; Projectile.lastHit[shot] = no;
  after[shot] = g.world.ref(target); bornAt[shot] = g.time;
}

export const teller: Kit = {
  cls: ClassId.Teller, model: ModelId.Teller,
  bar: [SkillId.Tell, SkillId.Smoke, SkillId.Skep, SkillId.Honey, SkillId.Crape, SkillId.Queen, SkillId.Drift, SkillId.Chrism],
  hp: TELLER.hp, hpPerLevel: TELLER.hpPerLevel, speed: TELLER.speed, step: DRIFT, start: TELL.start, memory: TELL.memory, chain: 3,
  numbers: [
    { cost: 0, cooldown: 0 }, { cost: SMOKE.cost, cooldown: SMOKE.total }, { cost: SKEP.cost, cooldown: SKEP.cooldown }, { cost: HONEY.cost, cooldown: HONEY.cooldown },
    { cost: CRAPE.cost, cooldown: CRAPE.cooldown }, { cost: QUEEN.least, cooldown: QUEEN.cooldown }, { cost: 0, cooldown: DRIFT.recharge }, { cost: 0, cooldown: CHRISM.cooldown },
  ],
  ways: [null, { cost: SHROUD.cost, cooldown: SHROUD.total }, { cost: PACKED.cost, cooldown: PACKED.cooldown }, { cost: SMEARED.cost, cooldown: SMEARED.cooldown }, { cost: TIED.cost, cooldown: TIED.cooldown }, { cost: COURT.least, cooldown: COURT.cooldown }, null, null],
  contact(skill) {
    switch (skill) { case SkillId.Tell: return TELL.contact[P.swing]!; case SkillId.Smoke: return SMOKE.contact; case SkillId.Skep: return SKEP.contact; case SkillId.Honey: return HONEY.contact; case SkillId.Crape: return CRAPE.contact; default: return QUEEN.contact; }
  },
  total(skill) {
    switch (skill) { case SkillId.Tell: return TELL.total[P.swing]!; case SkillId.Smoke: return SMOKE.total; case SkillId.Skep: return SKEP.total; case SkillId.Honey: return HONEY.total; case SkillId.Crape: return CRAPE.total; default: return QUEEN.total; }
  },
  begin(g, skill) {
    const e = g.player;
    P.twice = lateGuest(g);
    switch (skill) {
      case SkillId.Tell: playFor(e, ModelId.Teller, KNOCKS[P.swing]!, TELL.total[P.swing]!, 0.05); return TELL.reach;
      case SkillId.Smoke: playFor(e, ModelId.Teller, Clip.lance, SMOKE.total, 0.06); return SMOKE.reach;
      case SkillId.Skep: playFor(e, ModelId.Teller, Clip.censer, SKEP.total, 0.06); return SKEP.reach;
      case SkillId.Honey: playFor(e, ModelId.Teller, Clip.snuff, HONEY.total, 0.06); return HONEY.reach;
      case SkillId.Crape: playFor(e, ModelId.Teller, Clip.vigil, CRAPE.total, 0.06); return CRAPE.reach;
      default: playFor(e, ModelId.Teller, Clip.dawnfall, QUEEN.total, 0.06); return QUEEN.radius;
    }
  },
  land,
  /** Said Twice: hives stand on her other side, and the Queen comes back when she has gone. */
  againAfter: (g, skill) => (skill === SkillId.Queen && !way[Bar.R] ? QUEEN.life * (has(g, Kind.longLiveHer) ? KINDNESS.longLiveHer.longer : 1) + 0.2 : KINDNESS.saidTwice.after),
  follows: (skill) => !way[teller.bar.indexOf(skill)] && ( skill === SkillId.Smoke || skill === SkillId.Honey || skill === SkillId.Crape || skill === SkillId.Queen) || (skill === SkillId.Crape && way[Bar.E] === 1),
  /** Gone in a cloud: three stay behind and see to whoever is near. */
  stepped(g, x, z) {
    M.drift++;
    const n = collectCircle(g, Side.Mourner, x, z, DRIFT.look), back = Math.atan2(-P.dirX, -P.dirZ);
    nearestFirst(n, x, z, DRIFT.stay);
    for (let i = 0; i < DRIFT.stay; i++) send(g, SkillId.Drift, x, z, back + (i - 1) * 1.1, BEE.speed * 0.7, DRIFT.look + 3, n > 0 ? hits[i % n]! : -1, DRIFT.stayDamage, Bee.Free);
  },
  before(g) {
    if (g.world !== world) return;
    fly(g);
    step2(g);
    if (M.againAt > 0 && g.time >= M.againAt) { M.againAt = 0; knock(g, M.againSwing, g.world.deref(M.againFor), Bee.Free); }
    onTheFloor(g);
    stings(g);
    for (let i = 0; i < HIVES; i++) if (hives.ref[i] !== 0) stepHive(g, i);
    for (let i = 0; i < CRAPE.most; i++) if (ribbons.on[i]) stepRibbon(g, i);
    if (queen.on) stepQueen(g);
    if (P.act === SkillId.Drift) passThrough(g);
  },
  after(g) { if (P.act === SkillId.Drift) passThrough(g); },
  death(g, e) {
    if (e < 0) return;
    untie(g, e);
    if (wearing(g.ps, Find.oldHive) > 0 && fed.n < FIND.oldHive.most && Fighter.side[e] === Side.Dead) for (let i = 0; i < HIVES; i++) {
      if (!isHers(i) || hives.ref[i] === 0 || (Transform.x[e]! - hives.x[i]!) ** 2 + (Transform.z[e]! - hives.z[i]!) ** 2 > FIND.oldHive.near ** 2) continue;
      fed.n++; const k = g.events.emit(Ev.Find, -1, fed.n, Find.oldHive, Transform.x[e], 0, Transform.z[e], fed.n / FIND.oldHive.most); g.events.dx[k] = hives.x[i]! - Transform.x[e]!; g.events.dz[k] = hives.z[i]! - Transform.z[e]!;
      break;
    }
    // They Get Out.
    if (smokedUntil[e]! > g.time && knack(g, Knack.way) && Fighter.side[e] === Side.Dead) swarmOut(g, SkillId.Drift, Transform.x[e]!, Transform.z[e]!, KNACK.getOut.bees, DRIFT.stayDamage);
    smokedUntil[e] = 0; stungUntil[e] = 0;
    for (let i = 0; i < CRAPE.most; i++) if (ribbons.on[i] && g.world.deref(ribbons.ref[i]!) === e) moveOn(g, i);
  },
  /** Her bees go home when she goes out. */
  died(g) { for (let i = 0; i < HIVES; i++) if (hives.ref[i] !== 0) shutHive(g, i); ribbons.on.fill(0); queen.on = false; died2(g); },
  reset(g) {
    if (g && g.world === world) {
      for (let i = 0; i < HIVES; i++) { const e = g.world.deref(hives.ref[i]!); if (e >= 0 && Model.id[e] === ModelId.Skep) g.world.kill(e); }
      for (let i = 0; i < zones.count; i++) { const e = zones.ids[i]!; if (Zone.skill[e] === SkillId.Smoke || Zone.skill[e] === SkillId.Honey) g.world.kill(e); }
      for (let i = 0; i < shots.count; i++) { const e = shots.ids[i]!; if (hers(Projectile.skill[e]!)) g.world.kill(e); }
    }
    Object.assign(M, clean); // alloc-ok: only on a new game and on getting up again
    combAt = 0; combed.fill(-1); fed.n = 0; reset2(g);
    hives.ref.fill(0); ribbons.on.fill(0); ribbons.ref.fill(0); queen.on = false;
    smokedUntil.fill(0); stungUntil.fill(0); nextSting.fill(0); drifted.fill(-1);
    if (g && g.world !== world) { world = g.world; shots = g.world.query(Transform, Projectile); zones = g.world.query(Transform, Zone); bodies = g.world.query(Status, Health, Fighter); }
  },
};
const hers = (skill: number) => skill >= SkillId.Tell && skill <= SkillId.Sting;

/** Where a skill lands that is put somewhere: on whoever is under the pointer or at the pointer, as far as `reach` and the walls let it. */
function place(g: Game, reach: number) {
  const { input } = g, h = g.world.deref(input.hover), on = foe(g, h), x = Transform.x[g.player]!, z = Transform.z[g.player]!;
  const dx = (on ? Transform.x[h]! : input.aimX) - x, dz = (on ? Transform.z[h]! : input.aimZ) - z, d = Math.sqrt(dx * dx + dz * dz), k = d > reach ? reach / d : 1;
  let far = 1;
  if (!g.nav.sight(x, z, x + dx * k, z + dz * k)) { let lo = 0, hi = 1; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (g.nav.sight(x, z, x + dx * k * m, z + dz * k * m)) lo = m; else hi = m; } far = Math.max(0, lo - 0.3 / Math.max(0.3, d * k)); }
  M.x = x + dx * k * far; M.z = z + dz * k * far;
}

/** Bees leave the key: one, one, three. The first goes to `meant`, the others to those beside, or to the same one when nobody is. */
function knock(g: Game, swing: number, meant: number, flags: number) {
  const x = Transform.x[g.player]!, z = Transform.z[g.player]!, yaw = Math.atan2(P.dirX, P.dirZ), one = wearing(g.ps, Find.oneBee), extra = (hasEffect(g.ps, EffectBit.moreBees) ? 1 : 0) + (has(g, Kind.strongYear) ? KINDNESS.strongYear.bees : 0), n = one > 0 ? 1 : TELL.bees[swing]! + extra;
  let near = 0;
  if (meant >= 0 && n > 1) { near = collectCircle(g, Side.Mourner, Transform.x[meant]!, Transform.z[meant]!, TELL.beside); nearestFirst(near, Transform.x[meant]!, Transform.z[meant]!, n); }
  const ahead = g.nav.sight(x, z, x + P.dirX * 0.6, z + P.dirZ * 0.6) ? 0.6 : 0;
  for (let i = 0; i < n; i++) {
    // hits[0] is the one that is meant: nobody is nearer to him than he is.
    const t = i === 0 || near < 2 ? meant : hits[i % near]!, side = n === 1 ? (swing === 0 ? 0.12 : -0.12) : (i - (n - 1) / 2) * TELL.fan;
    send(g, SkillId.Tell, x + P.dirX * ahead, z + P.dirZ * ahead, yaw + side, BEE.speed, TELL.reach + 0.8, t, TELL.damage[swing]! * (one > 0 ? FIND.oneBee.harder * one : 1) * mul[Bar.Main]!, flags | (swing === 2 ? Bee.Third : 0) | /* Whatever would send more of them sends the one farther. */ (one > 0 ? (FIND.oneBee.hops + extra) * Bee.On : 0));
  }
  // Brother Thrupp's Hive Key: the third is heard in every hive.
  const k = wearing(g.ps, Find.callHome);
  if (k <= 0 || swing !== 2 || meant < 0 || flags & Bee.Free) return;
  for (let i = 0; i < HIVES; i++) {
    if (hives.ref[i] === 0 || !sees(g, hives.x[i]!, hives.z[i]!, meant)) continue;
    const hx = hives.x[i]!, hz = hives.z[i]!, a = Math.atan2(Transform.x[meant]! - hx, Transform.z[meant]! - hz);
    for (let s = -1; s <= 1; s += 2) send(g, SkillId.Sting, hx, hz, a + s * 0.6, SKEP.speed, QUEEN.hives + 2, meant, SKEP.damage * FIND.callHome.times * k * mul[Bar.Q]! * fireMul(g), Bee.Free);
    const said = g.events.emit(Ev.Find, meant, -1, Find.callHome, hx, 0, hz); g.events.dx[said] = Transform.x[meant]! - hx; g.events.dz[said] = Transform.z[meant]! - hz;
  }
}

function land(g: Game, act: number) {
  const e = g.player, { ps, events, world: w } = g, x = Transform.x[e]!, z = Transform.z[e]!;
  let ex = x, ez = z, size = 0;
  // Whatever she does to somebody with her own hand shows where she is.
  if (act === SkillId.Honey ? !way[Bar.W] : act === SkillId.Crape || act === SkillId.Queen) show(g);
  if (act !== SkillId.Tell && way[teller.bar.indexOf(act)]) {
    switch (act) { case SkillId.Smoke: drawRound(g); return; case SkillId.Skep: takeUp(g); return; case SkillId.Honey: smearOn(g); return; case SkillId.Queen: askHer(g); return; default: place(g, TIED.reach); tieBetween(g, M.x, M.z); return; }
  }
  switch (act) {
    case SkillId.Tell: {
      let t = w.deref(P.target);
      if (!foe(g, t) || reachTo(g, t) > TELL.reach) t = pointed(g, 1);
      if (t >= 0 && (reachTo(g, t) > TELL.reach || !sees(g, x, z, t))) t = -1;
      knock(g, P.swing, t, 0);
      if (P.twice) { M.againAt = g.time + EFFECT.lateGuest.after; M.againSwing = P.swing; M.againFor = w.ref(t); }
      size = TELL.reach;
      break;
    }
    case SkillId.Smoke:
      spend(g, ps.cost[SkillId.Smoke]!);
      place(g, SMOKE.reach); ex = M.x; ez = M.z; size = smokeRadius(g);
      // Said Twice: a second cloud beside the first, not in it.
      if (P.free > 0) { const o = size * 1.6, sx = ex + P.dirZ * o, sz = ez - P.dirX * o; if (g.nav.free(sx, sz, 0.3) && g.nav.sight(x, z, sx, sz)) { ex = sx; ez = sz; } }
      addSmoke(g, ex, ez);
      break;
    case SkillId.Skep:
      spend(g, ps.cost[SkillId.Skep]!); cool(g, SkillId.Skep);
      { const ahead = P.free > 0 ? -SKEP.ahead : SKEP.ahead; ex = x + P.dirX * ahead; ez = z + P.dirZ * ahead; }
      size = SKEP.reach;
      if (!g.nav.free(ex, ez, 0.35) || !g.nav.sight(x, z, ex, ez)) { ex = x; ez = z; }
      setHive(g, ex, ez, false);
      break;
    case SkillId.Honey: {
      spend(g, ps.cost[SkillId.Honey]!); cool(g, SkillId.Honey);
      place(g, HONEY.reach);
      const dx = M.x - x, dz = M.z - z, t = clamp(Math.sqrt(dx * dx + dz * dz) / HONEY.speed, HONEY.shortest, HONEY.longest);
      fireProjectile(g, SkillId.Honey, Side.Mourner, e, x, HONEY.height, z, dx / t, (0.5 * HONEY.gravity * t * t - HONEY.height) / t, dz / t, 0.25, 3, HONEY.damage * mul[Bar.W]! * Fighter.power[e]!, 0);
      return; // It speaks for itself where it breaks.
    }
    case SkillId.Crape: {
      spend(g, ps.cost[SkillId.Crape]!); cool(g, SkillId.Crape);
      let t = pointed(g, 2);
      if (t >= 0 && (reachTo(g, t) > CRAPE.reach || !sees(g, x, z, t))) t = -1;
      place(g, CRAPE.reach);
      if (t < 0) t = choose(g, M.x, M.z, CRAPE.hop * 0.6, -1);
      tie(g, t, x, z);
      // The Whole Row: the two nearest to the one she means have theirs too.
      if (t >= 0 && has(g, Kind.wholeRow)) {
        const n = collectCircle(g, Side.Mourner, Transform.x[t]!, Transform.z[t]!, CRAPE.hop), most = KINDNESS.wholeRow.many;
        nearestFirst(n, Transform.x[t]!, Transform.z[t]!, most);
        for (let i = 0, k = 1; i < n && k < most; i++) if (hits[i] !== t) { tie(g, hits[i]!, x, z); k++; }
      }
      if (t >= 0) { ex = Transform.x[t]!; ez = Transform.z[t]!; } else { ex = M.x; ez = M.z; }
      size = 1;
      break;
    }
    default: {
      const flame = burnAll(g, QUEEN.least), longer = has(g, Kind.longLiveHer) ? KINDNESS.longLiveHer.longer : 1;
      cool(g, SkillId.Queen);
      P.gutterUntil = g.time + QUEEN.gutter;
      Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + 0.4);
      place(g, QUEEN.reach);
      queen.life = QUEEN.life * longer;
      const k = Math.round(queen.life / QUEEN.every);
      queen.on = true; queen.x = ex = M.x; queen.z = ez = M.z; queen.from = g.time; queen.next = g.time; queen.n = 0;
      queen.each = longer * flame * QUEEN.damagePerFlame * fireMul(g) * Fighter.power[e]! / (k * (k + 1) / 2 + k * 0.2);
      size = QUEEN.radius;
      hitStop(g, HITSTOP.light); shake(g, 0.35, 0.35);
    }
  }
  const i = events.emit(Ev.Impact, e, act === SkillId.Tell ? P.swing : -1, act, ex, 0, ez, size);
  events.dx[i] = P.dirX; events.dz[i] = P.dirZ;
}

// ------------------------------------------------------------------------------------------- bees

/** Turns every bee after the one it is meant for, and stings whoever it has reached. */
function fly(g: Game) {
  for (let i = shots.count - 1; i >= 0; i--) {
    const e = shots.ids[i]!, skill = Projectile.skill[e]!;
    if (skill === SkillId.Honey || !hers(skill) || !g.world.isAlive(e)) continue;
    const x = Transform.x[e]!, z = Transform.z[e]!;
    let t = g.world.deref(after[e]!);
    if (!foe(g, t)) {
      // Meant for nobody, or he is finished: somebody else near.
      t = choose(g, x, z, BEE.look, -1); after[e] = g.world.ref(t);
      if (t < 0) continue;
    }
    const dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz), vx = Projectile.vx[e]!, vz = Projectile.vz[e]!, v = Math.sqrt(vx * vx + vz * vz) || 1;
    if (d - Motion.radius[t]! <= BEE.touch) { arrive(g, e, t, vx / v, vz / v); continue; }
    const yaw = Math.atan2(vx, vz), most = (BEE.turn + BEE.turnMore * (g.time - bornAt[e]!) + (d < 2 ? 25 : 0)) * STEP, a = yaw + clamp(angleDelta(yaw, Math.atan2(dx, dz)), -most, most);
    Projectile.vx[e] = Math.sin(a) * v; Projectile.vz[e] = Math.cos(a) * v; Transform.rot[e] = a;
    // Whoever walks away from it is not safe from it.
    if (Projectile.life[e]! < 0.12 && d < 3.5) Projectile.life[e] = 0.12;
  }
}

function arrive(g: Game, e: number, t: number, ux: number, uz: number) {
  const skill = Projectile.skill[e]!, flags = Projectile.flags[e]!, swing = flags & Bee.Third ? 2 : 0, amount = Projectile.data[e]! * keener(g, t), hive = skill === SkillId.Sting;
  const dealt = hive ? damage(g, t, g.player, amount * luck(g), 0, ux, uz, 0) : strike(g, g.player, t, amount, 0, ux, uz, TELL.push[swing]!);
  if (dealt > 0) {
    if (flags & Bee.Unseen) foundOut(g, t);
    sting(g, t);
    if (skill === SkillId.Tell && !(flags & Bee.Free)) {
      // A small thing, but it lands: the third knock's three one after another, so that they are felt as one long blow.
      hitStop(g, HITSTOP.least + (swing === 2 ? 0.008 : 0)); if (swing === 2) shake(g, 0.1, 0.1);
      gainFlame(g, TELL.flame[swing]! * (Projectile.lastHit[e] ? FIND.oneBee.flame : 1));
      if (swing === 2) warmHands(g, 1);
    }
  }
  if (flags >= Bee.On) goesOn(g, e, t, flags);
  g.events.emit(Ev.ProjectileEnd, e, g.player, skill, Transform.x[e], BEE.height, Transform.z[e]);
  g.world.kill(e);
}

/** Which bee has been to whom last, so that it goes round instead of back and forth. The number of a bee is in Projectile.lastHit. */
const beenBy = new Int32Array(MAX_ENTITIES);
let beeNo = 0;
/** It knows everybody: on to the next near by, or once more to the same when there is nobody else. */
function goesOn(g: Game, e: number, t: number, flags: number) {
  const O = FIND.oneBee, x = Transform.x[t]!, z = Transform.z[t]!, no = Projectile.lastHit[e]! || (++beeNo & 0x7fffffff), n = fighters.near(x, z, O.reach + 1.6);
  beenBy[t] = no;
  let next = -1, least: number = O.reach;
  for (let i = 0; i < n; i++) {
    const o = fighters.found[i]!;
    if (o === t || beenBy[o] === no || !foe(g, o)) continue;
    const d = Math.sqrt((Transform.x[o]! - x) ** 2 + (Transform.z[o]! - z) ** 2) - Motion.radius[o]!;
    if (d < least && sees(g, x, z, o)) { least = d; next = o; }
  }
  const to = next >= 0 ? next : foe(g, t) ? t : -1;
  if (to < 0) return;
  // Round the same one it goes only once.
  const left = to === t ? (flags & 7) : flags - Bee.On, a = to === t ? g.time * 5 : Math.atan2(Transform.x[to]! - x, Transform.z[to]! - z) + (g.tick & 1 ? 0.5 : -0.5);
  send(g, SkillId.Tell, x + Math.sin(a) * 0.6, z + Math.cos(a) * 0.6, a, BEE.speed, O.reach + 4, to, Projectile.data[e]! / Fighter.power[g.player]! * O.keeps, left & ~Bee.Unseen, no);
  const i = g.events.emit(Ev.Find, to, -1, Find.oneBee, x, 0, z, 0); g.events.dx[i] = Transform.x[to]! - x; g.events.dz[i] = Transform.z[to]! - z;
}

export function sting(g: Game, t: number) {
  if (stungUntil[t]! <= g.time) nextSting[t] = g.time + BEE.stingEvery;
  stungUntil[t] = g.time + BEE.stingFor + 0.01;
}
function stings(g: Game) {
  const amount = BEE.sting * BEE.stingEvery * Fighter.power[g.player]!;
  for (let i = bodies.count - 1; i >= 0; i--) {
    const e = bodies.ids[i]!;
    if (stungUntil[e]! < g.time || g.time < nextSting[e]! || !foe(g, e)) continue;
    nextSting[e] = nextSting[e]! + BEE.stingEvery;
    damage(g, e, g.player, amount * keener(g, e), HitFlag.Burn, 0, 0, 0);
  }
}

/** Several at once, out of one place, each for somebody near. */
export function swarmOut(g: Game, skill: number, x: number, z: number, many: number, worth: number) {
  const n = collectCircle(g, Side.Mourner, x, z, DRIFT.look), from = g.time * 5;
  nearestFirst(n, x, z, many);
  for (let i = 0; i < many; i++) send(g, skill, x, z, from + i * (6.2832 / many), BEE.speed * 0.7, DRIFT.look + 3, n > 0 ? hits[i % n]! : -1, worth, Bee.Free);
}

/** Those a step in a cloud goes through are stung, once each. */
function passThrough(g: Game) {
  const x = Transform.x[g.player]!, z = Transform.z[g.player]!, n = collectCircle(g, Side.Mourner, x, z, DRIFT.wide);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!;
    if (drifted[t] === M.drift) continue;
    drifted[t] = M.drift; show(g);
    if (strike(g, g.player, t, DRIFT.damage * Fighter.power[g.player]! * keener(g, t), 0, P.dirX, P.dirZ, 1) > 0) sting(g, t);
  }
}

// ------------------------------------------------------------------------------ smoke, honey, hives

/** Wet Leaves. */
const smokeRadius = (g: Game) => SMOKE.radius * (has(g, Kind.wetLeaves) ? KINDNESS.wetLeaves.wide : 1);
function addSmoke(g: Game, x: number, z: number) {
  addZone(g, SkillId.Smoke, Side.Mourner, g.player, x, z, smokeRadius(g), SMOKE.life * (has(g, Kind.wetLeaves) ? KINDNESS.wetLeaves.longer : 1), 0, 0, 0, 0);
  // Whoever stands there smells of it at once: the next bee may be on its way already.
  smell(g, x, z, smokeRadius(g));
}
export function smell(g: Game, x: number, z: number, r: number) {
  const n = collectCircle(g, Side.Mourner, x, z, r);
  for (let i = 0; i < n; i++) smokedUntil[hits[i]!] = g.time + SMOKE.marks;
}

/** Ten times a second: who stands in the smoke, who wades in the honey, and whether she does. */
function onTheFloor(g: Game) {
  if (g.tick % 6 !== 0) return;
  const e = g.player, comb = has(g, Kind.comb), C = KINDNESS.comb, worth = C.dps * C.every * mul[Bar.W]! * Fighter.power[e]! * fireMul(g) * luck(g);
  let mended = !hasEffect(g.ps, EffectBit.winterHoney);
  for (let i = zones.count - 1; i >= 0; i--) {
    const q = zones.ids[i]!, skill = Zone.skill[q]!, x = Transform.x[q]!, z = Transform.z[q]!;
    if (skill === SkillId.Smoke) smell(g, x, z, Zone.radius[q]!);
    else if (skill === SkillId.Honey) {
      // Brother Edric's Sticky Hood: whoever wades in it is smoked as well, and so stuck.
      if (wearing(g.ps, Find.smokedHoney) > 0) { smell(g, x, z, HONEY.radius); if (g.tick % 48 === 0) g.events.emit(Ev.Find, -1, -1, Find.smokedHoney, x, 0, z, HONEY.radius); }
      const n = collectCircle(g, Side.Mourner, x, z, HONEY.radius);
      for (let k = 0; k < n; k++) { const t = hits[k]!; slow(g, t, isBoss(Model.id[t]!) ? HONEY.boss : smokedUntil[t]! > g.time || Status.burnUntil[t]! > g.time ? HONEY.stuck : HONEY.slow, 0.2); }
      // Comb and All: every half second it stings whoever wades in it, once, however many puddles.
      if (comb && g.time >= combAt) for (let k = 0; k < n; k++) { const t = hits[k]!; if (combed[t] === g.tick) continue; combed[t] = g.tick; damage(g, t, e, worth * keener(g, t), HitFlag.Burn, 0, 0, 0); }
      if (mended) continue;
      const dx = Transform.x[e]! - x, dz = Transform.z[e]! - z;
      if (dx * dx + dz * dz < HONEY.radius * HONEY.radius) { mended = true; Health.hp[e] = Math.min(Health.max[e]!, Health.hp[e]! + Health.max[e]! * HONEY.mends * 0.1); }
    }
  }
  if (g.time >= combAt) combAt = g.time + C.every;
}
const combed = new Int32Array(MAX_ENTITIES);
let combAt = 0;

/** Sets a hive down. When there are as many as there may be, the oldest one goes. */
export function setHive(g: Game, x: number, z: number, small: boolean) {
  const third = has(g, Kind.threeSkeps), old = !small && wearing(g.ps, Find.oldHive) > 0;
  // Ivo Lamb's Garden Coat: there is only the one, and moved house it forgets half of them.
  if (old) { for (let i = 0; i < HIVES; i++) if (isHers(i) && hives.ref[i] !== 0) shutHive(g, i); fed.n = Math.floor(fed.n / 2); }
  let at = small ? SKEP.most : 0;
  for (let i = 0; i < HIVES; i++) { if (isHers(i) === small || (i === THIRD && !third)) continue; if (hives.ref[i] === 0) { at = i; break; } if (hives.until[i]! < hives.until[at]!) at = i; }
  if (hives.ref[at] !== 0) shutHive(g, at);
  const { world: w } = g, e = w.spawn();
  if (e < 0) return;
  w.add(e, Transform); w.add(e, Model); w.add(e, Anim);
  Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z; Transform.rot[e] = Transform.prot[e] = Math.atan2(P.dirX, P.dirZ);
  Transform.y[e] = Transform.py[e] = Transform.y[g.player]!;
  Model.id[e] = ModelId.Skep; Model.scale[e] = 0.05; Model.seed[e] = g.rng.next();
  Anim.rate[e] = 1; Anim.loop[e] = 1; Anim.blend[e] = 1;
  play(e, Clip.idle, 1, 0, true);
  hives.ref[at] = w.ref(e); hives.x[at] = x; hives.z[at] = z; hives.from[at] = g.time; hives.until[at] = g.time + (old ? 1e6 : small ? SKEP.smallLife : SKEP.life + lasts(g)); hives.next[at] = g.time + SKEP.first;
}
/** How many have gone out near the hive that stays. */
export const fed = { n: 0 };
/** How hard that makes it. */
const fedBy = (g: Game, i: number) => (isHers(i) ? 1 + FIND.oldHive.each * wearing(g.ps, Find.oldHive) * fed.n : 1);
function shutHive(g: Game, i: number) {
  const e = g.world.deref(hives.ref[i]!);
  hives.ref[i] = 0;
  if (e < 0) return;
  g.world.kill(e);
  g.events.emit(Ev.Impact, g.player, -1, SkillId.Sting, hives.x[i], Transform.y[e], hives.z[i], isHers(i) ? 1 : SKEP.smallSize);
}
function stepHive(g: Game, i: number) {
  const e = g.world.deref(hives.ref[i]!), left = hives.until[i]! - g.time;
  if (e < 0 || left <= 0) {
    // Turned Out.
    if (e >= 0 && isHers(i) && knack(g, Knack.other)) swarmOut(g, SkillId.Sting, hives.x[i]!, hives.z[i]!, KNACK.turnedOut.bees, SKEP.damage * mul[Bar.Q]! * fireMul(g));
    shutHive(g, i); return;
  }
  const stays = isHers(i) && wearing(g.ps, Find.oldHive) > 0;
  // Left behind, or the coat is off: it goes home.
  if (left > 1000 && (!stays || (Transform.x[g.player]! - hives.x[i]!) ** 2 + (Transform.z[g.player]! - hives.z[i]!) ** 2 > FIND.oldHive.leaves ** 2)) { hives.until[i] = g.time + 0.6; fed.n = 0; return; }
  // It is set down with a little bounce and sinks into itself at the end.
  const up = Math.min(1, (g.time - hives.from[i]!) / 0.26), size = isHers(i) ? 1 + (stays ? FIND.oldHive.grows * fed.n : 0) : SKEP.smallSize;
  Model.scale[e] = size * (up < 1 ? up * (1 + 0.6 * Math.sin(up * 3.1416)) : Math.min(1, 0.3 + left * 3.5));
  if (g.time < hives.next[i]! || left < 0.25) return;
  const x = hives.x[i]!, z = hives.z[i]!, qx = queen.x - x, qz = queen.z - z;
  let t = -1;
  if (queen.on && qx * qx + qz * qz < QUEEN.hives * QUEEN.hives) t = choose(g, queen.x, queen.z, QUEEN.radius, -1);
  const her = courtTarget(g);
  if (her >= 0 && (Transform.x[her]! - x) ** 2 + (Transform.z[her]! - z) ** 2 < QUEEN.hives * QUEEN.hives) t = her;
  if (t < 0 || !sees(g, x, z, t)) t = choose(g, x, z, SKEP.reach, -1);
  if (t < 0) { hives.next[i] = g.time + 0.1; return; }
  hives.next[i] = Math.max(hives.next[i]! + SKEP.every, g.time + SKEP.every * 0.5);
  send(g, SkillId.Sting, x, z, Math.atan2(Transform.x[t]! - x, Transform.z[t]! - z) + (g.tick & 1 ? 0.7 : -0.7), SKEP.speed, QUEEN.hives + 2, t, SKEP.damage * fedBy(g, i) * mul[Bar.Q]! * fireMul(g), Bee.Free);
}

// ------------------------------------------------------------------------------- ribbon and queen

/** Ties a ribbon on `t`, or lets the swarm look about where it was meant when there is nobody. The bees come from her. */
function tie(g: Game, t: number, x: number, z: number) {
  let at = 0;
  for (let i = 0; i < CRAPE.most; i++) { if (!ribbons.on[i]) { at = i; break; } if (ribbons.until[i]! < ribbons.until[at]!) at = i; }
  ribbons.on[at] = 1; ribbons.ref[at] = g.world.ref(t); ribbons.x[at] = t >= 0 ? x : M.x; ribbons.z[at] = t >= 0 ? z : M.z;
  ribbons.until[at] = g.time + CRAPE.life; ribbons.next[at] = g.time; ribbons.moves[at] = CRAPE.moves; ribbons.there[at] = 0;
}
/** He is finished: on to the nearest, with a little more time. */
function moveOn(g: Game, i: number) {
  if (hasEffect(g.ps, EffectBit.newHive)) setHive(g, ribbons.x[i]!, ribbons.z[i]!, true);
  ribbons.ref[i] = 0; ribbons.there[i] = 0;
  if (ribbons.moves[i] === 0) { ribbons.on[i] = 0; return; }
  ribbons.moves[i] = ribbons.moves[i]! - 1; ribbons.until[i] = ribbons.until[i]! + CRAPE.more;
}
function stepRibbon(g: Game, i: number) {
  if (g.time >= ribbons.until[i]!) { ribbons.on[i] = 0; return; }
  const x = ribbons.x[i]!, z = ribbons.z[i]!;
  let t = g.world.deref(ribbons.ref[i]!);
  if (!foe(g, t)) {
    t = choose(g, x, z, CRAPE.hop, -1); ribbons.ref[i] = g.world.ref(t); ribbons.there[i] = 0;
    if (t < 0) return;
    g.events.emit(Ev.Impact, g.player, 1, SkillId.Crape, Transform.x[t], 0, Transform.z[t], 1);
  }
  const tx = Transform.x[t]!, tz = Transform.z[t]!, dx = tx - x, dz = tz - z, d = Math.sqrt(dx * dx + dz * dz), far = CRAPE.speed * STEP;
  if (!ribbons.there[i] && d > far + 0.2) { ribbons.x[i] = x + dx / d * far; ribbons.z[i] = z + dz / d * far; return; }
  ribbons.there[i] = 1; ribbons.x[i] = tx; ribbons.z[i] = tz;
  if (g.time < ribbons.next[i]!) return;
  ribbons.next[i] = g.time + CRAPE.every;
  const amount = CRAPE.dps * CRAPE.every * Fighter.power[g.player]! * fireMul(g) * luck(g), n = collectCircle(g, Side.Mourner, tx, tz, Motion.radius[t]! + CRAPE.near);
  for (let k = 0; k < n; k++) { const o = hits[k]!; damage(g, o, g.player, amount * keener(g, o) * (o === t ? 1 : CRAPE.share), HitFlag.Burn, 0, 0, 0); }
}

function stepQueen(g: Game) {
  if (g.time < queen.next) return;
  queen.next += QUEEN.every; queen.n++;
  const last = queen.n >= Math.round(queen.life / QUEEN.every), amount = queen.each * (queen.n + 0.2) * luck(g), n = collectCircle(g, Side.Mourner, queen.x, queen.z, QUEEN.radius);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, dx = Transform.x[t]! - queen.x, dz = Transform.z[t]! - queen.z, d = Math.sqrt(dx * dx + dz * dz);
    if (!isBoss(Model.id[t]!) && d - Motion.radius[t]! > QUEEN.stop) { const k = QUEEN.pull / Math.max(0.8, Motion.mass[t]!) / d; Motion.kx[t] = Motion.kx[t]! - dx * k; Motion.kz[t] = Motion.kz[t]! - dz * k; }
    if (!isBoss(Model.id[t]!)) slow(g, t, QUEEN.slow, QUEEN.every + 0.1);
    damage(g, t, g.player, amount * keener(g, t), last ? HitFlag.Heavy : HitFlag.Burn, 0, 0, 0);
  }
  if (!last) return;
  queen.on = false;
  g.events.emit(Ev.Impact, g.player, 1, SkillId.Queen, queen.x, 0, queen.z, QUEEN.radius);
  if (n > 0) hitStop(g, HITSTOP.heavy);
  shake(g, 0.4, 0.3);
}
