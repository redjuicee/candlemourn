import { Ev } from '../../core/events.ts';
import { angleDelta, clamp, TAU, turn } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Fighter, Health, Model, Motion, Status, Transform } from '../components.ts';
import { spawnFighter } from '../damage.ts';
import { AGAIN } from '../data/again.ts';
import { ALLBRIGHT_MOVES as MV, ALLBRIGHT_STATS as ST, DECK, deckAt, squareAlong, squareAside, SQUARES } from '../data/allbright.ts';
import { PEAL } from '../data/windows.ts';
import { ENEMIES, Moment, OSMER_VOICE as VOICE } from '../data/enemies.ts';
import { bossHealth, bossPower } from '../foes.ts';
import type { Game, System } from '../game.ts';
import { Clip, ModelId, Side, SkillId, TelegraphShape } from '../ids.ts';
import { knows, soon } from './again.ts';
import { spawnEnemy, wake } from './index.ts';
import { moreDue, moreForget, morePart, moreRest, moreStart, moreStep, moreStop } from './more.ts';
import { crossed, emit, hold, thump } from './osmer.ts';
import { cancelStrikes, stepStrikes, strike, type EnemyHooks } from './strikes.ts';

/** What she is about. */
const M = { Wait: 0, Enter: 1, Breath: 2, Act: 3, Rest: 4, Turn: 5, Naming: 6, Over: 7, Alone: 8 } as const;
const A = { None: 0, Page: 1, Point: 2, Short: 3, Crank: 4, Steps: 5, Back: 6, Light: 7, Listen: 8, /** Only for somebody she has met before. */ Register: 9, /** One of those in data/more.ts. */ More: 10 } as const;
/** What is ruled on a page. */
const Rule = { Line: 0, Margin: 1, Point: 2 } as const;

/** The order never changes within a part, so it can be learned. */
const ROUND: readonly (readonly number[])[] = [
  [A.Page, A.Point, A.Point],
  [A.Point, A.Short, A.Crank, A.Short, A.Point, A.Crank],
  [A.Steps, A.Listen, A.Light, A.Steps, A.Steps, A.Listen],
];

/** There is one of her, so her mind is one object. */
const B = {
  e: -1, mode: 0, phase: 0, until: 0, act: 0, at: 0, beat: 0, turnAt: 0, open: 0,
  /** Middle of the deck, where the lamp stands, and where she stood at first. */
  cx: 0, cz: 0, homeX: 0, homeZ: 0, homeRot: 0,
  /** Where she is on her way to, whether she has got there, and since when. */
  toX: 0, toZ: 0, there: false, since: 0, dash: 0, stride: 0, aim: 0,
  /** How many pages she has written, and how many rulings this one has. */
  pages: 0, rulings: 0,
  /** The beam: whether it goes round, since when and from which angle, which way, when it stops, and when its next piece comes. When the next of them gets up. */
  beam: false, from: 0, angle: 0, way: 1, end: 0, next: 0, riseAt: 0,
  /** The register: the second square she calls and the first, when she calls next, and how often she has. When she may, never at a first meeting. */
  one: 0, two: 0, callAt: 0, called: 0, registerAt: Infinity, lastCall: -99,
  risen: 0, home: false, /** The lamp is in her hand; and she stands close by the post, where nobody else has room. */ carries: false, slim: false,
  speakAt: 0, idleAt: 0, lowAt: 0, lostSince: 0, endAt: 0, saidEnd: false,
};
/** Seconds after the page is begun at which something is ruled on it, what, and where: metres from the middle. */
const RULES = 24, ruleAt = new Float64Array(RULES), ruleOf = new Uint8Array(RULES), ruleBy = new Float64Array(RULES);
const helpers = new Int32Array(16);
/** Nine, in two rows, who were all home by six. At the end they sit down. */
const company = new Int32Array(9);
const spot = new Float32Array(2);
let finishAsked = false;

/** Miss Allbright, by her lamp. Returns the entity. */
export function spawnAllbright(g: Game, x: number, z: number): number {
  const lamps = g.level.arenaLamps;
  let cx = 0, cz = 0;
  for (let i = 0; i < lamps.length; i++) { cx += lamps[i]!.x; cz += lamps[i]!.z; }
  if (lamps.length) { cx /= lamps.length; cz /= lamps.length; } else { cx = x; cz = z; }
  const e = spawnFighter(g, ModelId.Allbright, Side.Dead, x, z, 0, ST.hp * bossHealth(g), ST.radius, ST.mass);
  if (e < 0) return -1;
  // Over the page and out at the boards: that is where they will come from.
  B.e = e; B.cx = cx; B.cz = cz; B.homeX = x; B.homeZ = z; B.homeRot = 0;
  Model.scale[e] = ST.scale;
  Fighter.level[e] = ST.level; Fighter.power[e] = bossPower(g); Fighter.poise[e] = Fighter.poiseLeft[e] = 1e6;
  g.level.boss = g.world.ref(e);
  helpers.fill(0); company.fill(0);
  settle(g);
  return e;
}

function settle(g: Game) {
  const e = B.e, l = g.level.lamp;
  B.mode = M.Wait; B.phase = 0; B.beat = 0; B.act = A.None; B.speakAt = 0; B.lostSince = 0; B.saidEnd = false; B.pages = 0; B.beam = false; B.risen = 0; B.home = false; B.registerAt = Infinity; B.lastCall = -99; B.carries = B.slim = false; Motion.ghost[e] = 0; Motion.radius[e] = ST.radius;
  Health.hp[e] = Health.max[e]!; Health.armor[e] = ST.armor; Health.invuln[e] = 0;
  Status.burnUntil[e] = Status.slowUntil[e] = Status.stunUntil[e] = 0;
  Model.flame[e] = 0.5; Model.glow[e] = 0; Anim.rate[e] = 1;
  g.level.bossPhase = 0; moreForget();
  l.lit = 1; l.held = false; l.x = B.cx; l.z = B.cz; l.beam = 0; l.angle = 0; l.way = 0; l.windows = 0; l.course.called = 0; l.course.till = 0;
  play(e, Clip.idle, 0.9, 0.4, true);
}

