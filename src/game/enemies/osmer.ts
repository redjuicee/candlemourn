import { Ev } from '../../core/events.ts';
import { angleDelta, clamp, TAU, turn } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Fighter, Health, Model, Motion, Status, Transform } from '../components.ts';
import { spawnFighter } from '../damage.ts';
import { Moment, OSMER_LAMPS as LAMPS, OSMER_MOVES as MV, OSMER_STATS as ST, OSMER_VOICE as VOICE } from '../data/enemies.ts';
import { bossHealth, bossPower, smallOne } from '../foes.ts';
import type { Game, System } from '../game.ts';
import { AGAIN } from '../data/again.ts';
import { ARC_DEPTH, Clip, ModelId, Side, SkillId, TelegraphShape } from '../ids.ts';
import { knows, soon } from './again.ts';
import { spawnEnemy, wake } from './index.ts';
import { moreDue, moreForget, morePart, moreRest, moreStart, moreStep, moreStop } from './more.ts';
import { cancelStrikes, landed, resetStrikes, stepStrikes, strike, type EnemyHooks } from './strikes.ts';

/** Whom he calls: his own, or where he only stands in for somebody (keepers.ts), theirs. */
const helper = (g: Game, i: number) => { const who = smallOne(g); return who === ModelId.TallowedA && i % 3 === 2 ? ModelId.TallowedB : who; };

/** What he is about. */
const M = { Wait: 0, Enter: 1, Breath: 2, Act: 3, Rest: 4, Flinch: 5, Knees: 6, Turn: 7, Naming: 8, Over: 9, Alone: 10 } as const;
/** Moves. */
const A = { None: 0, Sweep: 1, Spokes: 2, Rings: 3, Reach: 4, Frenzy: 5, Snuffout: 6, Summon: 7, Falter: 8, /** Only for somebody he has met before. */ Pour: 9, /** One of those in data/more.ts. */ More: 10 } as const;

/**
 * The order never changes within a phase, so it can be learned. Every phase ends its round on a move that
 * leaves him open for a good two seconds.
 */
const ROUND: readonly (readonly number[])[] = [
  [A.Sweep, A.Sweep, A.Spokes, A.Reach, A.Sweep, A.Rings],
  [A.Rings, A.Sweep, A.Reach, A.Spokes, A.Sweep],
  [A.Frenzy, A.Spokes, A.Falter, A.Frenzy, A.Sweep, A.Reach],
];

/** There is one Osmer, so his mind is one object. */
const B = {
  e: -1, mode: 0, phase: 0, until: 0, act: 0, at: 0, beat: 0, turnAt: 0,
  /** Middle of the lamps, and where he stood at first. */
  cx: 0, cz: 0, homeX: 0, homeZ: 0, homeRot: 0,
  /** Direction and place that the running move was aimed at. */
  aim: 0, fromX: 0, fromZ: 0, toX: 0, toZ: 0,
  /** After the move: how long he stays open. */
  rest: 0, pullUntil: 0, dash: 0,
  summonAt: 0, darkAt: 0, darkFirst: 0, darkCount: 0, lit: 0,
  speakAt: 0, idleAt: 0, lowAt: 0, lostSince: 0, endAt: 0, saidEnd: false,
  /** When he may pour next, never at a first meeting, and which way the gaps go round. */
  pourAt: Infinity, poured: -99, way: 1,
};
const helpers = new Int32Array(24);
const wasLit = new Uint8Array(8);
/** Those who come to hear the name. They have nobody to fight any more, and at the end they sit down. */
const company = new Int32Array(14);
const spot = new Float32Array(2);
let finishAsked = false;

/** Osmer, beside his bench, looking at the candle. Returns the entity. */
export function spawnOsmer(g: Game, x: number, z: number): number {
  const lamps = g.level.arenaLamps;
  let cx = 0, cz = 0;
  for (let i = 0; i < lamps.length; i++) { cx += lamps[i]!.x; cz += lamps[i]!.z; }
  if (lamps.length) { cx /= lamps.length; cz /= lamps.length; } else { cx = x; cz = z; }
  const rot = (x - cx) ** 2 + (z - cz) ** 2 > 0.25 ? Math.atan2(x - cx, z - cz) : 0;
  const e = spawnFighter(g, ModelId.Osmer, Side.Dead, x, z, rot, ST.hp * bossHealth(g), ST.radius, ST.mass);
  if (e < 0) return -1;
  B.e = e; B.cx = cx; B.cz = cz; B.homeX = x; B.homeZ = z; B.homeRot = rot;
  Fighter.level[e] = ST.level; Fighter.power[e] = bossPower(g); Fighter.poise[e] = Fighter.poiseLeft[e] = 1e6;
  g.level.boss = g.world.ref(e);
  helpers.fill(0); company.fill(0);
  settle(g);
  return e;
}

