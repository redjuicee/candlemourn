/**
 * The other ways of the Mourner's skills. kits/mourner.ts asks `way[...]` and hands over here; what each is for is said in data/ways_mourner.ts.
 *
 * What they tell the effects: Ev.Impact of LanceWay is the wick going home (from x/z, dx/dz towards her, v: how far) or, with b = 1, home again;
 * of CenserWay one body touched (a), of SnuffWay a flame going out (b 0, a: whose), somebody hitting about him (b 1, v: how far) and seeing again (b 2);
 * of VigilWay an end of a change of places (b 0 where she was, 1 where she is) beside its wave; of DawnfallWay one small dawn, v: how wide.
 */
import { MAX_ENTITIES } from '../../../core/ecs.ts';
import { Ev, HitFlag } from '../../../core/events.ts';
import { Corpse, Fighter, Health, Model, Motion, Projectile, Transform, Zone } from '../../components.ts';
import { burn, damage, stun } from '../../damage.ts';
import { EFFECT, EffectBit, hasEffect } from '../../data/items.ts';
import { KINDNESS, Kind } from '../../data/nights.ts';
import { lasts } from '../../data/trade.ts';
import { DAWNFALL, HITSTOP, LANTERN, SNUFF, isBoss } from '../../data/skills.ts';
import { BLIND, MORNINGS, PLACE, ROUND, STAKE } from '../../data/ways_mourner.ts';
import type { Game } from '../../game.ts';
import { Bar, Side, SkillId } from '../../ids.ts';
import { fighters } from '../../spatial.ts';
import { addWave, addZone, collectCircle, collectLine, hitStop, hits, shake, strike } from '../../systems/combat.ts';
import { mul } from '../boons.ts';
import { burnAll, cool, isFoe as foe, launch, nearestFirst, spend } from '../skills.ts';
import { P, fireMul, kit } from '../state.ts';
import { way } from '../way.ts';

const has = (g: Game, k: number) => g.run.gifts[k]! > 0;
const power = (g: Game) => Fighter.power[g.player]! * fireMul(g);
const TAU = Math.PI * 2;

const W = {
  /** Leave It In: the shot on its way out, where it was last, the wick that stands, and the one going home. */
  shot: 0, shotX: 0, shotZ: 0, stake: 0, home: false, homeX: 0, homeZ: 0, fromX: 0, fromZ: 0, homeHard: 1,
  /** A Turn Round the House: until when, where on its round it is, which round it is, and how hard. */
  until: 0, angle: 0, round: 0, bitten: 0, hard: 1,
  /** Keep My Place: the candle, and when the skill would be rested. */
  candle: 0, restedAt: 0, places: 0,
  /** Small Mornings: how many are still to come, when the next, and for how much. */
  dawns: 0, next: 0, amount: 0, dawnAt: 0,
};
const clean = { ...W };
/** Who has had the wick on its way home, who the lantern in this round, who how many dawns. By place in the world, with a handle, because numbers are used again. */
const hadHome = new Uint8Array(MAX_ENTITIES), hadRound = new Int32Array(MAX_ENTITIES), dawned = new Uint8Array(MAX_ENTITIES), owned = new Uint8Array(MAX_ENTITIES);
/** Under whom the small dawns break. */
const under = new Int32Array(MORNINGS.most + MORNINGS.echo);
/** Those who cannot see: who, until when, when they next hit out. */
const blind = new Int32Array(BLIND.most), blindUntil = new Float64Array(BLIND.most), blindNext = new Float64Array(BLIND.most), wick = new Float32Array(BLIND.most);

/** For the effects: the lantern on its round (angle, seconds left), the wick going home, the candle that keeps her place. */
export const goingRound = (g: Game) => (W.until > g.time ? W.until - g.time : 0);
export const roundAt = () => W.angle;
export const chainNow = (g: Game) => ROUND.radius * (has(g, Kind.longerChain) ? KINDNESS.longerChain.wide : 1);
export const goingHome = () => W.home;
export const homeSpot = W;
export const isBlind = (g: Game, e: number) => { for (let i = 0; i < BLIND.most; i++) if (blind[i] !== 0 && g.world.deref(blind[i]!) === e) return true; return false; };
export const wickOut = (g: Game) => g.world.deref(W.stake) >= 0 || W.shot !== 0;
export const placeKept = (g: Game) => g.world.deref(W.candle);

