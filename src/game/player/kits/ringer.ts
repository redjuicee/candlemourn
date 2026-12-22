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
import { EFFECT, EffectBit, hasEffect } from '../../data/items.ts';
import { BACKSTROKE, HUM, MUFFLE, NINE_TAILORS, PASSING_BELL, PEAL, RINGER, RINGER_EFFECT, SALLY, TOLL } from '../../data/ringer.ts';
import { CHRISM, HITSTOP, LANTERN, isBoss } from '../../data/skills.ts';
import type { Game } from '../../game.ts';
import { ClassId, Clip, ModelId, Side, SkillId } from '../../ids.ts';
import { fighters } from '../../spatial.ts';
import { addWave, collectArc, collectCircle, collectLine, hitStop, hits, shake, strike } from '../../systems/combat.ts';
import type { Kit } from '../kit.ts';
import { cool, isFoe, lateGuest, nearestFirst, spend, warmHands } from '../skills.ts';
import { P, fireMul, gainFlame } from '../state.ts';

const TOLLS = [Clip.reap1, Clip.reap2, Clip.reap3] as const;

/** What only he has to remember. */
const M = {
  /** The bell in its frame, until when it hangs, its next stroke and how many it has made. */
  bell: 0, bellFrom: 0, bellUntil: 0, bellNext: 0, bellStrokes: 0,
  /** Until when he is muffled (0: he is not), what has been held back, his own armour, and the one he wears meanwhile. */
  muffledUntil: 0, held: 0, armor: 0, thick: 0,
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
};
const clean = { ...M };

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
/** The bell in its frame, or -1. */
export const hangingBell = (g: Game) => (M.bell === 0 ? -1 : g.world.deref(M.bell));
/** Whether he is in the middle of a Sally. */
export const rushing = () => P.act === SkillId.Sally && M.slamAt === 0;

function addHum(g: Game, e: number, n: number) {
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
  contact(skill) {
    switch (skill) { case SkillId.Toll: return TOLL.contact[P.swing]!; case SkillId.Peal: return PEAL.contact; case SkillId.PassingBell: return PASSING_BELL.contact; case SkillId.Muffle: return MUFFLE.contact; case SkillId.Sally: return P.dashLeft / SALLY.speed; default: return NINE_TAILORS.first; }
  },
  total(skill) {
    switch (skill) { case SkillId.Toll: return TOLL.total[P.swing]!; case SkillId.Peal: return PEAL.total; case SkillId.PassingBell: return PASSING_BELL.total; case SkillId.Muffle: return MUFFLE.total; case SkillId.Sally: return M.slamAt + SALLY.after; default: return NINE_TAILORS.first; }
  },
  begin(g, skill) {
    const e = g.player;
    P.twice = false;
    switch (skill) {
      case SkillId.Toll: P.twice = lateGuest(g); playFor(e, ModelId.Ringer, TOLLS[P.swing]!, TOLL.total[P.swing]!, 0.06); return P.swing === 2 ? TOLL.ahead + TOLL.range[2]! : TOLL.range[P.swing]!;
      case SkillId.Peal: playFor(e, ModelId.Ringer, Clip.lance, PEAL.total, 0.06); return PEAL.radius;
      case SkillId.PassingBell: playFor(e, ModelId.Ringer, Clip.censer, PASSING_BELL.total, 0.06); return PASSING_BELL.radius;
      case SkillId.Muffle: play(e, Clip.snuff, 1, 0.1, true, true); return MUFFLE.radius;
      case SkillId.Sally: return beginSally(g);
      default: M.strokes = 0; if (nineIsOne()) playFor(e, ModelId.Ringer, Clip.dawnfall, nineTotal, 0.08); return NINE_TAILORS.to;
    }
  },
  stepped(_g, x, z) { M.stepX = x; M.stepZ = z; M.stepping = true; M.run++; },
  into: (_g, skill) => (skill === SkillId.Toll ? TOLL.step[P.swing]! : 0),
  runs: (skill) => skill === SkillId.NineTailors || (skill === SkillId.Sally && M.slamAt === 0),
  run: (g, skill, _held, dt) => (skill === SkillId.Sally ? runSally(g, dt) : ringNine(g, dt)),
  shortest: (skill) => (skill === SkillId.NineTailors ? NINE_TAILORS.first + NINE_TAILORS.every * (NINE_TAILORS.tolls - 1) + 0.05 : Infinity),
  walks: (skill) => (skill === SkillId.NineTailors ? NINE_TAILORS.walk : 0),
  /** Muffled, he holds the bell in both arms like a child, whether he walks or stands. */
  gait(g, v) { if (M.muffledUntil <= 0) return false; play(g.player, Clip.snuff, v / MUFFLE.tread, 0.14, true); return true; },
  ended(g, skill) { if (skill === SkillId.Sally) Motion.ghost[g.player] = 0; },
  land,
  before(g, dt) {
    if (splashes > 0) landSplashes(g);
    stepMuffle(g);
    stepBell(g, dt);
    if (M.againAt > 0 && g.time >= M.againAt) { M.againAt = 0; toll(g, M.againSwing, M.againX, M.againZ, M.againDx, M.againDz, true); }
  },
  after(g) { if (M.stepping) goThrough(g); },
  waveHit,
  death(g, e) {
    const n = humsOn(g, e);
    hum[e] = 0;
    if (n > 0 && hasEffect(g.ps, EffectBit.lastToll)) passOn(g, e, n);
  },
  reset(g) {
    if (g && g.player >= 0 && M.muffledUntil > 0) Health.armor[g.player] = M.armor;
    if (g) { takeBell(g); news = g.events.reader(); } // alloc-ok: only on a new game, on getting up again and at a door
    Object.assign(M, clean); hum.fill(0); splash.fill(0); splashes = 0; touched.fill(0); // alloc-ok: the same
  },
};