function settle(g: Game) {
  const e = B.e;
  B.mode = M.Wait; B.phase = 0; B.beat = 0; B.act = A.None; B.pullUntil = 0; B.speakAt = 0; B.lostSince = 0; B.saidEnd = false; B.summonAt = Infinity; B.darkAt = 0; B.lit = 4; B.pourAt = Infinity; B.poured = -99;
  Health.hp[e] = Health.max[e]!; Health.armor[e] = ST.armor; Health.invuln[e] = 0;
  Status.burnUntil[e] = Status.slowUntil[e] = Status.stunUntil[e] = 0;
  Model.flame[e] = 0; Model.glow[e] = 0;
  g.level.bossPhase = 0; moreForget();
  play(e, Clip.idle, 0.8, 0.4, true);
}

export function createBossSystem(hooks: EnemyHooks): System {
  return {
    name: 'boss',
    init(g) {
      finishAsked = false;
      resetStrikes(g);
      g.commands.finishCandle = () => { finishAsked = true; };
      if (g.world.deref(g.level.boss) < 0) B.e = -1;
    },
    step(g, dt) {
      stepStrikes(g, hooks.addZone);
      const e = g.world.deref(g.level.boss);
      if (e < 0 || e !== B.e || Model.id[e] !== ModelId.Osmer) { finishAsked = false; return; }
      think(g, e, dt);
    },
  };
}

function think(g: Game, e: number, dt: number) {
  const p = g.player, now = g.time;
  if (B.mode === M.Naming || B.mode === M.Over) { naming(g, e, dt); return; }
  // Damage never finishes him; it only brings him to the end (see die() in game/damage.ts).
  if (Health.hp[e]! <= 1 && Health.invuln[e] === Infinity) {
    // Unless she has just got up at her lamp, in the step before he starts again: nobody would be here to say the name.
    const gone = B.mode === M.Alone && !g.ps.dead && p >= 0 && (Transform.x[p]! - Transform.x[e]!) ** 2 + (Transform.z[p]! - Transform.z[e]!) ** 2 > (ST.wake + 2) ** 2;
    if (B.phase >= 3 && !gone) { startNaming(g, e); return; }
    Health.invuln[e] = 0;
  }
  if (p < 0) return;
  const px = Transform.x[p]!, pz = Transform.z[p]!, x = Transform.x[e]!, z = Transform.z[e]!, dx = px - x, dz = pz - z, d = Math.sqrt(dx * dx + dz * dz);

  if (B.mode === M.Wait) {
    hold(e, dt);
    // A candle she left beside him last time must not start the fight while she is at the other end of the abbey.
    const hurt = Health.hp[e]! < Health.max[e]!;
    if (!g.ps.dead && (d < ST.wake || (hurt && d < ST.lost)) && g.nav.sight(x, z, px, pz)) begin(g, e);
    else if (hurt) Health.hp[e] = Health.max[e]!;
    return;
  }
  if (g.ps.dead || B.mode === M.Alone) { alone(g, e, dt, d); return; }
  if (d > ST.lost) { if (B.lostSince === 0) B.lostSince = now; else if (now - B.lostSince > ST.lostFor) { restart(g); return; } } else B.lostSince = 0;

  const share = Health.hp[e]! / Health.max[e]!;
  if (B.phase === 1 && share < ST.phase2) { nextPhase(g, e, 2, ST.phase2); return; }
  if (B.phase === 2 && share < ST.phase3) { nextPhase(g, e, 3, ST.phase3); return; }

  lamps(g, e, dt, px, pz);
  pull(g, p, x, z, d);
  chatter(g, p);
  Model.flame[e] = Math.min(1, Model.flame[e]! + dt * 0.8);
  const winding = B.mode === M.Act && now < B.turnAt ? 1 : 0;
  Model.glow[e] = Model.glow[e]! + (winding - Model.glow[e]!) * Math.min(1, dt * 3);

  switch (B.mode) {
    case M.Enter:
      hold(e, dt); turnTo(e, px, pz, dt, 1);
      if (now >= B.until) { B.phase = 1; g.level.bossPhase = 1; emit(g, Ev.BossPhase, e, 1); breathe(g); }
      return;
    case M.Breath: breath(g, e, dt, dx, dz, d); return;
    case M.Act: act(g, e, dt); return;
    case M.Turn: phaseTurn(g, e, dt); return;
    default: // Rest, Flinch, Knees: open.
      hold(e, dt);
      if (now >= B.until) breathe(g);
  }
}

