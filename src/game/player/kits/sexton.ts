/** The Sexton: fights with the ground. Opens graves, drags them in, raises a stone they cannot leave alone, and shuts the lot. */
import { MAX_ENTITIES } from '../../../core/ecs.ts';
import { Ev, HitFlag } from '../../../core/events.ts';
import { clamp, smooth } from '../../../core/math.ts';
import { play, playFor } from '../../anim.ts';
import { Anim, Corpse, Fighter, Health, Model, Motion, Transform, Zone } from '../../components.ts';
import { burn, slow, spawnFighter, stun } from '../../damage.ts';
import { EFFECT, EffectBit, hasEffect } from '../../data/items.ts';
import { CHRISM, HITSTOP, LANTERN, isBoss } from '../../data/skills.ts';
import { DIG, FILL, GRAVE, LYCH, SEXTON, SEXTON_EFFECT, SPADEFUL, STONE, UNDER } from '../../data/sexton.ts';
import { STEP, type Game } from '../../game.ts';
import { ClassId, Clip, ModelId, Side, SkillId } from '../../ids.ts';
import { fighters } from '../../spatial.ts';
import { addZone, collectArc, collectCircle, collectLine, hitStop, hits, shake, strike } from '../../systems/combat.ts';
import type { Kit } from '../kit.ts';
import { cool, isFoe as foe, lateGuest, nearestFirst, spend, warmHands } from '../skills.ts';
import { P, fireMul, gainFlame } from '../state.ts';

const DIGS = [Clip.reap1, Clip.reap2, Clip.reap3] as const;

export const sexton: Kit = {
  cls: ClassId.Sexton, model: ModelId.Sexton,
  bar: [SkillId.Dig, SkillId.Spadeful, SkillId.OpenGrave, SkillId.Headstone, SkillId.LychWay, SkillId.FillIn, SkillId.GoUnder, SkillId.Chrism],
  hp: SEXTON.hp, hpPerLevel: SEXTON.hpPerLevel, speed: SEXTON.speed, step: UNDER, start: DIG.start, memory: DIG.memory, chain: 3,
  numbers: [
    { cost: 0, cooldown: 0 }, { cost: SPADEFUL.cost, cooldown: SPADEFUL.total }, { cost: GRAVE.cost, cooldown: GRAVE.cooldown }, { cost: STONE.cost, cooldown: STONE.cooldown },
    { cost: LYCH.cost, cooldown: LYCH.cooldown }, { cost: FILL.least, cooldown: FILL.cooldown }, { cost: 0, cooldown: UNDER.recharge }, { cost: 0, cooldown: CHRISM.cooldown },
  ],
  contact(skill) {
    switch (skill) { case SkillId.Dig: return DIG.contact[P.swing]!; case SkillId.Spadeful: return SPADEFUL.contact; case SkillId.OpenGrave: return GRAVE.contact; case SkillId.Headstone: return STONE.contact; case SkillId.LychWay: return LYCH.contact; default: return FILL.contact; }
  },
  total(skill) {
    switch (skill) { case SkillId.Dig: return DIG.total[P.swing]!; case SkillId.Spadeful: return SPADEFUL.total; case SkillId.OpenGrave: return GRAVE.total; case SkillId.Headstone: return STONE.total; case SkillId.LychWay: return LYCH.total; default: return FILL.total; }
  },
  begin(g, skill) {
    const e = g.player;
    P.twice = lateGuest(g);
    switch (skill) {
      case SkillId.Dig: playFor(e, ModelId.Sexton, DIGS[P.swing]!, DIG.total[P.swing]!, 0.05); return DIG.range[P.swing]!;
      case SkillId.Spadeful: playFor(e, ModelId.Sexton, Clip.lance, SPADEFUL.total, 0.06); return SPADEFUL.reach;
      case SkillId.OpenGrave: choosePlot(g); playFor(e, ModelId.Sexton, Clip.censer, GRAVE.total, 0.06); return GRAVE.radius;
      case SkillId.Headstone: playFor(e, ModelId.Sexton, Clip.snuff, STONE.total, 0.06); return STONE.jolt.radius;
      case SkillId.LychWay: playFor(e, ModelId.Sexton, Clip.vigil, LYCH.total, 0.06); return LYCH.length;
      default: playFor(e, ModelId.Sexton, Clip.dawnfall, FILL.total, 0.06); return FILL.radius;
    }
  },
  /** Down: a hole is left where he stood. */
  stepped(g, x, z) {
    addZone(g, SkillId.GoUnder, Side.Mourner, g.player, x, z, UNDER.hole, UNDER.holeLife, 0, 0, 0, 0);
    M.underAt = g.time; mark(g, g.player);
  },
  into(g, skill) { return skill === SkillId.Dig ? DIG.step[P.swing]! : 0; },
  follows: (skill) => skill === SkillId.Spadeful,
  ended(g, skill) {
    if (skill !== SkillId.GoUnder) return;
    const x = Transform.x[g.player]!, z = Transform.z[g.player]!;
    g.events.emit(Ev.Impact, g.player, -1, SkillId.GoUnder, x, groundAt(g, x, z), z, UNDER.hole);
  },
  before(g, dt) { M.game = g; stepSecondDig(g); stepStones(g); stepGraves(g); stepRoad(g, dt); stepFill(g); },
  after(g, dt) { stepHeights(g, dt); },
  died: reset,
  reset,
  land,
};

