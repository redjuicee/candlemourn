/**
 * The Ringer: a bell on a pole. Nearly every blow leaves a hum on whoever it hits; Peal and the ninth of the Nine Tailors burst them.
 * The hums are kept here, by body, and drawn by fx/kits/ringer.ts.
 *
 * What it tells the effects beside the usual: Ev.Impact of SkillId.Hum is a burst (b: how many, v: how far it splashes) or, with v = 0,
 * hums that pass on from a finished one (from x/z, along dx/dz, to body a). Ev.Impact of the Passing Bell has b = 0 when it is hung, then the number of the stroke.
 */
import { MAX_ENTITIES } from '../../../core/ecs.ts';
import { Ev, HitFlag, type EventReader } from '../../../core/events.ts';
import { clamp } from '../../../core/math.ts';
import { clipLength, play, playFor } from '../../anim.ts';
import { Anim, Corpse, Fighter, Health, Model, Motion, Transform } from '../../components.ts';
import { stun } from '../../damage.ts';
import { FIND, Find, worth } from '../../data/finds.ts';
import { EFFECT, EffectBit, hasEffect } from '../../data/items.ts';
import { BACKSTROKE, HUM, MUFFLE, NINE_TAILORS, PASSING_BELL, PEAL, RINGER, RINGER_EFFECT, SALLY, TOLL } from '../../data/ringer.ts';
import { KNACK, Knack, knack, lasts } from '../../data/trade.ts';
import { KINDNESS, Kind } from '../../data/nights.ts';
import { CHRISM, HITSTOP, LANTERN, isBoss } from '../../data/skills.ts';
import type { Game } from '../../game.ts';
import { Bar, ClassId, Clip, ModelId, Side, SkillId } from '../../ids.ts';
import { fighters } from '../../spatial.ts';
import { addWave, collectArc, collectCircle, collectLine, hitStop, hits, shake, strike } from '../../systems/combat.ts';
import { mul } from '../boons.ts';
import type { Kit } from '../kit.ts';
import { burnAll, cool, isFoe, lateGuest, nearestFirst, spend, warmHands } from '../skills.ts';
import { P, fireMul, gainFlame } from '../state.ts';
import { way } from '../way.ts';
import { CARRIED, CAST, HUSH, LANE, ROPE_UP } from '../../data/ways_ringer.ts';
import { afterWays, beginCast, castAgain, castHit, downTheLane, layLeathers, letsThrough, resetWays, ringCast, ropeDown, ropeOver, runRope, stepWays, takeUp, upTheRope } from './ringer_ways.ts';

const TOLLS = [Clip.reap1, Clip.reap2, Clip.reap3] as const;
const has = (g: Game, k: number) => g.run.gifts[k]! > 0;
/** A Heavier Bell, Through the Wall, And One for Luck. */
const bellRadius = (g: Game) => PASSING_BELL.radius * (has(g, Kind.heavierBell) ? KINDNESS.heavierBell.wide : 1);
const rushLength = (g: Game) => (has(g, Kind.throughTheWall) ? KINDNESS.throughTheWall.length : SALLY.length);
const tollsOf = (g: Game) => NINE_TAILORS.tolls + (has(g, Kind.oneForLuck) ? 1 : 0);

/** What only he has to remember. */
const M = {
  /** Until when he is muffled (0: he is not), what has been held back, his own armour, and the one he wears meanwhile. */
  muffledUntil: 0, held: 0, armor: 0, thick: -1,
  /** Sally: when in the action the bell came down (0: he is still running), and which run it is. */
  slamAt: 0, run: 0, against: false,
  /** Nine Tailors: strokes made, the Flame that went in, and whether the ring that is out bursts what it meets. */
  strokes: 0, flame: 0, last: false,
  /** How many have burst in the ring that is out. */
  bursts: 0,
  /** Where he was a step ago in a Backstroke. */
  stepX: 0, stepZ: 0, stepping: false,
  /** The blow that lands a second time (Late Guest). */
  againAt: 0, againSwing: 0, againX: 0, againZ: 0, againDx: 0, againDz: 0,
  /** Both Ends of the Rope: when the third blow rings again, from the same place. */
  bothAt: 0, bothX: 0, bothZ: 0, bothDx: 0, bothDz: 0,
  /** What Said Twice does to a Muffle (its ring goes out twice) and where the last Sally came down. */
  ringTwice: 0, slamX: 0, slamZ: 0,
  /** Olive Merrin's Choir Ring: he is still holding it, and how much has gathered (1 all of it). */
  holding: false, far: 1, hard: 1,
};
const clean = { ...M };
/** Bells in their frames, until when they hang, the next stroke of each and how many it has made. The second place is for one that was hung by itself. */
const BELLS = 2, bells = new Int32Array(BELLS), bellFrom = new Float64Array(BELLS), bellUntil = new Float64Array(BELLS), bellNext = new Float64Array(BELLS), bellStrokes = new Int32Array(BELLS);

/** Hums by body: how many, until when, and whose they are, because a body's number is used again. */
const hum = new Uint8Array(MAX_ENTITIES), humUntil = new Float64Array(MAX_ENTITIES), humOn = new Int32Array(MAX_ENTITIES);
/** The run or step in which a body was last touched, and the splash that is still to come. */
const touched = new Int32Array(MAX_ENTITIES), splash = new Float32Array(MAX_ENTITIES), splashed = new Int32Array(256);
const beside = new Int32Array(64), spot = new Float32Array(2);
let splashes = 0, news: EventReader | null = null;

