import { Ev } from '../../core/events.ts';
import { angleDelta, clamp, TAU, turn } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Fighter, Health, Model, Motion, Status, Transform } from '../components.ts';
import { spawnFighter } from '../damage.ts';
import { ENEMIES, Moment, OSMER_VOICE as VOICE } from '../data/enemies.ts';
import { FLOOR, HESTER_MOVES as MV, HESTER_STATS as ST } from '../data/hester.ts';
import { bossHealth, bossPower } from '../foes.ts';
import type { Game, System } from '../game.ts';
import { AGAIN } from '../data/again.ts';
import { knows, soon } from './again.ts';
import { ARC_DEPTH, Clip, ModelId, Side, SkillId, TelegraphShape } from '../ids.ts';
import { spawnEnemy, wake } from './index.ts';
import { moreDue, moreForget, morePart, moreRest, moreStart, moreStep, moreStop } from './more.ts';
import { crossed, emit, hold, thump } from './osmer.ts';
import { cancelStrikes, stepStrikes, strike, type EnemyHooks } from './strikes.ts';

/** What she is about. */
const M = { Wait: 0, Enter: 1, Breath: 2, Act: 3, Rest: 4, Turn: 5, Naming: 6, Over: 7, Alone: 8 } as const;
/** Moves. The wave and the wheel are not among them: the water comes by itself while she walks. */
const A = { None: 0, Mow: 1, Thrust: 2, Key: 3, Call: 4, Rush: 5, Hands: 6, Feel: 7, /** One of those in data/more.ts. */ More: 8 } as const;

/** The order never changes within a part, so it can be learned. Every round has the opening in it. */
const ROUND: readonly (readonly number[])[] = [
  [A.Mow, A.Thrust, A.Key, A.Mow, A.Mow, A.Thrust, A.Key],
  [A.Mow, A.Key, A.Thrust, A.Mow],
  [A.Rush, A.Hands, A.Feel, A.Hands, A.Rush, A.Feel],
];

/** There is one Hester, so her mind is one object. */
const B = {
  e: -1, mode: 0, phase: 0, until: 0, act: 0, at: 0, beat: 0, turnAt: 0, rest: 0,
  /** Middle of the floor, the way the water runs (from the wheel to the door), and where she stood at first. */
  cx: 0, cz: 0, wx: 0, wz: 1, homeX: 0, homeZ: 0, homeRot: 0,
  aim: 0, fromX: 0, fromZ: 0, toX: 0, toZ: 0, dash: 0,
  /** The water that crosses the floor by itself: when it comes next, since when it has been coming, until when nothing else may land. */
  waterAt: 0, waterFrom: 0, waterUntil: 0, kind: 0, side: 1,
  /** When two waves may cross, never at a first meeting. */
  crossAt: Infinity, crossed: -99,
  callAt: 0, calls: 0, speakAt: 0, idleAt: 0, lowAt: 0, lostSince: 0, endAt: 0, saidEnd: false,
};
const helpers = new Int32Array(24);
/** Those who were waiting to be let past. At the end they sit down. */
const company = new Int32Array(12);
const spot = new Float32Array(2);
let finishAsked = false;

/** Hester, by her stone, with her back to the wheel. Returns the entity. */
export function spawnHester(g: Game, x: number, z: number): number {
  const lamps = g.level.arenaLamps, gates = g.dungeon.gates;
  let cx = 0, cz = 0;
  for (let i = 0; i < lamps.length; i++) { cx += lamps[i]!.x; cz += lamps[i]!.z; }
  if (lamps.length) { cx /= lamps.length; cz /= lamps.length; } else { cx = x; cz = z; }
  const rot = (x - cx) ** 2 + (z - cz) ** 2 > 0.25 ? Math.atan2(cx - x, cz - z) : 0;
  const e = spawnFighter(g, ModelId.Hester, Side.Dead, x, z, rot, ST.hp * bossHealth(g), ST.radius, ST.mass);
  if (e < 0) return -1;
  B.e = e; B.cx = cx; B.cz = cz; B.homeX = x; B.homeZ = z; B.homeRot = rot; B.wx = 0; B.wz = 1;
  // The wheel is opposite the door.
  for (let i = 0; i < gates.length; i++) if (gates[i]!.lamps === -1) { const dx = gates[i]!.x - cx, dz = gates[i]!.z - cz; if (Math.abs(dx) > Math.abs(dz)) { B.wx = Math.sign(dx); B.wz = 0; } else B.wz = Math.sign(dz) || 1; }
  Model.scale[e] = ST.scale;
  Fighter.level[e] = ST.level; Fighter.power[e] = bossPower(g); Fighter.poise[e] = Fighter.poiseLeft[e] = 1e6;
  g.level.boss = g.world.ref(e);
  helpers.fill(0); company.fill(0);
  settle(g);
  return e;
}

