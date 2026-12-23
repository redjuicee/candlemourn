/**
 * The other ways of the Sexton's skills. kits/sexton.ts asks `way[...]` and hands over here; what each is for is said in data/ways_sexton.ts.
 *
 * What they tell the effects: Ev.Impact of SpadefulWay is the load going out (dx/dz, v: how far), of OpenGraveWay each of the three (beside the usual one of Open Grave),
 * of HeadstoneWay the stone setting off (dx/dz, v: how far), of LychWayWay the road as it opens (dx/dz, v: how long, w: for how long), of FillInWay a push from below (b: which).
 */
import { MAX_ENTITIES } from '../../../core/ecs.ts';
import { Ev, HitFlag } from '../../../core/events.ts';
import { Corpse, Fighter, Health, Model, Motion, Transform, Zone } from '../../components.ts';
import { slow, stun } from '../../damage.ts';
import { FIND, Find, worth } from '../../data/finds.ts';
import { EffectBit, hasEffect } from '../../data/items.ts';
import { KINDNESS, Kind } from '../../data/nights.ts';
import { GRAVE, LYCH, SEXTON_EFFECT, STONE } from '../../data/sexton.ts';
import { HITSTOP, LANTERN, isBoss } from '../../data/skills.ts';
import { OLD_ROAD, PUSHES, SENT, TRENCH, WAIST } from '../../data/ways_sexton.ts';
import type { Game } from '../../game.ts';
import { Bar, Side, SkillId } from '../../ids.ts';
import { addZone, collectArc, collectCircle, collectLine, hitStop, hits, shake, strike } from '../../systems/combat.ts';
import { mul } from '../boons.ts';
import { burnAll, cool, isFoe as foe, nearestFirst, spend } from '../skills.ts';
import { P, fireMul } from '../state.ts';
import { breakOpen, burst, drag, freePlot, graveLife, groundAt, openGrave, raise, sink, stoneBody, throwUp, turnPlot } from './sexton.ts';

const has = (g: Game, k: number) => g.run.gifts[k]! > 0;
const power = (g: Game) => Fighter.power[g.player]! * fireMul(g);

/** Who stands in wet earth, and until when. */
const ROOM = 40, waist = new Int32Array(ROOM), waistTill = new Float64Array(ROOM);
/** The stone on its way: its place among the stones (-1: none), which way, how far still; and whom it has had. */
const W = { stone: -1, dx: 0, dz: 0, left: 0, road: 0, back: 0, x: 0, z: 0, pushes: 0, at: 0, next: 0, every: 0, amount: 0, found: 0, struck: 0 };
const clean = { ...W };
const had = new Uint8Array(MAX_ENTITIES), pushed = new Uint8Array(MAX_ENTITIES), under = new Int32Array(64);

export const inEarth = (g: Game, t: number) => { for (let i = 0; i < ROOM; i++) if (waist[i] !== 0 && waistTill[i]! > g.time && g.world.deref(waist[i]!) === t) return true; return false; };
/** What Dig does to somebody who stands in it. */
export const digsHarder = (g: Game, t: number) => (inEarth(g, t) ? 1 + WAIST.dig : 1);

// -------------------------------------------------------------------------------- Up to the Waist

export function throwEarth(g: Game) {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, k = worth(g.ps, Find.overShoulder);
  spend(g, g.ps.cost[SkillId.Spadeful]!);
  load(g, x, z, P.dirX, P.dirZ, 1);
  if (k > 0) { load(g, x, z, -P.dirX, -P.dirZ, FIND.overShoulder.share * k); const i = g.events.emit(Ev.Find, e, -1, Find.overShoulder, x, 0, z, WAIST.reach); g.events.dx[i] = -P.dirX; g.events.dz[i] = -P.dirZ; }
}
function load(g: Game, x: number, z: number, ax: number, az: number, share: number) {
  const e = g.player, n = collectArc(g, Side.Mourner, x, z, Math.atan2(ax, az), WAIST.reach, WAIST.arc), hard = WAIST.damage * mul[Bar.Second]! * Fighter.power[e]! * share, hold = WAIST.hold + (has(g, Kind.goodSoil) ? WAIST.soil : 0);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (strike(g, e, t, hard, 0, dx / d, dz / d, WAIST.push) <= 0 || g.world.has(t, Corpse)) continue;
    if (Motion.mass[t]! >= GRAVE.heavy || isBoss(Model.id[t]!)) { slow(g, t, WAIST.slow, hold); continue; }
    slow(g, t, WAIST.held, hold);
    let at = 0;
    for (let k = 0; k < ROOM; k++) { if (waist[k] === 0 || waistTill[k]! <= g.time || g.world.deref(waist[k]!) === t) { at = k; break; } if (waistTill[k]! < waistTill[at]!) at = k; }
    waist[at] = g.world.ref(t); waistTill[at] = g.time + hold;
  }
  if (n > 0) hitStop(g, HITSTOP.light);
  const i = g.events.emit(Ev.Impact, e, -1, SkillId.SpadefulWay, x, groundAt(g, x, z), z, WAIST.reach);
  g.events.dx[i] = ax; g.events.dz[i] = az;
}