/** How many hums a body carries now. */
export const humsOn = (g: Game, e: number) => (hum[e]! > 0 && humUntil[e]! > g.time && humOn[e] === g.world.ref(e) ? hum[e]! : 0);
/** Seconds that they still last. */
export const humLeft = (g: Game, e: number) => humUntil[e]! - g.time;
/** Whether he is muffled, and how much of it is left, 0 to 1. */
export const muffled = (g: Game) => (M.muffledUntil > g.time ? (M.muffledUntil - g.time) / MUFFLE.time : 0);
/** A bell in its frame, or -1. There may be a second one (`i` 1) when it was Said Twice. */
export const hangingBell = (g: Game, i = 0) => (bells[i] === 0 ? -1 : g.world.deref(bells[i]!));
/** Whether he is in the middle of a Sally. */
export const rushing = () => P.act === SkillId.Sally && M.slamAt === 0;

export function addHum(g: Game, e: number, n: number) {
  // None more: those that are there last a little longer.
  if (n === 0) { if (humsOn(g, e) > 0) humUntil[e] = Math.max(humUntil[e]!, g.time + 1.5); return; }
  if (!isFoe(g, e)) return;
  const long = hasEffect(g.ps, EffectBit.longHum), most = long ? RINGER_EFFECT.longHum.most : HUM.most;
  hum[e] = Math.min(most, humsOn(g, e) + n);
  humOn[e] = g.world.ref(e);
  humUntil[e] = g.time + (long ? RINGER_EFFECT.longHum.time : HUM.time);
}