// ------------------------------------------------------------------------------------------- blows

/** The blow of the present action. */
function land(g: Game, act: number) {
  const e = g.player, { ps } = g, x = Transform.x[e]!, z = Transform.z[e]!;
  switch (act) {
    case SkillId.Toll: {
      toll(g, P.swing, x, z, P.dirX, P.dirZ, false);
      if (P.twice) { M.againAt = g.time + EFFECT.lateGuest.after; M.againSwing = P.swing; M.againX = x; M.againZ = z; M.againDx = P.dirX; M.againDz = P.dirZ; }
      return;
    }
    case SkillId.Peal: {
      spend(g, ps.cost[SkillId.Peal]!);
      // How much is humming decides how hard the world shakes.
      const n = collectCircle(g, Side.Mourner, x, z, PEAL.radius);
      let all = 0;
      for (let i = 0; i < n; i++) all += humsOn(g, hits[i]!);
      M.last = false; M.bursts = 0;
      addWave(g, SkillId.Peal, e, x, z, PEAL.radius, PEAL.waveSpeed, PEAL.damage * Fighter.power[e]! * fireMul(g), PEAL.push, 0, 0);
      if (all > 0) { const k = Math.min(1, all / 18); hitStop(g, HITSTOP.light + (HITSTOP.heavy - HITSTOP.light) * k); shake(g, 0.14 + 0.42 * k, 0.18 + 0.2 * k); }
      return; // The ring announces itself.
    }
    case SkillId.PassingBell: spend(g, ps.cost[SkillId.PassingBell]!); cool(g, SkillId.PassingBell); hangBell(g); return;
    case SkillId.Muffle: {
      spend(g, ps.cost[SkillId.Muffle]!); cool(g, SkillId.Muffle);
      if (M.muffledUntil <= 0) { M.held = 0; M.armor = Health.armor[e]!; M.thick = -1; if (news) while (news.next()) { /* what came before does not count */ } }
      M.muffledUntil = g.time + MUFFLE.time;
      stepMuffle(g);
      return;
    }
  }
}

