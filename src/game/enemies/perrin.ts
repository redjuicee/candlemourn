import { Ev } from '../../core/events.ts';
import { angleDelta, clamp, TAU, turn } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Fighter, Health, Model, Motion, Status, Transform } from '../components.ts';
import { spawnFighter } from '../damage.ts';
import { AGAIN } from '../data/again.ts';
import { ENEMIES, Moment, OSMER_VOICE as VOICE } from '../data/enemies.ts';
import { LAST, PERRIN_MOVES as MV, PERRIN_STATS as ST, ROUNDS } from '../data/perrin.ts';
import { bossHealth, bossPower } from '../foes.ts';
import type { Game, System } from '../game.ts';
import { Clip, ModelId, Side, SkillId, TelegraphShape } from '../ids.ts';
import { clearLane, lane, PRINTS } from '../lane.ts';
import { knows, soon } from './again.ts';
import { spawnEnemy, wake } from './index.ts';
import { moreDue, moreForget, morePart, moreRest, moreStart, moreStep, moreStop, moreWatch } from './more.ts';
import { crossed, emit, hold, thump } from './osmer.ts';
import { cancelStrikes, stepStrikes, strike, type EnemyHooks } from './strikes.ts';

/** What he is about. */
const M = { Wait: 0, Enter: 1, Breath: 2, Act: 3, Rest: 4, Turn: 5, Naming: 6, Over: 7, Alone: 8 } as const;
const A = { None: 0, Gate: 1, Letters: 2, Post: 3, Knock: 4, Read: 5, Stick: 6, Steps: 7, Snow: 8, Window: 9, Sit: 10, /** Only for somebody he has met before. */ Names: 11, /** One of those in data/more.ts. */ More: 12 } as const;

/** The order never changes within a part, so it can be learned. */
const ROUND: readonly (readonly number[])[] = [
  [A.Gate, A.Letters, A.Post, A.Read, A.Gate, A.Knock, A.Letters, A.Read],
  [A.Snow, A.Letters, A.Gate, A.Post, A.Read],
  [A.Steps, A.Window, A.Sit, A.Post, A.Steps, A.Window, A.Sit, A.Letters],
];
const N = ROUNDS.gates, SIXTH = Math.PI / N;

/** How long he takes to get up out of the snow at his own pace, in seconds. */
const RISE = 1.3;
/** There is one of him, so his mind is one object. */
const B = {
  e: -1, mode: 0, phase: 0, until: 0, act: 0, at: 0, beat: 0, turnAt: 0, open: 0,
  /** Middle of the floor, and where he stood at first. */
  cx: 0, cz: 0, homeX: 0, homeZ: 0, homeRot: 0,
  /** Which gate he was at last, which way round he goes, and where the house lies, from the middle. */
  gate: 0, way: 1, house: 0,
  toX: 0, toZ: 0, there: false, since: 0, dash: 0, stride: 0, aim: 0,
  /** How many deliveries there have been in this part, and whether this one comes twice. */
  letters: 0, twice: false,
  /** The way to the window: until when he swings at whoever is in it, and whether he has. */
  swing: 0, swung: false,
  /** The snow: whether it is white, since when, his place on the ring, and where the last print is. */
  white: false, from: 0, angle: 0, printX: 0, printZ: 0,
  /** The names on the doors: how many times he has read some out, when he does it next; and when he may, never at a first meeting. */
  called: 0, callAt: 0, namesAt: Infinity, lastNames: -99,
  /** When he last asked somebody to stand off. */ lastStick: -99,
  come: 0, home: false,
  /** At the end: whether somebody is talking to him, whether her letter is in his hands, and whether he has begun to read it. */ talk: false, given: false, reads: false,
  speakAt: 0, idleAt: 0, lowAt: 0, lostSince: 0, endAt: 0, saidEnd: false,
};
/** The gates as angles from the middle. */
const at = new Float64Array(N);
const helpers = new Int32Array(8);
const spot = new Float32Array(2);
let finishAsked = false;

/** Perrin Lowe, in the last lane. Returns the entity. */
export function spawnPerrin(g: Game, x: number, z: number): number {
  const gates = g.dungeon.gates5, lamps = g.level.arenaLamps, from: readonly { x: number; z: number }[] = gates !== undefined && gates.length === N ? gates : lamps;
  let cx = 0, cz = 0;
  for (let i = 0; i < from.length; i++) { cx += from[i]!.x; cz += from[i]!.z; }
  if (from.length) { cx /= from.length; cz /= from.length; } else { cx = x; cz = z; }
  const e = spawnFighter(g, ModelId.Perrin, Side.Dead, x, z, 0, ST.hp * bossHealth(g), ST.radius, ST.mass);
  if (e < 0) return -1;
  B.e = e; B.cx = cx; B.cz = cz; B.homeX = x; B.homeZ = z;
  // Without gates of the place's own there are six, evenly round the floor, one of them right at the back.
  let far = Infinity;
  for (let i = 0; i < N; i++) {
    const own = from === gates ? gates[i]! : null, a = -0.75 * Math.PI + (i / N) * TAU, gx = own ? own.x : cx + Math.sin(a) * ROUNDS.gate, gz = own ? own.z : cz + Math.cos(a) * ROUNDS.gate;
    lane.gates[i * 2] = gx; lane.gates[i * 2 + 1] = gz; at[i] = Math.atan2(gx - cx, gz - cz);
    // Where there is no house, it would stand behind the one that is furthest from the camera.
    if (gx + gz < far - 0.01) { far = gx + gz; B.house = at[i]!; lane.windowX = gx + Math.sin(at[i]!) * 2; lane.windowZ = gz + Math.cos(at[i]!) * 2; }
  }
  // The house has a gate of its own, between two of the others, and a lamp in its window.
  const { pieces, pieceNames } = g.dungeon, house = pieceNames.indexOf('last_house'), lamp = pieceNames.indexOf('last_lamp');
  for (let i = 0; i < pieces.count; i++) {
    if (house >= 0 && pieces.piece[i] === house) B.house = Math.atan2(pieces.x[i]! - cx, pieces.z[i]! - cz);
    if (lamp >= 0 && pieces.piece[i] === lamp) { lane.windowX = pieces.x[i]!; lane.windowZ = pieces.z[i]!; }
  }
  lane.stepX = cx + Math.sin(B.house) * ROUNDS.gate; lane.stepZ = cz + Math.cos(B.house) * ROUNDS.gate;
  // He is looking at the light.
  B.homeRot = Math.atan2(lane.windowX - x, lane.windowZ - z); Transform.rot[e] = Transform.prot[e] = B.homeRot;
  Model.scale[e] = ST.scale;
  Fighter.level[e] = ST.level; Fighter.power[e] = bossPower(g); Fighter.poise[e] = Fighter.poiseLeft[e] = 1e6;
  g.level.boss = g.world.ref(e);
  helpers.fill(0);
  settle(g);
  return e;
}