// ----------------------------------------------------------------------------------- Leave It In

export function throwWick(g: Game) {
  if (wickOut(g) && P.free === 0) { callHome(g); return; }
  spend(g, g.ps.cost[SkillId.Lance]!);
  // Said Twice throws one that does not stay.
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!;
  const shot = launch(g, SkillId.LanceWay, 0.7, 1, STAKE.speed, STAKE.radius, STAKE.life, STAKE.damage);
  if (P.free === 0 && shot >= 0) { W.shot = g.world.ref(shot); W.shotX = x; W.shotZ = z; }
  // A Box of Three: the other two only go by.
  if (has(g, Kind.boxOfThree)) for (let k = -1; k <= 1; k += 2) launch(g, SkillId.LanceWay, 0.7, 1, STAKE.speed, STAKE.radius, STAKE.life, STAKE.damage * KINDNESS.boxOfThree.share, k * KINDNESS.boxOfThree.apart);
  if (P.twice) launch(g, SkillId.LanceWay, 0.3, 1, STAKE.speed * EFFECT.lateGuest.lance, STAKE.radius, STAKE.life / EFFECT.lateGuest.lance, STAKE.damage);
}
function callHome(g: Game) {
  const stake = g.world.deref(W.stake), shot = g.world.deref(W.shot);
  if (stake >= 0) { W.homeX = Transform.x[stake]!; W.homeZ = Transform.z[stake]!; g.world.kill(stake); }
  else { W.homeX = W.shotX; W.homeZ = W.shotZ; if (shot >= 0) { W.homeX = Transform.x[shot]!; W.homeZ = Transform.z[shot]!; g.world.kill(shot); } }
  W.stake = W.shot = 0; W.home = true; W.fromX = W.homeX; W.fromZ = W.homeZ; W.homeHard = hasEffect(g.ps, EffectBit.lanceFork) ? 1 + STAKE.fork : 1;
  hadHome.fill(0);
  const dx = Transform.x[g.player]! - W.homeX, dz = Transform.z[g.player]! - W.homeZ, d = Math.sqrt(dx * dx + dz * dz) || 1, i = g.events.emit(Ev.Impact, g.player, 0, SkillId.LanceWay, W.homeX, 0, W.homeZ, d);
  g.events.dx[i] = dx / d; g.events.dz[i] = dz / d;
}
function stepWick(g: Game, dt: number) {
  if (W.shot !== 0) {
    const e = g.world.deref(W.shot);
    if (e >= 0) { W.shotX = Transform.x[e]!; W.shotZ = Transform.z[e]!; }
    else {
      W.shot = 0;
      W.stake = g.world.ref(addZone(g, SkillId.LanceWay, Side.Mourner, g.player, W.shotX, W.shotZ, STAKE.near, STAKE.stands, STAKE.dps * mul[Bar.Second]! * power(g), 0, 0, 0));
    }
  }
  if (!W.home) return;
  const e = g.player, dx = Transform.x[e]! - W.homeX, dz = Transform.z[e]! - W.homeZ, d = Math.sqrt(dx * dx + dz * dz), go = Math.min(d, STAKE.home * dt), ux = d > 1e-3 ? dx / d : 0, uz = d > 1e-3 ? dz / d : 1;
  const n = collectLine(g, Side.Mourner, W.homeX, W.homeZ, ux, uz, go, STAKE.width), fire = mul[Bar.Second]! * power(g) * W.homeHard;
  let struck = 0;
  for (let i = 0; i < n; i++) {
    const t = hits[i]!;
    if (hadHome[t] || !(g.nav.sight(W.homeX, W.homeZ, Transform.x[t]!, Transform.z[t]!) || g.nav.sight(Transform.x[e]!, Transform.z[e]!, Transform.x[t]!, Transform.z[t]!))) continue;
    hadHome[t] = 1;
    // Towards her, not away: what comes back brings them along.
    if (strike(g, e, t, STAKE.back * fire, 0, ux, uz, isBoss(Model.id[t]!) ? 0 : STAKE.push) <= 0) continue;
    struck++;
    if (!g.world.has(t, Corpse)) burn(g, t, e, STAKE.burnDps * fire, STAKE.burnFor);
    else kit.shotHit?.(g, -1, t);
  }
  if (struck > 0) hitStop(g, HITSTOP.light);
  W.homeX += ux * go; W.homeZ += uz * go;
  if (d - go > 0.7) return;
  W.home = false;
  const lx = W.homeX - W.fromX, lz = W.homeZ - W.fromZ, len = Math.sqrt(lx * lx + lz * lz);
  if (len > 0.5) addZone(g, SkillId.LanceWay, Side.Mourner, e, W.fromX, W.fromZ, STAKE.trailWidth, STAKE.trail, STAKE.trailDps * fire, lx / len, lz / len, len);
  g.events.emit(Ev.Impact, e, 1, SkillId.LanceWay, W.homeX, 0, W.homeZ, 0);
}

