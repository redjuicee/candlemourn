import { Ev } from '../../core/events.ts';
import { angleDelta, clamp, TAU, turn } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Fighter, Health, Model, Motion, Status, Transform } from '../components.ts';
import { endRow, raiseCorn } from '../corn.ts';
import { spawnFighter } from '../damage.ts';
import { ENEMIES, Moment, OSMER_VOICE as VOICE } from '../data/enemies.ts';
import { AGAIN } from '../data/again.ts';
import { knows, soon } from './again.ts';
import { HARVEY_MOVES as MV, HARVEY_STATS as ST, TOP } from '../data/harvey.ts';
import { bossHealth, bossPower } from '../foes.ts';
import type { Game, System } from '../game.ts';
import { Clip, ModelId, Side, SkillId, TelegraphShape } from '../ids.ts';
import { spawnEnemy, wake } from './index.ts';
import { moreDue, moreForget, morePart, moreRest, moreStart, moreStep, moreStop } from './more.ts';
import { crossed, emit, hold, thump } from './osmer.ts';
import { cancelStrikes, stepStrikes, strike, type EnemyHooks } from './strikes.ts';

/** What he is about. */
const M = { Wait: 0, Enter: 1, Breath: 2, Act: 3, Rest: 4, Turn: 5, Naming: 6, Over: 7, Alone: 8 } as const;
const A = { None: 0, Rows: 1, Cut: 2, Corn: 3, Call: 4, Three: 5, Over: 6, Swathe: 7, Back: 8, /** Only for somebody he has met before. */ Walk: 9, /** One of those in data/more.ts. */ More: 10 } as const;
/** Going into the corn, going along in it, coming out. */
const In = { Into: 0, Along: 1, Out: 2 } as const;

/** The order never changes within a part, so it can be learned. */
const ROUND: readonly (readonly number[])[] = [
  [A.Rows, A.Cut, A.Cut, A.Rows, A.Cut],
  [A.Corn, A.Cut, A.Corn, A.Cut, A.Cut],
  [A.Three, A.Over, A.Swathe, A.Three, A.Over],
];

/** There is one Harvey, so his mind is one object. */
const B = {
  e: -1, mode: 0, phase: 0, until: 0, act: 0, at: 0, beat: 0, turnAt: 0, rest: 0, open: 0,
  /** Middle of the field, where he stood at first, and which way the last row is from the middle. */
  cx: 0, cz: 0, homeX: 0, homeZ: 0, homeRot: 0, row: 0, hasRow: false,
  aim: 0, toX: 0, toZ: 0, dash: 0, stride: 0,
  /** The lanes of a run: how many, how often he has reaped in rows. In the corn: which stage, since when, where on the round (from the side across from the row), and how many cuts are still to come. */
  lanes: 0, rows: 0, corn: 0, stage: 0, from: 0, to: 0, passes: 0, low: false,
  /** When the row may walk, never at a first meeting. */
  walkAt: Infinity,
  callAt: 0, calls: 0, speakAt: 0, idleAt: 0, lowAt: 0, lostSince: 0, endAt: 0, saidEnd: false,
};
/** By lane: a spot on it, which way, where he starts and stops, where the cut starts and stops (metres from the spot), when he starts, and for how long he goes. */
const LX = 0, LZ = 1, UX = 2, UZ = 3, B0 = 4, B1 = 5, C0 = 6, C1 = 7, S = 8, T = 9, WIDTH = 10;
const lane = new Float64Array(WIDTH * 4);
const helpers = new Int32Array(16);
/** Those who were waiting for him to say that it is enough. At the end they sit down. */
const company = new Int32Array(12);
const spot = new Float32Array(2), chord = new Float64Array(2);
let finishAsked = false;

/** Harvey, by his one row. Returns the entity. */
export function spawnHarvey(g: Game, x: number, z: number): number {
  const lamps = g.level.arenaLamps, { row } = g.dungeon;
  let cx = 0, cz = 0;
  for (let i = 0; i < lamps.length; i++) { cx += lamps[i]!.x; cz += lamps[i]!.z; }
  if (lamps.length) { cx /= lamps.length; cz /= lamps.length; } else { cx = x; cz = z; }
  const rot = (x - cx) ** 2 + (z - cz) ** 2 > 0.25 ? Math.atan2(cx - x, cz - z) : 0;
  const e = spawnFighter(g, ModelId.Harvey, Side.Dead, x, z, rot, ST.hp * bossHealth(g), ST.radius, ST.mass);
  if (e < 0) return -1;
  B.e = e; B.cx = cx; B.cz = cz; B.homeX = x; B.homeZ = z; B.homeRot = rot;
  B.hasRow = row !== undefined; B.row = row ? Math.atan2(row.x - cx, row.z - cz) : Math.PI;
  Model.scale[e] = ST.scale;
  Fighter.level[e] = ST.level; Fighter.power[e] = bossPower(g); Fighter.poise[e] = Fighter.poiseLeft[e] = 1e6;
  g.level.boss = g.world.ref(e);
  helpers.fill(0); company.fill(0);
  settle(g);
  return e;
}

