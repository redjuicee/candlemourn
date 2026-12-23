/** The Mourner: a hired one, with a snuffer and a lantern. Reap feeds the Flame, the others burn it, Dawnfall burns all of it. */
import { Ev, HitFlag } from '../../../core/events.ts';
import { clamp } from '../../../core/math.ts';
import { play, playFor } from '../../anim.ts';
import { Corpse, Fighter, Health, Model, Motion, Transform, Zone } from '../../components.ts';
import { damage } from '../../damage.ts';
import { FIND, Find, worth } from '../../data/finds.ts';
import { EFFECT, EffectBit, hasEffect } from '../../data/items.ts';
import { KINDNESS, Kind } from '../../data/nights.ts';
import { KNACK, Knack, knack, lasts } from '../../data/trade.ts';
import { CENSER, CHRISM, DAWNFALL, HITSTOP, LANCE, LANTERN, MOURNER_BAR, PLAYER, REAP, SNUFF, VIGIL, WICKSTEP, isBoss } from '../../data/skills.ts';
import type { Game } from '../../game.ts';
import { Bar, ClassId, Clip, ModelId, Side, SkillId } from '../../ids.ts';
import { fighters } from '../../spatial.ts';
import { addWave, addZone, collectArc, collectCircle, hitStop, hits, shake, strike } from '../../systems/combat.ts';
import { mul } from '../boons.ts';
import type { Kit } from '../kit.ts';
import { throwOut } from '../turned.ts';
import { aimAt, burnAll, cool, isFoe as foe, lateGuest, launch, nearestFirst, nearestFoe, pointed, reachTo, spend, warmHands } from '../skills.ts';
import { P, fireMul, gainFlame } from '../state.ts';
import { way } from '../way.ts';
import { BLIND, MORNINGS, PLACE, ROUND, STAKE } from '../../data/ways_mourner.ts';
import { chainNow, keepPlace, letOut, pinchOut, resetWays, smallMornings, stepWays, swaps, throwWick } from './mourner_ways.ts';

const REAPS = [Clip.reap1, Clip.reap2, Clip.reap3] as const;
const has = (g: Game, k: number) => g.run.gifts[k]! > 0;
/** Both Sides of the Blade: all the way round her, and whole into twice as many. */
const reapArc = (g: Game, s: number) => (has(g, Kind.bothSides) ? Math.PI : REAP.arc[s]!), reapFull = (g: Game, s: number) => REAP.full[s]! * (has(g, Kind.bothSides) ? KINDNESS.bothSides.full : 1);
/** Walter Plum's Ham Hook. */
const reapRange = (g: Game, s: number) => REAP.range[s]! * (1 + FIND.longReach.further * worth(g.ps, Find.longReach));
/** A Longer Chain. */
const chain = (g: Game) => CENSER.radius * (has(g, Kind.longerChain) ? KINDNESS.longerChain.wide : 1);