// ------------------------------------------------------------------------ A Turn Round the House

export function letOut(g: Game) {
  spend(g, g.ps.cost[SkillId.Censer]!); cool(g, SkillId.Censer);
  if (P.free > 0) { W.until += ROUND.life * P.free; return; }
  W.until = g.time + ROUND.life; W.angle = Math.atan2(P.dirX, P.dirZ); W.round++; W.bitten = 0; W.hard = 1;
}
function stepRound(g: Game, dt: number) {
  if (W.until <= g.time) return;
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, r = chainNow(g), from = W.angle, by = (TAU / ROUND.turn) * dt;
  W.angle += by;
  if (W.angle > TAU) { W.angle -= TAU; W.round++; W.bitten = 0; }
  const n = collectCircle(g, Side.Mourner, x, z, r + ROUND.outer), amount = ROUND.damage * mul[Bar.Q]! * power(g), pull = hasEffect(g.ps, EffectBit.censerPull);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz);
    if (hadRound[t] === W.round || d + Motion.radius[t]! < r - ROUND.inner) continue;
    let off = (Math.atan2(dx, dz) - from) % TAU; if (off < 0) off += TAU;
    // As wide as he looks from here, on either side.
    const wide = Math.asin(Math.min(0.9, Motion.radius[t]! / Math.max(0.5, d)));
    if (off > by + wide && off < TAU - wide) continue;
    hadRound[t] = W.round;
    const inwards = pull && !isBoss(Model.id[t]!) ? -1 : 1;
    if (strike(g, e, t, amount * (W.bitten++ < ROUND.full ? 1 : ROUND.rest), 0, (dx / (d || 1)) * inwards, (dz / (d || 1)) * inwards, ROUND.push) > 0) g.events.emit(Ev.Impact, t, 0, SkillId.CenserWay, Transform.x[t], 0, Transform.z[t], 0);
  }
}

// ------------------------------------------------------------------------------------ Lights Out