// ---------------------------------------------------------------------------------------- A Trench

/** Three across the way from him to (x, z). Each only where there is floor to open. */
export function trench(g: Game, x: number, z: number) {
  const e = g.player, px = Transform.x[e]!, pz = Transform.z[e]!, dx = x - px, dz = z - pz, d = Math.sqrt(dx * dx + dz * dz), ux = d > 0.3 ? dx / d : P.dirX, uz = d > 0.3 ? dz / d : P.dirZ, wide = has(g, Kind.roomForTwo) ? KINDNESS.roomForTwo.wide : 1, r = TRENCH.radius * wide;
  spend(g, g.ps.cost[SkillId.OpenGrave]!); cool(g, SkillId.OpenGrave);
  for (let k = 0; k < TRENCH.many; k++) {
    const o = (k - (TRENCH.many - 1) / 2) * TRENCH.apart * wide, gx = x + uz * o, gz = z - ux * o;
    if (k !== 1 && !(g.nav.free(gx, gz, 0.4) && g.nav.sight(x, z, gx, gz))) continue;
    const at = freePlot(g);
    openGrave(g, at, gx, gz, r, graveLife(g), TRENCH.dps * mul[Bar.Q]! * power(g));
    turnPlot(g, at, Math.atan2(ux, uz));
    g.events.emit(Ev.Impact, e, k, SkillId.OpenGraveWay, gx, groundAt(g, gx, gz), gz, r);
  }
  shake(g, 0.16, 0.16);
}

// ------------------------------------------------------------------------------ Send It On Ahead

export function sendStone(g: Game) {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!;
  spend(g, g.ps.cost[SkillId.Headstone]!); cool(g, SkillId.Headstone);
  stopStone(g);
  const free = g.nav.free(x + P.dirX * SENT.from, z + P.dirZ * SENT.from, STONE.radius), sx = free ? x + P.dirX * SENT.from : x, sz = free ? z + P.dirZ * SENT.from : z;
  W.stone = raise(g, sx, sz, Math.atan2(P.dirX, P.dirZ), SENT.length / SENT.speed + 1, 1, !hasEffect(g.ps, EffectBit.secondStone));
  W.dx = P.dirX; W.dz = P.dirZ; W.left = SENT.length; W.x = sx; W.z = sz; had.fill(0);
  const i = g.events.emit(Ev.Impact, e, 0, SkillId.HeadstoneWay, sx, groundAt(g, sx, sz), sz, SENT.length);
  g.events.dx[i] = P.dirX; g.events.dz[i] = P.dirZ;
  shake(g, 0.25, 0.2);
}
function stopStone(g: Game) { if (W.stone >= 0) { const at = W.stone; W.stone = -1; burst(g, at, SENT.burst); } }
/** Called for the stone at place `at` with its body: moves it on. True when it is this one that is on its way. */
export function slideStone(g: Game, at: number, body: number, dt: number) {
  if (at !== W.stone) return;
  let go = Math.min(W.left, SENT.speed * dt), stop = false;
  while (go > 1e-4) {
    const s = Math.min(go, 0.2), nx = W.x + W.dx * s, nz = W.z + W.dz * s;
    if (!g.nav.free(nx, nz, STONE.radius * 0.8)) { stop = true; break; }
    W.x = nx; W.z = nz; W.left -= s; go -= s;
  }
  Transform.x[body] = W.x; Transform.z[body] = W.z; Motion.vx[body] = Motion.vz[body] = 0;
  const n = collectLine(g, Side.Mourner, W.x, W.z, W.dx, W.dz, 0.5, SENT.half), hard = SENT.damage * mul[Bar.W]! * Fighter.power[g.player]!;
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, big = isBoss(Model.id[t]!);
    if (!had[t]) { had[t] = 1; strike(g, g.player, t, hard, HitFlag.Heavy, W.dx, W.dz, big ? 0 : 2); if (g.world.has(t, Corpse)) continue; }
    // Nobody who keeps a candle is moved: there it ends.
    if (big) { stop = true; continue; }
    if (Motion.mass[t]! >= GRAVE.heavy) continue;
    Motion.kx[t] = W.dx * SENT.speed; Motion.kz[t] = W.dz * SENT.speed; stun(g, t, SENT.stun);
  }
  if (stop || W.left <= 1e-3) stopStone(g);
}
/** The body of the stone that is on its way, or -1. */
export const stoneOnItsWay = (g: Game) => (W.stone >= 0 ? stoneBody(g, W.stone) : -1);
export function forgetStone(at: number) { if (at === W.stone) W.stone = -1; }