const M = {
  /** Whose world the handles below belong to. */
  game: null as Game | null,
  /** Where the next grave is to be. */
  plotX: 0, plotZ: 0,
  /** When he went under. */
  underAt: -9,
  /** The stamp or cut that lands twice (Late Guest). */
  againAt: 0, again: 0, againX: 0, againZ: 0, againDx: 0, againDz: 0,
  /** The road that is breaking open: how far it has come, how far it goes. */
  road: false, roadAt: 0, roadLen: 0, roadX: 0, roadZ: 0, roadDx: 0, roadDz: 0,
  /** Everything shuts: the next at `fillAt`, `fillNext` is which. 0: nothing under way. */
  fillAt: 0, fillNext: 0, fillFlame: 0, filled: 0,
};

/** Open graves: handles of their patches, the oldest first when it matters. The last place is for the big one. */
const PLOTS = GRAVE.most + 1, BIG = GRAVE.most;
const plots = new Int32Array(PLOTS), dugAt = new Float64Array(PLOTS);
/** Stones that stand, when each of them goes, and whether it comes back; and stones that are to come back. */
const STONES = 4;
const stones = new Int32Array(STONES), goesAt = new Float64Array(STONES), last = new Uint8Array(STONES), raisedAt = new Float64Array(STONES);
const backAt = new Float64Array(STONES), backX = new Float32Array(STONES), backZ = new Float32Array(STONES), backRot = new Float32Array(STONES);

/** Whoever stands lower or higher than the floor because of him, by how much, how low they should be, and when they were thrown up. */
const lifted = new Int32Array(MAX_ENTITIES), owner = new Int32Array(MAX_ENTITIES), by = new Float32Array(MAX_ENTITIES), want = new Float32Array(MAX_ENTITIES), thrownAt = new Float64Array(MAX_ENTITIES);
let liftedCount = 0;
/** Whom the road, or the shutting graves, have had already. */
const roadHad = new Uint8Array(MAX_ENTITIES), fillHad = new Uint8Array(MAX_ENTITIES);
const nearby = new Int32Array(256);

const groundAt = (g: Game, x: number, z: number) => g.dungeon.ground?.[Math.floor(z) * g.dungeon.w + Math.floor(x)] ?? 0;
const level = (g: Game) => 1 + STONE.hpPerLevel * (g.ps.level - 1);