/** Steps after the others who keep a light and shares the strikes with them. */
export function createAllbrightSystem(hooks: EnemyHooks): System {
  return {
    name: 'allbright',
    init(g) {
      finishAsked = false;
      const other = g.commands.finishCandle;
      g.commands.finishCandle = () => { other(); finishAsked = true; };
      if (g.world.deref(g.level.boss) < 0) B.e = -1;
    },
    step(g, dt) {
      const e = g.world.deref(g.level.boss);
      if (e < 0 || e !== B.e || Model.id[e] !== ModelId.Allbright) { finishAsked = false; return; }
      stepStrikes(g, hooks.addZone);
      think(g, e, dt);
      shine(g, e, dt);
    },
  };
}

function think(g: Game, e: number, dt: number) {
  const p = g.player, now = g.time;
  if (B.home) goingHome(g, dt);
  // Away from the post again she takes up her room by and by, so that it does not push her off.
  Motion.ghost[e] = B.slim ? 1 : 0; Motion.radius[e] = B.slim ? 0.05 : Math.min(ST.radius, Motion.radius[e]! + dt);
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
  Model.flame[e] = Math.min(1, Model.flame[e]! + dt * 0.8);
  const winding = B.mode === M.Act && now < B.turnAt ? 1 : 0;
  Model.glow[e] = Model.glow[e]! + (winding - Model.glow[e]!) * Math.min(1, dt * 3);
  Health.armor[e] = B.mode === M.Rest ? B.open : B.mode === M.Act && B.act === A.Crank && B.there ? ST.openArmor : B.phase === 3 ? ST.lookArmor : ST.armor;
  if (B.beam) goRound(g, e);

  switch (B.mode) {
    case M.Enter:
      hold(e, dt); turnTo(e, px, pz, dt, 1);
      if (now >= B.until) { emit(g, Ev.BossPhase, e, 1); breathe(g); }
      return;
    case M.Breath: breath(g, e, dt, dx, dz, d); return;
    case M.Act: act(g, e, dt); return;
    case M.Turn: turning(g, e, dt); return;
    default: // Rest: open.
      hold(e, dt);
      if (now >= B.until) breathe(g);
  }
}

function begin(g: Game, e: number) {
  B.mode = M.Enter; B.until = g.time + ST.enter; B.phase = 1; g.level.bossPhase = 1;
  B.idleAt = g.time + VOICE.idle;
  morePart(g, 3, 1, B.until);
  emit(g, Ev.BossSpawn, e, 0);
  say(g, Moment.Enter, true);
  play(e, Clip.speak, 1, 0.4, true);
}

function breathe(g: Game) {
  B.mode = M.Breath; B.at = g.time; B.act = A.None; B.slim = false; Anim.rate[B.e] = 1;
  B.until = g.time + MV.breath[Math.max(0, B.phase - 1)]!;
}
/** Looking down the page, or out over the water: that is when to hit her. */
function rest(g: Game, seconds: number, armor: number) { B.mode = M.Rest; B.until = g.time + seconds; B.open = Health.armor[B.e] = armor; }

/** Between moves: comes after you, and when it is time takes the next move of the round. */
function breath(g: Game, e: number, dt: number, dx: number, dz: number, d: number) {
  const now = g.time, speed = B.phase === 3 ? ST.haste : ST.walk, x = Transform.x[e]!, z = Transform.z[e]!;
  if (outside(x, z)) {
    // From the rail she comes in first: nobody is to be pinned against it.
    turnTo(e, B.cx, B.cz, dt, 1); go(e, B.cx, B.cz, speed, dt); stand(e);
    return;
  }
  turnTo(e, x + dx, z + dz, dt, 1);
  const near = Math.max(MV.near, room(g.player));
  if (d > near) go(e, x + dx, z + dz, Math.min(speed, (d - near) * 2 + 0.2), dt); else hold(e, dt);
  stand(e);
  if (now < B.until) return;
  if (more(g, e, B.lastCall)) return;
  if (now > B.registerAt && lay(g, e)) { start(g, e, A.Register); return; }
  const round = ROUND[B.phase - 1]!, next = round[B.beat % round.length]!, waited = now - B.at;
  if (next === A.Steps && (d > 8 || Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(dx, dz))) > 0.6) && waited < MV.patience) return;
  B.beat++;
  // Whoever keeps far off is looked for with the light.
  start(g, e, next === A.Steps && d > 9 ? A.Light : next);
}