export const ringer: Kit = {
  cls: ClassId.Ringer, model: ModelId.Ringer,
  bar: [SkillId.Toll, SkillId.Peal, SkillId.PassingBell, SkillId.Muffle, SkillId.Sally, SkillId.NineTailors, SkillId.Backstroke, SkillId.Chrism],
  hp: RINGER.hp, hpPerLevel: RINGER.hpPerLevel, step: BACKSTROKE, start: TOLL.start, memory: TOLL.memory, chain: 3,
  /** Slower while he is muffled. */
  get speed() { return M.muffledUntil > 0 ? RINGER.speed * MUFFLE.walk : RINGER.speed; },
  numbers: [
    { cost: 0, cooldown: 0 }, { cost: PEAL.cost, cooldown: PEAL.total }, { cost: PASSING_BELL.cost, cooldown: PASSING_BELL.cooldown }, { cost: MUFFLE.cost, cooldown: MUFFLE.cooldown },
    { cost: SALLY.cost, cooldown: SALLY.cooldown }, { cost: NINE_TAILORS.least, cooldown: NINE_TAILORS.cooldown }, { cost: 0, cooldown: BACKSTROKE.recharge }, { cost: 0, cooldown: CHRISM.cooldown },
  ],
  ways: [null, { cost: LANE.cost, cooldown: LANE.total }, { cost: CARRIED.cost, cooldown: CARRIED.cooldown }, { cost: HUSH.cost, cooldown: HUSH.cooldown }, { cost: ROPE_UP.cost, cooldown: ROPE_UP.cooldown }, { cost: CAST.least, cooldown: CAST.cooldown }],
  contact(skill) {
    if (skill === SkillId.PassingBell && way[Bar.Q]) return CARRIED.contact;
    if (skill === SkillId.Muffle && way[Bar.W]) return HUSH.contact;
    if (skill === SkillId.Sally && way[Bar.E]) return ROPE_UP.time;
    if (skill === SkillId.NineTailors && way[Bar.R]) return CAST.first;
    switch (skill) { case SkillId.Toll: return TOLL.contact[P.swing]!; case SkillId.Peal: return PEAL.contact; case SkillId.PassingBell: return PASSING_BELL.contact; case SkillId.Muffle: return MUFFLE.contact; case SkillId.Sally: return P.dashLeft / SALLY.speed; default: return NINE_TAILORS.first; }
  },
  total(skill) {
    if (skill === SkillId.PassingBell && way[Bar.Q]) return CARRIED.total;
    if (skill === SkillId.Muffle && way[Bar.W]) return HUSH.total;
    if (skill === SkillId.Sally && way[Bar.E]) return ropeOver();
    switch (skill) { case SkillId.Toll: return TOLL.total[P.swing]!; case SkillId.Peal: return PEAL.total; case SkillId.PassingBell: return PASSING_BELL.total; case SkillId.Muffle: return MUFFLE.total; case SkillId.Sally: return M.slamAt + SALLY.after; default: return NINE_TAILORS.first; }
  },
  begin(g, skill) {
    const e = g.player;
    P.twice = false;
    if (way[Bar.Second] && skill === SkillId.Peal) { playFor(e, ModelId.Ringer, Clip.lance, LANE.total, 0.06); return LANE.length; }
    if (way[Bar.Q] && skill === SkillId.PassingBell) { playFor(e, ModelId.Ringer, Clip.censer, CARRIED.total, 0.06); return CARRIED.radius; }
    if (way[Bar.W] && skill === SkillId.Muffle) { playFor(e, ModelId.Ringer, Clip.censer, HUSH.total, 0.06); return HUSH.radius; }
    if (way[Bar.E] && skill === SkillId.Sally) return upTheRope(g);
    if (way[Bar.R] && skill === SkillId.NineTailors) { beginCast(); return CAST.to; }
    switch (skill) {
      case SkillId.Toll: P.twice = lateGuest(g); playFor(e, ModelId.Ringer, TOLLS[P.swing]!, TOLL.total[P.swing]!, 0.06); return P.swing === 2 ? TOLL.ahead + TOLL.range[2]! : TOLL.range[P.swing]!;
      case SkillId.Peal: {
        const k = worth(g.ps, Find.holdIt), H = FIND.holdIt;
        // The ring that is still out keeps what it had.
        if (k <= 0) { M.far = 1; M.hard = 1; }
        M.holding = k > 0;
        playFor(e, ModelId.Ringer, Clip.lance, k > 0 ? PEAL.total + H.full + H.waits : PEAL.total, 0.06);
        return PEAL.radius * (k > 0 ? H.far[1]! : 1);
      }
      case SkillId.PassingBell: playFor(e, ModelId.Ringer, Clip.censer, PASSING_BELL.total, 0.06); return bellRadius(g);
      case SkillId.Muffle: play(e, Clip.snuff, 1, 0.1, true, true); return MUFFLE.radius;
      case SkillId.Sally: return beginSally(g);
      default: M.strokes = 0; if (nineIsOne()) playFor(e, ModelId.Ringer, Clip.dawnfall, nineTotal, 0.08); return NINE_TAILORS.to;
    }
  },
  stepped(_g, x, z) { M.stepX = x; M.stepZ = z; M.stepping = true; M.run++; },
  follows: (skill) => skill === SkillId.Peal && way[Bar.Second] === 1,
  into: (_g, skill) => (skill === SkillId.Toll ? TOLL.step[P.swing]! : 0),
  runs: (skill) => (skill === SkillId.Peal && M.holding) || skill === SkillId.NineTailors || (skill === SkillId.Sally && (way[Bar.E] ? !ropeDown() : M.slamAt === 0)),
  run: (g, skill, held, dt) => (skill === SkillId.Peal ? holdPeal(g, held, dt) : skill === SkillId.Sally ? (way[Bar.E] ? runRope(g, dt) : runSally(g, dt)) : way[Bar.R] ? ringCast(g, dt) : ringNine(g, dt)),
  shortest: (skill) => (skill === SkillId.NineTailors && way[Bar.R] ? CAST.first + 0.05 : skill === SkillId.NineTailors ? NINE_TAILORS.first + NINE_TAILORS.every * (NINE_TAILORS.tolls - 1) + 0.05 : Infinity),
  walks: (skill) => (skill === SkillId.Peal && M.holding ? FIND.holdIt.walk : skill === SkillId.NineTailors && way[Bar.R] === 0 ? NINE_TAILORS.walk : 0),
  /** Muffled, he holds the bell in both arms like a child, whether he walks or stands. */
  gait(g, v) { if (M.muffledUntil <= 0) return false; play(g.player, Clip.snuff, v / MUFFLE.tread, 0.14, true); return true; },
  ended(g, skill) {
    M.holding = false;
    if (skill === SkillId.Sally) Motion.ghost[g.player] = 0;
    // Tully Sparrow's Pie Boots: a small ring where he lands. It leaves a hum on whoever it meets, as his rings do.
    const k = skill === SkillId.Backstroke ? worth(g.ps, Find.ringHome) : 0, R = FIND.ringHome;
    if (k > 0 && !g.home.inside) { g.events.emit(Ev.Find, g.player, -1, Find.ringHome, Transform.x[g.player], 0, Transform.z[g.player], R.radius); addWave(g, SkillId.Muffle, g.player, Transform.x[g.player]!, Transform.z[g.player]!, R.radius, MUFFLE.waveSpeed, R.damage * k * Fighter.power[g.player]!, R.push, 0, 0); }
  },
  land,
  /** Said Twice: a second bell; the ring of the muffled one twice; Sally comes down again where it did; a last stroke for all of them. */
  again(g, skill) {
    const e = g.player;
    if (skill === SkillId.NineTailors && way[Bar.R]) { castAgain(g); return; }
    if ((skill === SkillId.PassingBell && way[Bar.Q]) || (skill === SkillId.Muffle && way[Bar.W])) { land(g, skill); return; }
    if (skill === SkillId.Sally && way[Bar.E]) { comeDown(g, M.slamX, M.slamZ, ROPE_UP.damage, ROPE_UP.radius, SkillId.SallyWay, 1); return; }
    switch (skill) {
      case SkillId.PassingBell: hangBell(g, 1); return;
      case SkillId.Muffle: M.ringTwice = P.free; return;
      case SkillId.Sally: comeDown(g, M.slamX, M.slamZ, SALLY.damage * slamHarder(g)); return;
      case SkillId.NineTailors: M.last = true; M.bursts = 0; addWave(g, skill, e, Transform.x[e]!, Transform.z[e]!, NINE_TAILORS.to, NINE_TAILORS.waveSpeed, P.burnt * NINE_TAILORS.damagePerFlame * KINDNESS.saidTwice.nine * Fighter.power[e]! * fireMul(g), NINE_TAILORS.lastPush, 0, HitFlag.Heavy); shake(g, 0.4, 0.3); return;
      default: land(g, skill);
    }
  },
  before(g, dt) {
    if (splashes > 0) landSplashes(g);
    stepWays(g, dt);
    stepMuffle(g);
    for (let i = 0; i < BELLS; i++) stepBell(g, i, dt);
    if (M.bothAt > 0 && g.time >= M.bothAt) { M.bothAt = 0; toll(g, 2, M.bothX, M.bothZ, M.bothDx, M.bothDz, false); }
    if (M.againAt > 0 && g.time >= M.againAt) { M.againAt = 0; toll(g, M.againSwing, M.againX, M.againZ, M.againDx, M.againDz, true); }
  },
  after(g) { if (M.stepping) goThrough(g); afterWays(g); },
  waveHit,
  death(g, e) {
    const n = humsOn(g, e);
    hum[e] = 0;
    const heirs = (hasEffect(g.ps, EffectBit.lastToll) ? RINGER_EFFECT.lastToll.heirs : 0) + (has(g, Kind.itCarries) ? 1 : 0);
    if (n > 0 && heirs > 0) passOn(g, e, n, heirs);
    // Perpetua Gill's Doorbell: a small Peal of their own, from where they went out.
    const k = worth(g.ps, Find.ringOut), O = FIND.ringOut;
    if (n > 0 && k > 0 && Fighter.side[e] === Side.Dead && addWave(g, SkillId.Peal, g.player, Transform.x[e]!, Transform.z[e]!, O.radius, PEAL.waveSpeed, PEAL.perHum * n * O.share * k * mul[Bar.Second]! * Fighter.power[g.player]! * fireMul(g), PEAL.push, 0, 0)) g.events.emit(Ev.Find, e, n, Find.ringOut, Transform.x[e], 0, Transform.z[e], O.radius);
  },
  reset(g) {
    resetWays(g);
    if (g && g.player >= 0) cover(g, 1);
    if (g) { for (let i = 0; i < BELLS; i++) takeBell(g, i); news = g.events.reader(); } // alloc-ok: only on a new game, on getting up again and at a door
    Object.assign(M, clean); bells.fill(0); hum.fill(0); splash.fill(0); splashes = 0; touched.fill(0); // alloc-ok: the same
  },
};