function settle(g: Game) {
  const e = B.e;
  B.mode = M.Wait; B.phase = 0; B.beat = 0; B.act = A.None; B.speakAt = 0; B.lostSince = 0; B.saidEnd = false; B.callAt = Infinity; B.calls = 0; B.rows = 0; B.corn = 0; B.walkAt = Infinity; g.level.march.until = 0;
  Health.hp[e] = Health.max[e]!; Health.armor[e] = ST.armor; Health.invuln[e] = 0;
  Status.burnUntil[e] = Status.slowUntil[e] = Status.stunUntil[e] = 0;
  Model.flame[e] = 0.5; Model.glow[e] = 0; Transform.y[e] = Transform.py[e] = 0;
  upright(e);
  g.level.bossPhase = 0; moreForget(); g.level.evening = 0; raiseCorn(g, 0);
  play(e, Clip.idle, 0.9, 0.4, true);
}
/** Out of the corn, on his feet, and nobody walks through him. */
function upright(e: number) { B.low = false; Motion.ghost[e] = 0; Motion.radius[e] = ST.radius; Anim.rate[e] = 1; }

/** Steps after the others who keep a candle and shares the strikes with them. */
export function createHarveySystem(hooks: EnemyHooks): System {
  return {
    name: 'harvey',
    init(g) {
      finishAsked = false;
      const other = g.commands.finishCandle;
      g.commands.finishCandle = () => { other(); finishAsked = true; };
      if (g.world.deref(g.level.boss) < 0) B.e = -1;
    },
    step(g, dt) {
      const e = g.world.deref(g.level.boss);
      if (e < 0 || e !== B.e || Model.id[e] !== ModelId.Harvey) { finishAsked = false; return; }
      stepStrikes(g, hooks.addZone);
      think(g, e, dt);
      // Down among the ears and up again.
      const y = Transform.y[e]!, by = dt * 5;
      Transform.y[e] = B.low ? Math.max(-TOP.stoop, y - by) : Math.min(0, y + by);
    },
  };
}

function think(g: Game, e: number, dt: number) {
  const p = g.player, now = g.time;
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

  chatter(g, p);
  Model.flame[e] = Math.min(1, Model.flame[e]! + dt * 0.8);
  const winding = B.mode === M.Act && now < B.turnAt ? 1 : 0;
  Model.glow[e] = Model.glow[e]! + (winding - Model.glow[e]!) * Math.min(1, dt * 3);
  Health.armor[e] = B.mode === M.Rest ? B.open : B.phase === 3 ? ST.slowArmor : ST.armor;

  switch (B.mode) {
    case M.Enter:
      hold(e, dt); turnTo(e, px, pz, dt, 1);
      if (now >= B.until) { emit(g, Ev.BossPhase, e, 1); breathe(g); }
      return;
    case M.Breath: breath(g, e, dt, dx, dz, d); return;
    case M.Act: act(g, e, dt); return;
    case M.Turn:
      hold(e, dt);
      // Under his hand he looks at the sun, and it goes a little.
      if (B.phase === 2 && crossed(now - dt - B.at, now - B.at, MV.sun.at)) { g.level.evening = 1; raiseCorn(g, 1); }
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
  morePart(g, 2, 1, B.until);
  emit(g, Ev.BossSpawn, e, 0);
  say(g, Moment.Enter, true);
  play(e, Clip.speak, 1, 0.4, true);
}

function breathe(g: Game) {
  B.mode = M.Breath; B.at = g.time; B.act = A.None;
  B.until = g.time + MV.breath[Math.max(0, B.phase - 1)]!;
}
/** Out of breath, or the point in the ground: that is when to hit him. */
function rest(g: Game, seconds: number, armor: number) { B.mode = M.Rest; B.until = g.time + seconds; B.open = Health.armor[B.e] = armor; }

/** Between moves: walks after you, and when it is time takes the next move of the round. */
function breath(g: Game, e: number, dt: number, dx: number, dz: number, d: number) {
  const now = g.time, speed = B.phase === 3 ? ST.calm : ST.walk, near = 2.7, ux = dx / Math.max(d, 0.01), uz = dz / Math.max(d, 0.01);
  if (outside(Transform.x[e]!, Transform.z[e]!)) {
    // From the edge he comes in first: nobody is to be pinned against the hedge.
    const ox = B.cx - Transform.x[e]!, oz = B.cz - Transform.z[e]!, o = Math.sqrt(ox * ox + oz * oz);
    turnTo(e, B.cx, B.cz, dt, 1); walk(e, ox / o, oz / o, 2.4, dt); stand(e);
    return;
  }
  turnTo(e, Transform.x[e]! + dx, Transform.z[e]! + dz, dt, 1);
  if (d > near) walk(e, ux, uz, Math.min(speed, (d - near) * 2 + 0.2), dt); else hold(e, dt);
  stand(e);
  if (now < B.until) return;
  if (more(g, e, -99)) return;
  if (now > B.walkAt && now > B.callAt && helping(g) <= MV.call.most - MV.call.count) { start(g, e, A.Walk); return; }
  if (now > B.callAt) { if (helping(g) <= MV.call.most - MV.call.count) { start(g, e, A.Call); return; } B.callAt = now + 4; }
  const round = ROUND[B.phase - 1]!, next = round[B.beat % round.length]!, waited = now - B.at;
  if (next !== A.Corn && next !== A.Rows) {
    const reach = next === A.Cut ? MV.cut.reach + MV.cut.step - 0.4 : next === A.Three ? 4.6 : 6;
    if ((Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(dx, dz))) > 0.45 || d > reach) && waited < MV.patience) return;
    // Whoever keeps away is fetched.
    if (d > reach + 0.5) { start(g, e, B.phase === 1 ? A.Rows : B.phase === 2 ? A.Corn : A.Swathe); return; }
  }
  B.beat++;
  start(g, e, next);
}