/** Not one of the round, but one of the two she has to come often for. False when it is not time. */
function more(g: Game, e: number, other: number): boolean {
  const k = moreDue(g, 3, other);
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
    case A.Page: write(g, e); return;
    case A.Point: {
      const n = MV.point.count[B.phase - 1]!;
      B.turnAt = now + MV.point.windup + (n - 1) * MV.point.every; B.until = B.turnAt + MV.point.recover;
      point(g, e);
      return;
    }
    case A.Short: {
      const m = MV.short;
      B.turnAt = now + m.warn + (m.count - 1) * m.every; B.until = B.turnAt + m.recover;
      play(e, Clip.reach, 0.9 / m.warn, 0.15, false, true);
      short(g, e, m);
      return;
    }
    case A.Crank: toLamp(e); B.until = now + MV.crank.patience + MV.crank.length; return;
    case A.Steps: {
      const m = MV.steps;
      B.turnAt = now + m.lead + 2 * m.every; B.until = B.turnAt + m.recover;
      swing(g, e, 0);
      return;
    }
    case A.Light: {
      const m = MV.light;
      B.turnAt = now + m.warn + (m.count - 1) * m.every; B.until = B.turnAt + m.recover;
      play(e, Clip.stuck, 1, 0.2, true); look(g, e);
      if (g.rng.chance(0.6)) say(g, Moment.Ask, false);
      return;
    }
    case A.Listen: toRail(g, e); B.until = now + MV.listen.patience; return;
    default: // Register
      B.registerAt = now + soon(g, AGAIN.allbright.again); B.lastCall = now; B.called = 0;
      // The light has to have come to rest first.
      B.callAt = now + 0.8;
      if (B.beam) { B.end = B.next - MV.beam.beat; B.callAt = Math.max(B.callAt, B.end + 0.05); }
      B.until = Infinity; B.turnAt = Infinity;
      play(e, Clip.summon, 1, 0.2, false, true);
      say(g, Moment.Summon, true);
  }
}

function act(g: Game, e: number, dt: number) {
  if (B.act === A.More) { if (moreStep(g, e, dt)) { play(e, B.carries ? Clip.stuck : Clip.snuffout, 1, 0.25, true); rest(g, moreRest(), ST.openArmor); } return; }
  const now = g.time, t0 = now - dt - B.at, t1 = now - B.at, p = g.player;
  switch (B.act) {
    case A.Page:
      hold(e, dt); turnTo(e, Transform.x[p]!, Transform.z[p]!, dt, 0.5);
      for (let i = 0; i < B.rulings; i++) if (crossed(t0, t1, ruleAt[i]!)) rule(g, e, i);
      if (now < B.until) return;
      // The foot of the page: is there a tenth?
      play(e, Clip.snuffout, 1, 0.25, true); rest(g, MV.page.look, ST.openArmor);
      return;
    case A.Point: {
      const m = MV.point, n = m.count[B.phase - 1]!;
      hold(e, dt); turnTo(e, Transform.x[p]!, Transform.z[p]!, dt, 1);
      for (let i = 1; i < n; i++) if (crossed(t0, t1, i * m.every)) point(g, e);
      break;
    }
    case A.Short: {
      const m = MV.short;
      hold(e, dt);
      if (crossed(t0, t1, m.warn)) Anim.rate[e] = 1;
      break;
    }
    case A.Crank: crank(g, e, dt); return;
    case A.Steps: {
      const m = MV.steps, rate = (m.contact[1]! - m.contact[0]!) / m.every;
      if (crossed(t0, t1, m.lead - m.contact[0]! / rate)) play(e, Clip.frenzy, rate, 0.15, false, true);
      for (let i = 1; i < 3; i++) if (crossed(t0, t1, i * m.every)) swing(g, e, i);
      for (let i = 0; i < 3; i++) if (crossed(t0, t1, m.lead + i * m.every)) { thump(g, e, i === 2 ? 0.35 : 0.15); if (i < 2) onTo(now, i + 1); else Anim.rate[e] = 1; }
      stride(e, now, dt);
      if (now >= B.until && close(e, p) && room(p) < 2) { back(g, e); return; }
      break;
    }
    case A.Back:
      stride(e, now, dt);
      if (crossed(t0, t1, MV.back.windup)) { Anim.rate[e] = 1; thump(g, e, 0.15); }
      break;
    case A.Light: {
      const m = MV.light;
      hold(e, dt); turnTo(e, Transform.x[p]!, Transform.z[p]!, dt, 1.2);
      for (let i = 1; i < m.count; i++) if (crossed(t0, t1, i * m.every)) look(g, e);
      break;
    }
    case A.Listen: {
      const ox = B.toX - Transform.x[e]!, oz = B.toZ - Transform.z[e]!;
      if (ox * ox + oz * oz > 0.2 && now < B.until) { turnTo(e, B.toX, B.toZ, dt, 1.5); go(e, B.toX, B.toZ, ST.haste, dt); stand(e); return; }
      Transform.rot[e] = Math.atan2(Transform.x[e]! - B.cx, Transform.z[e]! - B.cz);
      play(e, Clip.stuck, 1, 0.3, true, true); rest(g, MV.listen.seconds, ST.listenArmor);
      if (g.rng.chance(0.5)) say(g, Moment.Ask, false);
      return;
    }
    case A.Register: register(g, e, dt); return;
  }
  if (now >= B.until) breathe(g);
}

// ---------------------------------------------------------------------------------------------
// The lesson