/** A new game, getting up again, the door of the house: everything as it was. */
function reset(g: Game | null) {
  if (g && g === M.game) {
    for (let i = 0; i < PLOTS; i++) { const e = g.world.deref(plots[i]!); if (e >= 0) g.world.kill(e); }
    for (let i = 0; i < STONES; i++) { const e = g.world.deref(stones[i]!); if (e >= 0) g.world.kill(e); }
    for (let i = 0; i < liftedCount; i++) { const e = lifted[i]!; if (g.world.deref(owner[e]!) === e) Transform.y[e] = Transform.y[e]! - by[e]!; }
  }
  plots.fill(0); stones.fill(0); backAt.fill(0); by.fill(0); want.fill(0); owner.fill(0); thrownAt.fill(-9);
  liftedCount = 0;
  M.game = g; M.underAt = -9; M.againAt = 0; M.road = false; M.fillAt = 0; M.fillNext = 0;
}

// ------------------------------------------------------------------------------------------- blows

function land(g: Game, act: number) {
  const e = g.player, { ps, events } = g, x = Transform.x[e]!, z = Transform.z[e]!, y = groundAt(g, x, z), power = Fighter.power[e]!;
  switch (act) {
    case SkillId.Dig: {
      dig(g, P.swing, x, z, P.dirX, P.dirZ, false);
      if (P.twice) { M.againAt = g.time + EFFECT.lateGuest.after; M.again = P.swing; M.againX = x; M.againZ = z; M.againDx = P.dirX; M.againDz = P.dirZ; }
      return;
    }
    case SkillId.Spadeful: {
      spend(g, ps.cost[SkillId.Spadeful]!);
      const n = collectArc(g, Side.Mourner, x, z, Math.atan2(P.dirX, P.dirZ), SPADEFUL.reach, SPADEFUL.arc), fire = power * fireMul(g);
      for (let i = 0; i < n; i++) {
        const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
        if (strike(g, e, t, SPADEFUL.damage * fire, 0, dx / d, dz / d, SPADEFUL.push) <= 0 || g.world.has(t, Corpse)) continue;
        burn(g, t, e, SPADEFUL.burnDps * fire, SPADEFUL.burnFor);
        slow(g, t, SPADEFUL.slow, SPADEFUL.slowFor);
      }
      if (n > 0) hitStop(g, HITSTOP.light);
      const i = events.emit(Ev.Impact, e, -1, SkillId.Spadeful, x, y, z, SPADEFUL.reach);
      events.dx[i] = P.dirX; events.dz[i] = P.dirZ;
      return;
    }
    case SkillId.OpenGrave:
      spend(g, ps.cost[SkillId.OpenGrave]!); cool(g, SkillId.OpenGrave);
      openGrave(g, freePlot(g), M.plotX, M.plotZ, GRAVE.radius, GRAVE.life, GRAVE.dps * power * fireMul(g));
      shake(g, 0.12, 0.14);
      return;
    case SkillId.Headstone: {
      spend(g, ps.cost[SkillId.Headstone]!); cool(g, SkillId.Headstone);
      let sx = x + P.dirX * STONE.ahead, sz = z + P.dirZ * STONE.ahead;
      if (!g.nav.free(sx, sz, STONE.radius)) { sx = x + P.dirX * 0.5; sz = z + P.dirZ * 0.5; }
      if (!g.nav.free(sx, sz, STONE.radius)) { sx = x; sz = z; }
      raise(g, sx, sz, Math.atan2(P.dirX, P.dirZ), STONE.life, 1, !hasEffect(ps, EffectBit.secondStone));
      const J = STONE.jolt, n = collectCircle(g, Side.Mourner, sx, sz, J.radius);
      for (let i = 0; i < n; i++) joltOne(g, hits[i]!, sx, sz, J.damage * power, J.push, J.stun);
      if (n > 0) hitStop(g, HITSTOP.heavy);
      shake(g, 0.25, 0.18);
      return;
    }
    case SkillId.LychWay: {
      spend(g, ps.cost[SkillId.LychWay]!); cool(g, SkillId.LychWay);
      M.road = true; M.roadAt = 0; M.roadX = x; M.roadZ = z; M.roadDx = P.dirX; M.roadDz = P.dirZ; roadHad.fill(0);
      // Up to the first wall.
      let len = 1;
      while (len < LYCH.length && g.nav.sight(x, z, x + P.dirX * (len + 0.5), z + P.dirZ * (len + 0.5))) len += 0.5;
      M.roadLen = len;
      shake(g, 0.35, 0.35);
      const i = events.emit(Ev.Impact, e, -1, SkillId.LychWay, x, y, z, len);
      events.dx[i] = P.dirX; events.dz[i] = P.dirZ; events.w[i] = len / LYCH.speed;
      return;
    }
    default: {
      M.fillFlame = Math.max(ps.flame, FILL.least); M.filled = 0; M.fillNext = 0; M.fillAt = g.time + FILL.open; fillHad.fill(0);
      spend(g, ps.flame); cool(g, SkillId.FillIn);
      P.gutterUntil = g.time + LANTERN.gutter;
      Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + FILL.open + FILL.beat * PLOTS + 0.15);
      // Those that are open stay so until their turn comes.
      for (let i = 0; i < BIG; i++) { const p = g.world.deref(plots[i]!); if (p >= 0) Zone.life[p] = Math.max(Zone.life[p]!, FILL.open + FILL.beat * PLOTS + GRAVE.closing + 0.1); }
      openGrave(g, BIG, x, z, FILL.radius, FILL.open + FILL.beat * PLOTS + GRAVE.closing + 0.1, 0);
      shake(g, 0.35, 0.3);
    }
  }
}