/** Not one of the round, but one of the two she has to come often for. False when it is not time. */
function more(g: Game, e: number, other: number): boolean {
  const k = moreDue(g, 2, other);
  if (k < 0) return false;
  B.mode = M.Act; B.act = A.More; B.at = g.time; B.turnAt = Infinity; B.until = Infinity;
  moreStart(g, e, k, B.cx, B.cz);
  return true;
}
function start(g: Game, e: number, move: number) {
  const now = g.time;
  B.mode = M.Act; B.act = move; B.at = now; B.dash = -9; B.rest = 0; B.turnAt = 0;
  B.aim = Transform.rot[e]!; B.toX = Transform.x[e]!; B.toZ = Transform.z[e]!;
  switch (move) {
    case A.Rows: rows(g, e); return;
    case A.Cut: {
      const m = MV.cut;
      step(g, e, m.step, 0.6, m.windup);
      play(e, Clip.attack, m.contact / m.windup, 0.15, false, true);
      cone(g, e, SkillId.HarveyCut, B.aim, m.reach, m.half, m.windup, m.damage, m.push);
      B.turnAt = now + m.windup; B.until = B.turnAt + m.recover;
      if (g.rng.chance(VOICE.sweep)) say(g, Moment.Sweep, false);
      return;
    }
    case A.Corn: into(g, e); return;
    case A.Call:
      play(e, Clip.summon, 1, 0.2, false, true);
      B.callAt = now + MV.call.every; B.until = now + MV.call.length;
      say(g, Moment.Summon, true);
      return;
    case A.Walk:
      play(e, Clip.summon, 1, 0.2, false, true);
      B.walkAt = now + soon(g, AGAIN.harvey.again); B.callAt = now + MV.call.every;
      walkRow(g, e);
      say(g, Moment.Summon, true);
      return;
    case A.Three:
      B.turnAt = now + MV.three.first + 2 * MV.three.every; B.until = B.turnAt + MV.three.recover;
      wide(g, e, 0);
      return;
    case A.Over: {
      const m = MV.over, x = Transform.x[e]!, z = Transform.z[e]!;
      play(e, Clip.reach, m.contact / m.windup, 0.15, false, true);
      strike(g, e, SkillId.HarveyOver, TelegraphShape.Line, x, z, Math.sin(B.aim), Math.cos(B.aim), m.length, m.half, m.windup, m.damage, m.push, true);
      B.turnAt = B.until = now + m.windup; B.rest = m.stuck;
      return;
    }
    default: // Swathe
      B.turnAt = now + MV.swathe.lead + (MV.swathe.beats - 1) * MV.swathe.period; B.until = B.turnAt + 0.5;
      swathe(g, e);
  }
}

function act(g: Game, e: number, dt: number) {
  if (B.act === A.More) { if (moreStep(g, e, dt)) gasp(g, e, moreRest()); return; }
  const now = g.time, t0 = now - dt - B.at, t1 = now - B.at;
  switch (B.act) {
    case A.Rows: if (run(g, e, dt, SkillId.HarveyRow)) afterRows(g, e); return;
    case A.Corn: inCorn(g, e, dt); return;
    case A.Cut:
      stride(e, now, dt);
      if (crossed(t0, t1, MV.cut.windup)) { Anim.rate[e] = 1; thump(g, e, 0.15); }
      if (now >= B.until && close(g, e)) { back(g, e, 0); return; }
      break;
    case A.Back:
      stride(e, now, dt);
      if (crossed(t0, t1, MV.back.windup)) { Anim.rate[e] = 1; thump(g, e, 0.15); }
      if (now >= B.until && B.rest > 0) { gasp(g, e, B.rest); return; }
      break;
    case A.Call: hold(e, dt); if (crossed(t0, t1, MV.call.at)) call(g); break;
    case A.Walk:
      hold(e, dt);
      if (crossed(t0, t1, AGAIN.harvey.behind)) behind(g);
      if (t1 > MV.call.length && Anim.clip[e] === Clip.summon) play(e, Clip.idle, 1, 0.3, true);
      break;
    case A.Three: {
      const m = MV.three;
      for (let i = 0; i < 3; i++) if (crossed(t0, t1, m.first + i * m.every)) { thump(g, e, i === 2 ? 0.35 : 0.2); if (i < 2) wide(g, e, i + 1); else Anim.rate[e] = 1; }
      stride(e, now, dt);
      break;
    }
    case A.Over:
      hold(e, dt);
      if (now >= B.until) { thump(g, e, 0.5); play(e, Clip.stuck, 1, 0.05, true, true); rest(g, B.rest, ST.stuckArmor); }
      return;
    default: {
      const m = MV.swathe;
      if (crossed(t0, t1, m.lead - m.contact * (m.period / m.clip))) play(e, Clip.circle, m.clip / m.period, 0.2, true, true);
      for (let i = 1; i < m.beats; i++) if (crossed(t0, t1, i * m.period)) swathe(g, e);
      stride(e, now, dt);
    }
  }
  if (now >= B.until) breathe(g);
}

// ---------------------------------------------------------------------------------------------
// Blows on his feet