function settle(g: Game) {
  const e = B.e;
  B.mode = M.Wait; B.phase = 0; B.beat = 0; B.act = A.None; B.speakAt = 0; B.lostSince = 0; B.saidEnd = false; B.callAt = Infinity; B.waterAt = Infinity; B.waterUntil = 0; B.kind = 0; B.calls = 0; B.crossAt = Infinity; B.crossed = -99;
  Health.hp[e] = Health.max[e]!; Health.armor[e] = ST.armor; Health.invuln[e] = 0;
  Status.burnUntil[e] = Status.slowUntil[e] = Status.stunUntil[e] = 0;
  Model.flame[e] = 0.5; Model.glow[e] = 0;
  g.level.bossPhase = 0; moreForget();
  play(e, Clip.idle, 0.9, 0.4, true);
}

/** Steps after Osmer's system and shares the strikes with it. */
export function createHesterSystem(hooks: EnemyHooks): System {
  return {
    name: 'hester',
    init(g) {
      finishAsked = false;
      const other = g.commands.finishCandle;
      g.commands.finishCandle = () => { other(); finishAsked = true; };
      if (g.world.deref(g.level.boss) < 0) B.e = -1;
    },
    step(g, dt) {
      const e = g.world.deref(g.level.boss);
      if (e < 0 || e !== B.e || Model.id[e] !== ModelId.Hester) { finishAsked = false; return; }
      stepStrikes(g, hooks.addZone);
      think(g, e, dt);
    },
  };
}

function think(g: Game, e: number, dt: number) {
  const p = g.player, now = g.time;
  if (B.mode === M.Naming || B.mode === M.Over) { naming(g, e, dt); return; }
  // Damage never finishes her; it only brings her to the end (see die() in game/damage.ts).
  if (Health.hp[e]! <= 1 && Health.invuln[e] === Infinity) {
    const gone = B.mode === M.Alone && !g.ps.dead && p >= 0 && (Transform.x[p]! - Transform.x[e]!) ** 2 + (Transform.z[p]! - Transform.z[e]!) ** 2 > (ST.wake + 2) ** 2;
    if (B.phase >= 3 && !gone) { startNaming(g, e); return; }
    Health.invuln[e] = 0;
  }
  if (p < 0) return;
  const px = Transform.x[p]!, pz = Transform.z[p]!, x = Transform.x[e]!, z = Transform.z[e]!, dx = px - x, dz = pz - z, d = Math.sqrt(dx * dx + dz * dz);

  if (B.mode === M.Wait) {
    hold(e, dt);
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

  chatter(g, p);
  if (now < B.waterUntil) water(g, e, now - dt - B.waterFrom, now - B.waterFrom);
  Model.flame[e] = Math.min(1, Model.flame[e]! + dt * 0.8);
  const winding = B.mode === M.Act && now < B.turnAt ? 1 : 0;
  Model.glow[e] = Model.glow[e]! + (winding - Model.glow[e]!) * Math.min(1, dt * 3);
  Health.armor[e] = B.phase === 3 ? ST.bareArmor : B.mode === M.Rest ? ST.stuckArmor : ST.armor;

  switch (B.mode) {
    case M.Enter:
      hold(e, dt); turnTo(e, px, pz, dt, 1);
      if (now >= B.until) { emit(g, Ev.BossPhase, e, 1); B.waterAt = now + MV.wave.first; breathe(g); }
      return;
    case M.Breath: breath(g, e, dt, dx, dz, d); return;
    case M.Act: act(g, e, dt); return;
    case M.Turn:
      hold(e, dt);
      if (B.phase === 2 && crossed(now - dt - B.at, now - B.at, MV.lever.at)) { thump(g, e, 0.5); say(g, Moment.LampsOut, false); }
      if (now >= B.until) breathe(g);
      return;
    default: // Rest: open.
      hold(e, dt);
      if (now >= B.until) breathe(g);
  }
}

function begin(g: Game, e: number) {
  B.mode = M.Enter; B.until = g.time + ST.enter; B.phase = 1; g.level.bossPhase = 1;
  B.idleAt = g.time + VOICE.idle;
  morePart(g, 1, 1, B.until);
  emit(g, Ev.BossSpawn, e, 0);
  say(g, Moment.Enter, true);
  play(e, Clip.speak, 1, 0.4, true);
}

function breathe(g: Game) {
  B.mode = M.Breath; B.at = g.time; B.act = A.None;
  B.until = g.time + MV.breath[Math.max(0, B.phase - 1)]!;
}

/** Between moves: walks after you, and when it is time takes the next move of the round. While the water crosses she only walks, and calls. */
function breath(g: Game, e: number, dt: number, dx: number, dz: number, d: number) {
  const now = g.time, speed = B.phase === 3 ? ST.haste : ST.walk, near = B.phase === 3 ? 2.2 : 2.9, ux = dx / Math.max(d, 0.01), uz = dz / Math.max(d, 0.01);
  turnTo(e, Transform.x[e]! + dx, Transform.z[e]! + dz, dt, 1);
  if (d > near) walk(e, ux, uz, Math.min(speed, (d - near) * 2 + 0.2), dt); else hold(e, dt);
  stand(e);
  if (now < B.until) return;

  if (now > B.callAt) { if (helping(g) <= MV.call.most - MV.call.count) { start(g, e, A.Call); return; } B.callAt = now + 4; }
  if (now < B.waterUntil) return;
  if (more(g, e, B.crossed)) { B.waterAt = Math.max(B.waterAt, now + 6.5); return; }
  if (now > B.waterAt) { if (B.phase === 1) wave(g, e); else if (now > B.crossAt) cross(g, e); else if (B.phase === 2) paddles(g); return; }
  const round = ROUND[B.phase - 1]!, off = Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(dx, dz))), next = round[B.beat % round.length]!, waited = now - B.at;
  if (off > 0.45 && waited < MV.patience && next !== A.Key && next !== A.Feel) return;
  if (next === A.Mow && d > MV.mow.reach - 0.5) {
    if (waited < MV.patience) return;
    start(g, e, A.Thrust);
    return;
  }
  if (next === A.Hands && d > 5 && waited < MV.patience) return;
  B.beat++;
  start(g, e, next);
}