export const mourner: Kit = {
  cls: ClassId.Mourner, model: ModelId.Mourner, bar: MOURNER_BAR,
  hp: PLAYER.hp, hpPerLevel: PLAYER.hpPerLevel, speed: PLAYER.speed, step: WICKSTEP, start: REAP.start, memory: REAP.memory, chain: 3,
  numbers: [
    { cost: 0, cooldown: 0 }, { cost: LANCE.cost, cooldown: LANCE.total }, { cost: CENSER.cost, cooldown: CENSER.cooldown }, { cost: SNUFF.cost, cooldown: SNUFF.cooldown },
    { cost: VIGIL.cost, cooldown: VIGIL.cooldown }, { cost: DAWNFALL.least, cooldown: DAWNFALL.cooldown }, { cost: 0, cooldown: WICKSTEP.recharge }, { cost: 0, cooldown: CHRISM.cooldown },
  ],
  ways: [null, { cost: STAKE.cost, cooldown: STAKE.total }, { cost: ROUND.cost, cooldown: ROUND.cooldown }, { cost: BLIND.cost, cooldown: BLIND.cooldown }, { cost: PLACE.cost, cooldown: PLACE.cooldown }, { cost: DAWNFALL.least, cooldown: DAWNFALL.cooldown }],
  contact(skill) {
    if (skill === SkillId.Censer && way[Bar.Q]) return ROUND.contact;
    if (skill === SkillId.Vigil && way[Bar.E]) return M.swap ? PLACE.swapContact : PLACE.contact;
    switch (skill) { case SkillId.Reap: return REAP.contact[P.swing]!; case SkillId.Lance: return LANCE.contact; case SkillId.Snuff: return SNUFF.contact; case SkillId.Vigil: return VIGIL.contact; case SkillId.Censer: return CENSER.first; default: return DAWNFALL.contact; }
  },
  total(skill) {
    if (skill === SkillId.Censer) return ROUND.total;
    if (skill === SkillId.Vigil && way[Bar.E]) return M.swap ? PLACE.swapTotal : PLACE.total;
    switch (skill) { case SkillId.Reap: return REAP.total[P.swing]!; case SkillId.Lance: return LANCE.total; case SkillId.Snuff: return SNUFF.total; case SkillId.Vigil: return VIGIL.total; default: return DAWNFALL.total; }
  },
  begin(g, skill) {
    const e = g.player;
    P.twice = lateGuest(g);
    if (way[Bar.Q] && skill === SkillId.Censer) { playFor(e, ModelId.Mourner, Clip.reap1, ROUND.total, 0.06); return chainNow(g); }
    if (way[Bar.E] && skill === SkillId.Vigil) { M.swap = swaps(g); playFor(e, ModelId.Mourner, M.swap ? Clip.dash : Clip.vigil, M.swap ? PLACE.swapTotal : PLACE.total, 0.04); return PLACE.radius; }
    if (way[Bar.R] && skill === SkillId.Dawnfall) { playFor(e, ModelId.Mourner, Clip.dawnfall, DAWNFALL.total, 0.06); return MORNINGS.reach; }
    switch (skill) {
      case SkillId.Reap: playFor(e, ModelId.Mourner, REAPS[P.swing]!, REAP.total[P.swing]!, 0.05); return reapRange(g, P.swing);
      case SkillId.Censer: M.nextTick = CENSER.first; spend(g, CENSER.cost); play(e, Clip.censer, 1, 0.08, true, true); return chain(g);
      case SkillId.Lance: playFor(e, ModelId.Mourner, Clip.lance, LANCE.total, 0.06); return LANCE.speed * LANCE.life;
      case SkillId.Snuff: playFor(e, ModelId.Mourner, Clip.snuff, SNUFF.total, 0.06); return SNUFF.radius;
      case SkillId.Vigil: playFor(e, ModelId.Mourner, Clip.vigil, VIGIL.total, 0.06); return VIGIL.radius;
      default: playFor(e, ModelId.Mourner, Clip.dawnfall, DAWNFALL.total, 0.06); return DAWNFALL.radius;
    }
  },
  stepped(g, x, z) {
    const line = addZone(g, SkillId.Wickstep, Side.Mourner, g.player, x, z, WICKSTEP.fireWidth, WICKSTEP.fireLife * (hasEffect(g.ps, EffectBit.danceFire) ? EFFECT.danceFire.life : 1), WICKSTEP.fireDps * Fighter.power[g.player]! * fireMul(g), P.dirX, P.dirZ, 0.01);
    M.fire = g.world.ref(line); M.fireX = x; M.fireZ = z;
  },
  into(g, skill) { return skill === SkillId.Reap ? REAP.step[P.swing]! : skill === SkillId.Snuff ? lungeSpeed(g) : 0; },
  /** Snuff steps in to whoever the pointer is near, so that a slightly early press still lands. */
  aim(g, skill) {
    if (skill !== SkillId.Snuff) return false;
    const t = pointed(g, 1.2);
    M.lungeTo = g.world.ref(t >= 0 && reachTo(g, t) < (way[Bar.W] ? BLIND.lunge : SNUFF.lunge) ? t : -1);
    aimAt(g, t >= 0 ? Transform.x[t]! : g.input.aimX, t >= 0 ? Transform.z[t]! : g.input.aimZ);
    return true;
  },
  follows: (skill) => skill === SkillId.Lance,
  runs: (skill) => skill === SkillId.Censer && way[Bar.Q] === 0,
  shortest: () => CENSER.shortest,
  /** The lantern comes in: let go, too long, or nothing left to burn. She walks while she swings; the clip does the turning. */
  run(g, _skill, held, dt) {
    if ((P.t >= CENSER.shortest && !held) || P.t >= CENSER.longest || (g.ps.flame <= 0 && !g.ps.godMode)) return false;
    P.t += dt;
    stepCenser(g, dt);
    return true;
  },
  walks: (skill) => (skill === SkillId.Censer ? (way[Bar.Q] ? 0.8 : CENSER.move) : 0),
  ended(g, skill) { if (skill === SkillId.Censer && way[Bar.Q] === 0) cool(g, SkillId.Censer); },
  /** The Censer comes round twice more by itself; a second candle stands behind her. */
  again(g, skill) { if (skill === SkillId.Censer && way[Bar.Q] === 0) { M.turns = 2; M.turnAt = g.time; M.turnShare = P.free; } else land(g, skill); },
  before(g, dt) { trailFire(g); stepWays(g, dt); if (worth(g.ps, Find.carried) > 0) carry(g, dt); stepSecondBlow(g); if (M.turns > 0 && g.time >= M.turnAt) { M.turns--; M.turnAt = g.time + CENSER.every; swing(g, M.turnShare); } },
  after(g) { stepSnuffChain(g); },
  /** Mind the Rug: whoever the Lance finishes leaves a fire. Never collect in here. */
  shotHit(g, _shot, t) {
    if (!knack(g, Knack.way) || !g.world.has(t, Corpse)) return;
    const C = KNACK.cinders, x = Transform.x[t]!, z = Transform.z[t]!;
    addZone(g, SkillId.Wickstep, Side.Mourner, g.player, x - P.dirX * 0.3, z - P.dirZ * 0.3, C.radius, C.life, C.dps * Fighter.power[g.player]! * fireMul(g), P.dirX, P.dirZ, 0.6);
  },
  reset(g) { resetWays(g); Object.assign(M, clean); candles.fill(0); candleAt = 0; }, // alloc-ok: only on a new game and on getting up again
  land,
};