/** Turns after you by at most `most`, and sets out for a spot `far` metres on, or as near to you as is decent, to be there in `seconds`. */
function step(g: Game, e: number, far: number, most: number, seconds: number) {
  const p = g.player, x = Transform.x[e]!, z = Transform.z[e]!, dx = Transform.x[p]! - x, dz = Transform.z[p]! - z, d = Math.sqrt(dx * dx + dz * dz);
  const rot = d > 0.1 ? turn(Transform.rot[e]!, Math.atan2(dx, dz), most) : Transform.rot[e]!, ux = Math.sin(rot), uz = Math.cos(rot);
  let s = clamp(d - 1.8, 0, far);
  while (s > 0.1 && (!g.nav.free(x + ux * s, z + uz * s, ST.radius) || outside(x + ux * s, z + uz * s))) s -= 0.3;
  s = Math.max(0, s);
  B.aim = rot; B.toX = x + ux * s; B.toZ = z + uz * s; B.dash = g.time; B.stride = seconds;
}
function stride(e: number, now: number, dt: number) {
  const t = now - B.dash;
  Transform.rot[e] = turn(Transform.rot[e]!, B.aim, 5 * dt);
  if (t < B.stride) { const left = Math.max(dt, B.stride - t); Motion.vx[e] = (B.toX - Transform.x[e]!) / left; Motion.vz[e] = (B.toZ - Transform.z[e]!) / left; } else hold(e, dt);
}
/** A swing from where he will be standing. */
function cone(g: Game, e: number, skill: number, rot: number, reach: number, half: number, delay: number, amount: number, push: number) {
  strike(g, e, skill, TelegraphShape.Cone, B.toX, B.toZ, Math.sin(rot), Math.cos(rot), reach, half, delay, amount, push, true);
}
function close(g: Game, e: number) { const p = g.player; return (Transform.x[p]! - Transform.x[e]!) ** 2 + (Transform.z[p]! - Transform.z[e]!) ** 2 < MV.back.near ** 2; }
/** The return, for whoever stayed. After it he gets his breath for `after` seconds, if it was a long way. */
function back(g: Game, e: number, after: number) {
  const m = MV.back, now = g.time;
  B.mode = M.Act; B.act = A.Back; B.at = now; B.rest = after;
  step(g, e, 0.5, 0.9, m.windup);
  play(e, Clip.attack2, m.contact / m.windup, 0.12, false, true);
  cone(g, e, SkillId.HarveyBack, B.aim, m.reach, m.half, m.windup, m.damage, m.push);
  B.turnAt = now + m.windup; B.until = B.turnAt + (after > 0 ? 0.3 : m.recover);
}
/** One of the three. The second is shown when the first has landed. */
function wide(g: Game, e: number, i: number) {
  const m = MV.three, lead = i ? m.every : m.first;
  step(g, e, i === 2 ? m.step * 1.4 : m.step, m.turn, lead * 0.8);
  if (i === 0) play(e, Clip.frenzy, m.contact[0]! / lead, 0.2, false, true); else Anim.rate[e] = (m.contact[i]! - m.contact[i - 1]!) / lead;
  cone(g, e, SkillId.HarveyThree, B.aim, m.reach[i]!, m.half, lead, m.damage[i]!, m.push);
}
function swathe(g: Game, e: number) {
  const m = MV.swathe;
  step(g, e, m.step, m.turn, m.lead);
  cone(g, e, SkillId.HarveySwathe, B.aim, m.reach, m.half, m.lead, m.damage, m.push);
}

// ---------------------------------------------------------------------------------------------
// Lanes: he runs along one after another, and the scythe comes with him.

/** Where the line (x, z) + t (ux, uz) goes into the round of radius r about the middle, and out of it. */
function across(x: number, z: number, ux: number, uz: number, r: number): boolean {
  const ox = x - B.cx, oz = z - B.cz, b = ox * ux + oz * uz, q = b * b - (ox * ox + oz * oz - r * r);
  if (q <= 0) return false;
  const w = Math.sqrt(q); chord[0] = -b - w; chord[1] = -b + w;
  return true;
}
/** Shows the whole of a lane, piece by piece: each lands as he comes by. */
function show(g: Game, e: number, k: number, skill: number, lead: number, half: number, piece: number, amount: number, push: number) {
  const o = k * WIDTH, x = lane[o + LX]!, z = lane[o + LZ]!, ux = lane[o + UX]!, uz = lane[o + UZ]!, c0 = lane[o + C0]!, c1 = lane[o + C1]!, b0 = lane[o + B0]!, b1 = lane[o + B1]!;
  const n = Math.max(1, Math.round((c1 - c0) / piece)), len = (c1 - c0) / n;
  for (let i = 0; i < n; i++) {
    const c = c0 + i * len;
    strike(g, e, skill, TelegraphShape.Line, x + ux * c, z + uz * c, ux, uz, len, half, lead + clamp((c + len / 2 - b0) / Math.max(0.5, b1 - b0), 0, 1) * lane[o + T]!, amount, push, true);
  }
}