function dig(g: Game, s: number, x: number, z: number, dx: number, dz: number, echo: boolean) {
  const e = g.player, power = Fighter.power[e]!, stamp = s === 2, cx = stamp ? x + dx * DIG.ahead : x, cz = stamp ? z + dz * DIG.ahead : z;
  const n = stamp ? collectCircle(g, Side.Mourner, cx, cz, DIG.range[s]!) : collectArc(g, Side.Mourner, x, z, Math.atan2(dx, dz), DIG.range[s]!, DIG.arc[s]!);
  let struck = 0;
  nearestFirst(n, x, z, DIG.full[s]!);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, ox = Transform.x[t]! - x, oz = Transform.z[t]! - z, d = Math.sqrt(ox * ox + oz * oz) || 1;
    if (strike(g, e, t, DIG.damage[s]! * power * (i < DIG.full[s]! ? 1 : DIG.rest[s]!), stamp ? HitFlag.Heavy : 0, ox / d, oz / d, DIG.push[s]!) <= 0) continue;
    struck++;
    if (stamp && Motion.mass[t]! < GRAVE.heavy && !isBoss(Model.id[t]!)) stun(g, t, DIG.jolt);
  }
  if (struck > 0 && !echo) {
    gainFlame(g, DIG.flame + (struck - 1) * DIG.flameRest);
    hitStop(g, stamp ? HITSTOP.heavy : HITSTOP.light);
    if (stamp) warmHands(g, struck);
  }
  if (stamp) shake(g, struck > 0 ? 0.16 : 0.08, 0.12);
  const i = g.events.emit(Ev.Impact, e, s, SkillId.Dig, cx, groundAt(g, cx, cz), cz, DIG.range[s]!);
  g.events.dx[i] = dx; g.events.dz[i] = dz;
}
/** Somebody late knocks once more: the same blow in the same place, for nothing and giving nothing. */
function stepSecondDig(g: Game) {
  if (M.againAt === 0 || g.time < M.againAt) return;
  M.againAt = 0;
  dig(g, M.again, M.againX, M.againZ, M.againDx, M.againDz, true);
}