/** Her last few Vigils, for Snuff (Between Two Fingers). */
const candles = new Int32Array(8);
let candleAt = 0;
/** What only she has to remember. */
const M = {
  /** The line of fire of her last Wickstep, and where it began. */
  fire: 0, fireX: 0, fireZ: 0,
  nextTick: 0, lungeTo: 0,
  /** Turns the Censer still makes by itself (Said Twice), when, and for how much. */
  turns: 0, turnAt: 0, turnShare: 0,
  /** The blow being made lands twice (Late Guest); when the second one is due. */
  againAt: 0,
  /** The press of Keep My Place that is under way changes places. */
  swap: false,
  chainLeft: 0, chainAt: 0, chainX: 0, chainZ: 0,
};
const clean = { ...M };

/** Stretches the fire line behind her. Also runs one step after the dash, when the last move has been made. */
function trailFire(g: Game) {
  const line = g.world.deref(M.fire);
  if (line < 0) return;
  const dx = Transform.x[g.player]! - M.fireX, dz = Transform.z[g.player]! - M.fireZ;
  Zone.len[line] = clamp(dx * Zone.dx[line]! + dz * Zone.dz[line]!, 0.01, WICKSTEP.length);
  if (P.act !== SkillId.Wickstep) M.fire = 0;
}