// ------------------------------------------------------------------------------------------- blows

/** What is left of his own Peal when the others ring for him. */
const ownPeal = (g: Game) => (worth(g.ps, Find.ringOut) > 0 ? FIND.ringOut.own : 1);
/** Whether the Peal he holds is all there. */
export const gathered = () => M.holding && P.t >= PEAL.contact + FIND.holdIt.full;
/** He has the button down: it gathers. Let go, it rings, and the rest of the blow is as it always is. */
function holdPeal(g: Game, held: boolean, dt: number): boolean {
  const H = FIND.holdIt, k = worth(g.ps, Find.holdIt);
  P.t += dt;
  const all = clamp((P.t - PEAL.contact) / H.full, 0, 1);
  // It is seen to gather, and once, when it is all there, said: he may let go now, or go on waiting for the right moment.
  if (P.t < PEAL.contact || (held && P.t < PEAL.contact + H.full + H.waits)) { if (P.t >= PEAL.contact && (all < 1 ? g.tick % 6 === 0 : P.t - dt < PEAL.contact + H.full)) g.events.emit(Ev.Find, g.player, -1, Find.holdIt, Transform.x[g.player], 0, Transform.z[g.player], all < 1 ? -0.2 - 0.7 * all : -1); return true; }
  M.holding = false; M.far = H.far[0]! + (H.far[1]! - H.far[0]!) * all; M.hard = (H.hard[0]! + (H.hard[1]! - H.hard[0]!) * all) * (0.5 + 0.5 * k);
  if (!held && P.buf === SkillId.Peal) P.buf = 0;
  P.t = PEAL.contact; P.fired = true; Motion.vx[g.player] = 0; Motion.vz[g.player] = 0;
  // However long he stood with it, it is let go in one swing.
  playFor(g.player, ModelId.Ringer, Clip.lance, PEAL.total * 0.65, 0.04);
  g.events.emit(Ev.Find, g.player, -1, Find.holdIt, Transform.x[g.player], 0, Transform.z[g.player], all);
  land(g, SkillId.Peal);
  return true;
}

/** The blow of the present action. */
function land(g: Game, act: number) {
  const e = g.player, { ps } = g, x = Transform.x[e]!, z = Transform.z[e]!;
  switch (act) {
    case SkillId.Toll: {
      toll(g, P.swing, x, z, P.dirX, P.dirZ, false);
      if (P.twice) { M.againAt = g.time + EFFECT.lateGuest.after; M.againSwing = P.swing; M.againX = x; M.againZ = z; M.againDx = P.dirX; M.againDz = P.dirZ; }
      if (P.swing === 2 && has(g, Kind.bothEnds)) { M.bothAt = g.time + KINDNESS.bothEnds.again; M.bothX = x; M.bothZ = z; M.bothDx = P.dirX; M.bothDz = P.dirZ; }
      return;
    }
    case SkillId.Peal: {
      if (way[Bar.Second]) { M.bursts = 0; downTheLane(g); return; }
      spend(g, ps.cost[SkillId.Peal]!);
      // How much is humming decides how hard the world shakes.
      const wide = PEAL.radius * M.far, n = collectCircle(g, Side.Mourner, x, z, wide), hard = M.hard * ownPeal(g);
      let all = 0;
      for (let i = 0; i < n; i++) all += humsOn(g, hits[i]!);
      M.last = false; M.bursts = 0;
      addWave(g, SkillId.Peal, e, x, z, wide, PEAL.waveSpeed, PEAL.damage * hard * mul[Bar.Second]! * Fighter.power[e]! * fireMul(g), PEAL.push, 0, 0);
      // And comes back in: hurts as if one hum had burst, and leaves one.
      if (has(g, Kind.fullCircles)) {
        const seconds = PEAL.radius / PEAL.waveSpeed;
        addWave(g, SkillId.Peal, e, x, z, PEAL.radius, PEAL.waveSpeed, (PEAL.damage + PEAL.perHum) * KINDNESS.fullCircles.share * mul[Bar.Second]! * Fighter.power[e]! * fireMul(g), 0, 0, 0, seconds, true);
        const i = g.events.emit(Ev.Kind, -1, -1, Kind.fullCircles, x, 0, z, PEAL.radius); g.events.w[i] = seconds;
      }
      if (all > 0) { const k = Math.min(1, all / 18); hitStop(g, HITSTOP.light + (HITSTOP.heavy - HITSTOP.light) * k); shake(g, 0.14 + 0.42 * k, 0.18 + 0.2 * k); }
      return; // The ring announces itself.
    }
    case SkillId.PassingBell: if (way[Bar.Q]) { takeUp(g); return; } spend(g, ps.cost[SkillId.PassingBell]!); cool(g, SkillId.PassingBell); hangBell(g, 0); return;
    case SkillId.Muffle: {
      if (way[Bar.W]) { layLeathers(g); return; }
      spend(g, ps.cost[SkillId.Muffle]!); cool(g, SkillId.Muffle);
      if (M.muffledUntil <= 0) { M.held = 0; if (news) while (news.next()) { /* what came before does not count */ } }
      M.muffledUntil = g.time + MUFFLE.time;
      stepMuffle(g);
      return;
    }
  }
}