function settle(g: Game) {
  const e = B.e;
  B.mode = M.Wait; B.phase = 0; B.beat = 0; B.act = A.None; B.speakAt = 0; B.lostSince = 0; B.saidEnd = false; B.letters = 0; B.twice = false; B.white = false; B.come = 0; B.home = false; B.namesAt = Infinity; B.lastNames = B.lastStick = -99; B.way = 1;
  Motion.ghost[e] = 0;
  Health.hp[e] = Health.max[e]!; Health.armor[e] = ST.armor; Health.invuln[e] = 0;
  Status.burnUntil[e] = Status.slowUntil[e] = Status.stunUntil[e] = 0;
  Model.flame[e] = 0.5; Model.glow[e] = 0; Anim.rate[e] = 1;
  g.level.bossPhase = 0; moreForget();
  clearLane();
  play(e, Clip.idle, 0.9, 0.4, true);
}

/** Steps after the others who keep a light and shares the strikes with them. */
export function createPerrinSystem(hooks: EnemyHooks): System {
  return {
    name: 'perrin',
    init(g) {
      finishAsked = false;
      const other = g.commands.finishCandle;
      g.commands.finishCandle = () => { other(); finishAsked = true; };
      g.commands.told = (_n, all) => { B.talk = true; if (all) B.given = true; };
      if (g.world.deref(g.level.boss) < 0) { B.e = -1; clearLane(); }
    },
    step(g, dt) {
      const e = g.world.deref(g.level.boss);
      if (e < 0 || e !== B.e || Model.id[e] !== ModelId.Perrin) { finishAsked = false; return; }
      stepStrikes(g, hooks.addZone);
      think(g, e, dt);
      weather(g, e, dt);
    },
  };
}

function think(g: Game, e: number, dt: number) {
  const p = g.player, now = g.time;
  if (B.home) goingHome(g, dt);
  if (B.mode === M.Naming || B.mode === M.Over) { naming(g, e, dt); return; }
  // Damage never finishes him; it only brings him to the end (see die() in game/damage.ts).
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

  chatter(g, p); moreWatch(g);
  Model.flame[e] = Math.min(1, Model.flame[e]! + dt * 0.8);
  const winding = B.mode === M.Act && now < B.turnAt ? 1 : 0;
  Model.glow[e] = Model.glow[e]! + (winding - Model.glow[e]!) * Math.min(1, dt * 3);
  Health.armor[e] = B.mode === M.Rest ? B.open : B.mode === M.Act && B.act === A.Snow ? ST.snowArmor : ST.armor;

  switch (B.mode) {
    case M.Enter:
      hold(e, dt); turnTo(e, px, pz, dt, 1);
      if (now >= B.until) { emit(g, Ev.BossPhase, e, 1); breathe(g); }
      return;
    case M.Breath: breath(g, e, dt, dx, dz, d); return;
    case M.Act: act(g, e, dt); return;
    case M.Turn:
      hold(e, dt); turnTo(e, px, pz, dt, 0.7);
      if (now < B.until) return;
      if (knows(g)) B.namesAt = Math.max(now + AGAIN.perrin.first, B.lastNames + soon(g, AGAIN.perrin.again));
      morePart(g, 4, B.phase, now);
      breathe(g);
      return;
    default: // Rest: open.
      hold(e, dt);
      if (B.phase === 3 && Anim.clip[e] === Clip.sit && B.until - now < MV.sit.seconds - MV.sit.up) play(e, Clip.rise, RISE / MV.sit.gets, 0.2, false, true);
      if (now >= B.until) breathe(g);
  }
}

function begin(g: Game, e: number) {
  B.mode = M.Enter; B.until = g.time + ST.enter; B.phase = 1; g.level.bossPhase = 1;
  B.idleAt = g.time + VOICE.idle;
  morePart(g, 4, 1, B.until);
  B.gate = nearestGate(Transform.x[e]!, Transform.z[e]!); B.way = g.rng.chance(0.5) ? 1 : -1;
  emit(g, Ev.BossSpawn, e, 0);
  say(g, Moment.Enter, true);
  play(e, Clip.speak, 1, 0.4, true);
}
function breathe(g: Game) { B.mode = M.Breath; B.at = g.time; B.act = A.None; Anim.rate[B.e] = 1; B.until = g.time + MV.breath[Math.max(0, B.phase - 1)]!; }
/** On one knee, turning round, or sitting: that is when to hit him. */
function rest(g: Game, seconds: number, armor: number) { B.mode = M.Rest; B.until = g.time + seconds; B.open = Health.armor[B.e] = armor; }