/** One blow of the left button. `again`: the second knock of the Late Guest, which gives nothing and only hurts. */
function toll(g: Game, s: number, x: number, z: number, dx: number, dz: number, again: boolean) {
  const e = g.player, heavy = s === 2, cx = heavy ? x + dx * TOLL.ahead : x, cz = heavy ? z + dz * TOLL.ahead : z, size = TOLL.range[s]!, power = Fighter.power[e]!;
  const n = heavy ? collectCircle(g, Side.Mourner, cx, cz, size) : collectArc(g, Side.Mourner, x, z, Math.atan2(dx, dz), size, TOLL.arc);
  let struck = 0;
  nearestFirst(n, cx, cz, TOLL.full[s]!);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, ox = Transform.x[t]! - x, oz = Transform.z[t]! - z, d = Math.sqrt(ox * ox + oz * oz) || 1;
    if (strike(g, e, t, TOLL.damage[s]! * power * (i < TOLL.full[s]! ? 1 : TOLL.rest[s]!), heavy && i < TOLL.full[s]! ? HitFlag.Heavy : 0, ox / d, oz / d, TOLL.push[s]!) <= 0) continue;
    struck++;
    if (!again) addHum(g, t, 1);
  }
  if (struck > 0 && !again) {
    gainFlame(g, TOLL.flame + (struck - 1) * TOLL.flameRest);
    hitStop(g, heavy ? HITSTOP.heavy : HITSTOP.light * 1.3);
    if (heavy) warmHands(g, struck);
  }
  if (heavy && !again) shake(g, struck > 0 ? 0.2 : 0.1, 0.16);
  const i = g.events.emit(Ev.Impact, e, s, SkillId.Toll, cx, 0, cz, size);
  g.events.dx[i] = dx; g.events.dz[i] = dz;
}

/** One of his rings has reached a body. Peal and the ninth stroke burst what hums; the other strokes leave a hum. */
function waveHit(g: Game, skill: number, t: number) {
  if (skill === SkillId.Peal || (skill === SkillId.NineTailors && M.last)) { burst(g, t); return; }
  addHum(g, t, 1);
}

/** Every hum on a body at once. Called while a ring goes round: `hits` belongs to the ring, so nothing here may collect. */
function burst(g: Game, t: number) {
  const n = humsOn(g, t), e = g.player;
  if (n === 0) return;
  const x = Transform.x[t]!, z = Transform.z[t]!, dx = x - Transform.x[e]!, dz = z - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz) || 1;
  const whole = M.bursts++ < PEAL.full, amount = PEAL.perHum * n * Fighter.power[e]! * fireMul(g) * (whole ? 1 : PEAL.rest);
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