function begin(g: Game, e: number) {
  B.mode = M.Enter; B.until = g.time + ST.enter; B.phase = 1; g.level.bossPhase = 1;
  B.idleAt = g.time + VOICE.idle;
  morePart(g, 0, 1, B.until);
  emit(g, Ev.BossSpawn, e, 0);
  say(g, Moment.Enter, true);
  play(e, Clip.speak, 1, 0.4, true);
}

function breathe(g: Game) {
  B.mode = M.Breath; B.at = g.time; B.act = A.None;
  B.until = g.time + MV.breath[Math.max(0, B.phase - 1)]!;
}

/** Between moves: walks after you, turns to you, and when it is time takes the next move of the round. */
function breath(g: Game, e: number, dt: number, dx: number, dz: number, d: number) {
  const now = g.time, haste = B.phase === 3, speed = haste ? ST.haste : ST.walk;
  turnTo(e, Transform.x[e]! + dx, Transform.z[e]! + dz, dt, 1);
  const near = 3.1, ux = dx / Math.max(d, 0.01), uz = dz / Math.max(d, 0.01);
  if (d > near) walk(e, ux, uz, Math.min(speed, (d - near) * 2 + 0.2), dt); else hold(e, dt);
  stand(e);
  if (now < B.until) return;

  if (B.phase === 2) {
    if (B.darkAt > 0 && now > B.darkAt) { start(g, e, A.Snuffout); return; }
    if (now > B.summonAt) { if (helping(g) <= MV.summon.most - MV.summon.count) { start(g, e, A.Summon); return; } B.summonAt = now + 4; }
  }
  if (more(g, e, B.poured)) return;
  if (now > B.pourAt) { start(g, e, A.Pour); return; }
  const round = ROUND[B.phase - 1]!, off = Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(dx, dz)));
  let next = round[B.beat % round.length]!;
  const waited = now - B.at;
  if (off > 0.45 && waited < MV.patience && next !== A.Rings && next !== A.Falter) return;
  if (next === A.Sweep && d > MV.sweep.reach - 0.6) {
    if (waited < MV.patience) return;
    // You will not come to him. He has long arms.
    start(g, e, A.Reach);
    return;
  }
  if (next === A.Frenzy && d > 7 && waited < MV.patience) return;
  B.beat++;
  start(g, e, next);
}

/** Not one of the round, but one of the two she has to come often for. False when it is not time. */
function more(g: Game, e: number, other: number): boolean {
  const k = moreDue(g, 0, other);
  if (k < 0) return false;
  B.mode = M.Act; B.act = A.More; B.at = g.time; B.turnAt = Infinity; B.until = Infinity;
  moreStart(g, e, k, B.cx, B.cz);
  return true;
}
function start(g: Game, e: number, move: number) {
  const now = g.time;
  B.mode = M.Act; B.act = move; B.at = now; B.dash = 0; B.rest = 0;
  B.aim = Transform.rot[e]!;
  B.fromX = Transform.x[e]!; B.fromZ = Transform.z[e]!;
  const ux = Math.sin(B.aim), uz = Math.cos(B.aim);
  switch (move) {
    case A.Sweep: {
      const m = MV.sweep;
      play(e, Clip.attack, m.contact / m.windup, 0.15, false, true);
      strike(g, e, SkillId.OsmerSweep, TelegraphShape.Cone, B.fromX, B.fromZ, ux, uz, m.reach, m.half, m.windup, m.damage, m.push, true);
      B.turnAt = now + m.windup; B.until = B.turnAt + m.recover;
      if (g.rng.chance(VOICE.sweep)) say(g, Moment.Sweep, false);
      return;
    }
    case A.Spokes: {
      const m = MV.spokes;
      play(e, Clip.attack2, m.contact / m.windup, 0.15, false, true);
      // The first one is for you.
      const p = g.player;
      B.aim = Math.atan2(Transform.x[p]! - B.fromX, Transform.z[p]! - B.fromZ);
      spokes(g, e, B.aim, m.windup);
      B.turnAt = now + m.windup; B.until = B.turnAt + m.again; B.rest = MV.floorRest;
      return;
    }
    case A.Rings: {
      const m = MV.rings;
      play(e, Clip.attack2, m.contact / m.windup, 0.15, false, true);
      ring(g, e, 0);
      // His hands stay down while the wax runs, and that is the time to be next to him.
      B.turnAt = now + m.windup; B.until = B.turnAt + m.every; B.rest = MV.floorRest;
      return;
    }
    case A.Pour: {
      const m = AGAIN.osmer;
      play(e, Clip.attack2, m.contact / m.warn, 0.15, false, true);
      B.pourAt = now + soon(g, m.again); B.poured = now; B.way = g.rng.chance(0.5) ? 1 : -1; B.aim = g.rng.range(0, TAU);
      pour(g, e, 0);
      B.turnAt = now + m.warn; B.until = B.turnAt + (m.count - 1) * m.beat; B.rest = MV.floorRest;
      return;
    }
    case A.Reach: {
      const m = MV.reach;
      play(e, Clip.reach, m.contact / m.windup, 0.12, false, true);
      strike(g, e, SkillId.OsmerReach, TelegraphShape.Line, B.fromX, B.fromZ, ux, uz, m.length, m.half, m.windup, m.damage, 0, true);
      B.turnAt = now + m.windup; B.until = B.turnAt + m.recover;
      return;
    }
    case A.Frenzy:
      B.turnAt = now + MV.frenzy.lead; B.until = now + MV.frenzy.period * MV.frenzy.pairs; B.rest = MV.spent;
      pair(g, e);
      return;
    case A.Snuffout:
      play(e, Clip.snuffout, 1, 0.2, false, true);
      B.darkAt = 0; B.darkFirst = g.rng.int(0, 4); B.darkCount = 2;
      B.turnAt = now + MV.snuffout.at; B.until = now + MV.snuffout.length;
      say(g, Moment.LampsOut, true);
      return;
    case A.Summon:
      play(e, Clip.summon, 1, 0.2, false, true);
      B.summonAt = now + MV.summon.every;
      B.turnAt = now + MV.summon.at; B.until = now + MV.summon.length;
      say(g, Moment.Summon, true);
      return;
    default: // Falter
      play(e, Clip.attack, 0.45, 0.2, false, true);
      B.turnAt = 0; B.until = now + MV.falter;
      say(g, Moment.Phase3, true);
  }
}