/** Everything that is going to be on this page, and when. */
function write(g: Game, e: number) {
  const m = MV.page, kind = Math.min(B.pages, 2 + (B.pages % 2)), by = g.rng.range(-m.shift, m.shift);
  let n = 0, t = 0, last = 0;
  B.pages++;
  for (let i = 0; i < m.count; i++, t += m.every) { ruleAt[n] = t + 0.01; ruleOf[n] = Rule.Line; ruleBy[n++] = (i - (m.count - 1) / 2) * m.space + by; last = t + m.warn; }
  // Now and then she looks up, and points at somebody.
  if (kind === 1 || kind === 3) for (let k = 0; k < 2; k++) { ruleAt[n] = m.every * (1.5 + k * 3); ruleOf[n++] = Rule.Point; }
  if (kind >= 2) for (let i = m.count - 2; i >= 0; i--, t += m.second) { ruleAt[n] = t; ruleOf[n] = Rule.Line; ruleBy[n++] = (i - (m.count - 2) / 2) * m.space + by; last = t + m.warn; }
  if (kind >= 1) for (let k = 0; k < (kind === 3 ? 2 : 1); k++, t += 0.8) { ruleAt[n] = t + 0.2; ruleOf[n++] = Rule.Margin; last = t + 0.2 + m.marginWarn; }
  B.rulings = n; B.turnAt = g.time + last; B.until = B.turnAt + 0.25;
  play(e, Clip.reach, 1, 0.2, true, true);
}
function rule(g: Game, e: number, i: number) {
  const m = MV.page, p = g.player;
  if (ruleOf[i] === Rule.Point) { drop(g, e, SkillId.AllbrightPoint, MV.point.radius, MV.point.windup, MV.point.damage, MV.point.push); if (g.rng.chance(VOICE.sweep)) say(g, Moment.Sweep, false); return; }
  if (ruleOf[i] === Rule.Margin) {
    const by = clamp(Transform.x[p]! - B.cx, -10, 10), long = deckAt(by);
    strike(g, e, SkillId.AllbrightPage, TelegraphShape.Line, B.cx + by, B.cz - long, 0, 1, long * 2, m.marginHalf, m.marginWarn, m.margin, m.push, true);
    return;
  }
  // From the left to the right, as one writes.
  const by = ruleBy[i]!, long = deckAt(by);
  strike(g, e, SkillId.AllbrightLines, TelegraphShape.Line, B.cx - long, B.cz + by, 1, 0, long * 2, m.half, m.warn, m.damage, m.push, true);
}
/** On the spot where you stand. */
function drop(g: Game, e: number, skill: number, radius: number, delay: number, amount: number, push: number) {
  const p = g.player;
  strike(g, e, skill, TelegraphShape.Circle, Transform.x[p]!, Transform.z[p]!, 0, 1, radius, 0, delay, amount, push, true);
}
function point(g: Game, e: number) {
  // By the post, with the light going round, there are fewer ways out: a little longer.
  const m = MV.point, windup = m.windup + (B.phase === 2 && room(g.player) > 2 ? m.crowded : 0);
  play(e, Clip.attack, m.contact / windup, 0.12, false, true);
  drop(g, e, SkillId.AllbrightPoint, m.radius, windup, m.damage, m.push);
  if (g.rng.chance(VOICE.sweep)) say(g, Moment.Sweep, false);
}
/** The middle one of the three lies beside you, so that you stand between two of them. */
function short(g: Game, e: number, m: typeof MV.short) {
  const p = g.player, side = g.rng.chance(0.5) ? 1 : -1, along = g.rng.chance(0.5), px = Transform.x[p]!, pz = Transform.z[p]!;
  for (let i = 0; i < m.count; i++) {
    const by = (i - 1 + 0.35 * side) * m.space * side;
    if (along) strike(g, e, SkillId.AllbrightLines, TelegraphShape.Line, px - m.length / 2, pz + by, 1, 0, m.length, m.half, m.warn + i * m.every, m.damage, m.push, true);
    else strike(g, e, SkillId.AllbrightLines, TelegraphShape.Line, px + by, pz - m.length / 2, 0, 1, m.length, m.half, m.warn + i * m.every, m.damage, m.push, true);
  }
}

// ---------------------------------------------------------------------------------------------
// The lamp

const angleAt = (t: number) => B.angle + B.way * MV.beam.speed * Math.max(0, Math.min(t, B.end) - B.from);
/** Sets it going from where it stands. Everything it will come over is shown first. */
function turnOn(g: Game, way: number) {
  B.angle = angleAt(g.time); B.beam = true; B.way = way; B.from = B.next = g.time + MV.beam.warn; B.end = Infinity;
}
/** The beam, by its own clock, and those who get up behind it. */
function goRound(g: Game, e: number) {
  const m = MV.beam, now = g.time;
  while (B.next <= now + m.warn + 1e-6 && B.next <= B.end) {
    const a = angleAt(B.next);
    strike(g, e, SkillId.AllbrightBeam, TelegraphShape.Cone, B.cx, B.cz, Math.sin(a), Math.cos(a), m.reach, m.half, Math.max(0.05, B.next - now), m.damage, m.push, true);
    B.next += m.beat;
  }
  if (now < B.riseAt || now < B.from || now > B.end) return;
  B.riseAt = now + m.rise;
  if (helping(g) >= m.most) return;
  const a = angleAt(now) - B.way * m.behind;
  if (!g.nav.nearestFree(B.cx + Math.sin(a) * DECK.edge, B.cz + Math.cos(a) * DECK.edge, 0.4, spot)) return;
  const s = spawnEnemy(g, ENEMIES[ModelId.Slate] !== undefined ? ModelId.Slate : ModelId.TallowedA, spot[0]!, spot[1]!, a + Math.PI, -1, 'lying', m.level);
  if (s < 0) return;
  wake(g, s, 0.1); mark(g, s);
}
/** Stops where the last piece that has been shown comes down. */
function stopLight() { if (B.beam && B.end === Infinity) B.end = B.next - MV.beam.beat; }