/** Not one of the round, but one of the two she has to come often for. False when it is not time. */
function more(g: Game, e: number, other: number): boolean {
  const k = moreDue(g, 1, other);
  if (k < 0) return false;
  B.mode = M.Act; B.act = A.More; B.at = g.time; B.turnAt = Infinity; B.until = Infinity;
  moreStart(g, e, k, B.cx, B.cz, B.wx, B.wz);
  return true;
}
function start(g: Game, e: number, move: number) {
  const now = g.time;
  B.mode = M.Act; B.act = move; B.at = now; B.dash = 0; B.rest = 0;
  B.aim = Transform.rot[e]!; B.fromX = Transform.x[e]!; B.fromZ = Transform.z[e]!;
  const ux = Math.sin(B.aim), uz = Math.cos(B.aim);
  switch (move) {
    case A.Mow: {
      const m = MV.mow;
      play(e, Clip.attack, m.contact / m.windup, 0.15, false, true);
      strike(g, e, SkillId.HesterMow, TelegraphShape.Cone, B.fromX, B.fromZ, ux, uz, m.reach, m.half, m.windup, m.damage, m.push, true);
      B.turnAt = now + m.windup; B.until = B.turnAt + m.recover;
      if (g.rng.chance(VOICE.sweep)) say(g, Moment.Sweep, false);
      return;
    }
    case A.Thrust: {
      const m = MV.thrust;
      play(e, Clip.reach, m.contact / m.windup, 0.12, false, true);
      strike(g, e, SkillId.HesterThrust, TelegraphShape.Line, B.fromX, B.fromZ, ux, uz, m.length, m.half, m.windup, m.damage, m.push, true);
      B.turnAt = now + m.windup; B.until = B.turnAt + m.recover;
      return;
    }
    case A.Key: {
      const m = MV.key, p = g.player;
      play(e, Clip.attack2, m.contact / m.windup, 0.15, false, true);
      // The nearest gap is a step to one side of you.
      B.aim = Math.atan2(Transform.x[p]! - B.fromX, Transform.z[p]! - B.fromZ) + (g.rng.chance(0.5) ? 1 : -1) * (m.gap + 0.2);
      rings(g, e, B.aim, m.windup);
      B.turnAt = now + m.windup; B.until = B.turnAt + m.again + m.every * (m.count - 1); B.rest = m.stuck;
      return;
    }
    case A.Call:
      play(e, Clip.summon, 1, 0.2, false, true);
      B.callAt = now + MV.call.every; B.turnAt = 0; B.until = now + MV.call.length;
      say(g, Moment.Summon, true);
      return;
    case A.Rush: rush(g, e); return;
    case A.Hands:
      B.turnAt = now + MV.hands.lead; B.until = now + MV.hands.period * MV.hands.pairs;
      hands(g, e);
      return;
    default: // Feel
      play(e, Clip.circle, 1, 0.3, true);
      B.turnAt = 0; B.until = now + MV.feel;
      say(g, Moment.Ask, true);
  }
}