function act(g: Game, e: number, dt: number) {
  if (B.act === A.More) { if (moreStep(g, e, dt)) { B.mode = M.Rest; B.until = g.time + moreRest(); play(e, Clip.speak, 0.8, 0.35, true); } return; }
  const now = g.time, before = now - dt;
  /** Whether this step is the one in which t seconds after the start of the move goes by. */
  const t0 = before - B.at, t1 = now - B.at;
  if (now >= B.turnAt && B.act !== A.Frenzy && B.act !== A.Falter) Anim.rate[e] = 1;
  if (B.act !== A.Frenzy) hold(e, dt);

  if (B.act === A.Spokes && crossed(t0, t1, MV.spokes.windup)) { thump(g, e, 0.45); spokes(g, e, B.aim + TAU / MV.spokes.count / 2, MV.spokes.again); }
  if (B.act === A.Spokes && crossed(t0, t1, MV.spokes.windup + MV.spokes.again - dt)) thump(g, e, 0.35);
  if (B.act === A.Rings) {
    for (let i = 1; i < MV.rings.count; i++) if (crossed(t0, t1, i * MV.rings.every)) ring(g, e, i);
    if (crossed(t0, t1, MV.rings.windup)) thump(g, e, 0.45);
  }
  if (B.act === A.Pour) {
    const m = AGAIN.osmer;
    for (let i = 1; i < m.count; i++) if (crossed(t0, t1, i * m.beat)) pour(g, e, i);
    if (crossed(t0, t1, m.warn)) thump(g, e, 0.35);
  }
  if (B.act === A.Sweep && crossed(t0, t1, MV.sweep.windup)) thump(g, e, 0.2);
  if (B.act === A.Reach && landed.owner === e && landed.skill === SkillId.OsmerReach && landed.time === now) {
    B.pullUntil = now + MV.reach.pullFor;
    // Caught: he draws you in and swings. There is a whole windup to get away from it.
    B.until = now + MV.reach.pullFor * 0.6; B.beat = nextSweep();
  }
  if (B.act === A.Snuffout) snuff(g, t0, t1);
  if (B.act === A.Summon && crossed(t0, t1, MV.summon.at)) summon(g);
  if (B.act === A.Frenzy) {
    for (let i = 1; i < MV.frenzy.pairs; i++) if (crossed(t0, t1, i * MV.frenzy.period)) pair(g, e);
    stride(e, now, dt);
  }
  if (B.act === A.Falter && t1 > 0.5 && Anim.clip[e] !== Clip.speak) play(e, Clip.speak, 0.8, 0.35, true);

  if (now < B.until) return;
  if (B.rest > 0) {
    B.mode = M.Rest; B.until = now + B.rest;
    if (B.act === A.Frenzy) { play(e, Clip.speak, 0.7, 0.4, true); say(g, Moment.Ask, true); }
    return;
  }
  breathe(g);
}
export const crossed = (t0: number, t1: number, t: number) => t0 < t && t1 >= t;