/** The blow of it on whoever it was meant for. True when somebody was there. */
export function pinchOut(g: Game, t: number): boolean {
  spend(g, g.ps.cost[SkillId.Snuff]!); cool(g, SkillId.Snuff);
  if (t < 0 || !foe(g, t)) return false;
  const e = g.player, dx = Transform.x[t]! - Transform.x[e]!, dz = Transform.z[t]! - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz) || 1, hard = mul[Bar.W]! * Fighter.power[e]!, big = isBoss(Model.id[t]!);
  hitStop(g, HITSTOP.heavy); shake(g, 0.18, 0.14);
  // Gently: whoever would be left with next to nothing is finished instead.
  if (!big && has(g, Kind.gently) && Health.hp[t]! < Health.max[t]! * KINDNESS.gently.finish) { damage(g, t, e, Health.hp[t]! / Math.max(0.05, 1 - Health.armor[t]!) + 1, HitFlag.Heavy | HitFlag.Crit, dx / d, dz / d, SNUFF.push); return true; }
  strike(g, e, t, (big ? BLIND.boss : BLIND.damage) * hard, HitFlag.Heavy, dx / d, dz / d, 0);
  // Whoever keeps a candle keeps it lit.
  if (!big && foe(g, t)) darken(g, t, BLIND.time);
  return true;
}
function darken(g: Game, t: number, seconds: number) {
  let at = 0;
  for (let i = 0; i < BLIND.most; i++) { if (g.world.deref(blind[i]!) === t) { at = i; break; } if (blind[i] === 0) { at = i; break; } if (blindUntil[i]! < blindUntil[at]!) at = i; }
  if (blind[at] !== 0 && g.world.deref(blind[at]!) !== t) lightAgain(g, at);
  if (blind[at] === 0) wick[at] = Model.flame[t]!;
  blind[at] = g.world.ref(t); blindUntil[at] = g.time + seconds; blindNext[at] = g.time + BLIND.first; Model.flame[t] = 0;
  g.events.emit(Ev.Impact, t, 0, SkillId.SnuffWay, Transform.x[t], 0, Transform.z[t], 1);
}
function lightAgain(g: Game, i: number) {
  const t = g.world.deref(blind[i]!);
  blind[i] = 0;
  if (t < 0 || g.world.has(t, Corpse)) return;
  Model.flame[t] = Math.max(0.2, wick[i]!);
  g.events.emit(Ev.Impact, t, 2, SkillId.SnuffWay, Transform.x[t], 0, Transform.z[t], 1);
}
function stepBlind(g: Game) {
  for (let i = 0; i < BLIND.most; i++) {
    if (blind[i] === 0) continue;
    const t = g.world.deref(blind[i]!);
    if (t < 0) { blind[i] = 0; continue; }
    if (g.world.has(t, Corpse)) {
      blind[i] = 0;
      // Last Orders: then it is the next one's turn to be in the dark.
      if (hasEffect(g.ps, EffectBit.snuffChain) && blindUntil[i]! > g.time) passDark(g, t, blindUntil[i]! - g.time + 1);
      continue;
    }
    if (g.time >= blindUntil[i]!) { lightAgain(g, i); continue; }
    Model.flame[t] = 0; stun(g, t, 0.12);
    if (g.time < blindNext[i]!) continue;
    blindNext[i] = g.time + BLIND.every;
    hitOut(g, t);
  }
}
/** He hits whoever stands there. It is never her. With nobody in reach he falls over his own feet. */
function hitOut(g: Game, t: number) {
  const x = Transform.x[t]!, z = Transform.z[t]!, e = g.player, n = collectCircle(g, Side.Mourner, x, z, BLIND.reach + Motion.radius[t]!), hard = BLIND.blow * mul[Bar.W]! * Fighter.power[e]! * (Motion.mass[t]! >= 4 ? BLIND.heavy : 1);
  let struck = 0, ax = 0, az = 1;
  nearestFirst(n, x, z, BLIND.full + 1);
  for (let i = 0; i < n; i++) {
    const o = hits[i]!; if (o === t) continue;
    const dx = Transform.x[o]! - x, dz = Transform.z[o]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (strike(g, e, o, hard * (i <= BLIND.full ? 1 : BLIND.rest), HitFlag.Heavy, dx / d, dz / d, BLIND.push) > 0) { struck++; ax = dx / d; az = dz / d; }
  }
  if (struck === 0) { ax = Math.sin(g.time * 7); az = Math.cos(g.time * 7); strike(g, e, t, hard * BLIND.self, 0, 0, 0, 0); }
  Transform.rot[t] = Math.atan2(ax, az);
  const i = g.events.emit(Ev.Impact, t, 1, SkillId.SnuffWay, x, 0, z, BLIND.reach + Motion.radius[t]!);
  g.events.dx[i] = ax; g.events.dz[i] = az;
}
function passDark(g: Game, from: number, seconds: number) {
  const x = Transform.x[from]!, z = Transform.z[from]!, n = fighters.near(x, z, EFFECT.snuffChain.reach);
  let best = -1, least = Infinity;
  for (let i = 0; i < n; i++) { const o = fighters.found[i]!; if (!foe(g, o) || isBoss(Model.id[o]!) || Model.flame[o]! < 0.05) continue; const d = (Transform.x[o]! - x) ** 2 + (Transform.z[o]! - z) ** 2; if (d < least) { least = d; best = o; } }
  if (best >= 0) darken(g, best, Math.min(BLIND.time, seconds));
}