/** To the post, on the side where she is. */
function toLamp(e: number) {
  const x = Transform.x[e]! - B.cx, z = Transform.z[e]! - B.cz, d = Math.sqrt(x * x + z * z), k = d > 0.2 ? DECK.crank / d : 0;
  B.toX = B.cx + (k ? x * k : 0); B.toZ = B.cz + (k ? z * k : DECK.crank); B.there = false; B.since = -9;
}
/** Goes to the lamp, or as near as she can get in `patience` seconds; true on the step she puts her hand to it. */
function reached(g: Game, e: number, dt: number, patience: number): boolean {
  const ox = B.toX - Transform.x[e]!, oz = B.toZ - Transform.z[e]!;
  if (ox * ox + oz * oz < 1.2) B.slim = true;
  if (ox * ox + oz * oz > 0.03 && g.time < B.at + patience) { turnTo(e, B.toX, B.toZ, dt, 1.4); go(e, B.toX, B.toZ, ST.haste, dt); stand(e); return false; }
  B.there = true; B.since = g.time;
  return true;
}
function crank(g: Game, e: number, dt: number) {
  const m = MV.crank, now = g.time;
  if (!B.there) {
    if (!reached(g, e, dt, m.patience)) return;
    B.until = now + m.length; stopLight();
    play(e, Clip.circle, 1, 0.2, true, true); say(g, Moment.LampsOut, true);
  }
  hold(e, dt); turnTo(e, B.cx, B.cz, dt, 1);
  if (crossed(now - dt - B.since, now - B.since, m.at)) turnOn(g, -B.way);
  if (now >= B.until) breathe(g);
}

/** What everybody else is told of the lamp. */
function shine(g: Game, e: number, dt: number) {
  const l = g.level.lamp, now = g.time, going = B.beam && now >= B.from && now <= B.end, near = B.beam && now < B.from ? 0.45 : 0.3;
  l.way = going ? B.way : 0;
  if (B.beam) l.angle = angleAt(now);
  const to = !B.beam || l.held || l.lit < 1 ? 0 : going ? 1 : near;
  l.beam += clamp(to - l.beam, -dt * 1.6, dt * 1.6);
  if (l.held) { const r = Transform.rot[e]!; l.angle = r; l.x = Transform.x[e]! + Math.sin(r) * 0.7; l.z = Transform.z[e]! + Math.cos(r) * 0.7; } else { l.x = B.cx; l.z = B.cz; }
}

/** Remembers one of those who got up. */
function mark(g: Game, e: number) { for (let k = 0; k < helpers.length; k++) if (g.world.deref(helpers[k]!) < 0 || !g.world.has(g.world.deref(helpers[k]!), Brain)) { helpers[k] = g.world.ref(e); B.risen++; break; } }
function helping(g: Game) {
  let n = 0;
  for (let i = 0; i < helpers.length; i++) { const e = g.world.deref(helpers[i]!); if (e >= 0 && g.world.has(e, Brain)) n++; }
  return n;
}
/** She goes to look herself: the others are to go home. They sit down where they are, and are not there any more. */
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
  B.risen = 0;
  if (left === 0) B.home = false;
}

// ---------------------------------------------------------------------------------------------
// Looking for herself

/** Where each of the three swings is made from, and which way: known when it is shown, and she goes there for it. */
const fromX = new Float64Array(3), fromZ = new Float64Array(3), toward = new Float64Array(3);
function swing(g: Game, e: number, i: number) {
  const m = MV.steps, p = g.player, x = i ? fromX[i - 1]! : Transform.x[e]!, z = i ? fromZ[i - 1]! : Transform.z[e]!, dx = Transform.x[p]! - x, dz = Transform.z[p]! - z, d = Math.sqrt(dx * dx + dz * dz);
  const was = i ? toward[i - 1]! : Transform.rot[e]!, rot = d > 0.1 ? turn(was, Math.atan2(dx, dz), m.turn[i]!) : was, ux = Math.sin(rot), uz = Math.cos(rot);
  let s = clamp(d - room(p), 0, m.step);
  while (s > 0.1 && !floor(g, x + ux * s, z + uz * s)) s -= 0.3;
  s = Math.max(0, s);
  toward[i] = rot; fromX[i] = x + ux * s; fromZ[i] = z + uz * s;
  strike(g, e, SkillId.AllbrightSwing, TelegraphShape.Cone, fromX[i]!, fromZ[i]!, ux, uz, m.reach[i]!, m.half[i]!, m.lead, m.damage[i]!, m.push, true);
  if (i === 0) onTo(g.time, 0);
}
/** Sets out for the place of swing `i`. */
function onTo(now: number, i: number) { B.aim = toward[i]!; B.toX = fromX[i]!; B.toZ = fromZ[i]!; B.dash = now; B.stride = i ? MV.steps.every * 0.85 : MV.steps.lead * 0.9; }
/** How near she comes. Nobody is to be caught between her and the post: there she stays further off. */
const room = (p: number) => ((Transform.x[p]! - B.cx) ** 2 + (Transform.z[p]! - B.cz) ** 2 < 2.2 * 2.2 ? 3 : 1.8);
const floor = (g: Game, x: number, z: number) => g.nav.free(x, z, ST.radius) && !outside(x, z) && (x - B.cx) ** 2 + (z - B.cz) ** 2 > 1.4 * 1.4;
function stride(e: number, now: number, dt: number) {
  const t = now - B.dash;
  Transform.rot[e] = turn(Transform.rot[e]!, B.aim, 6 * dt);
  if (t < B.stride) { const left = Math.max(dt, B.stride - t); Motion.vx[e] = (B.toX - Transform.x[e]!) / left; Motion.vz[e] = (B.toZ - Transform.z[e]!) / left; } else hold(e, dt);
}
/** The swing, from where the next `far` metres of steps will have brought her. It is not turned any more once it is shown. */
function cone(g: Game, e: number, reach: number, half: number, delay: number, amount: number, push: number, far: number) {
  const p = g.player, x = Transform.x[e]!, z = Transform.z[e]!, dx = Transform.x[p]! - x, dz = Transform.z[p]! - z, d = Math.sqrt(dx * dx + dz * dz), ux = Math.sin(B.aim), uz = Math.cos(B.aim);
  let s = clamp(d - room(p), 0, far);
  while (s > 0.1 && !floor(g, x + ux * s, z + uz * s)) s -= 0.3;
  s = Math.max(0, s);
  B.toX = x + ux * s; B.toZ = z + uz * s; B.dash = g.time; B.stride = Math.max(0.1, delay - 0.12);
  strike(g, e, SkillId.AllbrightSwing, TelegraphShape.Cone, B.toX, B.toZ, ux, uz, reach, half, delay, amount, push, true);
}
function close(e: number, p: number) { return (Transform.x[p]! - Transform.x[e]!) ** 2 + (Transform.z[p]! - Transform.z[e]!) ** 2 < MV.back.near ** 2; }
/** The lamp comes back, for whoever stayed. */
function back(g: Game, e: number) {
  const m = MV.back, now = g.time;
  start(g, e, A.Back);
  B.aim = turn(Transform.rot[e]!, Math.atan2(Transform.x[g.player]! - Transform.x[e]!, Transform.z[g.player]! - Transform.z[e]!), 0.9);
  play(e, Clip.attack2, m.contact / m.windup, 0.12, false, true);
  cone(g, e, m.reach, m.half, m.windup, m.damage, m.push, 0.4);
  B.turnAt = now + m.windup; B.until = B.turnAt + m.recover;
}
function look(g: Game, e: number) { const m = MV.light; drop(g, e, SkillId.AllbrightCall, m.radius, m.warn, m.damage, m.push); }

