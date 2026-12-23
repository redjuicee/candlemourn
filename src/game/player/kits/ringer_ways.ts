/**
 * The other ways of the Ringer's skills. kits/ringer.ts asks `way[...]` and hands over here; what each is for is said in data/ways_ringer.ts.
 *
 * What they tell the effects: Ev.WayDone of PealWay is a turn at a wall (b: the leg that begins, dx/dz: the new way) or its beginning (b 0); of PassingBellWay the bell
 * taken up (b 0) or put down (b 1); of SallyWay the foot leaving the ground (b 0, dx/dz, v: how far); of NineTailorsWay a ring that stays on him (b 0, v: how many now),
 * one that broke (b 1) and being stopped (b 2). Ev.Impact of PassingBellWay is a stroke, of MuffleWay the leathers laid (b 0) or the ring at the end, of SallyWay where he came down.
 */
import { MAX_ENTITIES } from '../../../core/ecs.ts';
import { Ev, HitFlag, type EventReader } from '../../../core/events.ts';
import { clamp } from '../../../core/math.ts';
import { clipLength, play, playFor } from '../../anim.ts';
import { Anim, Fighter, Health, Model, Motion, Transform } from '../../components.ts';
import { EffectBit, hasEffect } from '../../data/items.ts';
import { KNACK, Knack, knack, lasts } from '../../data/trade.ts';
import { KINDNESS, Kind } from '../../data/nights.ts';
import { PEAL } from '../../data/ringer.ts';
import { HITSTOP, LANTERN } from '../../data/skills.ts';
import { CARRIED, CAST, HUSH, LANE, ROPE_UP } from '../../data/ways_ringer.ts';
import type { Game } from '../../game.ts';
import { hush, inHush } from '../../hush.ts';
import { Bar, Clip, ModelId, Side, SkillId } from '../../ids.ts';
import { addWave, addZone, collectCircle, collectLine, hitStop, hits, shake, strike } from '../../systems/combat.ts';
import { mul } from '../boons.ts';
import { burnAll, cool, isFoe, spend } from '../skills.ts';
import { P, fireMul } from '../state.ts';
import { addHum, burstHums, comeDown, startBursts } from './ringer.ts';

const has = (g: Game, k: number) => g.run.gifts[k]! > 0;
const power = (g: Game) => Fighter.power[g.player]! * fireMul(g);

const W = {
  /** The bell on his back: its body, until when, how far he has walked since the last stroke, when that was, where he was. */
  bell: 0, until: 0, walked: 0, struckAt: 0, wasX: 0, wasZ: 0,
  /** The leathers: their patch, until when, and what has been kept off him in there. */
  leathers: 0, quiet: 0, held: 0, share: 1,
  /** Up the Rope: when he left the ground, where from and where to, how high he is, and whether he is down again. */
  up: 0, high: 0, dx: 0, dz: 0, far: 0, down: 0,
  /** Rings on him, until when; strokes made, the Flame in them, and the health he had at the last look. */
  rings: 0, ringsUntil: 0, strokes: 0, flame: 0, stopped: false,
};
const clean = { ...W };
/** Strokes going down a lane: where, which way, how far still, which leg, and who has been met on it. */
const lane = { on: new Uint8Array(LANE.most), x: new Float32Array(LANE.most), z: new Float32Array(LANE.most), dx: new Float32Array(LANE.most), dz: new Float32Array(LANE.most), left: new Float32Array(LANE.most), leg: new Uint8Array(LANE.most), hard: new Float32Array(LANE.most), run: new Int32Array(LANE.most) };
const met = new Int32Array(MAX_ENTITIES);
let runs = 0, news: EventReader | null = null;

/** For the effects and the test player. */
export const lanes = lane;
export const bellOnBack = (g: Game) => (W.until > g.time ? W.until - g.time : 0);
export const ringsOn = (g: Game) => (W.ringsUntil > g.time ? W.rings : 0);
export const quietLeft = (g: Game) => (W.quiet > g.time ? W.quiet - g.time : 0);
export const isUp = () => P.act === SkillId.Sally && W.up > 0 && W.down === 0;

// ------------------------------------------------------------------------------------ Down the Lane