function act(g: Game, e: number, dt: number) {
  if (B.act === A.More) { if (moreStep(g, e, dt)) { B.mode = M.Rest; B.until = g.time + moreRest(); play(e, Clip.speak, 0.8, 0.35, true); } return; }
  const now = g.time, t0 = now - dt - B.at, t1 = now - B.at;
  if (now >= B.turnAt && B.act < A.Rush) Anim.rate[e] = 1;
  if (B.act !== A.Rush && B.act !== A.Hands) hold(e, dt);

  if (B.act === A.Mow && crossed(t0, t1, MV.mow.windup)) thump(g, e, 0.2);
  if (B.act === A.Key) {
    const m = MV.key;
    if (crossed(t0, t1, m.windup)) { thump(g, e, 0.45); rings(g, e, B.aim + TAU / m.gaps / 2, m.again); }
    if (crossed(t0, t1, m.windup + m.again)) thump(g, e, 0.35);
  }
  if (B.act === A.Call && crossed(t0, t1, MV.call.at)) call(g);
  if (B.act === A.Rush) {
    const m = MV.rush, from = m.windup - m.run;
    if (crossed(t0, t1, from)) play(e, Clip.run, 2.2, 0.08, true, true);
    if (t1 >= from && t1 < m.windup) { const left = Math.max(dt, m.windup - t1); Motion.vx[e] = (B.toX - Transform.x[e]!) / left; Motion.vz[e] = (B.toZ - Transform.z[e]!) / left; } else hold(e, dt * 1.5);
    if (crossed(t0, t1, m.windup)) { thump(g, e, 0.25); play(e, Clip.circle, 1, 0.2, true); }
  }
  if (B.act === A.Hands) {
    for (let i = 1; i < MV.hands.pairs; i++) if (crossed(t0, t1, i * MV.hands.period)) hands(g, e);
    stride(e, now, dt);
  }

  if (now < B.until) return;
  if (B.rest > 0) { B.mode = M.Rest; B.until = now + B.rest; return; }
  breathe(g);
}

/** Water from under the key: rings run out, all broken in the same places. */
function rings(g: Game, e: number, gap: number, delay: number) {
  const m = MV.key, wide = TAU / m.gaps, half = wide / 2 - m.gap;
  for (let i = 0; i < m.count; i++) for (let k = 0; k < m.gaps; k++) {
    const a = gap + (k + 0.5) * wide;
    strike(g, e, SkillId.HesterKey, TelegraphShape.Arc, B.fromX, B.fromZ, Math.sin(a), Math.cos(a), ARC_DEPTH * (i + 1), half, delay + i * m.every, m.damage, m.push, true);
  }
}

/** Across the floor to where you stand. It is shown from her to the end of it. */
function rush(g: Game, e: number) {
  const m = MV.rush, p = g.player, x = B.fromX, z = B.fromZ, dx = Transform.x[p]! - x, dz = Transform.z[p]! - z, d = Math.sqrt(dx * dx + dz * dz), rot = d > 0.1 ? Math.atan2(dx, dz) : B.aim, ux = Math.sin(rot), uz = Math.cos(rot);
  let far = clamp(d + m.past, m.least, m.most);
  while (far > 0.2 && (!g.nav.free(x + ux * far, z + uz * far, ST.radius) || !g.nav.lineClear(x, z, x + ux * far, z + uz * far, ST.radius * 0.8))) far -= 0.4;
  far = Math.max(0, far);
  // She does not follow you into the wall: there has to be a way round her.
  let stop = far;
  while (stop > 0 && (x + ux * stop - B.cx) ** 2 + (z + uz * stop - B.cz) ** 2 > m.edge * m.edge) stop -= 0.3;
  stop = Math.max(0, stop);
  Transform.rot[e] = B.aim = rot; B.toX = x + ux * stop; B.toZ = z + uz * stop;
  strike(g, e, SkillId.HesterRush, TelegraphShape.Line, x, z, ux, uz, far + 0.8, m.half, m.windup, m.damage, m.push, true);
  play(e, Clip.circle, 1.6, 0.15, true);
  B.turnAt = g.time + m.windup; B.until = B.turnAt + m.recover;
}