function lungeSpeed(g: Game): number {
  const t = g.world.deref(M.lungeTo);
  if (t < 0) return 0;
  const dx = Transform.x[t]! - Transform.x[g.player]!, dz = Transform.z[t]! - Transform.z[g.player]!;
  const gap = Math.sqrt(dx * dx + dz * dz) - Motion.radius[t]! - PLAYER.radius;
  return gap > 0.5 ? clamp((gap - 0.4) / Math.max(0.06, SNUFF.contact - P.t), 0, 8) : 0;
}

/** The blow of the present action. */
function land(g: Game, act: number) {
  const e = g.player, { ps, events } = g, x = Transform.x[e]!, z = Transform.z[e]!, power = Fighter.power[e]!;
  let ex = x, ez = z, size = 0;
  switch (act) {
    case SkillId.Censer: letOut(g); return;
    case SkillId.Reap: {
      const s = P.swing;
      size = reapRange(g, s);
      const n = collectArc(g, Side.Mourner, x, z, Math.atan2(P.dirX, P.dirZ), size, reapArc(g, s)), full = reapFull(g, s);
      let struck = 0;
      nearestFirst(n, x, z, full);
      for (let i = 0; i < n; i++) {
        const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
        if (strike(g, e, t, REAP.damage[s]! * power * mul[Bar.Main]! * (i < full ? 1 : REAP.rest[s]!), s === 2 ? HitFlag.Heavy : 0, dx / d, dz / d, REAP.push[s]!) > 0) struck++;
      }
      if (struck > 0) {
        gainFlame(g, REAP.flame + (struck - 1) * REAP.flameRest);
        hitStop(g, s === 2 ? HITSTOP.heavy : HITSTOP.light);
        if (s === 2) shake(g, 0.12, 0.12);
        if (s === 2) warmHands(g, struck);
      }
      if (s === 2 && hasEffect(ps, EffectBit.reapWave)) {
        const W = EFFECT.reapWave;
        launch(g, SkillId.Reap, 0.4, 0.6, W.speed, W.radius, W.life, W.damage);
      }
      break;
    }
    case SkillId.Lance: {
      if (way[Bar.Second]) { throwWick(g); return; }
      spend(g, ps.cost[SkillId.Lance]!);
      // Nell Harbin's Throwing Glove: it goes out, and comes home.
      const home = P.free > 0 ? 0 : worth(ps, Find.comesHome), C = FIND.comesHome;
      const bolt = launch(g, SkillId.Lance, 0.7, LANCE.height, LANCE.speed, LANCE.radius, home > 0 ? LANCE.life * 0.55 : LANCE.life, LANCE.damage * (home > 0 ? C.harder * home : 1));
      if (home > 0) throwOut(g, bolt, Find.comesHome, C.speed, C.flame, C.waits);
      if (has(g, Kind.boxOfThree)) for (let k = -1; k <= 1; k += 2) launch(g, SkillId.Lance, 0.7, LANCE.height, LANCE.speed, LANCE.radius, LANCE.life, LANCE.damage * KINDNESS.boxOfThree.share, k * KINDNESS.boxOfThree.apart);
      if (P.twice) launch(g, SkillId.Lance, 0.3, LANCE.height, LANCE.speed * EFFECT.lateGuest.lance, LANCE.radius, LANCE.life / EFFECT.lateGuest.lance, LANCE.damage);
      return; // The bolt speaks for itself: it is a Projectile, and ends with ProjectileEnd.
    }
    case SkillId.Vigil: {
      if (way[Bar.E]) { const c = keepPlace(g); if (c !== 0) { candles[candleAt] = c; candleAt = (candleAt + 1) % candles.length; } return; }
      spend(g, ps.cost[SkillId.Vigil]!); cool(g, SkillId.Vigil);
      size = VIGIL.radius;
      const ahead = P.free > 0 ? -2 * VIGIL.ahead : VIGIL.ahead;
      ex = x + P.dirX * ahead; ez = z + P.dirZ * ahead;
      if (!g.nav.free(ex, ez, 0.2)) { ex = x; ez = z; }
      if (has(g, Kind.rowOfCandles)) {
        const R = KINDNESS.rowOfCandles, many = R.many + (hasEffect(ps, EffectBit.vigilTwin) ? 1 : 0);
        for (let k = 0; k < many; k++) { const o = (k - (many - 1) / 2) * R.apart; plant(g, ex, ez, P.dirZ * o, -P.dirX * o); }
      } else if (hasEffect(ps, EffectBit.vigilTwin)) {
        const o = EFFECT.vigilTwin.apart / 2;
        plant(g, ex, ez, P.dirZ * o, -P.dirX * o); plant(g, ex, ez, -P.dirZ * o, P.dirX * o);
      } else plant(g, ex, ez, 0, 0);
      break;
    }
    case SkillId.Snuff: {
      if (way[Bar.W]) {
        const t = g.world.deref(M.lungeTo);
        pinchOut(g, t >= 0 && reachTo(g, t) < SNUFF.ahead + SNUFF.radius ? t : nearestFoe(g, x + P.dirX * SNUFF.ahead, z + P.dirZ * SNUFF.ahead, SNUFF.radius));
        if (knack(g, Knack.other)) pinch(g, x + P.dirX * SNUFF.ahead, z + P.dirZ * SNUFF.ahead);
        return;
      }
      spend(g, ps.cost[SkillId.Snuff]!); cool(g, SkillId.Snuff);
      size = SNUFF.radius;
      ex = x + P.dirX * SNUFF.ahead; ez = z + P.dirZ * SNUFF.ahead;
      const n = collectCircle(g, Side.Mourner, ex, ez, SNUFF.radius);
      let struck = 0, finished = 0;
      nearestFirst(n, ex, ez, 1);
      for (let i = 0; i < n; i++) {
        const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
        const got = snuffOne(g, t, SNUFF.damage * power * mul[Bar.W]! * (i === 0 ? 1 : SNUFF.beside), dx / d, dz / d);
        if (got > 0) struck++;
        if (got === 2) { finished++; M.chainX = Transform.x[t]!; M.chainZ = Transform.z[t]!; }
      }
      if (struck > 0) { hitStop(g, HITSTOP.heavy); shake(g, 0.28, 0.2); }
      if (knack(g, Knack.other)) pinch(g, ex, ez);
      for (let i = 0; i < finished; i++) refund(g);
      if (finished > 0 && hasEffect(ps, EffectBit.snuffChain)) { M.chainLeft = EFFECT.snuffChain.most; M.chainAt = g.time + EFFECT.snuffChain.every; }
      break;
    }
    case SkillId.Dawnfall: {
      if (way[Bar.R]) { smallMornings(g); return; }
      const morning = has(g, Kind.morning), flame = burnAll(g, DAWNFALL.least, morning ? KINDNESS.morning.keeps : 0), amount = flame * DAWNFALL.damagePerFlame * fireMul(g) * power;
      cool(g, SkillId.Dawnfall);
      if (!morning) P.gutterUntil = g.time + LANTERN.gutter;
      Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + 0.4);
      addWave(g, SkillId.Dawnfall, e, x, z, DAWNFALL.radius, DAWNFALL.waveSpeed, amount, DAWNFALL.push, DAWNFALL.stun, HitFlag.Heavy);
      if (hasEffect(ps, EffectBit.dawnEcho)) addWave(g, SkillId.Dawnfall, e, x, z, EFFECT.dawnEcho.radius, DAWNFALL.waveSpeed, amount * EFFECT.dawnEcho.damage, DAWNFALL.push * 0.6, 0, HitFlag.Heavy, EFFECT.dawnEcho.after);
      hitStop(g, HITSTOP.heavy); shake(g, 0.6, 0.45);
      return; // The wave announces itself.
    }
  }
  const i = events.emit(Ev.Impact, e, act === SkillId.Reap ? P.swing : -1, act, ex, 0, ez, size);
  events.dx[i] = P.dirX; events.dz[i] = P.dirZ;
  if (P.twice && (act === SkillId.Reap || act === SkillId.Snuff)) { M.againAt = g.time + EFFECT.lateGuest.after; again.act = act; again.swing = P.swing; again.x = ex; again.z = ez; again.dx = P.dirX; again.dz = P.dirZ; }
}