/** One blow of the left button. `again`: the second knock of the Late Guest, which gives nothing and only hurts. */
function toll(g: Game, s: number, x: number, z: number, dx: number, dz: number, again: boolean) {
  const e = g.player, heavy = s === 2, cx = heavy ? x + dx * TOLL.ahead : x, cz = heavy ? z + dz * TOLL.ahead : z, size = TOLL.range[s]!, two = worth(g.ps, Find.twoHums), power = Fighter.power[e]! * (1 + FIND.twoHums.harder * two), hums = two > 0 ? 1 + FIND.twoHums.hums : 1;
  const n = heavy ? collectCircle(g, Side.Mourner, cx, cz, size) : collectArc(g, Side.Mourner, x, z, Math.atan2(dx, dz), size, TOLL.arc);
  let struck = 0;
  nearestFirst(n, cx, cz, TOLL.full[s]!);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, ox = Transform.x[t]! - x, oz = Transform.z[t]! - z, d = Math.sqrt(ox * ox + oz * oz) || 1;
    if (strike(g, e, t, TOLL.damage[s]! * mul[Bar.Main]! * power * (i < TOLL.full[s]! ? 1 : TOLL.rest[s]!), heavy && i < TOLL.full[s]! ? HitFlag.Heavy : 0, ox / d, oz / d, TOLL.push[s]!) <= 0) continue;
    struck++;
    if (!again) addHum(g, t, hums);
  }
  if (struck > 0 && !again) {
    gainFlame(g, TOLL.flame + (struck - 1) * TOLL.flameRest);
    hitStop(g, heavy ? HITSTOP.heavy : HITSTOP.light * 1.3);
    if (heavy) warmHands(g, struck);
    if (two > 0) g.events.emit(Ev.Find, e, -1, Find.twoHums, cx, 0, cz, size);
  }
  if (heavy && !again) shake(g, struck > 0 ? 0.2 : 0.1, 0.16);
  const i = g.events.emit(Ev.Impact, e, s, SkillId.Toll, cx, 0, cz, size);
  g.events.dx[i] = dx; g.events.dz[i] = dz;
}

/** One of his rings has reached a body. Peal and the ninth stroke burst what hums; the other strokes leave a hum. */
function waveHit(g: Game, skill: number, t: number, inward: boolean) {
  if (inward) { addHum(g, t, KINDNESS.fullCircles.hums); return; }
  if (skill === SkillId.NineTailorsWay) { castHit(g, t); return; }
  if (skill === SkillId.Peal || (skill === SkillId.NineTailors && M.last)) { burst(g, t, skill === SkillId.Peal ? mul[Bar.Second]! * M.hard * ownPeal(g) : 1); return; }
  addHum(g, t, 1);
}

/** The same for the other ways (ringer_ways.ts): a new stroke begins, and what it does to one body. */
export function startBursts() { M.bursts = 0; }
export const burstHums = (g: Game, t: number, times: number) => burst(g, t, times);
/** Every hum on a body at once. Called while a ring goes round: `hits` belongs to the ring, so nothing here may collect. */
function burst(g: Game, t: number, times: number) {
  const n = humsOn(g, t), e = g.player;
  if (n === 0) return;
  const x = Transform.x[t]!, z = Transform.z[t]!, dx = x - Transform.x[e]!, dz = z - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz) || 1;
  const whole = M.bursts++ < PEAL.full, amount = PEAL.perHum * times * n * Fighter.power[e]! * fireMul(g) * (whole ? 1 : PEAL.rest);
  if (!g.world.has(t, Corpse)) strike(g, e, t, amount, whole && n > 1 ? HitFlag.Heavy : 0, dx / d, dz / d, PEAL.pushPerHum * n);
  // Whoever is finished by it still hums, for Mossy Tarn's Ear Flaps; `death` takes it off.
  if (!g.world.has(t, Corpse)) hum[t] = 0;
  const near = fighters.near(x, z, PEAL.splashRadius + 0.5, beside);
  let left: number = PEAL.splashMost;
  for (let i = 0; i < near && left > 0; i++) {
    const b = beside[i]!;
    if (b === t || !isFoe(g, b)) continue;
    if (splash[b] === 0) { if (splashes >= splashed.length) break; splashed[splashes++] = g.world.ref(b); }
    splash[b] = splash[b]! + amount * PEAL.splash;
    left--;
  }
  const i = g.events.emit(Ev.Impact, t, n, SkillId.Hum, x, 0, z, PEAL.splashRadius);
  g.events.dx[i] = dx / d; g.events.dz[i] = dz / d;
}

/** What the bursts did to those beside them, a step later and in one blow each. */
function landSplashes(g: Game) {
  const n = splashes, e = g.player;
  splashes = 0;
  for (let i = 0; i < n; i++) {
    const t = g.world.deref(splashed[i]!);
    if (t < 0) continue;
    const amount = splash[t]!;
    splash[t] = 0;
    if (isFoe(g, t)) strike(g, e, t, amount, 0, 0, 0, 0);
  }
}