/** Between moves: looks at you as if you might know, and when it is time takes the next of the round. */
function breath(g: Game, e: number, dt: number, dx: number, dz: number, d: number) {
  const now = g.time, x = Transform.x[e]!, z = Transform.z[e]!, round = ROUND[B.phase - 1]!, next = round[B.beat % round.length]!, waited = now - B.at;
  turnTo(e, x + dx, z + dz, dt, 1);
  // Only for the stick does he come after anybody.
  const wants = next === A.Steps, out = (x - B.cx) ** 2 + (z - B.cz) ** 2 > ST.leash ** 2;
  if (out) go(e, B.cx, B.cz, ST.haste, dt); else if (wants && d > MV.near) go(e, x + dx, z + dz, Math.min(ST.haste, (d - MV.near) * 2 + 0.2), dt); else hold(e, dt);
  stand(e);
  if (now < B.until) return;
  if (more(g, e, B.lastNames)) return;
  if (now > B.namesAt) { start(g, e, A.Names); return; }
  // Whoever stays close by him all the time is asked to stand off.
  if (B.phase < 3 && d < MV.stick.near && (next === A.Post || next === A.Knock) && B.lastStick < now - 7) { B.lastStick = now; start(g, e, A.Stick); return; }
  if (wants && (d > 7 || Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(dx, dz))) > 0.6) && waited < MV.patience) return;
  B.beat++;
  // Whoever keeps far off gets hers by post.
  start(g, e, wants && d > 8 ? A.Post : next);
}

/** Not one of the round, but one of the two she has to come often for. False when it is not time. */
function more(g: Game, e: number, other: number): boolean {
  const k = moreDue(g, 4, other);
  if (k < 0) return false;
  B.mode = M.Act; B.act = A.More; B.at = g.time; B.turnAt = Infinity; B.until = Infinity;
  moreStart(g, e, k, B.cx, B.cz);
  return true;
}
function start(g: Game, e: number, move: number) {
  const now = g.time;
  B.mode = M.Act; B.act = move; B.at = now; B.turnAt = 0; B.dash = -9; B.there = false; B.since = now;
  B.aim = Transform.rot[e]!; B.toX = Transform.x[e]!; B.toZ = Transform.z[e]!;
  switch (move) {
    case A.Gate:
      B.gate = (B.gate + B.way + N) % N; before(B.gate); B.until = now + MV.gate.patience;
      return;
    case A.Letters: {
      const m = MV.letters;
      B.letters++; B.twice = B.letters > 1 || B.phase > 1;
      B.aim = towards(g, e); deliver(g, e, m.lines, 0, 7.4);
      B.turnAt = now + m.warn + (B.twice ? m.again : 0); B.until = B.turnAt + 4 * m.each + m.recover;
      play(e, Clip.attack, 1, 0.15, false, true);
      if (g.rng.chance(VOICE.sweep)) say(g, Moment.Sweep, false);
      return;
    }
    case A.Post: {
      const m = MV.post, n = m.count[B.phase - 1]!;
      B.turnAt = now + m.warn + (n - 1) * m.every; B.until = B.turnAt + m.recover;
      post(g, e);
      say(g, Moment.Sweep, false);
      return;
    }
    case A.Knock: {
      const m = MV.knock;
      B.until = now + m.length; play(e, Clip.reach, 1, 0.15, false, true); say(g, Moment.Summon, true);
      return;
    }
    case A.Read: play(e, Clip.kneel, 1, 0.25, true, true); rest(g, MV.read.seconds, ST.readArmor); return;
    case A.Stick: {
      const m = MV.stick;
      B.aim = turn(Transform.rot[e]!, towards(g, e), 0.9);
      play(e, Clip.attack2, m.contact / m.windup, 0.12, false, true);
      cone(g, e, m.windup);
      B.turnAt = now + m.windup; B.until = B.turnAt + m.recover;
      return;
    }
    case A.Steps: {
      const m = MV.steps;
      B.turnAt = now + m.lead + 2 * m.every; B.until = B.turnAt + m.recover;
      swing(g, e, 0);
      return;
    }
    case A.Snow:
      B.white = true; B.from = now; B.until = now + MV.snow.length; B.angle = Math.atan2(Transform.x[e]! - B.cx, Transform.z[e]! - B.cz); B.printX = Transform.x[e]!; B.printZ = Transform.z[e]!; B.way = -B.way; B.swung = false;
      lane.prints.fill(-99); lane.next = 0;
      play(e, Clip.summon, 1, 0.2, false, true); say(g, Moment.LampsOut, true);
      return;
    case A.Window: toStep(); B.until = now + MV.window.patience; B.swung = false; B.swing = 0; return;
    case A.Sit: play(e, Clip.sit, 1, 0.3, true, true); rest(g, MV.sit.seconds, ST.sitArmor); if (g.rng.chance(0.6)) say(g, Moment.Ask, false); return;
    default: // Names
      B.namesAt = now + soon(g, AGAIN.perrin.again); B.lastNames = now; B.called = 0; B.callAt = now + 0.7; B.until = Infinity; B.turnAt = Infinity;
      play(e, Clip.speak, 1, 0.2, true); say(g, Moment.Summon, true);
  }
}