/** Side by side across the field. The first lies beside you, and you step into it when it is cut, or it is where you stand. */
function rows(g: Game, e: number) {
  const m = MV.rows, p = g.player, x = Transform.x[e]!, z = Transform.z[e]!, px = Transform.x[p]!, pz = Transform.z[p]!, dx = px - x, dz = pz - z, d = Math.sqrt(dx * dx + dz * dz);
  const rot = d > 0.3 ? Math.atan2(dx, dz) : B.aim, ux = Math.sin(rot), uz = Math.cos(rot), first = B.rows++ % 2 === 0 ? 1 : 0;
  // How far to one side of the middle the lanes lie. They go inwards if there is no room.
  const at = (px - B.cx) * uz - (pz - B.cz) * ux;
  let side = g.rng.chance(0.5) ? 1 : -1;
  const room = TOP.open - 1, one = first * m.wide, other = (first + 1 - m.count) * m.wide;
  if (Math.abs(at + side * other) > room) side = Math.sign(at) || 1;
  const a0 = at + side * one, a1 = at + side * other, shift = clamp(0, Math.max(-room - a0, -room - a1), Math.min(room - a0, room - a1));
  let when = m.warn;
  B.lanes = m.count;
  for (let k = 0; k < m.count; k++) {
    const o = k * WIDTH, off = at + side * m.wide * (first - k) + shift, way = k % 2 ? -1 : 1, lx = px + uz * (off - at), lz = pz - ux * (off - at);
    // Metres along, from beside you, the way he looks now.
    across(lx, lz, ux, uz, TOP.open);
    let lo = Math.max(chord[0]!, -m.before), hi = Math.min(chord[1]!, m.past);
    if (hi - lo < m.least) { if (hi < m.past) lo = Math.max(chord[0]!, hi - m.least); else hi = Math.min(chord[1]!, lo + m.least); }
    across(lx, lz, ux, uz, TOP.cuts);
    const a = Math.max(chord[0]!, lo - 1.4), b = Math.min(chord[1]!, hi + 1.8);
    lane[o + LX] = lx; lane[o + LZ] = lz; lane[o + UX] = ux * way; lane[o + UZ] = uz * way;
    lane[o + B0] = way > 0 ? lo : -hi; lane[o + B1] = way > 0 ? hi : -lo; lane[o + C0] = way > 0 ? a : -b; lane[o + C1] = way > 0 ? b : -a;
    lane[o + S] = when; lane[o + T] = Math.max(0.2, (hi - lo) / m.speed);
    when += lane[o + T]! + m.turn;
  }
  B.turnAt = g.time + m.warn;
  Motion.ghost[e] = 1;
  play(e, Clip.walk, 2, 0.2, true);
  show(g, e, 0, SkillId.HarveyRow, m.warn, m.half, m.piece, m.damage, m.push);
  if (g.rng.chance(0.5)) say(g, Moment.Sweep, false);
}

/** Goes along the lanes. True when the last is done. Every lane is shown its warning before he comes to it. */
function run(g: Game, e: number, dt: number, skill: number): boolean {
  const m = MV.rows, t1 = g.time - B.at, t0 = t1 - dt;
  for (let k = 0; k < B.lanes; k++) {
    const s = lane[k * WIDTH + S]!;
    if (skill === SkillId.HarveyRow && k > 0 && crossed(t0, t1, s - m.warn)) show(g, e, k, skill, m.warn, m.half, m.piece, m.damage, m.push);
    if (crossed(t0, t1, s)) { play(e, Clip.circle, 2.6, 0.08, true); thump(g, e, 0.12); }
  }
  for (let k = 0; k < B.lanes; k++) {
    const o = k * WIDTH, s = lane[o + S]!, long = lane[o + T]!;
    if (t1 > s + long) continue;
    const ux = lane[o + UX]!, uz = lane[o + UZ]!, going = t1 >= s, at = going ? lane[o + B0]! + (lane[o + B1]! - lane[o + B0]!) * ((t1 - s) / long) : lane[o + B0]!, left = going ? dt : Math.max(dt, s - t1);
    toward(e, lane[o + LX]! + ux * at, lane[o + LZ]! + uz * at, left);
    Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(ux, uz), (going ? 14 : 8) * dt);
    return false;
  }
  return true;
}
/** Speed to be at (x, z) `left` seconds from now, within reason. */
function toward(e: number, x: number, z: number, left: number) {
  const vx = (x - Transform.x[e]!) / left, vz = (z - Transform.z[e]!) / left, v = Math.sqrt(vx * vx + vz * vz), k = v > 26 ? 26 / v : 1;
  Motion.vx[e] = vx * k; Motion.vz[e] = vz * k;
}
function afterRows(g: Game, e: number) {
  upright(e); hold(e, 0.1);
  Motion.vx[e] = Motion.vx[e]! * 0.3; Motion.vz[e] = Motion.vz[e]! * 0.3;
  if (close(g, e)) back(g, e, MV.rows.gasp); else gasp(g, e, MV.rows.gasp);
}
/** Out of breath: he straightens his back, and that is when to hit him. */
function gasp(g: Game, e: number, seconds: number) { play(e, Clip.speak, 1, 0.3, true); rest(g, seconds, ST.openArmor); }

// ---------------------------------------------------------------------------------------------
// The corn. Where he is in it is told by `t`: radians from the side that lies across from the last row, where he never goes.

const FULL = Math.PI;
const atX = (t: number) => B.cx + Math.sin(B.row + FULL + t) * TOP.corn, atZ = (t: number) => B.cz + Math.cos(B.row + FULL + t) * TOP.corn;
const roundOf = (x: number, z: number) => angleDelta(B.row + FULL, Math.atan2(x - B.cx, z - B.cz));
const most = () => (B.hasRow ? FULL - MV.corn.row : FULL);