/** The beat of the round that the next sweep is on. */
function nextSweep() {
  const round = ROUND[B.phase - 1]!;
  for (let i = 0; i < round.length; i++) if (round[(B.beat + i) % round.length] === A.Sweep) return B.beat + i;
  return B.beat;
}

function spokes(g: Game, e: number, rot: number, delay: number) {
  const m = MV.spokes;
  for (let i = 0; i < m.count; i++) {
    const a = rot + (i / m.count) * TAU;
    strike(g, e, SkillId.OsmerFloor, TelegraphShape.Line, B.fromX, B.fromZ, Math.sin(a), Math.cos(a), m.length, m.half, delay, m.damage, m.push, true);
  }
}
function ring(g: Game, e: number, i: number) {
  const m = MV.rings;
  strike(g, e, SkillId.OsmerFloor, i === 0 ? TelegraphShape.Circle : TelegraphShape.Ring, B.fromX, B.fromZ, 0, 1, m.width * (i + 1), m.width * i, m.windup, m.damage, m.push, true);
}

/** One of the rings that close in on him, the outermost first: two pieces, and the gaps between them a little further round than in the last. */
function pour(g: Game, e: number, i: number) {
  const m = AGAIN.osmer, out = ARC_DEPTH * (m.count - i), gap = Math.min(m.wide, m.gap / (out - ARC_DEPTH / 2)), rot = B.aim + B.way * m.turn * i + Math.PI / 2;
  for (let k = 0; k < 2; k++) strike(g, e, SkillId.OsmerFloor, TelegraphShape.Arc, B.fromX, B.fromZ, Math.sin(rot + k * Math.PI), Math.cos(rot + k * Math.PI), out, Math.PI / 2 - gap, m.warn, m.damage, m.push, true);
}

/** One stride and two blows, crossing: the middle is hit twice, and behind him nothing is. */
function pair(g: Game, e: number) {
  const m = MV.frenzy, p = g.player, x = Transform.x[e]!, z = Transform.z[e]!, dx = Transform.x[p]! - x, dz = Transform.z[p]! - z, d = Math.sqrt(dx * dx + dz * dz);
  // He turns as far as he can, not further: run round him and he hits the air.
  const rot = turn(Transform.rot[e]!, Math.atan2(dx, dz), 1.5), ux = Math.sin(rot), uz = Math.cos(rot);
  let step = clamp(d - 1.7, 0, m.step);
  while (step > 0.1 && (!g.nav.free(x + ux * step, z + uz * step, ST.radius) || outside(x + ux * step, z + uz * step))) step -= 0.4;
  step = Math.max(0, step);
  B.aim = rot; B.fromX = x; B.fromZ = z; B.toX = x + ux * step; B.toZ = z + uz * step; B.dash = g.time;
  const a = rot - m.apart, b = rot + m.apart;
  strike(g, e, SkillId.OsmerFrenzy, TelegraphShape.Cone, B.toX, B.toZ, Math.sin(a), Math.cos(a), m.reach, m.half, m.lead, m.damage, m.push, true);
  strike(g, e, SkillId.OsmerFrenzy, TelegraphShape.Cone, B.toX, B.toZ, Math.sin(b), Math.cos(b), m.reach, m.half, m.lead + m.second - m.first, m.damage, m.push, true);
  play(e, Clip.walk, 2, 0.1, true);
}
function stride(e: number, now: number, dt: number) {
  const m = MV.frenzy, t = now - B.dash;
  Transform.rot[e] = turn(Transform.rot[e]!, B.aim, 6 * dt);
  const dx = B.toX - Transform.x[e]!, dz = B.toZ - Transform.z[e]!, left = Math.max(dt, m.stride - t);
  if (t < m.stride) { Motion.vx[e] = dx / left; Motion.vz[e] = dz / left; } else hold(e, dt);
  if (t >= m.lead - m.first && t < m.lead && Anim.clip[e] !== Clip.frenzy) play(e, Clip.frenzy, 1, 0.08, false, true);
}