export function downTheLane(g: Game) {
  spend(g, g.ps.cost[SkillId.Peal]!);
  send(g, P.dirX, P.dirZ, 1);
  shake(g, 0.2, 0.18); hitStop(g, HITSTOP.light);
}
function send(g: Game, dx: number, dz: number, hard: number) {
  let i = 0;
  for (let k = 0; k < LANE.most; k++) { if (!lane.on[k]) { i = k; break; } if (lane.left[k]! < lane.left[i]!) i = k; }
  lane.on[i] = 1; lane.x[i] = Transform.x[g.player]!; lane.z[i] = Transform.z[g.player]!; lane.dx[i] = dx; lane.dz[i] = dz; lane.left[i] = LANE.length; lane.leg[i] = 0; lane.hard[i] = hard; lane.run[i] = ++runs;
  tell(g, i);
}
function tell(g: Game, i: number) { const k = g.events.emit(Ev.WayDone, g.player, lane.leg[i], SkillId.PealWay, lane.x[i], 0, lane.z[i], LANE.half); g.events.dx[k] = lane.dx[i]!; g.events.dz[k] = lane.dz[i]!; }
function stepLane(g: Game, i: number, dt: number) {
  let go = Math.min(lane.left[i]!, LANE.speed * dt);
  // In short pieces, so that it turns where the wall is and not in it.
  while (go > 1e-4 && lane.on[i]) {
    const s = Math.min(go, 0.2), x = lane.x[i]!, z = lane.z[i]!, dx = lane.dx[i]!, dz = lane.dz[i]!, nx = x + dx * s, nz = z + dz * s;
    go -= s; lane.left[i] = lane.left[i]! - s;
    if (g.nav.free(nx, nz, LANE.clear)) {
      const n = collectLine(g, Side.Mourner, x, z, dx, dz, s, LANE.half);
      for (let k = 0; k < n; k++) {
        const t = hits[k]!;
        if (met[t] === lane.run[i] || !g.nav.sight(x, z, Transform.x[t]!, Transform.z[t]!)) continue;
        met[t] = lane.run[i]!;
        const hard = lane.hard[i]! * (1 + LANE.harder * lane.leg[i]!) * mul[Bar.Second]!;
        if (strike(g, g.player, t, LANE.damage * hard * power(g), 0, dx, dz, LANE.push) <= 0) continue;
        burstHums(g, t, hard * (LANE.perHum / PEAL.perHum));
        // All the Way Round: on its way back it leaves a hum.
        if (lane.leg[i]! > 0 && has(g, Kind.fullCircles)) addHum(g, t, KINDNESS.fullCircles.hums);
      }
      lane.x[i] = nx; lane.z[i] = nz;
    } else {
      if (lane.leg[i]! >= LANE.turns + (has(g, Kind.fullCircles) ? 1 : 0)) { lane.on[i] = 0; break; }
      const alongX = g.nav.free(nx, z, LANE.clear), alongZ = g.nav.free(x, nz, LANE.clear);
      if (alongX && !alongZ) lane.dz[i] = -dz; else if (alongZ && !alongX) lane.dx[i] = -dx; else { lane.dx[i] = -dx; lane.dz[i] = -dz; }
      lane.leg[i]!++; lane.run[i] = ++runs; startBursts();
      tell(g, i);
    }
  }
  if (lane.left[i]! <= 1e-3) lane.on[i] = 0;
}

// ------------------------------------------------------------------------------------ On Your Back