/** The blow that is to land a second time: which, where from and which way. */
const again = { act: 0, swing: 0, x: 0, z: 0, dx: 0, dz: 0 };
/** The late guest knocks once more: the same blow in the same place. It costs nothing, gives nothing, and only hurts. */
function stepSecondBlow(g: Game) {
  if (M.againAt === 0 || g.time < M.againAt) return;
  M.againAt = 0;
  const e = g.player, reap = again.act === SkillId.Reap, s = again.swing, size = reap ? reapRange(g, s) : SNUFF.radius, power = Fighter.power[e]!;
  const n = reap ? collectArc(g, Side.Mourner, again.x, again.z, Math.atan2(again.dx, again.dz), size, reapArc(g, s)) : collectCircle(g, Side.Mourner, again.x, again.z, size);
  const full = reap ? reapFull(g, s) : 1, rest = reap ? REAP.rest[s]! : SNUFF.beside, amount = (reap ? REAP.damage[s]! * mul[Bar.Main]! : SNUFF.damage * mul[Bar.W]!) * power;
  nearestFirst(n, again.x, again.z, full);
  for (let i = 0; i < n; i++) strike(g, e, hits[i]!, amount * (i < full ? 1 : rest), HitFlag.Heavy, again.dx, again.dz, reap ? REAP.push[s]! : SNUFF.push);
  const i = g.events.emit(Ev.Impact, e, reap ? s : -1, again.act, again.x, 0, again.z, size);
  g.events.dx[i] = again.dx; g.events.dz[i] = again.dz;
}