/** A blow out of the ground: hurt, thrown outwards, stunned. */
function joltOne(g: Game, t: number, x: number, z: number, amount: number, push: number, stunFor: number) {
  const dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
  if (strike(g, g.player, t, amount, HitFlag.Heavy, dx / d, dz / d, push) > 0 && !isBoss(Model.id[t]!)) stun(g, t, stunFor);
}

// ------------------------------------------------------------------------------------------ graves

/** Where the pointer is, at most `reach` away, on floor that can be seen from here. */
function choosePlot(g: Game) {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, h = g.world.deref(g.input.hover), on = foe(g, h);
  const dx = (on ? Transform.x[h]! : g.input.aimX) - x, dz = (on ? Transform.z[h]! : g.input.aimZ) - z, far = Math.sqrt(dx * dx + dz * dz);
  let d = Math.min(far, GRAVE.reach);
  const ux = far > 0.01 ? dx / far : 0, uz = far > 0.01 ? dz / far : 0;
  while (d > 0 && !(g.nav.free(x + ux * d, z + uz * d, 0.5) && g.nav.sight(x, z, x + ux * d, z + uz * d))) d = Math.max(0, d - 0.4);
  M.plotX = x + ux * d; M.plotZ = z + uz * d;
}

/** A place for one more. With all of them open the oldest shuts. */
function freePlot(g: Game): number {
  let best = 0;
  for (let i = 0; i < BIG; i++) {
    const e = g.world.deref(plots[i]!);
    if (e < 0 || Zone.life[e]! <= GRAVE.closing) return i;
    if (dugAt[i]! < dugAt[best]!) best = i;
  }
  const old = g.world.deref(plots[best]!);
  if (old >= 0) Zone.life[old] = GRAVE.closing;
  return best;
}

function openGrave(g: Game, at: number, x: number, z: number, radius: number, life: number, dps: number) {
  const e = addZone(g, at === BIG ? SkillId.FillIn : SkillId.OpenGrave, Side.Mourner, g.player, x, z, radius, life, dps, 0, 0, 0);
  if (e < 0) return;
  const y = groundAt(g, x, z);
  Transform.y[e] = Transform.py[e] = y;
  Transform.rot[e] = Transform.prot[e] = g.rng.next() * 6.28;
  g.world.add(e, Model); g.world.add(e, Anim);
  Model.id[e] = ModelId.Grave; Model.scale[e] = 0.01; Model.seed[e] = 0.5;
  play(e, Clip.idle, 1, 0, true, true);
  plots[at] = g.world.ref(e); dugAt[at] = g.time;
  g.events.emit(Ev.Impact, g.player, at === BIG ? 0 : -1, at === BIG ? SkillId.FillIn : SkillId.OpenGrave, x, y, z, radius);
}

function stepGraves(g: Game) {
  const deep = hasEffect(g.ps, EffectBit.deepGrave);
  for (let i = 0; i < PLOTS; i++) {
    const e = g.world.deref(plots[i]!);
    if (e < 0) { plots[i] = 0; continue; }
    const left = Zone.life[e]!, age = Zone.max[e]! - left;
    // One that is dug is up at once and shuts softly.
    Model.scale[e] = Math.max(0.01, (Zone.radius[e]! / GRAVE.modelRadius) * smooth(0, GRAVE.opening, g.time - dugAt[i]!) * smooth(0, GRAVE.closing, left));
    if (left > GRAVE.closing && age >= 0) hold(g, e, i === BIG, deep && i !== BIG);
  }
}