/** Mossy Tarn's Ear Flaps, and It Carries: the hums of a finished one go to the nearest. */
function passOn(g: Game, from: number, n: number, heirs: number) {
  const x = Transform.x[from]!, z = Transform.z[from]!, found = fighters.near(x, z, RINGER_EFFECT.lastToll.reach, beside);
  for (let k = 0; k < heirs; k++) {
    let best = -1, bestD = Infinity;
    for (let i = 0; i < found; i++) {
      const t = beside[i]!;
      if (t < 0 || t === from || !isFoe(g, t)) continue;
      const d = (Transform.x[t]! - x) ** 2 + (Transform.z[t]! - z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best < 0) return;
    const t = beside[best]!;
    beside[best] = -1;
    addHum(g, t, n);
    const i = g.events.emit(Ev.Impact, t, n, SkillId.Hum, x, 0, z, 0);
    g.events.dx[i] = Transform.x[t]! - x; g.events.dz[i] = Transform.z[t]! - z;
  }
}

// ----------------------------------------------------------------------------------- Passing Bell

function takeBell(g: Game, i: number) {
  const b = hangingBell(g, i);
  if (b >= 0 && Model.id[b] === ModelId.BellFrame) g.world.kill(b);
  bells[i] = 0;
}

function hangBell(g: Game, i: number) {
  const e = g.player, { world } = g, ahead = i === 0 ? 0.95 : -1.6;
  takeBell(g, i);
  let x = Transform.x[e]! + P.dirX * ahead, z = Transform.z[e]! + P.dirZ * ahead;
  if (!g.nav.free(x, z, 0.35) || !g.nav.sight(Transform.x[e]!, Transform.z[e]!, x, z)) { x = Transform.x[e]!; z = Transform.z[e]!; }
  const b = world.spawn();
  if (b >= 0) {
    world.add(b, Transform); world.add(b, Model); world.add(b, Anim);
    Transform.x[b] = Transform.px[b] = x; Transform.y[b] = Transform.py[b] = Transform.y[e]!; Transform.z[b] = Transform.pz[b] = z;
    Transform.rot[b] = Transform.prot[b] = Math.atan2(P.dirX, P.dirZ);
    Model.id[b] = ModelId.BellFrame; Model.scale[b] = 0.2; Model.seed[b] = 0.5; Model.flame[b] = 0;
    Anim.rate[b] = 1; Anim.loop[b] = 1; Anim.blend[b] = 1;
    // It swings there and back in two strokes, and is at the end of its swing when it strikes.
    play(b, Clip.idle, 1, 0, true);
    Anim.time[b] = PASSING_BELL.every - PASSING_BELL.first;
    bells[i] = world.ref(b);
  }
  bellFrom[i] = g.time; bellUntil[i] = g.time + PASSING_BELL.life + lasts(g); bellNext[i] = g.time + PASSING_BELL.first; bellStrokes[i] = 0;
  g.events.emit(Ev.Impact, b, 0, SkillId.PassingBell, x, 0, z, bellRadius(g));
}

function stepBell(g: Game, i: number, dt: number) {
  if (bells[i] === 0) return;
  const b = hangingBell(g, i), left = bellUntil[i]! - g.time;
  if (b < 0 || left <= 0) { takeBell(g, i); return; }
  Model.scale[b] = 0.2 + 0.8 * clamp((g.time - bellFrom[i]!) / PASSING_BELL.rise, 0, 1);
  Model.dissolve[b] = clamp(1 - left / PASSING_BELL.fade, 0, 1);
  if (hasEffect(g.ps, EffectBit.walkingBell)) follow(g, b, dt, i);
  if (g.time < bellNext[i]! || left < PASSING_BELL.fade) return;
  bellNext[i] = bellNext[i]! + PASSING_BELL.every; bellStrokes[i]!++;
  const e = g.player, x = Transform.x[b]!, z = Transform.z[b]!, radius = bellRadius(g), amount = PASSING_BELL.damage * (i === 0 ? 1 : KINDNESS.saidTwice.share) * (has(g, Kind.heavierBell) ? KINDNESS.heavierBell.harder : 1) * mul[Bar.Q]! * Fighter.power[e]! * fireMul(g);
  const n = collectCircle(g, Side.Mourner, x, z, radius);
  for (let k = 0; k < n; k++) if (strike(g, e, hits[k]!, amount, 0, 0, 0, 0) > 0) addHum(g, hits[k]!, 1);
  g.events.emit(Ev.Impact, b, bellStrokes[i], SkillId.PassingBell, x, 0, z, radius);
}

/** Harl Pike's Rope Gloves: the bell comes along, a step and a half behind. */
function follow(g: Game, b: number, dt: number, i: number) {
  const E = RINGER_EFFECT.walkingBell, dx = Transform.x[g.player]! - Transform.x[b]!, dz = Transform.z[g.player]! - Transform.z[b]!, d = Math.sqrt(dx * dx + dz * dz);
  const apart = E.apart + i * 1.2;
  if (d <= apart) return;
  const go = Math.min(d - apart, E.speed * dt), x = Transform.x[b]! + (dx / d) * go, z = Transform.z[b]! + (dz / d) * go;
  if (g.nav.resolve(x, z, 0.3, spot)) { Transform.x[b] = spot[0]!; Transform.z[b] = spot[1]!; } else { Transform.x[b] = x; Transform.z[b] = z; }
  Transform.y[b] = Transform.y[g.player]!;
}

// ----------------------------------------------------------------------------------- Half-Muffled

/** His armour so much thicker that only this share of a blow gets through, on top of whatever he wears; 1 gives him his own back. */
function cover(g: Game, lets: number) {
  const e = g.player, now = Health.armor[e]!;
  if (lets >= 1) { if (M.thick >= 0 && now === M.thick) Health.armor[e] = M.armor; M.thick = -1; return; }
  // Something else has written it since: that is his own.
  if (M.thick < 0 || now !== M.thick) M.armor = now;
  Health.armor[e] = 1 - (1 - M.armor) * lets; M.thick = Health.armor[e]!;
}
/**
 * While he is muffled his armour is thicker, he weighs as much as a wall, and what is kept off him is counted from the blows that reach him.
 * His own armour is looked at again whenever something else has written it (a new thing worn).
 */
function stepMuffle(g: Game) {
  const e = g.player;
  if (M.muffledUntil <= 0) { Motion.mass[e] = RINGER.mass; cover(g, letsThrough(g)); return; }
  if (news) while (news.next()) {
    const i = news.i, { events } = g;
    if (events.type[i] !== Ev.Hit || events.a[i] !== e) continue;
    M.held += events.v[i]! * (1 / MUFFLE.lets - 1);
    // Wool in the Clapper: whoever it was hums.
    const by = events.b[i]!;
    if (knack(g, Knack.way) && isFoe(g, by) && !(events.c[i]! & HitFlag.Burn) && (Transform.x[by]! - Transform.x[e]!) ** 2 + (Transform.z[by]! - Transform.z[e]!) ** 2 < KNACK.wool.within ** 2) addHum(g, by, KNACK.wool.hums);
  }
  if (g.time < M.muffledUntil) {
    cover(g, MUFFLE.lets * letsThrough(g));
    Motion.mass[e] = RINGER.firm;
    return;
  }
  M.muffledUntil = 0;
  cover(g, letsThrough(g));
  Motion.mass[e] = RINGER.mass;
  const power = Fighter.power[e]!, amount = clamp(M.held * MUFFLE.gives, MUFFLE.least * power, MUFFLE.most * power) * mul[Bar.W]! * fireMul(g);
  M.held = 0;
  addWave(g, SkillId.Muffle, e, Transform.x[e]!, Transform.z[e]!, MUFFLE.radius, MUFFLE.waveSpeed, amount, MUFFLE.push, 0, HitFlag.Heavy);
  if (M.ringTwice > 0) { addWave(g, SkillId.Muffle, e, Transform.x[e]!, Transform.z[e]!, MUFFLE.radius, MUFFLE.waveSpeed, amount * M.ringTwice, MUFFLE.push, 0, HitFlag.Heavy, KINDNESS.saidTwice.after); M.ringTwice = 0; }
  hitStop(g, HITSTOP.light); shake(g, 0.12 + 0.3 * clamp(amount / (MUFFLE.most * power), 0, 1), 0.2);
}

// ------------------------------------------------------------------------------------------ Sally

function beginSally(g: Game): number {
  const e = g.player, dx = g.input.aimX - Transform.x[e]!, dz = g.input.aimZ - Transform.z[e]!;
  spend(g, g.ps.cost[SkillId.Sally]!); cool(g, SkillId.Sally);
  P.dashLeft = clamp(Math.sqrt(dx * dx + dz * dz), SALLY.shortest, rushLength(g));
  P.lastX = Transform.x[e]!; P.lastZ = Transform.z[e]!;
  M.slamAt = 0; M.against = false; M.run++;
  Motion.ghost[e] = 1;
  play(e, Clip.vigil, 1.2, 0.05, true, true);
  return P.dashLeft;
}

function runSally(g: Game, dt: number): boolean {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, dx = P.dirX, dz = P.dirZ;
  P.t += dt;
  if (P.t > dt * 1.5) {
    const went = (x - P.lastX) * dx + (z - P.lastZ) * dz;
    if (went < 0.25 * SALLY.speed * dt && P.dashLeft > 1e-3) M.against = true;
  }
  P.lastX = x; P.lastZ = z;
  const n = collectLine(g, Side.Mourner, x, z, dx, dz, SALLY.ahead, SALLY.width * (has(g, Kind.throughTheWall) ? KINDNESS.throughTheWall.width : 1));
  for (let i = 0; i < n; i++) {
    const t = hits[i]!;
    if (isBoss(Model.id[t]!)) { M.against = true; continue; }
    if (touched[t] !== M.run) { touched[t] = M.run; strike(g, e, t, SALLY.touch * Fighter.power[e]!, 0, dx, dz, 0); if (g.world.has(t, Corpse)) continue; }
    // He takes them with him.
    Motion.kx[t] = dx * SALLY.speed; Motion.kz[t] = dz * SALLY.speed;
    stun(g, t, 0.15);
  }
  if (M.against || P.dashLeft <= 1e-4) { slam(g); return true; }
  const d = Math.min(P.dashLeft, SALLY.speed * dt);
  P.dashLeft -= d;
  Motion.vx[e] = dx * (d / dt); Motion.vz[e] = dz * (d / dt);
  Transform.rot[e] = Math.atan2(dx, dz);
  return true;
}

const slamHarder = (g: Game) => (has(g, Kind.throughTheWall) ? KINDNESS.throughTheWall.harder : 1);
function slam(g: Game) {
  const e = g.player, x = Transform.x[e]! + P.dirX * SALLY.ahead * 0.8, z = Transform.z[e]! + P.dirZ * SALLY.ahead * 0.8, k = M.against ? SALLY.wall : 1, len = clipLength[ModelId.Ringer]![Clip.reap3]!;
  M.slamAt = Math.max(P.t, 0.01); P.fired = true; M.slamX = x; M.slamZ = z;
  Motion.ghost[e] = 0; Motion.vx[e] = 0; Motion.vz[e] = 0;
  play(e, Clip.reap3, (len * (1 - SALLY.slamFrom)) / SALLY.after, 0.04, false, true);
  Anim.time[e] = len * SALLY.slamFrom;
  comeDown(g, x, z, SALLY.damage * slamHarder(g) * k);
}
/** The bell comes down at (x, z). */
export function comeDown(g: Game, x: number, z: number, damage: number, radius: number = SALLY.radius, skill: number = SkillId.Sally, hums = 1) {
  // Up the Rope never meets a wall.
  if (skill !== SkillId.Sally) { M.against = false; M.slamX = x; M.slamZ = z; }
  const e = g.player, k = M.against ? SALLY.wall : 1, amount = damage * Fighter.power[e]! * fireMul(g), n = collectCircle(g, Side.Mourner, x, z, radius), down = knack(g, Knack.other) > 0;
  let struck = 0;
  if (down) M.bursts = 0;
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, ox = Transform.x[t]! - Transform.x[e]!, oz = Transform.z[t]! - Transform.z[e]!, d = Math.sqrt(ox * ox + oz * oz) || 1;
    if (touched[t] === M.run) { Motion.kx[t] = 0; Motion.kz[t] = 0; }
    if (strike(g, e, t, amount, HitFlag.Heavy, ox / d, oz / d, SALLY.push) <= 0) continue;
    struck++;
    addHum(g, t, hums);
    // Rung Down.
    if (down) burst(g, t, 1);
    if (!isBoss(Model.id[t]!) && !g.world.has(t, Corpse)) stun(g, t, SALLY.stun);
  }
  if (struck > 0) hitStop(g, HITSTOP.heavy);
  shake(g, (struck > 0 ? 0.32 : 0.18) * k, 0.22);
  const i = g.events.emit(Ev.Impact, e, M.against ? 1 : 0, skill, x, 0, z, radius);
  g.events.dx[i] = P.dirX; g.events.dz[i] = P.dirZ;
}