function pull(g: Game, p: number, x: number, z: number, d: number) {
  if (g.time >= B.pullUntil) return;
  // The dodge breaks it.
  if (d < MV.reach.stop || Health.invuln[p]! > g.time) { B.pullUntil = 0; Motion.kx[p] = 0; Motion.kz[p] = 0; return; }
  Motion.kx[p] = ((x - Transform.x[p]!) / d) * MV.reach.pull; Motion.kz[p] = ((z - Transform.z[p]!) / d) * MV.reach.pull;
}

// ---------------------------------------------------------------------------------------------
// Phases and lamps

function nextPhase(g: Game, e: number, phase: number, from: number) {
  cancelStrikes(g, e); moreStop(g);
  B.phase = phase; B.beat = 0; B.mode = M.Turn; B.at = g.time; B.pullUntil = 0; B.act = A.None; B.turnAt = 0;
  Health.hp[e] = Math.max(Health.hp[e]!, Health.max[e]! * (from - ST.spill));
  Health.invuln[e] = g.time + ST.safe;
  g.level.bossPhase = phase;
  emit(g, Ev.BossPhase, e, phase);
  if (phase === 2) {
    play(e, Clip.snuffout, 1, 0.2, false, true);
    B.darkFirst = nearestLamp(g); B.darkCount = g.level.arenaLamps.length;
    B.until = g.time + MV.snuffout.at + MV.snuffout.every * B.darkCount + 0.3;
    B.summonAt = B.until + MV.summon.first;
    if (knows(g)) B.pourAt = B.until + AGAIN.osmer.first;
    say(g, Moment.Phase2, true);
  } else {
    play(e, Clip.speak, 1, 0.3, true);
    B.until = g.time + 2.4; B.darkAt = 0; B.summonAt = Infinity;
    Health.armor[e] = ST.bareArmor;
    say(g, Moment.Phase3, true);
  }
  morePart(g, 0, phase, B.until);
}
function phaseTurn(g: Game, e: number, dt: number) {
  hold(e, dt);
  if (B.phase === 2) {
    snuff(g, g.time - dt - B.at, g.time - B.at);
    if (g.time - B.at > MV.snuffout.length && Anim.clip[e] === Clip.snuffout) { play(e, Clip.speak, 1, 0.3, true); say(g, Moment.LampsOut, false); }
  }
  if (g.time >= B.until) breathe(g);
}

function nearestLamp(g: Game) {
  const l = g.level.arenaLamps, p = g.player;
  let best = 0, bd = Infinity;
  for (let i = 0; i < l.length; i++) { const d = (l[i]!.x - Transform.x[p]!) ** 2 + (l[i]!.z - Transform.z[p]!) ** 2; if (d < bd) { bd = d; best = i; } }
  return best;
}

/** Puts the lamps out one by one, going round the room and starting at the one nearest to you. */
function snuff(g: Game, t0: number, t1: number) {
  const l = g.level.arenaLamps;
  for (let i = 0; i < B.darkCount && i < l.length; i++) if (crossed(t0, t1, MV.snuffout.at + i * MV.snuffout.every)) {
    const k = ROUNDABOUT[(ROUNDABOUT.indexOf(B.darkFirst % 4) + i) % 4]!, lamp = l[k];
    if (!lamp || !lamp.lit) continue;
    lamp.lit = false; lamp.progress = 0; wasLit[k] = 0;
    g.events.emit(Ev.BrazierOut, B.e, -1, LAMPS.event + k, lamp.x, 0, lamp.z);
  }
}
/** The four lamps are listed row by row; this goes round them. */
const ROUNDABOUT: readonly number[] = [0, 1, 3, 2];

/** Standing by a dark lamp lights it. The light takes strength from him. */
function lamps(g: Game, e: number, dt: number, px: number, pz: number) {
  const l = g.level.arenaLamps;
  let lit = 0, relit = false;
  for (let i = 0; i < l.length; i++) {
    const a = l[i]!;
    if (!a.lit) {
      const near = (a.x - px) ** 2 + (a.z - pz) ** 2 < LAMPS.near * LAMPS.near;
      a.progress = near ? a.progress + dt / LAMPS.relight : Math.max(0, a.progress - dt * LAMPS.fade);
      if (a.progress >= 1) { a.progress = 1; a.lit = true; g.events.emit(Ev.BrazierLit, g.player, -1, LAMPS.event + i, a.x, 0, a.z); }
    }
    if (a.lit) { lit++; if (!wasLit[i]) relit = B.phase === 2; wasLit[i] = 1; }
  }
  B.lit = lit;
  if (B.phase !== 2 || B.mode === M.Turn) return;
  Health.armor[e] = LAMPS.armor[Math.min(4, lit)]!;
  if (!relit) return;
  say(g, Moment.LampRelit, true);
  cancelStrikes(g, e); moreStop(g);
  const all = lit === l.length;
  if (all) B.darkAt = g.time + LAMPS.again;
  const open = B.mode === M.Rest || B.mode === M.Knees ? B.until : 0;
  B.mode = all ? M.Knees : M.Flinch;
  B.until = Math.max(open, g.time + (all ? LAMPS.allLit : LAMPS.flinch));
  play(e, all ? Clip.kneel : Clip.hit, all ? 1.4 : 0.35, 0.12, false, true);
}