function plant(g: Game, x: number, z: number, ox: number, oz: number) {
  const ok = g.nav.free(x + ox, z + oz, 0.2);
  candles[candleAt] = g.world.ref(addZone(g, SkillId.Vigil, Side.Mourner, g.player, ok ? x + ox : x, ok ? z + oz : z, VIGIL.radius, VIGIL.life + lasts(g), VIGIL.dps * (1 + FIND.carried.harder * worth(g.ps, Find.carried)) * Fighter.power[g.player]! * fireMul(g), 0, 0, 0));
  candleAt = (candleAt + 1) % candles.length;
}
/** Fern Attley's Reading Lamp: her Vigils come along, a step and a half away, each on its own side. */
function carry(g: Game, dt: number) {
  const C = FIND.carried;
  for (let i = 0; i < candles.length; i++) {
    const e = candles[i] === 0 ? -1 : g.world.deref(candles[i]!);
    if (e < 0) continue;
    const dx = Transform.x[g.player]! - Transform.x[e]!, dz = Transform.z[g.player]! - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz);
    if (d <= C.apart) continue;
    const go = Math.min(d - C.apart, C.speed * dt), x = Transform.x[e]! + dx / d * go, z = Transform.z[e]! + dz / d * go;
    if (g.nav.free(x, z, 0.2)) { Transform.x[e] = x; Transform.z[e] = z; if (g.tick % 20 === 0) g.events.emit(Ev.Find, e, -1, Find.carried, x, 0, z, VIGIL.radius); }
  }
}
/** Between Two Fingers: a Vigil that the snuffer comes down on goes out all at once. */
function pinch(g: Game, x: number, z: number) {
  const E = KNACK.pinched;
  for (let i = 0; i < candles.length; i++) {
    const e = candles[i] === 0 ? -1 : g.world.deref(candles[i]!);
    if (e < 0 || (Transform.x[e]! - x) ** 2 + (Transform.z[e]! - z) ** 2 > (SNUFF.radius + 0.4) ** 2) continue;
    candles[i] = 0;
    addWave(g, SkillId.Dawnfall, g.player, Transform.x[e]!, Transform.z[e]!, E.radius, DAWNFALL.waveSpeed, E.damage * mul[Bar.W]! * Fighter.power[g.player]! * fireMul(g), E.push, E.stun, HitFlag.Heavy);
    g.world.kill(e);
  }
}