/** One step of an open grave: takes hold of whoever comes to its edge. */
function hold(g: Game, grave: number, big: boolean, deep: boolean) {
  const x = Transform.x[grave]!, z = Transform.z[grave]!, r = Zone.radius[grave]!, D = SEXTON_EFFECT.deepGrave;
  const n = fighters.near(x, z, deep ? D.reach + 0.5 : r + 1.6, nearby);
  for (let i = 0; i < n; i++) {
    const t = nearby[i]!;
    if (!foe(g, t) || isBoss(Model.id[t]!)) continue;
    const dx = x - Transform.x[t]!, dz = z - Transform.z[t]!, d = Math.sqrt(dx * dx + dz * dz);
    if (Motion.mass[t]! >= GRAVE.heavy) { if (d < r + 0.3) slow(g, t, GRAVE.wade, 0.1); continue; }
    if (d >= r + GRAVE.lip) { if (deep && d < D.reach && Motion.ghost[t]! < 2) drag(t, dx / d, dz / d, D.drag); continue; }
    if (!g.nav.sight(x, z, Transform.x[t]!, Transform.z[t]!)) continue;
    slow(g, t, GRAVE.crawl, 0.1);
    // Nobody is knocked out of it, and nobody is dragged past the middle.
    const out = -(Motion.kx[t]! * dx + Motion.kz[t]! * dz) / Math.max(0.05, d);
    if (out > 0) { Motion.kx[t] = Motion.kx[t]! * 0.7; Motion.kz[t] = Motion.kz[t]! * 0.7; }
    if (d > r * (big ? 0.92 : GRAVE.settle)) drag(t, dx / d, dz / d, GRAVE.drag);
    want[t] = Math.max(want[t]!, GRAVE.depth * smooth(r + 0.15, r - 0.35, d));
    if (want[t]! > 0) mark(g, t);
  }
}
/** Not slower than this towards (ux, uz). */
function drag(t: number, ux: number, uz: number, speed: number) {
  const v = Motion.kx[t]! * ux + Motion.kz[t]! * uz;
  if (v < speed) { Motion.kx[t] = Motion.kx[t]! + ux * (speed - v); Motion.kz[t] = Motion.kz[t]! + uz * (speed - v); }
}

/** Whether a body stands in this grave. */
const inside = (t: number, grave: number) => (Transform.x[t]! - Transform.x[grave]!) ** 2 + (Transform.z[t]! - Transform.z[grave]!) ** 2 <= (Zone.radius[grave]! + Motion.radius[t]!) ** 2;

/** Fill Them In: one after the other, the big one last. */
function stepFill(g: Game) {
  while (M.fillAt > 0 && g.time >= M.fillAt) {
    const at = M.fillNext, e = g.world.deref(plots[at]!), big = at === BIG;
    M.fillNext++;
    if (e >= 0) { shut(g, e, big); M.fillAt = g.time + FILL.beat; }
    if (big) {
      M.fillAt = 0;
      if (M.filled > 0 && hasEffect(g.ps, EffectBit.sharedPlot)) {
        const S = SEXTON_EFFECT.sharedPlot, p = g.player, heal = Math.min(Health.max[p]! - Health.hp[p]!, Health.max[p]! * S.share * Math.min(M.filled, S.most));
        if (heal > 0) { Health.hp[p] = Health.hp[p]! + heal; g.events.emit(Ev.Heal, p, -1, SkillId.FillIn, Transform.x[p], 1.1, Transform.z[p], heal); }
      }
    }
  }
}
function shut(g: Game, grave: number, big: boolean) {
  const x = Transform.x[grave]!, z = Transform.z[grave]!, r = Zone.radius[grave]!, amount = M.fillFlame * (big ? FILL.damagePerFlame : FILL.dug) * Fighter.power[g.player]! * fireMul(g);
  const n = collectCircle(g, Side.Mourner, x, z, r);
  let struck = 0;
  for (let i = 0; i < n; i++) {
    const t = hits[i]!;
    if (fillHad[t] || !inside(t, grave)) continue;
    fillHad[t] = 1;
    const dx = x - Transform.x[t]!, dz = z - Transform.z[t]!, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (strike(g, g.player, t, amount, HitFlag.Heavy, dx / d, dz / d, 2) <= 0) continue;
    struck++;
    if (!isBoss(Model.id[t]!)) stun(g, t, FILL.stun);
  }
  M.filled += struck;
  Zone.life[grave] = GRAVE.closing * (big ? 1 : 0.6);
  if (struck > 0 || big) hitStop(g, HITSTOP.heavy);
  shake(g, big ? 0.65 : 0.4, big ? 0.45 : 0.2);
  g.events.emit(Ev.Impact, g.player, big ? 2 : 1, SkillId.FillIn, x, Transform.y[grave]!, z, r);
}