// ------------------------------------------------------------------------------------ The Old Road

export function openRoad(g: Game) {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, amount = LYCH.damage * OLD_ROAD.opens * mul[Bar.E]! * Fighter.power[e]!;
  spend(g, g.ps.cost[SkillId.LychWay]!); cool(g, SkillId.LychWay);
  for (const h of [W.road, W.back]) { const old = g.world.deref(h); if (old >= 0 && P.free === 0) g.world.kill(old); } // alloc-ok: once for a road
  const road = lay(g, 0, x, z, P.dirX, P.dirZ, amount);
  if (P.free === 0) { W.road = road; W.back = has(g, Kind.bothWays) ? lay(g, 1, x, z, -P.dirX, -P.dirZ, amount) : 0; }
  shake(g, 0.3, 0.3);
}
function lay(g: Game, i: number, x: number, z: number, dx: number, dz: number, amount: number): number {
  const len = breakOpen(g, i, x, z, dx, dz, amount), zone = addZone(g, SkillId.LychWayWay, Side.Mourner, g.player, x, z, OLD_ROAD.half, OLD_ROAD.life, OLD_ROAD.dps * mul[Bar.E]! * power(g), dx, dz, len);
  if (zone < 0) return 0;
  Transform.y[zone] = Transform.py[zone] = groundAt(g, x, z);
  const k = g.events.emit(Ev.Impact, g.player, i, SkillId.LychWayWay, x, groundAt(g, x, z), z, len);
  g.events.dx[k] = dx; g.events.dz[k] = dz; g.events.w[k] = OLD_ROAD.life;
  return g.world.ref(zone);
}
const onIt = (road: number, x: number, z: number) => { const ox = x - Transform.x[road]!, oz = z - Transform.z[road]!, along = ox * Zone.dx[road]! + oz * Zone.dz[road]!; return along > -0.5 && along < Zone.len[road]! + 0.5 && Math.abs(ox * Zone.dz[road]! - oz * Zone.dx[road]!) < Zone.radius[road]! ? along : -9; };
let quick = 1;
/** How much faster he goes where he stands. */
export const roadSpeed = () => quick;
function stepRoads(g: Game) {
  quick = 1;
  for (let k = 0; k < 2; k++) {
    const road = g.world.deref(k ? W.back : W.road);
    if (road < 0) { if (k) W.back = 0; else W.road = 0; continue; }
    const dx = Zone.dx[road]!, dz = Zone.dz[road]!, len = Zone.len[road]!;
    if (onIt(road, Transform.x[g.player]!, Transform.z[g.player]!) > -9) quick = OLD_ROAD.quick;
    const n = collectLine(g, Side.Mourner, Transform.x[road]!, Transform.z[road]!, dx, dz, len, OLD_ROAD.half - 0.2);
    for (let i = 0; i < n; i++) {
      const t = hits[i]!, along = onIt(road, Transform.x[t]!, Transform.z[t]!);
      if (along <= -9 || along > len - OLD_ROAD.end || Motion.mass[t]! >= GRAVE.heavy || isBoss(Model.id[t]!) || Motion.ghost[t]! >= 2) continue;
      drag(t, dx, dz, OLD_ROAD.carries);
    }
  }
}

// ------------------------------------------------------------------------------------ Everybody Up