/** Snuff's blow on one body: 0 nothing, 1 hurt, 2 finished. Whatever would be left with too little is finished in the same blow. */
function snuffOne(g: Game, t: number, amount: number, dx: number, dz: number): number {
  const keep = 1 - Health.armor[t]!, finish = has(g, Kind.gently) ? KINDNESS.gently.finish : SNUFF.finish;
  if (isBoss(Model.id[t]!) || Health.hp[t]! - amount * keep >= finish * Health.max[t]!) {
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
function stepSnuffChain(g: Game) {
  if (M.chainLeft <= 0 || g.time < M.chainAt) return;
  const E = EFFECT.snuffChain, n = fighters.near(M.chainX, M.chainZ, E.reach);
  let best = -1, bestD = Infinity;
  for (let i = 0; i < n; i++) {
    const t = fighters.found[i]!;
    if (!foe(g, t) || isBoss(Model.id[t]!) || Health.hp[t]! >= Health.max[t]! * E.weak) continue;
    const d = (Transform.x[t]! - M.chainX) ** 2 + (Transform.z[t]! - M.chainZ) ** 2;
    if (d < bestD) { bestD = d; best = t; }
  }
  if (best < 0) { M.chainLeft = 0; return; }
  const x = Transform.x[best]!, z = Transform.z[best]!, d = Math.sqrt(bestD) || 1;
  damage(g, best, g.player, Health.hp[best]! / Math.max(0.05, 1 - Health.armor[best]!) + 1, HitFlag.Heavy | HitFlag.Crit, (x - M.chainX) / d, (z - M.chainZ) / d, SNUFF.push);
  g.events.emit(Ev.Impact, g.player, -1, SkillId.Snuff, x, 0, z, SNUFF.radius * 0.7);
  gainFlame(g, E.refund, false);
  M.chainX = x; M.chainZ = z; M.chainLeft--; M.chainAt = g.time + E.every;
}

function stepCenser(g: Game, dt: number) {
  const { ps } = g;
  if (!ps.godMode) ps.flame = Math.max(0, ps.flame - CENSER.perSecond * dt);
  if (P.t >= M.nextTick) {
    M.nextTick += CENSER.every;
    P.fired = true;
    swing(g, 1);
  }
}
/** Once round. */
function swing(g: Game, share: number) {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, radius = chain(g), amount = CENSER.damage * share * mul[Bar.Q]! * Fighter.power[e]! * fireMul(g), pull = hasEffect(g.ps, EffectBit.censerPull);
  const n = collectCircle(g, Side.Mourner, x, z, radius);
  nearestFirst(n, x, z, CENSER.full);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, bite = i < CENSER.full ? amount : amount * CENSER.rest, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (pull && !isBoss(Model.id[t]!)) strike(g, e, t, bite, 0, -dx / d, -dz / d, d - Motion.radius[t]! > EFFECT.censerPull.stop ? EFFECT.censerPull.speed : 0);
    else strike(g, e, t, bite, 0, dx / d, dz / d, CENSER.push);
  }
  g.events.emit(Ev.Impact, e, -1, SkillId.Censer, x, 0, z, radius);
}