/** The nearest place at the rail that is not a corner, where the fires stand. */
function toRail(g: Game, e: number) {
  const a = Math.atan2(Transform.x[e]! - B.cx, Transform.z[e]! - B.cz);
  let best = 1e9; B.toX = Transform.x[e]!; B.toZ = Transform.z[e]!;
  for (let i = 0; i < 24; i++) {
    const b = (i / 24) * TAU, x = B.cx + Math.sin(b) * DECK.rail, z = B.cz + Math.cos(b) * DECK.rail, s = Math.abs(angleDelta(a, b)) + (Math.abs(Math.sin(b * 2)) > 0.72 ? 5 : 0) + (g.nav.free(x, z, ST.radius) ? 0 : 20);
    if (s < best) { best = s; B.toX = x; B.toZ = z; }
  }
}

// ---------------------------------------------------------------------------------------------
// The register, for somebody she has met before

/** Where square `n` of the course is. Into `spot`. */
function square(g: Game, n: number) {
  const c = g.level.lamp.course, a = squareAlong(n), b = squareAside(n);
  spot[0] = c.x + c.ux * a + c.uz * b; spot[1] = c.z + c.uz * a - c.ux * b;
}
/** Lays the squares on your side of the lamp and chooses which she will call. False when there is no fair way to do it from here. */
function lay(g: Game, e: number): boolean {
  const m = AGAIN.allbright, c = g.level.lamp.course, p = g.player, px = Transform.x[p]!, pz = Transform.z[p]!, ex = Transform.x[e]!, ez = Transform.z[e]!;
  let best = 0, way = 0;
  for (let k = 0; k < 4; k++) {
    along(g, k);
    square(g, 10); const tx = spot[0]!, tz = spot[1]!;
    if (!clear(g, tx, tz, ex, ez)) continue;
    for (let j = 1; j < 10; j++) {
      square(g, j); const jx = spot[0]!, jz = spot[1]!, t = (jx - tx) ** 2 + (jz - tz) ** 2;
      if (t < m.near ** 2 || t > m.far ** 2 || !clear(g, jx, jz, ex, ez)) continue;
      for (let i = 1; i < 10; i++) {
        square(g, i); const ix = spot[0]!, iz = spot[1]!, u = (ix - jx) ** 2 + (iz - jz) ** 2, v = (ix - px) ** 2 + (iz - pz) ** 2;
        if (u < m.near ** 2 || u > m.far ** 2 || v > m.reach ** 2 || !clear(g, ix, iz, ex, ez)) continue;
        const s = 1 + g.rng.next(); if (s > best) { best = s; way = k; B.one = i; B.two = j; }
      }
    }
  }
  if (best === 0) return false;
  along(g, way); c.called = 0; c.calls = 0;
  return true;
}
/** One of the four ways the course may lie. */
function along(g: Game, k: number) {
  const m = AGAIN.allbright, c = g.level.lamp.course, p = g.player, s = k % 2 ? -1 : 1, x = Transform.x[p]! - B.cx, z = Transform.z[p]! - B.cz;
  c.ux = k < 2 ? s : 0; c.uz = k < 2 ? 0 : s;
  c.x = B.cx + (k < 2 ? 0 : x < 0 ? -m.aside : m.aside); c.z = B.cz + (k < 2 ? (z < 0 ? -m.aside : m.aside) : 0);
}
const clear = (g: Game, x: number, z: number, ex: number, ez: number) => g.nav.free(x, z, 0.8) && (x - ex) ** 2 + (z - ez) ** 2 > AGAIN.allbright.clear ** 2;
function register(g: Game, e: number, dt: number) {
  const m = AGAIN.allbright, now = g.time, c = g.level.lamp.course;
  hold(e, dt); turnTo(e, Transform.x[g.player]!, Transform.z[g.player]!, dt, 0.6);
  if (now < B.callAt) return;
  if (B.called === m.calls) {
    // Everybody has answered. She looks down the page once more, and then the lamp goes on, the other way.
    if (B.phase === 2) turnOn(g, -B.way);
    play(e, Clip.snuffout, 1, 0.25, true); rest(g, m.look, ST.openArmor);
    return;
  }
  const n = B.called === 0 ? B.one : B.called === 1 ? B.two : 10, half = SQUARES.size / 2, H = DECK.half;
  square(g, n);
  const x = spot[0]!, z = spot[1]!, far = Math.sqrt((Transform.x[g.player]! - x) ** 2 + (Transform.z[g.player]! - z) ** 2);
  // Whoever has strayed is waited for: there is always time to walk it.
  const wait = Math.max(B.called === 0 ? m.warn : m.next, far / m.pace + 0.6);
  c.called = n; c.calls = ++B.called; c.from = now; c.till = now + wait + 0.3;
  // Everything but the square: a strip on either side of it, and what is left before and behind it.
  const left = x - half - (B.cx - H), right = B.cx + H - (x + half), fore = z - half - (B.cz - H), aft = B.cz + H - (z + half);
  strike(g, e, SkillId.AllbrightAgain, TelegraphShape.Line, B.cx - H, B.cz, 1, 0, left, H, wait, m.damage, m.push, true);
  strike(g, e, SkillId.AllbrightAgain, TelegraphShape.Line, x + half, B.cz, 1, 0, right, H, wait, m.damage, m.push, true);
  strike(g, e, SkillId.AllbrightAgain, TelegraphShape.Line, x, B.cz - H, 0, 1, fore, half, wait, m.damage, m.push, true);
  strike(g, e, SkillId.AllbrightAgain, TelegraphShape.Line, x, z + half, 0, 1, aft, half, wait, m.damage, m.push, true);
  B.callAt = now + wait;
  if (B.called > 1) play(e, Clip.attack, 0.8, 0.12, false, true);
}