function act(g: Game, e: number, dt: number) {
  if (B.act === A.More) { if (moreStep(g, e, dt)) { play(e, Clip.kneel, 1, 0.25, true, true); rest(g, moreRest(), ST.readArmor); } return; }
  const now = g.time, t0 = now - dt - B.at, t1 = now - B.at, p = g.player;
  switch (B.act) {
    case A.Gate:
      if (!B.there) {
        if (!arrived(e, now, ST.haste, dt)) return;
        B.there = true; B.until = now + MV.gate.pause; lane.been |= 1 << B.gate;
      }
      hold(e, dt); turnTo(e, Transform.x[p]!, Transform.z[p]!, dt, 1.6); stand(e);
      break;
    case A.Letters: {
      const m = MV.letters;
      hold(e, dt); Transform.rot[e] = turn(Transform.rot[e]!, B.aim, 5 * dt);
      if (B.twice && crossed(t0, t1, m.again)) { play(e, Clip.attack, 1, 0.12, false, true); deliver(g, e, m.fewer, m.row / 2, 5.6); }
      break;
    }
    case A.Post: {
      const m = MV.post, n = m.count[B.phase - 1]!;
      hold(e, dt); turnTo(e, Transform.x[p]!, Transform.z[p]!, dt, 1);
      for (let i = 1; i < n; i++) if (crossed(t0, t1, i * m.every)) post(g, e);
      break;
    }
    case A.Knock:
      hold(e, dt); turnTo(e, lane.gates[B.gate * 2]!, lane.gates[B.gate * 2 + 1]!, dt, 2.5);
      if (crossed(t0, t1, MV.knock.at)) knock(g, e);
      break;
    case A.Stick:
      stride(e, now, dt);
      if (crossed(t0, t1, MV.stick.windup)) { Anim.rate[e] = 1; thump(g, e, 0.15); }
      break;
    case A.Steps: {
      const m = MV.steps;
      for (let i = 1; i < 3; i++) if (crossed(t0, t1, i * m.every)) swing(g, e, i);
      for (let i = 0; i < 3; i++) if (crossed(t0, t1, m.lead + i * m.every)) { thump(g, e, i === 2 ? 0.3 : 0.12); if (i < 2) onTo(now, i + 1); else Anim.rate[e] = 1; }
      stride(e, now, dt);
      break;
    }
    case A.Snow: snow(g, e, dt, t0, t1); return;
    case A.Window: toWindow(g, e, dt); return;
    case A.Names: names(g, e, dt); return;
  }
  if (now >= B.until) breathe(g);
}

// ---------------------------------------------------------------------------------------------
// The round

function nearestGate(x: number, z: number) {
  let best = 0, d = Infinity;
  for (let i = 0; i < N; i++) { const q = (lane.gates[i * 2]! - x) ** 2 + (lane.gates[i * 2 + 1]! - z) ** 2; if (q < d) { d = q; best = i; } }
  return best;
}
/** Where he stands before gate `i`. */
function before(i: number) {
  const ox = lane.gates[i * 2]! - B.cx, oz = lane.gates[i * 2 + 1]! - B.cz, d = Math.max(1, Math.sqrt(ox * ox + oz * oz)), r = Math.min(d - ROUNDS.before, ROUNDS.out);
  B.toX = B.cx + (ox / d) * r; B.toZ = B.cz + (oz / d) * r;
}
/** Up to the gate that has the lit window behind it. */
function toStep() { B.toX = B.cx + Math.sin(B.house) * ROUNDS.out; B.toZ = B.cz + Math.cos(B.house) * ROUNDS.out; }
/** Goes to where he is going; true once he is there or has given it up. */
function arrived(e: number, now: number, speed: number, dt: number) {
  const ox = B.toX - Transform.x[e]!, oz = B.toZ - Transform.z[e]!, d2 = ox * ox + oz * oz;
  if (d2 < 0.12 || now >= B.until) return true;
  turnTo(e, B.toX, B.toZ, dt, 1.6); go(e, B.toX, B.toZ, Math.min(speed, Math.sqrt(d2) * 4 + 0.3), dt); stand(e);
  return false;
}
const towards = (g: Game, e: number) => Math.atan2(Transform.x[g.player]! - Transform.x[e]!, Transform.z[g.player]! - Transform.z[e]!);

/** One delivery: lines of letters from where he stands, as `B.aim` points. What lies too far from you to matter (`reach` metres) is left in the bag. */
function deliver(g: Game, e: number, lines: number, later: number, reach: number) {
  const m = MV.letters, ux = Math.sin(B.aim), uz = Math.cos(B.aim), x = Transform.x[e]!, z = Transform.z[e]!, px = Transform.x[g.player]!, pz = Transform.z[g.player]!;
  const to = (px - x) * ux + (pz - z) * uz;
  for (let j = 0, n = 0; j < 8; j++) {
    const along = m.from + later + j * m.row;
    if (Math.abs(along - to) > reach) continue;
    for (let i = 0; i < lines; i++) {
      const side = (i - (lines - 1) / 2) * m.space, sx = x + ux * along + uz * side, sz = z + uz * along - ux * side;
      if ((sx - B.cx) ** 2 + (sz - B.cz) ** 2 > (ROUNDS.half - 0.5) ** 2) continue;
      strike(g, e, SkillId.PerrinLetters, TelegraphShape.Line, sx - ux * m.half, sz - uz * m.half, ux, uz, m.half * 2, m.half, m.warn + n * m.each, m.damage, m.push, true);
    }
    n++;
  }
}
/** One for you, to where you stand. */
function post(g: Game, e: number) {
  const m = MV.post, a = towards(g, e), ux = Math.sin(a), uz = Math.cos(a), h = m.half;
  play(e, Clip.attack, m.contact / m.warn, 0.12, false, true);
  strike(g, e, SkillId.PerrinLetters, TelegraphShape.Line, Transform.x[g.player]! - ux * h, Transform.z[g.player]! - uz * h, ux, uz, h * 2, h, m.warn, m.damage, m.push, true);
}