// ------------------------------------------------------------------------------------------ stones

function raise(g: Game, x: number, z: number, rot: number, life: number, health: number, final: boolean) {
  let at = 0;
  for (let i = 0; i < STONES; i++) { if (g.world.deref(stones[i]!) < 0) { at = i; break; } if (goesAt[i]! < goesAt[at]!) at = i; }
  if (g.world.deref(stones[at]!) >= 0) burst(g, at);
  const e = spawnFighter(g, ModelId.Headstone, Side.Mourner, x, z, rot, STONE.hp * level(g) * health, STONE.radius, 1e6);
  if (e < 0) return;
  Fighter.poise[e] = Fighter.poiseLeft[e] = 1e9; Fighter.level[e] = g.ps.level;
  Transform.y[e] = Transform.py[e] = groundAt(g, x, z) - STONE.depth;
  play(e, Clip.idle, 1, 0, true, true);
  stones[at] = g.world.ref(e); goesAt[at] = g.time + life; last[at] = final ? 1 : 0; raisedAt[at] = g.time;
  const i = g.events.emit(Ev.Impact, g.player, 0, SkillId.Headstone, x, groundAt(g, x, z), z, STONE.jolt.radius);
  g.events.dx[i] = Math.sin(rot); g.events.dz[i] = Math.cos(rot);
}

function stepStones(g: Game) {
  for (let i = 0; i < STONES; i++) {
    if (backAt[i]! > 0 && g.time >= backAt[i]!) { backAt[i] = 0; const S = SEXTON_EFFECT.secondStone; raise(g, backX[i]!, backZ[i]!, backRot[i]!, S.life, S.health, true); }
    const e = g.world.deref(stones[i]!);
    if (e < 0) { stones[i] = 0; continue; }
    Transform.y[e] = groundAt(g, Transform.x[e]!, Transform.z[e]!) - STONE.depth * (1 - smooth(0, STONE.rise, g.time - raisedAt[i]!));
    if (g.world.has(e, Corpse) || g.time >= goesAt[i]!) burst(g, i);
  }
}

/** It goes with a bang, whether they broke it or its time was up. */
function burst(g: Game, at: number) {
  const e = g.world.deref(stones[at]!), B = STONE.burst, x = Transform.x[e]!, z = Transform.z[e]!;
  stones[at] = 0; Model.hidden[e] = 1; Motion.ghost[e] = 2; Health.hp[e] = 0;
  g.world.kill(e);
  if (!last[at]) { backAt[at] = g.time + SEXTON_EFFECT.secondStone.after; backX[at] = x; backZ[at] = z; backRot[at] = Transform.rot[e]!; }
  const n = collectCircle(g, Side.Mourner, x, z, B.radius), amount = B.damage * Fighter.power[g.player]!;
  for (let i = 0; i < n; i++) joltOne(g, hits[i]!, x, z, amount, B.push, B.stun);
  if (n > 0) hitStop(g, HITSTOP.heavy);
  shake(g, 0.3, 0.2);
  g.events.emit(Ev.Impact, g.player, 1, SkillId.Headstone, x, groundAt(g, x, z), z, B.radius);
}

// ---------------------------------------------------------------------------------------- the road