// ---------------------------------------------------------------------------------------------
// Parts

function nextPhase(g: Game, e: number, phase: number, from: number) {
  cancelStrikes(g, e); moreStop(g);
  if (B.beam) B.end = Math.min(B.end, g.time);
  B.slim = false; B.phase = phase; B.beat = 0; B.mode = M.Turn; B.at = g.time; B.act = A.None; B.turnAt = 0; B.registerAt = Infinity; Anim.rate[e] = 1; g.level.lamp.course.till = 0;
  Health.hp[e] = Math.max(Health.hp[e]!, Health.max[e]! * (from - ST.spill));
  Health.invuln[e] = g.time + ST.safe;
  g.level.bossPhase = phase;
  emit(g, Ev.BossPhase, e, phase);
  toLamp(e);
  if (phase === 2) {
    // She claps for the others, and goes to turn the lamp.
    play(e, Clip.summon, 1, 0.2, false, true); B.at = g.time + 0.8;
    say(g, Moment.Phase2, true);
  } else { B.beam = false; B.home = true; say(g, Moment.Phase3, true); }
  B.until = Infinity;
}
/** To the lamp: the first time to turn it, the second to lift it off its post. */
function turning(g: Game, e: number, dt: number) {
  const m = MV.lamp, now = g.time;
  if (now < B.at) { hold(e, dt); return; }
  if (!B.there) {
    if (!reached(g, e, dt, m.patience)) return;
    B.until = now + m.length;
    if (B.phase === 2) play(e, Clip.circle, 1, 0.2, true, true); else play(e, Clip.rise, 1, 0.2, false, true);
  }
  hold(e, dt); turnTo(e, B.cx, B.cz, dt, 1);
  if (crossed(now - dt - B.since, now - B.since, m.at)) {
    if (B.phase === 2) { B.angle = Math.atan2(Transform.x[g.player]! - B.cx, Transform.z[g.player]! - B.cz) + Math.PI; B.from = B.end = now; turnOn(g, g.rng.chance(0.5) ? 1 : -1); B.riseAt = B.from + MV.beam.first; }
    else g.level.lamp.held = B.carries = true;
  }
  if (now < B.until) return;
  if (knows(g)) B.registerAt = Math.max(now + AGAIN.allbright.first, B.lastCall + soon(g, AGAIN.allbright.again));
  morePart(g, 3, B.phase, now);
  breathe(g);
}

// ---------------------------------------------------------------------------------------------
// When there is nobody left to teach