/** Somebody comes to see who it is. */
function knock(g: Game, e: number) {
  const m = MV.knock, gx = lane.gates[B.gate * 2]!, gz = lane.gates[B.gate * 2 + 1]!, a = Math.atan2(B.cx - gx, B.cz - gz), kind = ENEMIES[ModelId.Neighbour] !== undefined ? ModelId.Neighbour : ModelId.TallowedA;
  const k = g.events.emit(Ev.Impact, e, TelegraphShape.Circle, SkillId.PerrinKnock, gx, 0, gz, 1); g.events.dx[k] = Math.sin(a); g.events.dz[k] = Math.cos(a);
  for (let i = 0; i < m.come && helping(g) < m.most; i++) {
    const s = i ? 0.75 : -0.75;
    if (!g.nav.nearestFree(gx + Math.sin(a) * 1.2 + Math.cos(a) * s * 1.7, gz + Math.cos(a) * 1.2 - Math.sin(a) * s * 1.7, 0.4, spot)) continue;
    const h = spawnEnemy(g, kind, spot[0]!, spot[1]!, a, -1, 'idle', m.level);
    if (h < 0) return;
    wake(g, h, 0.5); mark(g, h);
  }
}
function mark(g: Game, e: number) { for (let k = 0; k < helpers.length; k++) { const h = g.world.deref(helpers[k]!); if (h < 0 || !g.world.has(h, Brain)) { helpers[k] = g.world.ref(e); B.come++; break; } } }
function helping(g: Game) {
  let n = 0;
  for (let i = 0; i < helpers.length; i++) { const e = g.world.deref(helpers[i]!); if (e >= 0 && g.world.has(e, Brain)) n++; }
  return n;
}
/** There is only one letter left, and nobody else is to be got up for it. They sit down where they are, and are not there any more. */
function goingHome(g: Game, dt: number) {
  let left = 0;
  for (let i = 0; i < helpers.length; i++) {
    const h = g.world.deref(helpers[i]!);
    if (h < 0 || !g.world.has(h, Brain)) { helpers[i] = 0; continue; }
    left++; cancelStrikes(g, h); Status.stunUntil[h] = g.time + 1; Health.invuln[h] = Infinity; Motion.vx[h] = Motion.vz[h] = 0;
    play(h, Clip.sit, 1, 0.2, false);
    Model.dissolve[h] = Math.min(1, Model.dissolve[h]! + dt / 1.5);
    if (Model.dissolve[h]! >= 1) { g.world.kill(h); helpers[i] = 0; }
  }
  B.come = 0;
  if (left === 0) B.home = false;
}

// ---------------------------------------------------------------------------------------------
// The snow

/** He goes round in the white with his lantern; two banks of drift come over the floor; and in between he comes out of it, where his tracks point. */
function snow(g: Game, e: number, dt: number, t0: number, t1: number) {
  const m = MV.snow, now = g.time, p = g.player, s = MV.stick;
  for (let i = 0; i < m.banks.length; i++) if (crossed(t0, t1, m.banks[i]!)) bank(g, e);
  if (t1 < m.banks[0]!) { hold(e, dt); return; }
  if (crossed(t0, t1, m.out)) {
    const dx = Transform.x[p]! - Transform.x[e]!, dz = Transform.z[p]! - Transform.z[e]!;
    if (dx * dx + dz * dz < 5.4 ** 2) {
      B.swung = true; B.aim = turn(Transform.rot[e]!, Math.atan2(dx, dz), 1.2);
      play(e, Clip.attack2, s.contact / s.windup, 0.12, false, true); cone(g, e, s.windup);
      if (g.rng.chance(0.5)) say(g, Moment.Sweep, false);
    } else post(g, e);
    B.turnAt = now + s.windup;
  }
  if (t1 >= m.out && t1 < m.out + s.windup + 0.5) {
    if (B.swung) stride(e, now, dt); else hold(e, dt);
    if (crossed(t0, t1, m.out + s.windup)) { Anim.rate[e] = 1; if (B.swung) thump(g, e, 0.15); B.angle = Math.atan2(Transform.x[e]! - B.cx, Transform.z[e]! - B.cz); }
  } else if (t1 > m.out - 1.6 && t1 < m.out) {
    // Out of the white.
    const dx = Transform.x[p]! - Transform.x[e]!, dz = Transform.z[p]! - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz);
    turnTo(e, Transform.x[p]!, Transform.z[p]!, dt, 1.6); if (d > 2.8) go(e, Transform.x[p]!, Transform.z[p]!, ST.haste, dt); else hold(e, dt); stand(e);
  } else {
    B.angle += (B.way * m.speed * dt) / m.r;
    const x = B.cx + Math.sin(B.angle + B.way * 0.25) * m.r, z = B.cz + Math.cos(B.angle + B.way * 0.25) * m.r;
    turnTo(e, x, z, dt, 1.5); go(e, x, z, m.speed, dt); stand(e);
    // Whoever stands in his way holds him up; he does not run ahead of himself.
    if ((x - Transform.x[e]!) ** 2 + (z - Transform.z[e]!) ** 2 > 9) B.angle = Math.atan2(Transform.x[e]! - B.cx, Transform.z[e]! - B.cz);
  }
  if (now < B.until) return;
  // It lets up, and he has no idea where he is.
  B.white = false;
  play(e, Clip.circle, 1, 0.25, true, true); rest(g, MV.lost.seconds, ST.lostArmor);
  say(g, Moment.Ask, false);
}

/** A bank of drift, with the wind, right over the floor. All its strips have their opening in the same place. */
function bank(g: Game, e: number) {
  const m = MV.drift, H = ROUNDS.half, p = g.player, ox = Transform.x[p]! - B.cx, oz = Transform.z[p]! - B.cz;
  let gap = 0, wind = 0, best = -Infinity;
  for (let k = 0; k < 8; k++) for (let s = -1; s <= 1; s += 2) {
    const a = (k / 8) * TAU, ux = Math.sin(a), uz = Math.cos(a), here = ox * uz - oz * ux, by = here + s * (m.near + g.rng.next() * (m.far - m.near));
    if (Math.abs(by) > m.edge && Math.abs(by) > Math.abs(here)) continue;
    // Not where he stands, or the way through would be shut; and rather not from close behind.
    const his = (Transform.x[e]! - B.cx) * uz - (Transform.z[e]! - B.cz) * ux, w = -Math.max(0, m.clear - Math.abs(his - by)) * 4 - Math.max(0, Math.abs(by) - m.edge) * 3 + (ox * ux + oz * uz) * 0.1 + g.rng.next();
    if (w > best) { best = w; gap = by; wind = a; }
  }
  lane.wind = wind;
  const ux = Math.sin(wind), uz = Math.cos(wind), deep = (H * 2) / m.rows, h = clamp(gap, -H + m.gap, H - m.gap), left = h - m.gap + H, right = H - h - m.gap;
  for (let i = 0; i < m.rows; i++) {
    const along = -H + (i + 0.5) * deep, wait = m.warn + i * m.every, x = B.cx + ux * along, z = B.cz + uz * along;
    // Sideways is (uz, -ux).
    if (left > 0.2) strike(g, e, SkillId.PerrinDrift, TelegraphShape.Line, x - uz * H, z + ux * H, uz, -ux, left, deep / 2, wait, m.damage, m.push, true);
    if (right > 0.2) strike(g, e, SkillId.PerrinDrift, TelegraphShape.Line, x + uz * H, z - ux * H, -uz, ux, right, deep / 2, wait, m.damage, m.push, true);
  }
}