/** The rows get up: round the edge of the floor, away from where you stand. */
function summon(g: Game) {
  const m = MV.summon, p = g.player, away = Math.atan2(B.cx - Transform.x[p]!, B.cz - Transform.z[p]!), first = g.rng.range(-0.3, 0.3);
  for (let i = 0; i < m.count; i++) {
    const a = away + first + (i - (m.count - 1) / 2) * 0.75, x = B.cx + Math.sin(a) * m.radius, z = B.cz + Math.cos(a) * m.radius;
    if (!g.nav.nearestFree(x, z, 0.5, spot)) continue;
    const e = spawnEnemy(g, helper(g, i), spot[0]!, spot[1]!, a + Math.PI, -1, 'lying', m.level);
    if (e < 0) return;
    wake(g, e, i * 0.18);
    for (let k = 0; k < helpers.length; k++) if (g.world.deref(helpers[k]!) < 0 || !g.world.has(g.world.deref(helpers[k]!), Brain)) { helpers[k] = g.world.ref(e); break; }
  }
}
function helping(g: Game) {
  let n = 0;
  for (let i = 0; i < helpers.length; i++) { const e = g.world.deref(helpers[i]!); if (e >= 0 && g.world.has(e, Brain)) n++; }
  return n;
}

// ---------------------------------------------------------------------------------------------
// When there is nobody left to fight

/** The Mourner is down. He goes back to his bench. When she comes again, so does all of it. */
function alone(g: Game, e: number, dt: number, d: number) {
  if (B.mode !== M.Alone) {
    B.mode = M.Alone; B.at = g.time; B.pullUntil = 0;
    cancelStrikes(g, e); moreStop(g);
    say(g, Moment.PlayerDead, true);
  }
  const hx = B.homeX - Transform.x[e]!, hz = B.homeZ - Transform.z[e]!, h = Math.sqrt(hx * hx + hz * hz);
  if (h > 0.3) { walk(e, hx / h, hz / h, Math.min(ST.walk, h * 2), dt); turnTo(e, B.homeX, B.homeZ, dt, 0.6); }
  else { hold(e, dt); Transform.rot[e] = turn(Transform.rot[e]!, B.homeRot, ST.turn * 0.5 * dt); }
  stand(e);
  if (!g.ps.dead && (d > ST.wake + 2 || g.time - B.at > 6)) restart(g);
}

function restart(g: Game) {
  const e = B.e, l = g.level.arenaLamps;
  cancelStrikes(g, e);
  for (let i = 0; i < helpers.length; i++) { const h = g.world.deref(helpers[i]!); if (h >= 0) g.world.kill(h); helpers[i] = 0; }
  for (let i = 0; i < l.length; i++) if (!l[i]!.lit) { l[i]!.lit = true; l[i]!.progress = 1; g.events.emit(Ev.BrazierLit, e, -1, LAMPS.event + i, l[i]!.x, 0, l[i]!.z); }
  Transform.x[e] = Transform.px[e] = B.homeX; Transform.z[e] = Transform.pz[e] = B.homeZ; Transform.rot[e] = Transform.prot[e] = B.homeRot;
  Motion.vx[e] = Motion.vz[e] = Motion.kx[e] = Motion.kz[e] = 0;
  settle(g);
}

// ---------------------------------------------------------------------------------------------
// The end

function startNaming(g: Game, e: number) {
  cancelStrikes(g, e); moreStop(g);
  B.mode = M.Naming; B.endAt = g.time + ST.thanks; B.pullUntil = 0;
  g.level.state = 'naming';
  Motion.kx[e] = Motion.kz[e] = 0;
  // Nothing hurts any more.
  if (g.player >= 0) Health.invuln[g.player] = Infinity;
  play(e, Clip.kneel, 1, 0.25, false, true);
  emit(g, Ev.BossDead, e, 0);
  say(g, Moment.Named, true);
  gather(g);
  finishAsked = false;
}