// ------------------------------------------------------------------------------------ Nine Tailors

const nineTotal = NINE_TAILORS.first + NINE_TAILORS.every * (NINE_TAILORS.tolls - 1) + NINE_TAILORS.after;
/** Whether his clip has all nine strokes in it. A short one is one stroke, and is played nine times. */
const nineIsOne = () => clipLength[ModelId.Ringer]![Clip.dawnfall]! > 2;

/** One stroke after another while he walks on slowly. All the Flame goes with the first. */
function ringNine(g: Game, dt: number): boolean {
  const e = g.player, N = NINE_TAILORS, tolls = tollsOf(g);
  P.t += dt;
  if (P.t >= nineTotal + (tolls - N.tolls) * KINDNESS.oneForLuck.again) return false;
  if (M.strokes >= tolls || P.t < N.first + N.every * M.strokes - 1e-4) return true;
  if (M.strokes === 0) {
    M.flame = burnAll(g, N.least); cool(g, SkillId.NineTailors);
    P.fired = true; P.gutterUntil = g.time + nineTotal + LANTERN.gutter;
  }
  if (M.strokes === N.tolls) { oneForLuck(g); return true; }
  const k = M.strokes / (N.tolls - 1), last = M.strokes === N.tolls - 1;
  M.strokes++; M.last = last; M.bursts = 0;
  if (!nineIsOne()) playFor(e, ModelId.Ringer, last ? Clip.dawnfall : M.strokes % 2 ? Clip.reap1 : Clip.reap2, last ? N.after + 0.2 : N.every, 0.05);
  addWave(g, SkillId.NineTailors, e, Transform.x[e]!, Transform.z[e]!, N.from + (N.to - N.from) * k, N.waveSpeed, M.flame * N.damagePerFlame * Fighter.power[e]! * fireMul(g), last ? N.lastPush : N.push, 0, last ? HitFlag.Heavy : 0);
  if (last) { hitStop(g, HITSTOP.heavy); shake(g, 0.6, 0.45); } else shake(g, 0.1 + 0.12 * k, 0.14);
  return true;
}
/** He could never remember where he had got to: a tenth, for everybody. */
function oneForLuck(g: Game) {
  const e = g.player, N = NINE_TAILORS, L = KINDNESS.oneForLuck, x = Transform.x[e]!, z = Transform.z[e]!;
  M.strokes++; M.last = true; M.bursts = 0;
  playFor(e, ModelId.Ringer, Clip.reap3, N.after + 0.35, 0.05);
  addWave(g, SkillId.NineTailors, e, x, z, L.radius, N.waveSpeed, M.flame * N.damagePerFlame * L.harder * Fighter.power[e]! * fireMul(g), N.lastPush, L.stun, HitFlag.Heavy);
  g.events.emit(Ev.Kind, -1, -1, Kind.oneForLuck, x, 0, z, L.radius);
  hitStop(g, HITSTOP.heavy); shake(g, 0.7, 0.5);
}

// -------------------------------------------------------------------------------------- Backstroke

/** Whoever he has gone through since the last step hums. Runs once more after the step has ended, when the last move has been made. */
function goThrough(g: Game) {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, dx = x - M.stepX, dz = z - M.stepZ, d = Math.sqrt(dx * dx + dz * dz);
  if (d > 1e-3) {
    const n = collectLine(g, Side.Mourner, M.stepX, M.stepZ, dx / d, dz / d, d, BACKSTROKE.width);
    for (let i = 0; i < n; i++) {
      const t = hits[i]!;
      if (touched[t] === M.run) continue;
      touched[t] = M.run;
      if (strike(g, e, t, BACKSTROKE.damage * Fighter.power[e]!, 0, dx / d, dz / d, 1.5) > 0) addHum(g, t, 1);
    }
  }
  M.stepX = x; M.stepZ = z;
  if (P.act !== SkillId.Backstroke) M.stepping = false;
}