/** One stride and both hands, crossing. */
function hands(g: Game, e: number) {
  const m = MV.hands, p = g.player, x = Transform.x[e]!, z = Transform.z[e]!, dx = Transform.x[p]! - x, dz = Transform.z[p]! - z, d = Math.sqrt(dx * dx + dz * dz);
  const rot = turn(Transform.rot[e]!, Math.atan2(dx, dz), 1.5), ux = Math.sin(rot), uz = Math.cos(rot);
  let step = clamp(d - 1.6, 0, m.step);
  while (step > 0.1 && (!g.nav.free(x + ux * step, z + uz * step, ST.radius) || outside(x + ux * step, z + uz * step))) step -= 0.4;
  step = Math.max(0, step);
  B.aim = rot; B.fromX = x; B.fromZ = z; B.toX = x + ux * step; B.toZ = z + uz * step; B.dash = g.time;
  const a = rot - m.apart, b = rot + m.apart;
  strike(g, e, SkillId.HesterHands, TelegraphShape.Cone, B.toX, B.toZ, Math.sin(a), Math.cos(a), m.reach, m.half, m.lead, m.damage, m.push, true);
  strike(g, e, SkillId.HesterHands, TelegraphShape.Cone, B.toX, B.toZ, Math.sin(b), Math.cos(b), m.reach, m.half, m.lead + m.second - m.first, m.damage, m.push, true);
  play(e, Clip.run, 1, 0.1, true);
}
function stride(e: number, now: number, dt: number) {
  const m = MV.hands, t = now - B.dash;
  Transform.rot[e] = turn(Transform.rot[e]!, B.aim, 7 * dt);
  const left = Math.max(dt, m.stride - t);
  if (t < m.stride) { Motion.vx[e] = (B.toX - Transform.x[e]!) / left; Motion.vz[e] = (B.toZ - Transform.z[e]!) / left; } else hold(e, dt);
  if (t >= m.lead - m.first && t < m.lead && Anim.clip[e] !== Clip.frenzy) play(e, Clip.frenzy, 1, 0.08, false, true);
}

// ---------------------------------------------------------------------------------------------
// The water. Positions are s across the floor and w along it, from the wheel to the door.

/** One lane or half a row: from (s, w) along or across, towards `side` of it. */
function lay(g: Game, e: number, skill: number, s: number, w: number, along: boolean, side: number, length: number, half: number, delay: number, amount: number, push: number) {
  const { wx, wz } = B, ux = along ? wx * side : wz * side, uz = along ? wz * side : -wx * side;
  strike(g, e, skill, TelegraphShape.Line, B.cx + wz * s + wx * w, B.cz - wx * s + wz * w, ux, uz, length, half, delay, amount, push, true);
}

/** Row after row from the wheel to the door, with a dry way through all of it a few steps to one side of you. */
function wave(g: Game, e: number) {
  const m = MV.wave, p = g.player, at = (Transform.x[p]! - B.cx) * B.wz - (Transform.z[p]! - B.cz) * B.wx, side = g.rng.chance(0.5) ? 1 : -1, by = g.rng.range(m.near, m.far), deep = (FLOOR * 2) / m.rows;
  let gap = at + side * by;
  if (Math.abs(gap) > m.edge) gap = at - side * by;
  gap = clamp(gap, -m.edge, m.edge);
  for (let i = 0; i < m.rows; i++) {
    const w = -FLOOR + (i + 0.5) * deep, delay = m.warn + i * m.every;
    lay(g, e, SkillId.HesterWave, gap + m.gap, w, false, 1, FLOOR - gap - m.gap, deep / 2, delay, m.damage, m.push);
    lay(g, e, SkillId.HesterWave, gap - m.gap, w, false, -1, FLOOR + gap - m.gap, deep / 2, delay, m.damage, m.push);
  }
  B.waterFrom = g.time; B.kind = 0;
  // Her next blow falls when the last of it has gone by.
  B.waterUntil = g.time + m.warn + (m.rows - 1) * m.every - 0.6; B.waterAt = g.time + m.rest;
  say(g, Moment.Phase1, false);
}