/** The rows come up out of the wax round the edge of the hall and look at him. */
function gather(g: Game) {
  for (let i = 0; i < company.length; i++) {
    company[i] = 0;
    const a = (i / company.length) * TAU + 0.3, r = 5.6 + (i % 3) * 1.7;
    if (!g.nav.nearestFree(B.cx + Math.sin(a) * r, B.cz + Math.cos(a) * r, 0.5, spot)) continue;
    const e = spawnEnemy(g, helper(g, i), spot[0]!, spot[1]!, a + Math.PI, -1, 'idle', 1);
    if (e < 0) return;
    Model.dissolve[e] = 1; company[i] = g.world.ref(e);
  }
}

function naming(g: Game, e: number, dt: number) {
  for (let i = 0; i < company.length; i++) { const c = g.world.deref(company[i]!); if (c >= 0 && g.time > B.endAt - ST.thanks + 1.5 + i * 0.4) Model.dissolve[c] = Math.max(0, Model.dissolve[c]! - dt / 1.6); }
  hold(e, dt);
  Model.glow[e] = Model.glow[e]! * Math.max(0, 1 - dt * 2);
  if (B.mode === M.Over) { Model.flame[e] = Math.max(0, Model.flame[e]! - dt * 1.2); return; }
  if (!B.saidEnd && g.time > B.endAt) { B.saidEnd = true; say(g, Moment.End, true); }
  if (!finishAsked) return;
  finishAsked = false;
  B.mode = M.Over;
  g.level.state = 'ended';
}

// ---------------------------------------------------------------------------------------------
// Small things

export function emit(g: Game, type: Ev, e: number, c: number) { g.events.emit(type, e, -1, c, Transform.x[e], 0, Transform.z[e]); }
export function thump(g: Game, e: number, v: number) { const i = g.events.emit(Ev.Shake, e, -1, 0, Transform.x[e], 0, Transform.z[e], v); g.events.w[i] = 0.3; }

/** Says something for the occasion. Without `must` only if he has not just spoken. */
function say(g: Game, moment: number, must: boolean) {
  if (!must && g.time < B.speakAt) return;
  B.speakAt = g.time + VOICE.gap; B.idleAt = g.time + VOICE.idle;
  g.events.emit(Ev.Speak, B.e, -1, moment, Transform.x[B.e], 3, Transform.z[B.e]);
}
function chatter(g: Game, p: number) {
  if (Health.hp[p]! < Health.max[p]! * VOICE.low) { if (g.time > B.lowAt || B.lowAt - g.time > 60) { B.lowAt = g.time + 25; say(g, Moment.PlayerLow, false); } }
  if (g.time > B.idleAt) say(g, B.phase === 1 ? Moment.Phase1 : B.phase === 2 ? Moment.Phase2 : Moment.Ask, false);
}

const outside = (x: number, z: number) => (x - B.cx) ** 2 + (z - B.cz) ** 2 > ST.leash * ST.leash;
function walk(e: number, ux: number, uz: number, speed: number, dt: number) {
  const x = Transform.x[e]!, z = Transform.z[e]!;
  // On his chain: he may come back to the middle but not go further out.
  if (B.mode !== M.Alone && outside(x, z) && ux * (x - B.cx) + uz * (z - B.cz) > 0) { hold(e, dt); return; }
  const k = Math.min(1, dt * 4);
  Motion.vx[e] = Motion.vx[e]! + (ux * speed - Motion.vx[e]!) * k; Motion.vz[e] = Motion.vz[e]! + (uz * speed - Motion.vz[e]!) * k;
}
export function hold(e: number, dt: number) { const k = Math.max(0, 1 - dt * 7); Motion.vx[e] = Motion.vx[e]! * k; Motion.vz[e] = Motion.vz[e]! * k; }
function turnTo(e: number, x: number, z: number, dt: number, rate: number) {
  const a = Math.atan2(x - Transform.x[e]!, z - Transform.z[e]!), d = Math.abs(angleDelta(Transform.rot[e]!, a)), top = (B.phase === 3 ? ST.hasteTurn : ST.turn) * rate;
  Transform.rot[e] = turn(Transform.rot[e]!, a, Math.min(top, d * 6) * dt);
}
function stand(e: number) {
  const v = Math.sqrt(Motion.vx[e]! ** 2 + Motion.vz[e]! ** 2);
  if (v > 0.25) play(e, Clip.walk, clamp(v / ST.walkClip, 0.5, 2.2), 0.25, true); else play(e, Clip.idle, 1, 0.3, true);
}

/** For tests and the overlay. */
export const osmerMind: Readonly<typeof B> = B;
export const OsmerMode = M;