const wide = (g: Game) => CARRIED.radius * (has(g, Kind.heavierBell) ? KINDNESS.heavierBell.wide : 1);
export function takeUp(g: Game) {
  const e = g.player, { world } = g;
  if (P.free > 0) { W.until += CARRIED.life * P.free; return; }
  spend(g, g.ps.cost[SkillId.PassingBell]!); cool(g, SkillId.PassingBell);
  putDown(g);
  const b = world.spawn();
  if (b >= 0) {
    world.add(b, Transform); world.add(b, Model); world.add(b, Anim);
    Model.id[b] = ModelId.BellFrame; Model.scale[b] = CARRIED.scale; Model.seed[b] = 0.5; Model.flame[b] = 0;
    Anim.rate[b] = 1; Anim.loop[b] = 1; Anim.blend[b] = 1; play(b, Clip.idle, 1.6, 0, true);
    W.bell = world.ref(b); hang(g, b); Transform.px[b] = Transform.x[b]!; Transform.py[b] = Transform.y[b]!; Transform.pz[b] = Transform.z[b]!; Transform.prot[b] = Transform.rot[b]!;
  }
  W.until = g.time + CARRIED.life + lasts(g); W.walked = 0; W.struckAt = -9; W.wasX = Transform.x[e]!; W.wasZ = Transform.z[e]!;
  g.events.emit(Ev.WayDone, e, 0, SkillId.PassingBellWay, W.wasX, 0, W.wasZ, wide(g));
}
/** Where it hangs: behind his shoulders. */
function hang(g: Game, b: number) {
  const e = g.player, r = Transform.rot[e]!;
  Transform.x[b] = Transform.x[e]! - Math.sin(r) * CARRIED.behind; Transform.z[b] = Transform.z[e]! - Math.cos(r) * CARRIED.behind; Transform.y[b] = Transform.y[e]! + CARRIED.height; Transform.rot[b] = r;
}
function putDown(g: Game) { const b = g.world.deref(W.bell); if (b >= 0 && Model.id[b] === ModelId.BellFrame) g.world.kill(b); W.bell = 0; }
function stepBack(g: Game) {
  if (W.until === 0) return;
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, b = g.world.deref(W.bell);
  if (g.time >= W.until) { W.until = 0; putDown(g); g.events.emit(Ev.WayDone, e, 1, SkillId.PassingBellWay, x, 0, z, 1); return; }
  if (b >= 0) hang(g, b);
  const went = Math.sqrt((x - W.wasX) ** 2 + (z - W.wasZ) ** 2);
  W.wasX = x; W.wasZ = z;
  // Being thrown across the room is not walking.
  if (went < 1.2) W.walked += went;
  const need = CARRIED.steps * (hasEffect(g.ps, EffectBit.walkingBell) ? CARRIED.gloves : 1);
  if (W.walked < need || g.time < W.struckAt + CARRIED.least) return;
  W.walked = 0; W.struckAt = g.time;
  const r = wide(g), amount = CARRIED.damage * (has(g, Kind.heavierBell) ? KINDNESS.heavierBell.harder : 1) * mul[Bar.Q]! * power(g), n = collectCircle(g, Side.Mourner, x, z, r);
  for (let k = 0; k < n; k++) if (strike(g, e, hits[k]!, amount, 0, 0, 0, 0) > 0) addHum(g, hits[k]!, 1);
  g.events.emit(Ev.Impact, e, 1, SkillId.PassingBellWay, x, 0, z, r);
}

// ---------------------------------------------------------------------------------------- Hush Now

export function layLeathers(g: Game) {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!;
  if (P.free > 0) { W.share = 1 + P.free; return; }
  spend(g, g.ps.cost[SkillId.Muffle]!); cool(g, SkillId.Muffle);
  const old = g.world.deref(W.leathers); if (old >= 0) g.world.kill(old);
  W.leathers = g.world.ref(addZone(g, SkillId.MuffleWay, Side.Mourner, e, x, z, HUSH.radius, HUSH.life, 0, 0, 0, 0));
  W.quiet = g.time + HUSH.life; W.held = 0; W.share = 1;
  hush.x = x; hush.z = z; hush.r = HUSH.radius; hush.until = W.quiet;
  g.events.emit(Ev.Impact, e, 0, SkillId.MuffleWay, x, 0, z, HUSH.radius);
}
function stepHush(g: Game) {
  if (W.quiet === 0) return;
  if (g.time < W.quiet) {
    // Nothing fades where nothing sounds.
    const n = collectCircle(g, Side.Mourner, hush.x, hush.z, hush.r);
    for (let i = 0; i < n; i++) addHum(g, hits[i]!, 0);
    return;
  }
  W.quiet = 0; hush.until = 0;
  const own = Fighter.power[g.player]!, amount = clamp(W.held * HUSH.gives, HUSH.first * own, HUSH.most * own) * mul[Bar.W]! * fireMul(g) * W.share;
  addWave(g, SkillId.MuffleWay, g.player, hush.x, hush.z, HUSH.radius, HUSH.waveSpeed, amount, HUSH.push, 0, HitFlag.Heavy);
  hitStop(g, HITSTOP.light); shake(g, 0.22, 0.2);
}