/** A way through at one side of `at` or the other, clear of the wall. */
function way(g: Game, at: number) {
  const m = AGAIN.hester, side = g.rng.chance(0.5) ? 1 : -1, by = g.rng.range(m.near, m.far), to = at + side * by;
  return clamp(Math.abs(to) > m.edge ? at - side * by : to, -m.edge, m.edge);
}
/** For somebody she has met before: the river comes from the wheel and from one side at once. Where both leave a way it stays dry. */
function cross(g: Game, e: number) {
  const m = AGAIN.hester, p = g.player, dx = Transform.x[p]! - B.cx, dz = Transform.z[p]! - B.cz, atS = dx * B.wz - dz * B.wx, atW = dx * B.wx + dz * B.wz, deep = (FLOOR * 2) / m.rows, from = g.rng.chance(0.5) ? 1 : -1;
  let s = 0, w = 0;
  for (let i = 0; i < 8; i++) { s = way(g, atS); w = way(g, atW); const x = B.cx + B.wz * s + B.wx * w, z = B.cz - B.wx * s + B.wz * w; if (g.nav.free(x, z, 0.6) && (x - Transform.x[e]!) ** 2 + (z - Transform.z[e]!) ** 2 > 6) break; }
  // First all of the one and then all of the other: that is how the water knows which is which (fx/places/weir.ts).
  for (let i = 0; i < m.rows; i++) {
    const at = -FLOOR + (i + 0.5) * deep, delay = m.warn + i * m.every;
    lay(g, e, SkillId.HesterWave, s + m.gap, at, false, 1, FLOOR - s - m.gap, deep / 2, delay, m.damage, m.push);
    lay(g, e, SkillId.HesterWave, s - m.gap, at, false, -1, FLOOR + s - m.gap, deep / 2, delay, m.damage, m.push);
  }
  for (let i = 0; i < m.rows; i++) {
    const at = from * (-FLOOR + (i + 0.5) * deep), delay = m.warn + i * m.every;
    lay(g, e, SkillId.HesterWave, at, w + m.gap, true, 1, FLOOR - w - m.gap, deep / 2, delay, m.damage, m.push);
    lay(g, e, SkillId.HesterWave, at, w - m.gap, true, -1, FLOOR + w - m.gap, deep / 2, delay, m.damage, m.push);
  }
  B.waterFrom = g.time; B.kind = 0; B.crossAt = g.time + soon(g, m.again); B.crossed = g.time;
  B.waterUntil = g.time + m.warn + (m.rows - 1) * m.every; B.waterAt = B.waterUntil + m.rest;
  say(g, Moment.LampsOut, false);
}

/** The paddles, in turn: from one side to the other, or every other lane and then those between. */
function paddles(g: Game) {
  const m = MV.wheel;
  B.waterFrom = g.time; B.kind = B.kind === 1 ? 2 : 1; B.side = g.rng.chance(0.5) ? 1 : -1;
  B.waterUntil = g.time + m.warn + (B.kind === 1 ? (m.lanes - 1) * m.every : (m.swaps - 1) * m.swap); B.waterAt = B.waterUntil + m.rest;
  water(g, B.e, -1, 0);
  say(g, Moment.LampsOut, false);
}
function water(g: Game, e: number, t0: number, t1: number) {
  const m = MV.wheel;
  if (B.kind === 1) { for (let k = 0; k < m.lanes; k++) if (crossed(t0, t1, k * m.every)) lane(g, e, k); }
  else if (B.kind === 2) for (let n = 0; n < m.swaps; n++) if (crossed(t0, t1, n * m.swap)) for (let k = n % 2; k < m.lanes; k += 2) lane(g, e, k);
}
function lane(g: Game, e: number, k: number) {
  const m = MV.wheel, wide = (FLOOR * 2) / m.lanes;
  lay(g, e, SkillId.HesterWheel, B.side * (-FLOOR + (k + 0.5) * wide), -FLOOR, true, 1, FLOOR * 2, wide / 2, m.warn, m.damage, m.push);
}

// ---------------------------------------------------------------------------------------------
// Parts