// --------------------------------------------------------------------------------- Keep My Place

/** Whether the next press changes places instead of setting a candle down. */
export const swaps = (g: Game) => P.free === 0 && placeKept(g) >= 0;
export function keepPlace(g: Game): number {
  const e = g.player, at = placeKept(g);
  if (P.free === 0 && at >= 0) { change(g, at); return 0; }
  spend(g, PLACE.cost); W.restedAt = g.time + (P.free > 0 ? 0 : g.ps.godMode ? 0 : g.ps.cooldownMax[SkillId.Vigil]!);
  const x = Transform.x[e]!, z = Transform.z[e]!, free = g.nav.free(x + P.dirX * 1.1, z + P.dirZ * 1.1, 0.4) && g.nav.sight(x, z, x + P.dirX * 1.1, z + P.dirZ * 1.1), cx = free ? x + P.dirX * 1.1 : x, cz = free ? z + P.dirZ * 1.1 : z;
  const candle = g.world.ref(addZone(g, SkillId.VigilWay, Side.Mourner, e, cx, cz, PLACE.radius, PLACE.life + lasts(g), PLACE.dps * mul[Bar.E]! * power(g), 0, 0, 0));
  // Whoever has more than one to plant sets the rest beside it. Those stay where they are.
  const row = has(g, Kind.rowOfCandles), more = (row ? KINDNESS.rowOfCandles.many - 1 : 0) + (hasEffect(g.ps, EffectBit.vigilTwin) ? 1 : 0), apart = row ? KINDNESS.rowOfCandles.apart : EFFECT.vigilTwin.apart;
  for (let k = 0; k < more; k++) {
    const o = apart * (1 + (k >> 1)) * (k & 1 ? -1 : 1), bx = cx + P.dirZ * o, bz = cz - P.dirX * o;
    if (g.nav.free(bx, bz, 0.2) && g.nav.sight(cx, cz, bx, bz)) addZone(g, SkillId.VigilWay, Side.Mourner, e, bx, bz, PLACE.radius, PLACE.life + lasts(g), PLACE.dps * mul[Bar.E]! * power(g), 0, 0, 0);
  }
  if (P.free === 0) { W.candle = candle; g.ps.cooldown[SkillId.Vigil] = Math.min(PLACE.rest, 0.5); }
  const i = g.events.emit(Ev.WayDone, e, 0, SkillId.VigilWay, cx, 0, cz, PLACE.radius);
  g.events.dx[i] = P.dirX; g.events.dz[i] = P.dirZ;
  return candle;
}
function change(g: Game, at: number) {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, cx = Transform.x[at]!, cz = Transform.z[at]!;
  if ((cx - x) ** 2 + (cz - z) ** 2 > PLACE.far * PLACE.far) return;
  Transform.x[e] = Transform.px[e] = cx; Transform.z[e] = Transform.pz[e] = cz; Transform.y[e] = Transform.py[e] = Transform.y[at]!;
  Transform.x[at] = Transform.px[at] = x; Transform.z[at] = Transform.pz[at] = z;
  Motion.vx[e] = Motion.vz[e] = Motion.kx[e] = Motion.kz[e] = 0;
  // Where she was going is somewhere else from here.
  P.going = false; P.asked = false; P.usable = false; P.target = 0;
  Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + PLACE.grace);
  g.ps.cooldown[SkillId.Vigil] = PLACE.rest;
  const amount = PLACE.damage * mul[Bar.E]! * power(g), dx = cx - x, dz = cz - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
  for (let k = 0; k < 2; k++) {
    addWave(g, SkillId.VigilWay, e, k ? cx : x, k ? cz : z, PLACE.blast, PLACE.waveSpeed, amount, PLACE.push, 0, HitFlag.Heavy);
    const i = g.events.emit(Ev.WayDone, e, 1 + k, SkillId.VigilWay, k ? cx : x, 0, k ? cz : z, d);
    g.events.dx[i] = dx / d; g.events.dz[i] = dz / d;
  }
  hitStop(g, HITSTOP.light);
}
/** While it burns the skill costs nothing and is soon ready; once it is out it has to rest as long as any Vigil. */
function stepPlace(g: Game) {
  if (W.candle === 0) return;
  if (placeKept(g) >= 0) { g.ps.cost[SkillId.Vigil] = 0; return; }
  W.candle = 0; g.ps.cost[SkillId.Vigil] = PLACE.cost;
  g.ps.cooldown[SkillId.Vigil] = Math.max(g.ps.cooldown[SkillId.Vigil]!, W.restedAt - g.time);
}