// -------------------------------------------------------------------------------------- Up the Rope

export function upTheRope(g: Game): number {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, most = ROPE_UP.length * (has(g, Kind.throughTheWall) ? KINDNESS.throughTheWall.length / 7 : 1);
  let dx = g.input.aimX - x, dz = g.input.aimZ - z, d = Math.sqrt(dx * dx + dz * dz);
  if (d > 0.05) { dx /= d; dz /= d; } else { dx = P.dirX; dz = P.dirZ; }
  d = clamp(d, 0, most);
  while (d > 0 && !(g.nav.free(x + dx * d, z + dz * d, 0.42) && g.nav.sight(x, z, x + dx * d, z + dz * d))) d = Math.max(0, d - 0.3);
  spend(g, g.ps.cost[SkillId.Sally]!); cool(g, SkillId.Sally);
  W.up = Math.max(1e-3, g.time); W.high = 0; W.dx = dx; W.dz = dz; W.far = d; W.down = 0;
  Motion.ghost[e] = 2; Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + ROPE_UP.time + ROPE_UP.grace);
  play(e, Clip.vigil, 1.1, 0.05, true, true);
  const i = g.events.emit(Ev.WayDone, e, 0, SkillId.SallyWay, x, 0, z, d); g.events.dx[i] = dx; g.events.dz[i] = dz;
  return d;
}
/** One step of it. False when he is down. */
export function runRope(g: Game, dt: number): boolean {
  const e = g.player;
  P.t += dt;
  if (P.t < ROPE_UP.time) { Motion.vx[e] = (W.dx * W.far) / ROPE_UP.time; Motion.vz[e] = (W.dz * W.far) / ROPE_UP.time; Transform.rot[e] = Math.atan2(P.dirX, P.dirZ); return true; }
  const x = Transform.x[e]!, z = Transform.z[e]!, len = clipLength[ModelId.Ringer]![Clip.reap3]!;
  W.down = P.t; P.fired = true; Motion.ghost[e] = 0; Motion.vx[e] = Motion.vz[e] = 0; lift(g, 0);
  play(e, Clip.reap3, (len * 0.64) / ROPE_UP.after, 0.04, false, true); Anim.time[e] = len * 0.36;
  comeDown(g, x, z, ROPE_UP.damage * (has(g, Kind.throughTheWall) ? KINDNESS.throughTheWall.harder : 1), ROPE_UP.radius, SkillId.SallyWay, ROPE_UP.hums);
  return true;
}
export const ropeOver = () => W.down + ROPE_UP.after;
export const ropeDown = () => W.down > 0;
/** Only ever the difference, because steps and ground are the movement system's. */
function lift(g: Game, to: number) { const e = g.player; Transform.y[e] = Transform.y[e]! + to - W.high; W.high = to; }
function stepHeight(g: Game) {
  if (W.up === 0) return;
  const k = (g.time - W.up) / ROPE_UP.time;
  if (P.act !== SkillId.Sally || W.down > 0 || k >= 1) { if (W.high !== 0) lift(g, 0); if (P.act !== SkillId.Sally) W.up = 0; return; }
  // Up slowly, down like a bell.
  lift(g, ROPE_UP.height * 4 * Math.pow(k, 1.25) * (1 - Math.pow(k, 1.25)));
}

// ------------------------------------------------------------------------------- Cast in One Piece