function nextPhase(g: Game, e: number, phase: number, from: number) {
  cancelStrikes(g, e); moreStop(g);
  B.phase = phase; B.beat = 0; B.mode = M.Turn; B.at = g.time; B.act = A.None; B.turnAt = 0; B.waterUntil = 0; B.kind = 0;
  Health.hp[e] = Math.max(Health.hp[e]!, Health.max[e]! * (from - ST.spill));
  Health.invuln[e] = g.time + ST.safe;
  g.level.bossPhase = phase;
  emit(g, Ev.BossPhase, e, phase);
  if (phase === 2) {
    // The lever is at her left hand, wherever she stands: the wheel hears it.
    play(e, Clip.snuffout, 1, 0.2, false, true);
    B.until = g.time + MV.lever.length + 0.2; B.waterAt = B.until + MV.wheel.first; if (knows(g)) B.crossAt = B.until + AGAIN.hester.first; B.callAt = B.until + MV.call.first;
    say(g, Moment.Phase2, true);
  } else {
    play(e, Clip.rise, 1, 0.2, false, true);
    B.until = g.time + MV.rise; B.waterAt = Infinity; B.callAt = Infinity; B.crossAt = Infinity;
    say(g, Moment.Phase3, true);
  }
  morePart(g, 1, phase, B.until);
}

/** She calls Wat, and somebody comes: up out of the water at the edge of the floor, away from where you stand. */
function call(g: Game) {
  const m = MV.call, p = g.player, away = Math.atan2(B.cx - Transform.x[p]!, B.cz - Transform.z[p]!), first = g.rng.range(-0.3, 0.3), own = ENEMIES[ModelId.Drowned] !== undefined;
  for (let i = 0; i < m.count; i++) {
    const a = away + first + (i - (m.count - 1) / 2) * 0.8, x = B.cx + Math.sin(a) * m.radius, z = B.cz + Math.cos(a) * m.radius;
    if (!g.nav.nearestFree(x, z, 0.5, spot)) continue;
    const e = spawnEnemy(g, own ? ModelId.Drowned : ModelId.TallowedA, spot[0]!, spot[1]!, a + Math.PI, -1, 'lying', m.level);
    if (e < 0) return;
    wake(g, e, i * 0.2);
    for (let k = 0; k < helpers.length; k++) if (g.world.deref(helpers[k]!) < 0 || !g.world.has(g.world.deref(helpers[k]!), Brain)) { helpers[k] = g.world.ref(e); B.calls++; break; }
  }
}
function helping(g: Game) {
  let n = 0;
  for (let i = 0; i < helpers.length; i++) { const e = g.world.deref(helpers[i]!); if (e >= 0 && g.world.has(e, Brain)) n++; }
  return n;
}

// ---------------------------------------------------------------------------------------------
// When there is nobody left to fight