/** She goes back to her page. When you come again it is the same afternoon. */
function alone(g: Game, e: number, dt: number, d: number) {
  if (B.mode !== M.Alone) {
    B.mode = M.Alone; B.at = g.time; B.beam = false; B.carries = B.slim = false; g.level.lamp.held = false; g.level.lamp.course.till = 0;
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
  B.mode = M.Naming; B.at = g.time; B.endAt = g.time + ST.thanks; B.registerAt = Infinity; B.beam = false; Anim.rate[e] = 1; g.level.lamp.course.till = 0;
  g.level.state = 'naming';
  Motion.kx[e] = Motion.kz[e] = 0;
  if (g.player >= 0) Health.invuln[g.player] = Infinity;
  // She goes to the post with it, to the side from which she has the water on her right. She does not hang it up before she has been told.
  B.toX = B.cx + DECK.crank; B.toZ = B.cz; B.there = false;
  play(e, Clip.stuck, 1, 0.4, true, true);
  emit(g, Ev.BossDead, e, 0);
  say(g, Moment.Named, true);
  gather(g);
  finishAsked = false;
}

/** All nine, in two rows, as they stood on the landing. */
function gather(g: Game) {
  const own = ENEMIES[ModelId.Slate] !== undefined;
  for (let i = 0; i < company.length; i++) {
    company[i] = 0;
    const front = i < 5, z = front ? (i - 2) * 1.7 : (i - 6.5) * 1.7, x = front ? -4.6 : -6.3;
    if (!g.nav.nearestFree(B.cx + x, B.cz + z, 0.4, spot)) continue;
    const e = spawnEnemy(g, own ? ModelId.Slate : ModelId.TallowedA, spot[0]!, spot[1]!, Math.PI / 2, -1, 'idle', 1);
    if (e < 0) return;
    Model.dissolve[e] = 1; company[i] = g.world.ref(e);
  }
}

/** Seconds after the lamp has been turned down at which it hangs again, at which she has shut the register, and how long its light takes to go. The windows come on by data/windows.ts. */
const HUNG = 0.67, SITS = 3, FADES = 1.6;
function naming(g: Game, e: number, dt: number) {
  const l = g.level.lamp, now = g.time;
  for (let i = 0; i < company.length; i++) { const c = g.world.deref(company[i]!); if (c >= 0 && now > B.endAt - ST.thanks + 1.5 + i * 0.4) Model.dissolve[c] = Math.max(0, Model.dissolve[c]! - dt / 1.6); }
  Model.glow[e] = Model.glow[e]! * Math.max(0, 1 - dt * 2);
  if (B.mode === M.Over) {
    hold(e, dt);
    const t1 = now - B.at, t0 = t1 - dt;
    Model.flame[e] = Math.max(0, Model.flame[e]! - dt * 0.5);
    if (t1 > HUNG) { l.held = B.carries = false; l.lit = Math.max(0, l.lit - dt / FADES); }
    for (let i = 0; i < 9; i++) if (crossed(t0, t1, PEAL.from + i * PEAL.every)) l.windows = i + 1;
    if (crossed(t0, t1, PEAL.from + 8 * PEAL.every + PEAL.last)) l.windows = 10;
    if (crossed(t0, t1, SITS)) play(e, Clip.sit, 1, 0.25, false, true);
    return;
  }
  // Round the post, until she has all nine before her.
  if (!B.there) reached(g, e, dt, 7);
  else { hold(e, dt); Transform.rot[e] = turn(Transform.rot[e]!, -Math.PI / 2, 2.5 * dt); stand(e); }
  if (!B.saidEnd && now > B.endAt) { B.saidEnd = true; say(g, Moment.End, true); }
  if (!finishAsked) return;
  finishAsked = false;
  B.mode = M.Over; B.at = now;
  // She hangs it on its hook, sits down, rules a line under the register, and closes it.
  play(e, Clip.kneel, 1, 0.3, false, true);
  g.level.state = 'ended';
}

// ---------------------------------------------------------------------------------------------
// Small things

/** Says something for the occasion. Without `must` only if she has not just spoken. */
function say(g: Game, moment: number, must: boolean) {
  if (!must && g.time < B.speakAt) return;
  B.speakAt = g.time + VOICE.gap; B.idleAt = g.time + VOICE.idle;
  g.events.emit(Ev.Speak, B.e, -1, moment, Transform.x[B.e], 2.5, Transform.z[B.e]);
}
function chatter(g: Game, p: number) {
  if (Health.hp[p]! < Health.max[p]! * VOICE.low && (g.time > B.lowAt || B.lowAt - g.time > 60)) { B.lowAt = g.time + 25; say(g, Moment.PlayerLow, false); }
  // One of those who got up has been finished.
  if (g.tick % 20 === 0 && !B.home) { const n = helping(g); if (n < B.risen) say(g, Moment.LampRelit, false); B.risen = n; }
  if (g.time > B.idleAt) say(g, B.phase === 3 ? Moment.Ask : Moment.Phase1, false);
}

const outside = (x: number, z: number) => (x - B.cx) ** 2 + (z - B.cz) ** 2 > ST.leash * ST.leash;
/** Walks towards (x, z), round the post and not through it. */
function go(e: number, x: number, z: number, speed: number, dt: number) {
  const ex = Transform.x[e]!, ez = Transform.z[e]!, ox = ex - B.cx, oz = ez - B.cz, o = Math.sqrt(ox * ox + oz * oz);
  let ux = x - ex, uz = z - ez; const d = Math.sqrt(ux * ux + uz * uz);
  if (d > 0.01) { ux /= d; uz /= d; } else ux = uz = 0;
  // Right up to it only on the side where she is wanted.
  const tx = x - B.cx, tz = z - B.cz, up = tx * tx + tz * tz < 1 && tx * ox + tz * oz > 0.7 * o * Math.sqrt(tx * tx + tz * tz);
  if (o > 0.01 && o < DECK.post && !up && ux * ox + uz * oz < 0) {
    const nx = ox / o, nz = oz / o, side = ux * nz - uz * nx < 0 ? -1 : 1;
    ux = nz * side + nx * (DECK.post - o) * 2; uz = -nx * side + nz * (DECK.post - o) * 2;
  }
  const k = Math.min(1, dt * 5);
  Motion.vx[e] = Motion.vx[e]! + (ux * speed - Motion.vx[e]!) * k; Motion.vz[e] = Motion.vz[e]! + (uz * speed - Motion.vz[e]!) * k;
}
function turnTo(e: number, x: number, z: number, dt: number, rate: number) {
  const a = Math.atan2(x - Transform.x[e]!, z - Transform.z[e]!), d = Math.abs(angleDelta(Transform.rot[e]!, a)), top = (B.phase === 3 ? ST.hasteTurn : ST.turn) * rate;
  Transform.rot[e] = turn(Transform.rot[e]!, a, Math.min(top, d * 6) * dt);
}
function stand(e: number) {
  const v = Math.sqrt(Motion.vx[e]! ** 2 + Motion.vz[e]! ** 2);
  // With the lamp in her hand she has another way of going, and of standing.
  if (B.carries) { if (v > 0.25) play(e, Clip.run, clamp(v / ST.runClip, 0.5, 2.2), 0.25, true); else play(e, Clip.stuck, 1, 0.3, true); }
  else if (v > 0.25) play(e, Clip.walk, clamp(v / ST.walkClip, 0.5, 2.6), 0.25, true); else play(e, Clip.idle, 1, 0.3, true);
}

/** For tests and the overlay. */
export const allbrightMind: Readonly<typeof B> = B;
export const AllbrightMode = M, AllbrightAct = A;