/** What everybody else is told of the lane. */
function weather(g: Game, e: number, dt: number) {
  const m = MV.snow, x = Transform.x[e]!, z = Transform.z[e]!, r = Transform.rot[e]!;
  lane.lanternX = x + Math.cos(r) * 0.35; lane.lanternZ = z - Math.sin(r) * 0.35;
  lane.white = clamp(lane.white + (B.white ? dt / m.gather : -dt / m.clears), 0, 1);
  if (lane.white <= 0.05) return;
  const ox = x - B.printX, oz = z - B.printZ;
  if (ox * ox + oz * oz < m.print * m.print) return;
  B.printX = x; B.printZ = z;
  const o = lane.next * 4, side = lane.next % 2 ? 0.17 : -0.17, a = Math.atan2(ox, oz), q = lane.prints;
  q[o] = x + Math.cos(a) * side; q[o + 1] = z - Math.sin(a) * side; q[o + 2] = a; q[o + 3] = g.time; lane.next = (lane.next + 1) % PRINTS;
}

// ---------------------------------------------------------------------------------------------
// The last one

/** Straight at the lit window. The gate does not open. */
function toWindow(g: Game, e: number, dt: number) {
  const m = MV.window, now = g.time, p = g.player, s = MV.stick;
  if (!B.there) {
    if (B.swing > 0) {
      stride(e, now, dt);
      if (now < B.swing) return;
      B.swing = 0; Anim.rate[e] = 1; toStep(); B.until = Math.max(B.until, now + 2.5);
    }
    const dx = Transform.x[p]! - Transform.x[e]!, dz = Transform.z[p]! - Transform.z[e]!;
    if (!B.swung && dx * dx + dz * dz < 3.4 * 3.4 && Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(dx, dz))) < 0.8) {
      // Whoever is in his way.
      B.swung = true; B.aim = Math.atan2(dx, dz); B.swing = now + s.windup + 0.35; B.turnAt = now + s.windup;
      play(e, Clip.attack2, s.contact / s.windup, 0.12, false, true); cone(g, e, s.windup);
      return;
    }
    const near = (B.toX - Transform.x[e]!) ** 2 + (B.toZ - Transform.z[e]!) ** 2 < 2.5;
    if (!arrived(e, now, ST.haste * 0.8, dt)) return;
    if (!near) { breathe(g); return; }
    // He has his hand on it.
    B.there = true; B.since = now; B.until = B.turnAt = now + m.warn;
    const a = B.house + Math.PI;
    play(e, Clip.reach, MV.knock.at / m.warn, 0.15, false, true);
    strike(g, e, SkillId.PerrinLast, TelegraphShape.Cone, lane.stepX, lane.stepZ, Math.sin(a), Math.cos(a), m.reach, m.half, m.warn, m.damage, m.push, true);
    return;
  }
  const t = now - B.since;
  turnTo(e, lane.stepX, lane.stepZ, dt, 1.5);
  if (t < m.warn) { hold(e, dt); return; }
  if (t < m.warn + m.slide) {
    const a = B.house + Math.PI, v = (m.back / m.slide) * 1.7 * (1 - (t - m.warn) / m.slide) + 0.3;
    if (crossed(t - dt, t, m.warn)) { Anim.rate[e] = 1; thump(g, e, 0.4); play(e, Clip.hit, 0.7, 0.1, false, true); }
    Motion.vx[e] = Math.sin(a) * v; Motion.vz[e] = Math.cos(a) * v;
    return;
  }
  hold(e, dt);
  if (t > m.warn + m.slide + m.settle) breathe(g);
}

/** Where each of the three swings is made from, and which way: known when it is shown, and he goes there for it. */
const fromX = new Float64Array(3), fromZ = new Float64Array(3), toward = new Float64Array(3);
function swing(g: Game, e: number, i: number) {
  const m = MV.steps, p = g.player, x = i ? fromX[i - 1]! : Transform.x[e]!, z = i ? fromZ[i - 1]! : Transform.z[e]!, dx = Transform.x[p]! - x, dz = Transform.z[p]! - z, d = Math.sqrt(dx * dx + dz * dz);
  const was = i ? toward[i - 1]! : Transform.rot[e]!, rot = d > 0.1 ? turn(was, Math.atan2(dx, dz), m.turn[i]!) : was, ux = Math.sin(rot), uz = Math.cos(rot);
  let s = clamp(d - 1.8, 0, m.step);
  while (s > 0.1 && !floor(g, x + ux * s, z + uz * s)) s -= 0.3;
  s = Math.max(0, s);
  toward[i] = rot; fromX[i] = x + ux * s; fromZ[i] = z + uz * s;
  play(e, i === 1 ? Clip.attack : Clip.attack2, MV.stick.contact / m.lead, 0.12, false, true);
  strike(g, e, SkillId.PerrinStick, TelegraphShape.Cone, fromX[i]!, fromZ[i]!, ux, uz, m.reach[i]!, m.half[i]!, m.lead, m.damage[i]!, m.push, true);
  if (i === 0) onTo(g.time, 0);
}
/** Sets out for the place of swing `i`. */
function onTo(now: number, i: number) { B.aim = toward[i]!; B.toX = fromX[i]!; B.toZ = fromZ[i]!; B.dash = now; B.stride = i ? MV.steps.every * 0.85 : MV.steps.lead * 0.9; }
const floor = (g: Game, x: number, z: number) => g.nav.free(x, z, ST.radius) && (x - B.cx) ** 2 + (z - B.cz) ** 2 < ST.leash * ST.leash;
function stride(e: number, now: number, dt: number) {
  const t = now - B.dash;
  Transform.rot[e] = turn(Transform.rot[e]!, B.aim, 6 * dt);
  if (t < B.stride) { const left = Math.max(dt, B.stride - t); Motion.vx[e] = (B.toX - Transform.x[e]!) / left; Motion.vz[e] = (B.toZ - Transform.z[e]!) / left; } else hold(e, dt);
}
/** The stick, from where he stands, as `B.aim` points. It is not turned any more once it is shown. */
function cone(g: Game, e: number, delay: number) {
  const m = MV.stick;
  B.toX = Transform.x[e]!; B.toZ = Transform.z[e]!; B.dash = -9;
  strike(g, e, SkillId.PerrinStick, TelegraphShape.Cone, B.toX, B.toZ, Math.sin(B.aim), Math.cos(B.aim), m.reach, m.half, delay, m.damage, m.push, true);
}