/** She goes back to her stone. When you come again, so does all of it, and the key is in her hand. */
function alone(g: Game, e: number, dt: number, d: number) {
  if (B.mode !== M.Alone) {
    B.mode = M.Alone; B.at = g.time; B.waterUntil = 0;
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
  const e = B.e;
  cancelStrikes(g, e);
  for (let i = 0; i < helpers.length; i++) { const h = g.world.deref(helpers[i]!); if (h >= 0) g.world.kill(h); helpers[i] = 0; }
  Transform.x[e] = Transform.px[e] = B.homeX; Transform.z[e] = Transform.pz[e] = B.homeZ; Transform.rot[e] = Transform.prot[e] = B.homeRot;
  Motion.vx[e] = Motion.vz[e] = Motion.kx[e] = Motion.kz[e] = 0;
  settle(g);
}

// ---------------------------------------------------------------------------------------------
// The end

function startNaming(g: Game, e: number) {
  cancelStrikes(g, e); moreStop(g);
  B.mode = M.Naming; B.endAt = g.time + ST.thanks; B.waterUntil = 0;
  g.level.state = 'naming';
  Motion.kx[e] = Motion.kz[e] = 0;
  if (g.player >= 0) Health.invuln[g.player] = Infinity;
  play(e, Clip.kneel, 1, 0.25, false, true);
  emit(g, Ev.BossDead, e, 0);
  say(g, Moment.Named, true);
  gather(g);
  finishAsked = false;
}

/** Everybody who was waiting behind the sluice stands round the floor, and says nothing. */
function gather(g: Game) {
  const own = ENEMIES[ModelId.Drowned] !== undefined;
  for (let i = 0; i < company.length; i++) {
    company[i] = 0;
    const a = (i / company.length) * TAU + 0.3, r = 6 + (i % 3) * 1.7;
    if (!g.nav.nearestFree(B.cx + Math.sin(a) * r, B.cz + Math.cos(a) * r, 0.5, spot)) continue;
    const e = spawnEnemy(g, own ? ModelId.Drowned : i % 3 === 2 ? ModelId.TallowedB : ModelId.TallowedA, spot[0]!, spot[1]!, a + Math.PI, -1, 'idle', 1);
    if (e < 0) return;
    Model.dissolve[e] = 1; company[i] = g.world.ref(e);
  }
}

function naming(g: Game, e: number, dt: number) {
  for (let i = 0; i < company.length; i++) { const c = g.world.deref(company[i]!); if (c >= 0 && g.time > B.endAt - ST.thanks + 1.5 + i * 0.4) Model.dissolve[c] = Math.max(0, Model.dissolve[c]! - dt / 1.6); }
  hold(e, dt);
  Model.glow[e] = Model.glow[e]! * Math.max(0, 1 - dt * 2);
  if (B.mode === M.Over) { Model.flame[e] = Math.max(0, Model.flame[e]! - dt * 0.6); return; }
  if (!B.saidEnd && g.time > B.endAt) { B.saidEnd = true; say(g, Moment.End, true); }
  if (!finishAsked) return;
  finishAsked = false;
  B.mode = M.Over;
  // Her hands come down, and he goes past.
  play(e, Clip.sit, 1, 0.3, false, true);
  g.level.state = 'ended';
}

// ---------------------------------------------------------------------------------------------
// Small things

/** Says something for the occasion. Without `must` only if she has not just spoken. */
function say(g: Game, moment: number, must: boolean) {
  if (!must && g.time < B.speakAt) return;
  B.speakAt = g.time + VOICE.gap; B.idleAt = g.time + VOICE.idle;
  g.events.emit(Ev.Speak, B.e, -1, moment, Transform.x[B.e], 2.8, Transform.z[B.e]);
}
function chatter(g: Game, p: number) {
  if (Health.hp[p]! < Health.max[p]! * VOICE.low && (g.time > B.lowAt || B.lowAt - g.time > 60)) { B.lowAt = g.time + 25; say(g, Moment.PlayerLow, false); }
  // Somebody she called has been finished. It was not him.
  if (g.tick % 20 === 0) { const n = helping(g); if (n < B.calls) say(g, Moment.LampRelit, false); B.calls = n; }
  if (g.time > B.idleAt) say(g, B.phase === 1 ? Moment.Phase1 : B.phase === 2 ? Moment.Phase2 : Moment.Ask, false);
}

const outside = (x: number, z: number) => (x - B.cx) ** 2 + (z - B.cz) ** 2 > ST.leash * ST.leash;
function walk(e: number, ux: number, uz: number, speed: number, dt: number) {
  const x = Transform.x[e]!, z = Transform.z[e]!;
  if (B.mode !== M.Alone && outside(x, z) && ux * (x - B.cx) + uz * (z - B.cz) > 0) { hold(e, dt); return; }
  const k = Math.min(1, dt * 4);
  Motion.vx[e] = Motion.vx[e]! + (ux * speed - Motion.vx[e]!) * k; Motion.vz[e] = Motion.vz[e]! + (uz * speed - Motion.vz[e]!) * k;
}
function turnTo(e: number, x: number, z: number, dt: number, rate: number) {
  const a = Math.atan2(x - Transform.x[e]!, z - Transform.z[e]!), d = Math.abs(angleDelta(Transform.rot[e]!, a)), top = (B.phase === 3 ? ST.hasteTurn : ST.turn) * rate;
  Transform.rot[e] = turn(Transform.rot[e]!, a, Math.min(top, d * 6) * dt);
}
/** With the key on her shoulder, or without it: in the third part only the clips that have neither key nor cap. */
function stand(e: number) {
  const v = Math.sqrt(Motion.vx[e]! ** 2 + Motion.vz[e]! ** 2), bare = B.phase >= 3;
  if (v > 0.25) play(e, bare ? Clip.run : Clip.walk, clamp(v / (bare ? ST.runClip : ST.walkClip), 0.5, 2.2), 0.25, true); else play(e, bare ? Clip.circle : Clip.idle, 1, 0.3, true);
}

/** For tests and the overlay. */
export const hesterMind: Readonly<typeof B> = B;
export const HesterMode = M;