/** Mossy Tarn's Ear Flaps: the hums of a finished one go to the two nearest. */
function passOn(g: Game, from: number, n: number) {
  const x = Transform.x[from]!, z = Transform.z[from]!, found = fighters.near(x, z, RINGER_EFFECT.lastToll.reach, beside);
  for (let k = 0; k < RINGER_EFFECT.lastToll.heirs; k++) {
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

function takeBell(g: Game) {
  const b = hangingBell(g);
  if (b >= 0 && Model.id[b] === ModelId.BellFrame) g.world.kill(b);
  M.bell = 0;
}

function hangBell(g: Game) {
  const e = g.player, { world } = g;
  takeBell(g);
  let x = Transform.x[e]! + P.dirX * 0.95, z = Transform.z[e]! + P.dirZ * 0.95;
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
    M.bell = world.ref(b);
  }
  M.bellFrom = g.time; M.bellUntil = g.time + PASSING_BELL.life; M.bellNext = g.time + PASSING_BELL.first; M.bellStrokes = 0;
  g.events.emit(Ev.Impact, b, 0, SkillId.PassingBell, x, 0, z, PASSING_BELL.radius);
}

function stepBell(g: Game, dt: number) {
  if (M.bell === 0) return;
  const b = hangingBell(g), left = M.bellUntil - g.time;
  if (b < 0 || left <= 0) { takeBell(g); return; }
  Model.scale[b] = 0.2 + 0.8 * clamp((g.time - M.bellFrom) / PASSING_BELL.rise, 0, 1);
  Model.dissolve[b] = clamp(1 - left / PASSING_BELL.fade, 0, 1);
  if (hasEffect(g.ps, EffectBit.walkingBell)) follow(g, b, dt);
  if (g.time < M.bellNext || left < PASSING_BELL.fade) return;
  M.bellNext += PASSING_BELL.every; M.bellStrokes++;
  const e = g.player, x = Transform.x[b]!, z = Transform.z[b]!, amount = PASSING_BELL.damage * Fighter.power[e]! * fireMul(g);
  const n = collectCircle(g, Side.Mourner, x, z, PASSING_BELL.radius);
  for (let i = 0; i < n; i++) if (strike(g, e, hits[i]!, amount, 0, 0, 0, 0) > 0) addHum(g, hits[i]!, 1);
  g.events.emit(Ev.Impact, b, M.bellStrokes, SkillId.PassingBell, x, 0, z, PASSING_BELL.radius);
}

/** Harl Pike's Rope Gloves: the bell comes along, a step and a half behind. */
function follow(g: Game, b: number, dt: number) {
  const E = RINGER_EFFECT.walkingBell, dx = Transform.x[g.player]! - Transform.x[b]!, dz = Transform.z[g.player]! - Transform.z[b]!, d = Math.sqrt(dx * dx + dz * dz);
  if (d <= E.apart) return;
  const go = Math.min(d - E.apart, E.speed * dt), x = Transform.x[b]! + (dx / d) * go, z = Transform.z[b]! + (dz / d) * go;
  if (g.nav.resolve(x, z, 0.3, spot)) { Transform.x[b] = spot[0]!; Transform.z[b] = spot[1]!; } else { Transform.x[b] = x; Transform.z[b] = z; }
  Transform.y[b] = Transform.y[g.player]!;
}

// ----------------------------------------------------------------------------------- Half-Muffled

/**
 * While he is muffled his armour is thicker, he weighs as much as a wall, and what is kept off him is counted from the blows that reach him.
 * His own armour is looked at again whenever something else has written it (a new thing worn).
 */
function stepMuffle(g: Game) {
  const e = g.player;
  if (M.muffledUntil <= 0) { Motion.mass[e] = RINGER.mass; return; }
  if (news) while (news.next()) {
    const i = news.i, { events } = g;
    if (events.type[i] === Ev.Hit && events.a[i] === e) M.held += events.v[i]! * (1 / MUFFLE.lets - 1);
  }
  if (g.time < M.muffledUntil) {
    if (Health.armor[e] !== M.thick) {
      if (M.thick >= 0) M.armor = Health.armor[e]!;
      Health.armor[e] = 1 - (1 - M.armor) * MUFFLE.lets;
      M.thick = Health.armor[e]!;
    }
    Motion.mass[e] = RINGER.firm;
    return;
  }
  M.muffledUntil = 0;
  if (Health.armor[e] === M.thick) Health.armor[e] = M.armor;
  Motion.mass[e] = RINGER.mass;
  const power = Fighter.power[e]!, amount = clamp(M.held * MUFFLE.gives, MUFFLE.least * power, MUFFLE.most * power) * fireMul(g);
  M.held = 0;
  addWave(g, SkillId.Muffle, e, Transform.x[e]!, Transform.z[e]!, MUFFLE.radius, MUFFLE.waveSpeed, amount, MUFFLE.push, 0, HitFlag.Heavy);
  hitStop(g, HITSTOP.light); shake(g, 0.12 + 0.3 * clamp(amount / (MUFFLE.most * power), 0, 1), 0.2);
}

// ------------------------------------------------------------------------------------------ Sally

function beginSally(g: Game): number {
  const e = g.player, dx = g.input.aimX - Transform.x[e]!, dz = g.input.aimZ - Transform.z[e]!;
  spend(g, g.ps.cost[SkillId.Sally]!); cool(g, SkillId.Sally);
  P.dashLeft = clamp(Math.sqrt(dx * dx + dz * dz), SALLY.shortest, SALLY.length);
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
  const n = collectLine(g, Side.Mourner, x, z, dx, dz, SALLY.ahead, SALLY.width);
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

function slam(g: Game) {
  const e = g.player, x = Transform.x[e]! + P.dirX * SALLY.ahead * 0.8, z = Transform.z[e]! + P.dirZ * SALLY.ahead * 0.8, k = M.against ? SALLY.wall : 1;
  const amount = SALLY.damage * k * Fighter.power[e]! * fireMul(g), len = clipLength[ModelId.Ringer]![Clip.reap3]!;
  M.slamAt = Math.max(P.t, 0.01); P.fired = true;
  Motion.ghost[e] = 0; Motion.vx[e] = 0; Motion.vz[e] = 0;
  play(e, Clip.reap3, (len * (1 - SALLY.slamFrom)) / SALLY.after, 0.04, false, true);
  Anim.time[e] = len * SALLY.slamFrom;
  const n = collectCircle(g, Side.Mourner, x, z, SALLY.radius);
  let struck = 0;
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, ox = Transform.x[t]! - Transform.x[e]!, oz = Transform.z[t]! - Transform.z[e]!, d = Math.sqrt(ox * ox + oz * oz) || 1;
    if (touched[t] === M.run) { Motion.kx[t] = 0; Motion.kz[t] = 0; }
    if (strike(g, e, t, amount, HitFlag.Heavy, ox / d, oz / d, SALLY.push) <= 0) continue;
    struck++;
    addHum(g, t, 1);
    if (!isBoss(Model.id[t]!) && !g.world.has(t, Corpse)) stun(g, t, SALLY.stun);
  }
  if (struck > 0) hitStop(g, HITSTOP.heavy);
  shake(g, (struck > 0 ? 0.32 : 0.18) * k, 0.22);
  const i = g.events.emit(Ev.Impact, e, M.against ? 1 : 0, SkillId.Sally, x, 0, z, SALLY.radius);
  g.events.dx[i] = P.dirX; g.events.dz[i] = P.dirZ;
}

// ------------------------------------------------------------------------------------ Nine Tailors

const nineTotal = NINE_TAILORS.first + NINE_TAILORS.every * (NINE_TAILORS.tolls - 1) + NINE_TAILORS.after;
/** Whether his clip has all nine strokes in it. A short one is one stroke, and is played nine times. */
const nineIsOne = () => clipLength[ModelId.Ringer]![Clip.dawnfall]! > 2;

/** One stroke after another while he walks on slowly. All the Flame goes with the first. */
function ringNine(g: Game, dt: number): boolean {
  const e = g.player, N = NINE_TAILORS, { ps } = g;
  P.t += dt;
  if (P.t >= nineTotal) return false;
  if (M.strokes >= N.tolls || P.t < N.first + N.every * M.strokes - 1e-4) return true;
  if (M.strokes === 0) {
    M.flame = Math.max(ps.flame, N.least);
    spend(g, ps.flame); cool(g, SkillId.NineTailors);
    P.fired = true; P.gutterUntil = g.time + nineTotal + LANTERN.gutter;
  }
  const k = M.strokes / (N.tolls - 1), last = M.strokes === N.tolls - 1;
  M.strokes++; M.last = last; M.bursts = 0;
  if (!nineIsOne()) playFor(e, ModelId.Ringer, last ? Clip.dawnfall : M.strokes % 2 ? Clip.reap1 : Clip.reap2, last ? N.after + 0.2 : N.every, 0.05);
  addWave(g, SkillId.NineTailors, e, Transform.x[e]!, Transform.z[e]!, N.from + (N.to - N.from) * k, N.waveSpeed, M.flame * N.damagePerFlame * Fighter.power[e]! * fireMul(g), last ? N.lastPush : N.push, 0, last ? HitFlag.Heavy : 0);
  if (last) { hitStop(g, HITSTOP.heavy); shake(g, 0.6, 0.45); } else shake(g, 0.1 + 0.12 * k, 0.14);
  return true;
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