function into(g: Game, e: number) {
  const m = MV.corn, x = Transform.x[e]!, z = Transform.z[e]!, w = most();
  let t = clamp(roundOf(x, z), -w, w);
  for (let i = 0; i < 6 && !g.nav.free(atX(t), atZ(t), 0.5); i++) t -= Math.sign(t) * 0.12;
  B.passes = m.passes[B.corn++ % m.passes.length]!;
  B.stage = In.Into; B.from = t; B.until = g.time + Math.max(0.5, Math.sqrt((atX(t) - x) ** 2 + (atZ(t) - z) ** 2) / m.run);
  Motion.ghost[e] = 1; Motion.radius[e] = TOP.slim;
  play(e, Clip.run, m.run / ST.runClip, 0.15, true);
  say(g, Moment.LampsOut, false);
}
/** Along in it to somewhere else, a good way from you: from where he went in, never past the row. */
function along(g: Game) {
  const m = MV.corn, p = g.player, px = Transform.x[p]!, pz = Transform.z[p]!, w = most();
  let best = -1e9;
  for (let i = 0; i < 12; i++) {
    const t = clamp(B.from + (g.rng.chance(0.5) ? 1 : -1) * g.rng.range(0.7, 2.6), -w, w), x = atX(t), z = atZ(t), d = Math.sqrt((px - x) ** 2 + (pz - z) ** 2);
    const s = Math.min(d, m.clear) * 2 + Math.min(1, Math.abs(t - B.from)) * 3 - (g.nav.free(x, z, 0.6) ? 0 : 40) + g.rng.next();
    if (s > best) { best = s; B.to = t; }
  }
  B.stage = In.Along; B.at = g.time; B.until = g.time + Math.max(m.least, (Math.abs(B.to - B.from) * TOP.corn) / m.along);
}
function out(g: Game, e: number) {
  const m = MV.corn, p = g.player, x = atX(B.to), z = atZ(B.to);
  let dx = Transform.x[p]! - x, dz = Transform.z[p]! - z, d = Math.sqrt(dx * dx + dz * dz);
  if (d < 1) { dx = B.cx - x; dz = B.cz - z; d = Math.sqrt(dx * dx + dz * dz); }
  let ux = dx / d, uz = dz / d;
  // Somebody who hugs the hedge is not worth a cut along the hedge: always some way through the field.
  for (let q = Math.atan2(dx, dz), i = 0; i < 12 && (!across(x, z, ux, uz, TOP.corn) || chord[1]! < 12); i++) { q = turn(q, Math.atan2(B.cx - x, B.cz - z), 0.1); ux = Math.sin(q); uz = Math.cos(q); }
  across(x, z, ux, uz, TOP.corn);
  const far = Math.max(1, chord[1]!), t = roundOf(x + ux * far, z + uz * far), through = --B.passes > 0 && far > 9 && Math.abs(t) <= most() && g.nav.free(x + ux * far, z + uz * far, 0.6);
  // Where he stops he has room round him; along the edge that is halfway.
  const stop = through ? far : across(x, z, ux, uz, TOP.open) ? clamp(d + m.past, Math.min(5, chord[1]!), chord[1]!) : far / 2;
  across(x, z, ux, uz, TOP.cuts);
  if (!through) B.passes = 0;
  lane[LX] = x; lane[LZ] = z; lane[UX] = ux; lane[UZ] = uz; lane[B0] = 0; lane[B1] = stop; lane[C0] = -0.8; lane[C1] = Math.min(chord[1]!, stop + 2);
  lane[S] = m.warn; lane[T] = stop / m.speed;
  B.lanes = 1; B.stage = In.Out; B.at = g.time; B.from = t; B.turnAt = g.time + m.warn; B.until = B.turnAt + lane[T]!;
  show(g, e, 0, SkillId.HarveyCorn, m.warn, m.half, m.piece, m.damage, m.push);
}
function inCorn(g: Game, e: number, dt: number) {
  const now = g.time;
  if (B.stage === In.Into) {
    const x = atX(B.from), z = atZ(B.from);
    toward(e, x, z, Math.max(dt, B.until - now));
    Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(x - Transform.x[e]!, z - Transform.z[e]!), 9 * dt);
    if (B.until - now < 0.25) B.low = true;
    if (now >= B.until) along(g);
    return;
  }
  if (B.stage === In.Along) {
    // The corn says where he is, and the crown of his hat.
    const k = clamp((now - B.at) / (B.until - B.at), 0, 1), t = B.from + (B.to - B.from) * (k * k * (3 - 2 * k)), x = atX(t), z = atZ(t), ox = x - Transform.x[e]!, oz = z - Transform.z[e]!;
    B.low = true; Motion.vx[e] = Motion.vz[e] = Motion.kx[e] = Motion.kz[e] = 0;
    if (ox * ox + oz * oz > 1e-5) Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(ox, oz), 9 * dt);
    Transform.x[e] = x; Transform.z[e] = z;
    if (now >= B.until) out(g, e);
    return;
  }
  // The rest of him comes up out of it before the scythe does.
  if (now > B.turnAt - 0.6) B.low = false;
  if (B.passes > 0 && B.until - now < 0.2) B.low = true;
  if (!run(g, e, dt, SkillId.HarveyCorn)) return;
  if (B.passes > 0) { play(e, Clip.run, 2, 0.15, true); along(g); return; }
  upright(e); Motion.vx[e] = Motion.vz[e] = 0;
  gasp(g, e, MV.corn.gasp);
}

// ---------------------------------------------------------------------------------------------
// Parts

function nextPhase(g: Game, e: number, phase: number, from: number) {
  cancelStrikes(g, e); moreStop(g);
  upright(e); B.walkAt = Infinity; g.level.march.until = Math.min(g.level.march.until, g.time + 0.25);
  B.phase = phase; B.beat = 0; B.mode = M.Turn; B.at = g.time; B.act = A.None; B.turnAt = 0;
  Health.hp[e] = Math.max(Health.hp[e]!, Health.max[e]! * (from - ST.spill));
  Health.invuln[e] = g.time + ST.safe;
  g.level.bossPhase = phase;
  emit(g, Ev.BossPhase, e, phase);
  if (phase === 2) {
    play(e, Clip.snuffout, 1, 0.2, false, true);
    B.until = g.time + MV.sun.length; B.callAt = B.until + MV.call.first;
    if (knows(g)) B.walkAt = B.until + AGAIN.harvey.first;
    say(g, Moment.Phase2, true);
  } else {
    // He wipes the blade, looks at you, and there is no more hurry. The corn goes down by itself.
    play(e, Clip.rise, 1, 0.2, false, true);
    B.until = g.time + MV.rise; B.callAt = Infinity;
    raiseCorn(g, 0);
    say(g, Moment.Phase3, true);
  }
  morePart(g, 2, phase, B.until);
}