// -------------------------------------------------------------------------------- Small Mornings

export function smallMornings(g: Game) {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, morning = has(g, Kind.morning), flame = burnAll(g, DAWNFALL.least, morning ? KINDNESS.morning.keeps : 0);
  cool(g, SkillId.Dawnfall);
  if (!morning) P.gutterUntil = g.time + LANTERN.gutter;
  Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + 0.4);
  W.amount = flame * MORNINGS.damagePerFlame * power(g); W.next = g.time + MORNINGS.first; W.dawnAt = 0; dawned.fill(0); owned.fill(0);
  const most = MORNINGS.most + (hasEffect(g.ps, EffectBit.dawnEcho) ? MORNINGS.echo : 0), n = collectCircle(g, Side.Mourner, x, z, MORNINGS.reach);
  nearestFirst(n, x, z, most);
  let many = Math.min(n, most);
  for (let i = 0; i < many; i++) under[i] = g.world.ref(hits[i]!);
  // With hardly anybody there the rest of them break under the same ones.
  if (many > 0) while (many < MORNINGS.least) { under[many] = under[many % Math.max(1, Math.min(n, most))]!; many++; }
  W.dawns = many;
  if (many === 0) dawn(g, x + P.dirX * 2, z + P.dirZ * 2, -1);
  hitStop(g, HITSTOP.light); shake(g, 0.3, 0.3);
}
function stepDawns(g: Game) {
  while (W.dawnAt < W.dawns && g.time >= W.next) {
    const t = g.world.deref(under[W.dawnAt++]!);
    W.next += MORNINGS.every;
    if (t >= 0) dawn(g, Transform.x[t]!, Transform.z[t]!, t);
  }
}
function dawn(g: Game, x: number, z: number, whose: number) {
  const n = collectCircle(g, Side.Mourner, x, z, MORNINGS.radius);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, own = t === whose && !owned[t], dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (own) owned[t] = 1; else if (dawned[t]! >= MORNINGS.besides) continue; else dawned[t]!++;
    if (strike(g, g.player, t, W.amount * (own ? 1 : MORNINGS.beside / MORNINGS.damagePerFlame), HitFlag.Heavy, dx / d, dz / d, own ? 0 : MORNINGS.push) > 0 && own && !isBoss(Model.id[t]!)) stun(g, t, MORNINGS.stun);
  }
  shake(g, 0.16, 0.12);
  g.events.emit(Ev.Impact, g.player, W.dawnAt, SkillId.DawnfallWay, x, 0, z, MORNINGS.radius);
}

// ---------------------------------------------------------------------------------------------

export function stepWays(g: Game, dt: number) {
  if (way[Bar.Second] || W.home) { stepWick(g, dt); if (way[Bar.Second]) g.ps.cost[SkillId.Lance] = wickOut(g) ? 0 : STAKE.cost; }
  stepRound(g, dt); stepBlind(g); stepPlace(g);
  if (W.dawns > 0) { stepDawns(g); if (W.dawnAt >= W.dawns) W.dawns = 0; }
}
/** Everything of it is taken back: a new game, getting up again, a door, another way taken up. */
export function resetWays(g: Game | null) {
  if (g) {
    for (let i = 0; i < BLIND.most; i++) if (blind[i] !== 0) lightAgain(g, i);
    for (const h of [W.shot, W.stake, W.candle]) { const e = g.world.deref(h); if (e >= 0 && (g.world.has(e, Zone) || g.world.has(e, Projectile))) g.world.kill(e); } // alloc-ok: at a door, and on getting up again
  }
  Object.assign(W, clean); blind.fill(0); hadRound.fill(0); // alloc-ok: the same
}