// ---------------------------------------------------------------------------------------------
// The names on the doors, for somebody he has met before

function names(g: Game, e: number, dt: number) {
  const m = AGAIN.perrin, now = g.time;
  hold(e, dt); turnTo(e, Transform.x[g.player]!, Transform.z[g.player]!, dt, 0.6);
  if (now < B.callAt) return;
  if (B.called > m.calls) { play(e, Clip.kneel, 1, 0.25, true, true); rest(g, m.look, ST.readArmor); return; }
  // Whose gate you stand at.
  const a = Math.atan2(Transform.x[g.player]! - B.cx, Transform.z[g.player]! - B.cz);
  let mine = 0; for (let i = 1; i < N; i++) if (Math.abs(angleDelta(a, at[i]!)) < Math.abs(angleDelta(a, at[mine]!))) mine = i;
  lane.from = now; lane.safe = -1;
  if (B.called < m.calls) {
    const over = (mine + N / 2) % N;
    lane.called = (1 << mine) | (1 << over); lane.till = now + m.warn;
    for (let k = 0; k < 2; k++) { const b = at[k ? over : mine]!; strike(g, e, SkillId.PerrinGates, TelegraphShape.Cone, B.cx, B.cz, Math.sin(b), Math.cos(b), m.reach, SIXTH, m.warn, m.damage, m.push, true); }
    B.called++; B.callAt = now + (B.called === m.calls ? m.warn - 0.3 : m.next);
  } else {
    // Every door but one, and it is the next to yours.
    const l = (mine + N - 1) % N, r = (mine + 1) % N, safe = Math.abs(angleDelta(a, at[l]!)) < Math.abs(angleDelta(a, at[r]!)) ? l : r, b = at[safe]! + Math.PI;
    lane.called = ((1 << N) - 1) & ~(1 << safe); lane.safe = safe; lane.till = now + m.last;
    strike(g, e, SkillId.PerrinGates, TelegraphShape.Cone, B.cx, B.cz, Math.sin(b), Math.cos(b), m.reach, Math.PI - SIXTH, m.last, m.damage, m.push, true);
    B.called++; B.callAt = now + m.last;
  }
  if (B.called > 1) play(e, Clip.speak, 1, 0.15, true, true);
}

// ---------------------------------------------------------------------------------------------
// Parts

function nextPhase(g: Game, e: number, phase: number, from: number) {
  cancelStrikes(g, e); moreStop(g);
  B.phase = phase; B.beat = 0; B.letters = 0; B.mode = M.Turn; B.at = g.time; B.act = A.None; B.turnAt = 0; B.white = false; B.namesAt = Infinity; Anim.rate[e] = 1; lane.till = 0;
  Health.hp[e] = Math.max(Health.hp[e]!, Health.max[e]! * (from - ST.spill));
  Health.invuln[e] = g.time + ST.safe; B.until = g.time + ST.safe - 0.2;
  g.level.bossPhase = phase;
  emit(g, Ev.BossPhase, e, phase);
  if (phase === 2) { play(e, Clip.alert, 1, 0.2, false, true); say(g, Moment.Phase2, true); }
  else { lane.letter = 1; lane.been = 0; B.home = true; play(e, Clip.speak, 1, 0.2, true, true); say(g, Moment.Phase3, true); }
}

// ---------------------------------------------------------------------------------------------
// When there is nobody there