/** He whistles, and somebody comes: out of the corn, away from where you stand. */
function call(g: Game) {
  const m = MV.call, p = g.player, away = Math.atan2(B.cx - Transform.x[p]!, B.cz - Transform.z[p]!), first = g.rng.range(-0.3, 0.3), own = ENEMIES[ModelId.Gleaner] !== undefined;
  for (let i = 0; i < m.count; i++) {
    const a = away + first + (i - (m.count - 1) / 2) * 0.8;
    if (!g.nav.nearestFree(B.cx + Math.sin(a) * m.radius, B.cz + Math.cos(a) * m.radius, 0.5, spot)) continue;
    const e = spawnEnemy(g, own ? ModelId.Gleaner : ModelId.TallowedA, spot[0]!, spot[1]!, a + Math.PI, -1, 'lying', m.level);
    if (e < 0) return;
    wake(g, e, i * 0.2);
    mark(g, e);
  }
}
/** The last row gets up and crosses the field. Everything it will come over is shown before it sets out, and so is the opening. */
function walkRow(g: Game, e: number) {
  const m = AGAIN.harvey, p = g.player, ux = -Math.sin(B.row), uz = -Math.cos(B.row), at = (Transform.x[p]! - B.cx) * uz - (Transform.z[p]! - B.cz) * ux, his = (Transform.x[e]! - B.cx) * uz - (Transform.z[e]! - B.cz) * ux, deep = (TOP.cuts * 2) / m.rows;
  let gap = 0;
  // Not where he stands himself: nobody is to be kept out of it by him.
  for (let i = 0; i < 12; i++) { const side = g.rng.chance(0.5) ? 1 : -1, by = g.rng.range(m.near, m.far); gap = at + side * by; if (Math.abs(gap) > m.edge) gap = clamp(at - side * by, -m.edge, m.edge); if (Math.abs(gap - his) > m.clear) break; }
  for (let i = 0; i < m.rows; i++) {
    const w = -TOP.cuts + (i + 0.5) * deep, near = Math.max(0, Math.abs(w) - deep / 2), half = Math.sqrt(TOP.cuts * TOP.cuts - near * near), delay = m.warn + i * m.every;
    for (let side = -1; side <= 1; side += 2) {
      const from = gap + side * m.gap, long = half - side * from;
      if (long > 0.4) strike(g, e, SkillId.HarveyWalk, TelegraphShape.Line, B.cx + uz * from + ux * w, B.cz - ux * from + uz * w, uz * side, -ux * side, long, deep / 2, delay, m.damage, m.push, true);
    }
  }
  const r = g.level.march;
  r.x = B.cx; r.z = B.cz; r.ux = ux; r.uz = uz; r.start = TOP.cuts - deep / 2; r.speed = deep / m.every; r.round = TOP.cuts; r.gap = gap; r.wide = m.gap;
  r.from = g.time + m.warn; r.until = r.from + m.rows * m.every;
  B.turnAt = 0; B.until = g.time + m.warn + (m.rows - 1) * m.every;
}
/** Those he whistled for, side by side behind it. */
function behind(g: Game) {
  const m = MV.call, own = ENEMIES[ModelId.Gleaner] !== undefined;
  for (let i = 0; i < m.count; i++) {
    const a = B.row + (i - (m.count - 1) / 2) * 0.34;
    if (!g.nav.nearestFree(B.cx + Math.sin(a) * m.radius, B.cz + Math.cos(a) * m.radius, 0.5, spot)) continue;
    const e = spawnEnemy(g, own ? ModelId.Gleaner : ModelId.TallowedA, spot[0]!, spot[1]!, B.row + Math.PI, -1, 'lying', m.level);
    if (e < 0) return;
    wake(g, e, AGAIN.harvey.warn - AGAIN.harvey.behind + i * 0.15);
    mark(g, e);
  }
}
/** Remembers one of those he has whistled for. */
function mark(g: Game, e: number) { for (let k = 0; k < helpers.length; k++) if (g.world.deref(helpers[k]!) < 0 || !g.world.has(g.world.deref(helpers[k]!), Brain)) { helpers[k] = g.world.ref(e); B.calls++; break; } }
function helping(g: Game) {
  let n = 0;
  for (let i = 0; i < helpers.length; i++) { const e = g.world.deref(helpers[i]!); if (e >= 0 && g.world.has(e, Brain)) n++; }
  return n;
}

// ---------------------------------------------------------------------------------------------
// When there is nobody left to fight