/** How many push tonight. */
export const pushesNow = (g: Game) => Math.min(PUSHES.most, PUSHES.many + Math.floor(g.level.kills / PUSHES.each));
export function everybodyUp(g: Game) {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!;
  W.amount = burnAll(g, PUSHES.least) * power(g) * (P.free > 0 ? P.free : 1); cool(g, SkillId.FillIn);
  P.gutterUntil = g.time + LANTERN.gutter; Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + 0.5);
  W.pushes = P.free > 0 ? Math.ceil(pushesNow(g) / 2) : pushesNow(g); W.at = 0; W.struck = 0; W.every = PUSHES.over / W.pushes; W.next = g.time + PUSHES.first; W.x = x; W.z = z; pushed.fill(0);
  shake(g, 0.3, 0.3);
}
function stepPushes(g: Game) {
  while (W.at < W.pushes && g.time >= W.next) {
    W.next += W.every;
    // Whoever is near him now: they follow him about underneath.
    const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, n = Math.min(under.length, collectCircle(g, Side.Mourner, x, z, PUSHES.reach));
    nearestFirst(n, x, z, Math.min(n, 12));
    let to = -1;
    // Under whoever has had the fewest, the nearest first.
    for (let i = 0; i < Math.min(n, 12); i++) if (to < 0 || pushed[hits[i]!]! < pushed[to]!) to = hits[i]!;
    const which = W.at++;
    if (to < 0) { const a = g.rng.next() * 6.283; push(g, x + Math.sin(a) * 2.5, z + Math.cos(a) * 2.5, which); } else push(g, Transform.x[to]!, Transform.z[to]!, which);
  }
  if (W.pushes > 0 && W.at >= W.pushes) {
    W.pushes = 0;
    if (W.struck > 0 && hasEffect(g.ps, EffectBit.sharedPlot)) {
      const S = SEXTON_EFFECT.sharedPlot, p = g.player, heal = Math.min(Health.max[p]! - Health.hp[p]!, Health.max[p]! * S.share * Math.min(W.struck, S.most));
      if (heal > 0) { Health.hp[p] = Health.hp[p]! + heal; g.events.emit(Ev.Heal, p, -1, SkillId.FillIn, Transform.x[p], 1.1, Transform.z[p], heal); }
    }
  }
}
function push(g: Game, x: number, z: number, which: number) {
  const n = collectCircle(g, Side.Mourner, x, z, PUSHES.radius);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, times = pushed[t]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (times > PUSHES.times) continue;
    pushed[t]!++;
    if (times === 0) W.struck++;
    if (strike(g, g.player, t, W.amount * (times === 0 ? PUSHES.damagePerFlame : PUSHES.again), HitFlag.Heavy, dx / d, dz / d, 1.2) <= 0 || isBoss(Model.id[t]!)) continue;
    if (Motion.mass[t]! < GRAVE.heavy) throwUp(g, t);
    if (!g.world.has(t, Corpse)) stun(g, t, PUSHES.stun);
  }
  shake(g, 0.2, 0.12);
  g.events.emit(Ev.Impact, g.player, which, SkillId.FillInWay, x, groundAt(g, x, z), z, PUSHES.radius);
  if (which < PUSHES.stays && has(g, Kind.digAgain) && g.nav.free(x, z, 0.4)) openGrave(g, freePlot(g), x, z, TRENCH.radius, graveLife(g), GRAVE.dps * mul[Bar.Q]! * power(g));
}

// ---------------------------------------------------------------------------------------------

export function stepWays(g: Game) {
  for (let i = 0; i < ROOM; i++) {
    if (waist[i] === 0) continue;
    const t = g.world.deref(waist[i]!);
    if (t < 0 || !foe(g, t) || g.time >= waistTill[i]!) { waist[i] = 0; continue; }
    sink(g, t, WAIST.depth);
  }
  if (W.road !== 0 || W.back !== 0) stepRoads(g); else quick = 1;
  if (W.pushes > 0) stepPushes(g);
}
export function resetWays(g: Game | null) {
  if (g) for (const h of [W.road, W.back]) { const e = g.world.deref(h); if (e >= 0) g.world.kill(e); } // alloc-ok: at a door, and on getting up again
  Object.assign(W, clean); waist.fill(0); quick = 1; // alloc-ok: the same
}