/** He goes back to looking at the light. When you come again it is the same evening. */
function alone(g: Game, e: number, dt: number, d: number) {
  if (B.mode !== M.Alone) {
    B.mode = M.Alone; B.at = g.time; B.white = false; lane.till = 0; Anim.rate[e] = 1;
    cancelStrikes(g, e); moreStop(g);
    say(g, Moment.PlayerDead, true);
  }
  const hx = B.homeX - Transform.x[e]!, hz = B.homeZ - Transform.z[e]!, h = Math.sqrt(hx * hx + hz * hz);
  if (h > 0.3) { go(e, B.homeX, B.homeZ, Math.min(ST.walk, h * 2), dt); turnTo(e, B.homeX, B.homeZ, dt, 0.6); }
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
  B.mode = M.Naming; B.at = g.time; B.endAt = g.time + ST.thanks; B.namesAt = Infinity; B.white = false; Anim.rate[e] = 1; lane.till = 0;
  g.level.state = 'naming';
  Motion.kx[e] = Motion.kz[e] = 0;
  if (g.player >= 0) Health.invuln[g.player] = Infinity;
  // Up to the gate once more, and this time nobody puts him back.
  toStep(); B.there = false; B.until = g.time + 7;
  play(e, Clip.speak, 1, 0.4, true, true);
  emit(g, Ev.BossDead, e, 0);
  say(g, Moment.Named, true);
  B.home = true; B.talk = B.given = B.reads = false;
  finishAsked = false;
}
/** To the front edge of the step, exactly, or he would sit down beside it. */
function settleDown(e: number, dt: number) {
  if (!B.there) { hold(e, dt); return; }
  Motion.vx[e] = (lane.seatX - Transform.x[e]!) * 4; Motion.vz[e] = (lane.seatZ - Transform.z[e]!) * 4;
}
function naming(g: Game, e: number, dt: number) {
  const now = g.time;
  Model.glow[e] = Model.glow[e]! * Math.max(0, 1 - dt * 2);
  // Mind the step. It is under there: where he stops at last, the snow goes off it.
  if (B.there) lane.step = Math.min(1, lane.step + dt / 1.6);
  if (B.mode === M.Over) {
    settleDown(e, dt);
    const t1 = now - B.at, t0 = t1 - dt;
    Transform.rot[e] = turn(Transform.rot[e]!, B.house + Math.PI, 2.5 * dt);
    if (crossed(t0, t1, LAST.sign)) play(e, Clip.sit, 1, 0.35, true, true);
    if (crossed(t0, t1, LAST.up)) play(e, Clip.rise, RISE / (LAST.cap - LAST.up), 0.2, false, true);
    if (crossed(t0, t1, LAST.cap)) { play(e, Clip.death, 1, 0.3, false, true); lane.letter = 0; }
    if (t1 > LAST.lamp) { lane.lamp = Math.max(0, lane.lamp - dt / LAST.fades); Model.flame[e] = Math.max(0, Model.flame[e]! - dt * 0.4); }
    for (let i = 0; i < LAST.count; i++) if (crossed(t0, t1, LAST.windows + i * LAST.every)) lane.dark = i + 1;
    if (t1 > LAST.snow) lane.snowing = Math.max(0, lane.snowing - dt / LAST.clears);
    return;
  }
  if (!B.there) {
    if (arrived(e, now, ST.walk, dt)) {
      const near = (B.toX - Transform.x[e]!) ** 2 + (B.toZ - Transform.z[e]!) ** 2 < 1;
      B.there = true; lane.seatX = near ? B.toX : Transform.x[e]!; lane.seatZ = near ? B.toZ : Transform.z[e]!; lane.seatRot = B.house + Math.PI;
      play(e, Clip.idle, 0.9, 0.4, true);
    }
  } else {
    // He looks at the window until there is something in his hands; then he turns round to whoever brought it.
    settleDown(e, dt); Transform.rot[e] = turn(Transform.rot[e]!, B.given ? B.house + Math.PI : B.house, 2.5 * dt);
    if (B.given && !B.reads) { B.reads = true; lane.letter = 2; play(e, Clip.snuffout, 1, 0.35, false, true); }
  }
  // With nobody to say it, it is given all the same.
  if (!B.saidEnd && now > B.endAt) { B.saidEnd = true; if (!B.talk) B.given = true; say(g, Moment.End, true); }
  if (!finishAsked) return;
  finishAsked = false;
  B.mode = M.Over; B.at = now; lane.letter = 2;
  // He sits down on the step with her letter, puts his own name at the bottom of his, and takes his cap off.
  g.level.state = 'ended';
}

// ---------------------------------------------------------------------------------------------
// Small things

/** Says something for the occasion. Without `must` only if he has not just spoken. */
function say(g: Game, moment: number, must: boolean) {
  if (!must && g.time < B.speakAt) return;
  B.speakAt = g.time + VOICE.gap; B.idleAt = g.time + VOICE.idle;
  g.events.emit(Ev.Speak, B.e, -1, moment, Transform.x[B.e], 2.5, Transform.z[B.e]);
}
function chatter(g: Game, p: number) {
  if (Health.hp[p]! < Health.max[p]! * VOICE.low && (g.time > B.lowAt || B.lowAt - g.time > 60)) { B.lowAt = g.time + 25; say(g, Moment.PlayerLow, false); }
  // One of those he got up has been seen home.
  if (g.tick % 20 === 0 && !B.home) { const n = helping(g); if (n < B.come) say(g, Moment.LampRelit, false); B.come = n; }
  if (g.time > B.idleAt) say(g, B.phase === 3 ? Moment.Ask : Moment.Phase1, false);
}
function go(e: number, x: number, z: number, speed: number, dt: number) {
  const ux = x - Transform.x[e]!, uz = z - Transform.z[e]!, d = Math.sqrt(ux * ux + uz * uz), s = d > 0.01 ? speed / d : 0, k = Math.min(1, dt * 6);
  Motion.vx[e] = Motion.vx[e]! + (ux * s - Motion.vx[e]!) * k; Motion.vz[e] = Motion.vz[e]! + (uz * s - Motion.vz[e]!) * k;
}
function turnTo(e: number, x: number, z: number, dt: number, rate: number) {
  const a = Math.atan2(x - Transform.x[e]!, z - Transform.z[e]!), d = Math.abs(angleDelta(Transform.rot[e]!, a)), top = (B.phase === 3 ? ST.hasteTurn : ST.turn) * rate;
  Transform.rot[e] = turn(Transform.rot[e]!, a, Math.min(top, d * 6) * dt);
}
function stand(e: number) {
  const v = Math.sqrt(Motion.vx[e]! ** 2 + Motion.vz[e]! ** 2);
  if (v > 2.4) play(e, Clip.run, clamp(v / ST.runClip, 0.5, 2.2), 0.25, true); else if (v > 0.25) play(e, Clip.walk, clamp(v / ST.walkClip, 0.5, 2.4), 0.25, true); else play(e, Clip.idle, 1, 0.3, true);
}

/** For tests and the overlay. */
export const perrinMind: Readonly<typeof B> = B;
export const PerrinMode = M, PerrinAct = A;