export function beginCast() { W.strokes = 0; W.stopped = false; }
const castTotal = CAST.first + CAST.every * 8 + CAST.after;
export function ringCast(g: Game, dt: number): boolean {
  const e = g.player, many = 9 + (has(g, Kind.oneForLuck) ? 1 : 0);
  P.t += dt;
  if (W.stopped) { g.events.emit(Ev.WayDone, e, 2, SkillId.NineTailorsWay, Transform.x[e], 0, Transform.z[e], W.strokes); return false; }
  if (P.t >= castTotal + (many - 9) * CAST.every) return false;
  if (W.strokes >= many || P.t < CAST.first + CAST.every * W.strokes - 1e-4) return true;
  if (W.strokes === 0) { W.flame = burnAll(g, CAST.least); cool(g, SkillId.NineTailors); P.fired = true; P.gutterUntil = g.time + castTotal + LANTERN.gutter; if (g.time >= W.ringsUntil) W.rings = 0; }
  const k = Math.min(1, W.strokes / 8), last = W.strokes === many - 1;
  W.strokes++;
  playFor(e, ModelId.Ringer, last ? Clip.reap3 : W.strokes % 2 ? Clip.reap1 : Clip.reap2, last ? CAST.after + 0.3 : CAST.every, 0.05);
  castLast = last; startBursts();
  addWave(g, SkillId.NineTailorsWay, e, Transform.x[e]!, Transform.z[e]!, CAST.from + (CAST.to - CAST.from) * k, CAST.waveSpeed, W.flame * CAST.damagePerFlame * power(g), last ? CAST.lastPush : CAST.push, 0, last ? HitFlag.Heavy : 0);
  W.rings = Math.min(many, W.rings + 1); W.ringsUntil = g.time + CAST.life;
  g.events.emit(Ev.WayDone, e, 0, SkillId.NineTailorsWay, Transform.x[e], 0, Transform.z[e], W.rings);
  if (last) { hitStop(g, HITSTOP.heavy); shake(g, 0.5, 0.4); } else shake(g, 0.1 + 0.1 * k, 0.12);
  return true;
}
let castLast = false;
/** Said Twice: a last stroke once more. */
export function castAgain(g: Game) { castLast = true; startBursts(); addWave(g, SkillId.NineTailorsWay, g.player, Transform.x[g.player]!, Transform.z[g.player]!, CAST.to, CAST.waveSpeed, P.burnt * CAST.damagePerFlame * KINDNESS.saidTwice.nine * power(g), CAST.lastPush, 0, HitFlag.Heavy); }
export function castHit(g: Game, t: number) { if (castLast) burstHums(g, t, 1); else addHum(g, t, 1); }

// ---------------------------------------------------------------------------------------------

/** What reached him since the last step: it breaks a ring, stops the nine, and is counted in the leathers. */
function listen(g: Game) {
  const e = g.player, ev = g.events;
  while (news!.next()) {
    const i = news!.i;
    if (ev.type[i] !== Ev.Hit || ev.a[i] !== e || ev.c[i]! & HitFlag.Burn) continue;
    const v = ev.v[i]!, by = ev.b[i]!;
    if (ringsOn(g) > 0) {
      W.rings--;
      g.events.emit(Ev.WayDone, e, 1, SkillId.NineTailorsWay, Transform.x[e], 0, Transform.z[e], W.rings);
    }
    if (P.act === SkillId.NineTailors && W.strokes > 0 && v >= Health.max[e]! * CAST.stops) W.stopped = true;
    if (inHush(Transform.x[e]!, Transform.z[e]!, g.time)) {
      W.held += v * (1 / HUSH.lets - 1);
      if (knack(g, Knack.way) && isFoe(g, by)) addHum(g, by, KNACK.wool.hums);
    }
  }
}
/** Share of a blow that reaches him because of all this. */
export function letsThrough(g: Game): number {
  const e = g.player;
  return (ringsOn(g) > 0 ? CAST.lets : 1) * (inHush(Transform.x[e]!, Transform.z[e]!, g.time) ? HUSH.lets : 1);
}
export function stepWays(g: Game, dt: number) {
  if (news) listen(g);
  for (let i = 0; i < LANE.most; i++) if (lane.on[i]) stepLane(g, i, dt);
  stepHush(g);
}
export function afterWays(g: Game) { stepBack(g); stepHeight(g); }
export function resetWays(g: Game | null) {
  if (g) {
    news = g.events.reader(); // alloc-ok: at a door, and on getting up again
    putDown(g); const z = g.world.deref(W.leathers); if (z >= 0) g.world.kill(z);
    if (W.high !== 0 && g.player >= 0) lift(g, 0);
  }
  Object.assign(W, clean); lane.on.fill(0); met.fill(0); hush.until = 0; // alloc-ok: the same
}