function stepRoad(g: Game, dt: number) {
  if (!M.road) return;
  const from = M.roadAt, to = Math.min(M.roadLen, from + LYCH.speed * dt), amount = LYCH.damage * Fighter.power[g.player]!;
  M.roadAt = to;
  if (to >= M.roadLen) M.road = false;
  const n = collectLine(g, Side.Mourner, M.roadX + M.roadDx * from, M.roadZ + M.roadDz * from, M.roadDx, M.roadDz, to - from, LYCH.half);
  let struck = 0;
  for (let i = 0; i < n; i++) {
    const t = hits[i]!;
    if (roadHad[t]) continue;
    roadHad[t] = 1;
    if (!g.nav.sight(M.roadX, M.roadZ, Transform.x[t]!, Transform.z[t]!)) continue;
    const light = Motion.mass[t]! < GRAVE.heavy && !isBoss(Model.id[t]!), grave = light ? nearestGrave(g, t) : -1;
    let ux = M.roadDx, uz = M.roadDz, v: number = LYCH.push;
    if (grave >= 0) {
      ux = Transform.x[grave]! - Transform.x[t]!; uz = Transform.z[grave]! - Transform.z[t]!;
      const d = Math.sqrt(ux * ux + uz * uz) || 1;
      ux /= d; uz /= d; v = Math.min(LYCH.pull, d * 9);
    }
    if (strike(g, g.player, t, amount, HitFlag.Heavy, ux, uz, 0) <= 0) continue;
    struck++;
    if (!light) continue;
    Motion.kx[t] = ux * v; Motion.kz[t] = uz * v;
    thrownAt[t] = g.time; mark(g, t);
    if (!g.world.has(t, Corpse)) stun(g, t, LYCH.stun);
  }
  if (struck > 0) hitStop(g, HITSTOP.light);
}
function nearestGrave(g: Game, t: number): number {
  let best = -1, bestD: number = LYCH.near * LYCH.near;
  for (let i = 0; i < BIG; i++) {
    const e = g.world.deref(plots[i]!);
    if (e < 0 || Zone.life[e]! <= GRAVE.closing) continue;
    const d = (Transform.x[e]! - Transform.x[t]!) ** 2 + (Transform.z[e]! - Transform.z[t]!) ** 2;
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

// ------------------------------------------------------------------------------------ up and down

/** Puts a body on the list of those that do not stand on the floor. */
function mark(g: Game, e: number) {
  const h = g.world.ref(e);
  if (owner[e] === h) return;
  // The number may have been somebody else's.
  if (owner[e] === 0) lifted[liftedCount++] = e;
  owner[e] = h; by[e] = 0; if (thrownAt[e]! < g.time) thrownAt[e] = -9;
}
/**
 * Lowers whoever stands in a grave, throws up whoever stood on the road, takes him under and up again. Only ever adds the difference to
 * Transform.y, because steps and ground are the movement system's, and gives all of it back.
 */
function stepHeights(g: Game, dt: number) {
  for (let i = liftedCount - 1; i >= 0; i--) {
    const e = lifted[i]!;
    if (g.world.deref(owner[e]!) !== e) { forget(i, e); continue; }
    const now = by[e]!;
    let to = 0;
    if (e === g.player) {
      const t = (g.time - M.underAt) / UNDER.time;
      // Up again by himself when a wall has stopped him.
      to = t >= 0 && t < 1 && P.act === SkillId.GoUnder ? -UNDER.depth * smooth(0, 0.3, t) * smooth(1.05, 0.72, t) : Math.min(0, now + 14 * dt);
    } else {
      const t = (g.time - thrownAt[e]!) / LYCH.air;
      if (t >= 0 && t < 1) to = LYCH.height * 4 * t * (1 - t);
      // Whoever falls in a grave stays in it.
      else if (g.world.has(e, Corpse)) { if (now <= 0) { forget(i, e); continue; } }
      else to = now + clamp(-want[e]! - now, -5 * dt, 5 * dt);
    }
    want[e] = 0;
    by[e] = to;
    Transform.y[e] = Transform.y[e]! + to - now;
    if (to === 0 && now === 0 && g.time > (e === g.player ? M.underAt : thrownAt[e]!) + STEP) forget(i, e);
  }
}
function forget(i: number, e: number) { lifted[i] = lifted[--liftedCount]!; owner[e] = 0; by[e] = 0; want[e] = 0; thrownAt[e] = -9; }