/** He goes back to his row. When you come again it is the same evening, and the same hour of it. */
function alone(g: Game, e: number, dt: number, d: number) {
  if (B.mode !== M.Alone) {
    B.mode = M.Alone; B.at = g.time;
    cancelStrikes(g, e); moreStop(g);
    upright(e); raiseCorn(g, 0);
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
  upright(e); B.walkAt = Infinity; g.level.march.until = Math.min(g.level.march.until, g.time + 0.25);
  B.mode = M.Naming; B.endAt = g.time + ST.thanks;
  g.level.state = 'naming'; raiseCorn(g, 0);
  Motion.kx[e] = Motion.kz[e] = 0;
  if (g.player >= 0) Health.invuln[g.player] = Infinity;
  // The scythe goes back on his shoulder. He does not put it down before he has been asked to.
  play(e, Clip.speak, 1, 0.4, true, true);
  emit(g, Ev.BossDead, e, 0);
  say(g, Moment.Named, true);
  gather(g);
  finishAsked = false;
}

/** Everybody who was to have had supper when it was done stands round the field. */
function gather(g: Game) {
  const own = ENEMIES[ModelId.Gleaner] !== undefined;
  for (let i = 0; i < company.length; i++) {
    company[i] = 0;
    const a = (i / company.length) * TAU + 0.3, r = 6 + (i % 3) * 1.7;
    if (!g.nav.nearestFree(B.cx + Math.sin(a) * r, B.cz + Math.cos(a) * r, 0.5, spot)) continue;
    const e = spawnEnemy(g, own ? ModelId.Gleaner : i % 3 === 2 ? ModelId.TallowedB : ModelId.TallowedA, spot[0]!, spot[1]!, a + Math.PI, -1, 'idle', 1);
    if (e < 0) return;
    Model.dissolve[e] = 1; company[i] = g.world.ref(e);
  }
}

/** Seconds after he has been told that the row falls and the sun goes, and that he takes his hat off. */
const FALLS = 1.4, HAT = 2.2;
function naming(g: Game, e: number, dt: number) {
  for (let i = 0; i < company.length; i++) { const c = g.world.deref(company[i]!); if (c >= 0 && g.time > B.endAt - ST.thanks + 1.5 + i * 0.4) Model.dissolve[c] = Math.max(0, Model.dissolve[c]! - dt / 1.6); }
  hold(e, dt);
  Model.glow[e] = Model.glow[e]! * Math.max(0, 1 - dt * 2);
  if (B.mode === M.Over) {
    const t1 = g.time - B.at, t0 = t1 - dt;
    Model.flame[e] = Math.max(0, Model.flame[e]! - dt * 0.6);
    // Nobody cuts it.
    if (crossed(t0, t1, FALLS)) { endRow(g); g.level.evening = 2; }
    if (crossed(t0, t1, HAT)) play(e, Clip.sit, 1, 0.25, false, true);
    return;
  }
  if (!B.saidEnd && g.time > B.endAt) { B.saidEnd = true; say(g, Moment.End, true); }
  if (!finishAsked) return;
  finishAsked = false;
  B.mode = M.Over; B.at = g.time;
  // He puts it down, gently, and sits.
  play(e, Clip.kneel, 1, 0.3, false, true);
  g.level.state = 'ended';
}

// ---------------------------------------------------------------------------------------------
// Small things

/** Says something for the occasion. Without `must` only if he has not just spoken. */
function say(g: Game, moment: number, must: boolean) {
  if (!must && g.time < B.speakAt) return;
  B.speakAt = g.time + VOICE.gap; B.idleAt = g.time + VOICE.idle;
  g.events.emit(Ev.Speak, B.e, -1, moment, Transform.x[B.e], 2.8, Transform.z[B.e]);
}
function chatter(g: Game, p: number) {
  if (Health.hp[p]! < Health.max[p]! * VOICE.low && (g.time > B.lowAt || B.lowAt - g.time > 60)) { B.lowAt = g.time + 25; say(g, Moment.PlayerLow, false); }
  // Somebody he whistled for has been finished.
  if (g.tick % 20 === 0) { const n = helping(g); if (n < B.calls) say(g, Moment.LampRelit, false); B.calls = n; }
  if (g.time > B.idleAt) say(g, B.phase === 1 ? Moment.Phase1 : B.phase === 2 ? Moment.LampsOut : Moment.Ask, false);
}

const outside = (x: number, z: number) => (x - B.cx) ** 2 + (z - B.cz) ** 2 > ST.leash * ST.leash;
function walk(e: number, ux: number, uz: number, speed: number, dt: number) {
  const x = Transform.x[e]!, z = Transform.z[e]!;
  if (B.mode !== M.Alone && outside(x, z) && ux * (x - B.cx) + uz * (z - B.cz) > 0) { hold(e, dt); return; }
  const k = Math.min(1, dt * 4);
  Motion.vx[e] = Motion.vx[e]! + (ux * speed - Motion.vx[e]!) * k; Motion.vz[e] = Motion.vz[e]! + (uz * speed - Motion.vz[e]!) * k;
}
function turnTo(e: number, x: number, z: number, dt: number, rate: number) {
  const a = Math.atan2(x - Transform.x[e]!, z - Transform.z[e]!), d = Math.abs(angleDelta(Transform.rot[e]!, a)), top = (B.phase === 3 ? ST.calmTurn : ST.turn) * rate;
  Transform.rot[e] = turn(Transform.rot[e]!, a, Math.min(top, d * 6) * dt);
}
function stand(e: number) {
  const v = Math.sqrt(Motion.vx[e]! ** 2 + Motion.vz[e]! ** 2);
  if (v > 0.25) play(e, Clip.walk, clamp(v / ST.walkClip, 0.5, 2.2), 0.25, true); else play(e, Clip.idle, 1, 0.3, true);
}

/** For tests and the overlay. */
export const harveyMind: Readonly<typeof B> = B;
export const HarveyMode = M, HarveyIn = In;
