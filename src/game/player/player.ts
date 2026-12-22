/**
 * The Mourner: reads the input of the step, decides, and sets her speed, facing and clip.
 * Order within a step: news (events) -> resources -> orders and buffer -> present action -> walking -> clip.
 */
import type { EventReader } from '../../core/events.ts';
import { Ev } from '../../core/events.ts';
import { clamp, damp, turn } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Fighter, Health, Loot, Model, Motion, Status, Transform } from '../components.ts';
import { spawnFighter } from '../damage.ts';
import { xpAt } from '../data/enemies.ts';
import { EFFECT, EffectBit, hasEffect } from '../data/items.ts';
import { CENSER, CHRISM, FLAME, LANTERN, PLAYER, REAP, SNUFF, WICKSTEP } from '../data/skills.ts';
import { Button, type Game, type System } from '../game.ts';
import { Clip, ModelId, Side, SkillId } from '../ids.ts';
import { burningNear, shake } from '../systems/combat.ts';
import { P, gainFlame, refreshStats, resetPlayerState, speedMul } from './state.ts';
import { Ready, aimAt, canInterrupt, canWalkOff, censerOver, endAction, isFoe, nearestFoe, readiness, setLunge, startSkill, stepAction, stepSecondBlow, stepSnuffChain, trailFire } from './skills.ts';

/** Buttons that ask for a skill, and which. The step is last, so it wins when two go down together. */
const ASK_BUTTON = [Button.Lance, Button.Censer, Button.Vigil, Button.Snuff, Button.Dawnfall, Button.Chrism, Button.Wickstep] as const;
const ASK_SKILL = [SkillId.Lance, SkillId.Censer, SkillId.Vigil, SkillId.Snuff, SkillId.Dawnfall, SkillId.Chrism, SkillId.Wickstep] as const;
/** Path slot of the worker that belongs to the player. */
const SLOT = 0;

const spot = new Float32Array(2);
let news: EventReader | null = null;

/** Puts the Mourner at the start of the dungeon and tells the game who she is. */
export function spawnPlayer(g: Game): number {
  const s = g.dungeon.start;
  const e = spawnFighter(g, ModelId.Mourner, Side.Mourner, s.x, s.z, s.rot, PLAYER.hp, PLAYER.radius, PLAYER.mass);
  g.player = e;
  Fighter.poise[e] = Fighter.poiseLeft[e] = 1e9;
  Model.seed[e] = 0.5; Model.flame[e] = 1;
  const { ps } = g;
  ps.xpNext = PLAYER.xpNext[ps.level - 1] ?? 0;
  ps.flame = FLAME.start; ps.stepCharges = ps.stepChargesMax = WICKSTEP.charges; ps.chrism = ps.chrismMax = CHRISM.charges;
  refreshStats(g);
  Health.hp[e] = Health.max[e]!;
  ps.lanternRadius = lanternFor(g);
  resetPlayerState();
  play(e, Clip.idle, 1, 0, true);
  return e;
}

const lanternFor = (g: Game) => (LANTERN.near + (LANTERN.far - LANTERN.near) * Math.pow(clamp(g.ps.flame / g.ps.flameMax, 0, 1), LANTERN.curve)) * (1 + g.ps.stats[7]! / 100);

export const playerSystem: System = {
  name: 'player',
  init(g) {
    news = g.events.reader();
    resetPlayerState();
  },
  step(g, dt) {
    const e = g.player;
    if (e < 0) return;
    readNews(g);
    const { ps } = g;
    if (ps.dead) { P.wasDead = true; Motion.vx[e] = 0; Motion.vz[e] = 0; return; }
    if (P.wasDead) { resetPlayerState(); Motion.ghost[e] = 0; play(e, Clip.idle, 1, 0.1, true, true); }
    resources(g, dt);
    trailFire(g);
    stepSecondBlow(g);
    readOrders(g, dt);
    if (Status.stunUntil[e]! > g.time) {
      if (P.act !== SkillId.None) endAction(g);
      Motion.vx[e] = 0; Motion.vz[e] = 0;
      stand(e);
      return;
    }
    beginSkills(g);
    if (P.act !== SkillId.None && canWalkOff() && wantsToWalk(g)) endAction(g);
    if (P.act !== SkillId.None) {
      act(g, dt);
      stepSnuffChain(g);
      // A dash that has just ended leaves the rest of this step for walking.
      if (P.act !== SkillId.None) return;
    } else stepSnuffChain(g);
    walk(g, dt);
  },
};

// ------------------------------------------------------------------------------- news and resources

function readNews(g: Game) {
  const r = news, { events: ev, ps } = g;
  if (!r) return;
  while (r.next()) {
    const i = r.i, type = ev.type[i]!;
    if (type === Ev.Death && ev.a[i]! !== g.player) {
      const model = ev.c[i]!;
      gainXp(g, xpAt(model, Math.max(1, Fighter.level[ev.a[i]!]!)));
      if (ev.b[i]! === g.player) gainFlame(g, FLAME.finish[model] ?? 0);
    } else if (type === Ev.BrazierLit && ev.c[i]! < 3) {
      // A vigil lamp: the oil is topped up. Arena lamps (3 and up) are not that kind.
      ps.chrism = ps.chrismMax;
    } else if (type === Ev.Hit && ev.a[i]! === g.player && !ps.dead) {
      const share = ev.v[i]! / Health.max[g.player]!;
      if (hasEffect(ps, EffectBit.flameOnHurt)) gainFlame(g, share * EFFECT.flameOnHurt.full, false);
      if (share >= PLAYER.hurtShake) shake(g, clamp(share * 1.6, 0.15, 0.5), 0.18);
    }
  }
}

function gainXp(g: Game, n: number) {
  const { ps } = g, e = g.player;
  if (ps.level >= PLAYER.levelMax || n <= 0) return;
  ps.xp += n;
  while (ps.level < PLAYER.levelMax && ps.xp >= ps.xpNext) {
    ps.xp -= ps.xpNext;
    ps.level++;
    ps.xpNext = PLAYER.xpNext[ps.level - 1] ?? 0;
    if (ps.level >= PLAYER.levelMax) ps.xp = 0;
    refreshStats(g);
    if (!ps.dead) Health.hp[e] = Math.min(Health.max[e]!, Health.hp[e]! + Health.max[e]! * PLAYER.levelHeal);
    g.events.emit(Ev.LevelUp, e, -1, 0, Transform.x[e], 0, Transform.z[e], ps.level);
  }
}

function resources(g: Game, dt: number) {
  const { ps } = g, e = g.player;
  // Borrowed time: the waiting goes faster while one of them burns near her.
  const E = EFFECT.borrowedTime;
  if (!hasEffect(ps, EffectBit.borrowedTime)) P.hurry = 1;
  else if (g.tick % 6 === 0) P.hurry = burningNear(g, Transform.x[e]!, Transform.z[e]!, E.near) ? E.speed : 1;
  for (let s = SkillId.Reap; s <= SkillId.Chrism; s++) if (ps.cooldown[s]! > 0) ps.cooldown[s] = Math.max(0, ps.cooldown[s]! - dt * P.hurry);
  if (P.act !== SkillId.None || P.going || Motion.vx[e] !== 0 || Motion.vz[e] !== 0) P.stillSince = g.time;
  if (ps.stepCharges < ps.stepChargesMax && ps.cooldown[SkillId.Wickstep]! <= 0) {
    ps.stepCharges++;
    ps.cooldown[SkillId.Wickstep] = ps.stepCharges < ps.stepChargesMax ? ps.cooldownMax[SkillId.Wickstep]! : 0;
  }
  if (ps.flame < FLAME.emberTo && P.act !== SkillId.Censer) ps.flame = Math.min(FLAME.emberTo, ps.flame + FLAME.ember * dt);
  const want = g.time < P.gutterUntil ? LANTERN.near : lanternFor(g);
  ps.lanternRadius = damp(ps.lanternRadius, want, want < ps.lanternRadius ? LANTERN.shrink : LANTERN.grow, dt);
  Model.flame[e] = ps.flame / ps.flameMax;
}

// ----------------------------------------------------------------------------------------- orders

function setGoal(g: Game, x: number, z: number) {
  if (!g.nav.free(x, z, PLAYER.radius) && g.nav.nearestFree(x, z, PLAYER.radius, spot)) { x = spot[0]!; z = spot[1]!; }
  P.goalX = x; P.goalZ = z;
  if (!P.going) { P.going = true; P.checkAt = g.time + 0.4; P.checkX = Transform.x[g.player]!; P.checkZ = Transform.z[g.player]!; }
}

/** Whoever the pointer means: the one under it, or the nearest within a hand's breadth of it. */
function pointed(g: Game, slack: number): number {
  const { input } = g, h = g.world.deref(input.hover);
  return isFoe(g, h) ? h : nearestFoe(g, input.aimX, input.aimZ, slack);
}

function readOrders(g: Game, dt: number) {
  const { input, world } = g, calm = g.level.state === 'naming' || g.level.state === 'ended' || g.home.inside || g.home.passing > 0;
  // While he is told the name, and after, and in the Late House, there is only walking.
  const pressed = calm ? input.pressed & Button.Move : input.pressed, held = calm ? (input.held | input.pressed) & Button.Move : input.held | pressed;
  if (calm) { P.buf = 0; P.target = 0; P.fighting = false; P.standUntil = 0; }
  // Skills: the newest press replaces the one that is waiting.
  if (P.buf !== 0) { if (!(input.held & P.bufButton) || P.buf === SkillId.Wickstep) P.bufLeft -= dt; if (P.bufLeft <= 0) P.buf = 0; }
  for (let i = 0; i < ASK_BUTTON.length; i++) if (pressed & ASK_BUTTON[i]!) ask(g, ASK_SKILL[i]!, ASK_BUTTON[i]!);
  // Held, the Lance goes on by itself.
  if (P.buf === 0 && held & Button.Lance && readiness(g, SkillId.Lance, 0) !== Ready.No) { P.buf = SkillId.Lance; P.bufButton = Button.Lance; P.bufLeft = PLAYER.buffer; }

  if (held & Button.Stand && held & Button.Move) {
    P.standUntil = g.time + PLAYER.buffer; P.going = false; P.target = 0; P.loot = 0; P.fighting = true;
    return;
  }
  if (pressed & Button.Move) {
    const t = calm ? -1 : pointed(g, 0.5), h = world.deref(input.hover);
    P.loot = 0; P.target = 0; P.fighting = false; P.strayed = 0;
    if (h >= 0 && world.has(h, Loot)) { P.loot = input.hover; setGoal(g, Transform.x[h]!, Transform.z[h]!); }
    else if (t >= 0) { P.target = world.ref(t); P.fighting = true; P.going = false; }
    else steer(g);
  } else if (input.held & Button.Move && P.target !== 0 && strayed(g)) {
    // Dragged away from the one she was fighting: that is an order to go.
    P.target = 0; P.fighting = false; steer(g);
  } else if (input.held & Button.Move && P.target !== 0) {
    // The pointer has come to rest on another one within reach: that one next. Farther ones wait until this one is finished.
    const t = pointed(g, 0.2);
    if (t >= 0 && reachTo(g, t) <= REAP.start) P.target = world.ref(t);
  } else if (input.held & Button.Move && P.loot === 0 && !P.led) {
    // The one she was fighting is finished and the button is still down: the next one near the pointer, or walk on.
    // A hold that is walking, because it began on the floor or was dragged away, turns into a fight only with the pointer right on
    // somebody within her reach: so she never stands in front of one of them with the button down and does nothing.
    let t = calm ? -1 : pointed(g, P.fighting ? 1.3 : 0.2);
    if (t >= 0 && !P.fighting && reachTo(g, t) > REAP.start) t = -1;
    if (t >= 0) { P.target = world.ref(t); P.fighting = true; P.going = false; P.strayed = 0; } else steer(g);
  }
  // Taking it is the loot system's business; it clears this when it has.
  if (P.loot !== 0 && world.deref(P.loot) < 0) { P.loot = 0; P.going = false; }
}

/** Whether the held pointer has left the enemy it was pressed on, for long enough to mean it. */
function strayed(g: Game): boolean {
  const { input } = g, t = g.world.deref(P.target);
  if (t < 0 || input.hover === P.target) { P.strayed = 0; return false; }
  const dx = input.aimX - Transform.x[t]!, dz = input.aimZ - Transform.z[t]!, r = PLAYER.strayFrom + Motion.radius[t]!;
  if (dx * dx + dz * dz < r * r) { P.strayed = 0; return false; }
  if (P.strayed === 0) P.strayed = g.time;
  return g.time - P.strayed >= PLAYER.strayFor;
}

function steer(g: Game) {
  const { input } = g, dx = input.aimX - Transform.x[g.player]!, dz = input.aimZ - Transform.z[g.player]!;
  if (dx * dx + dz * dz > 0.3 * 0.3) setGoal(g, input.aimX, input.aimZ); else P.going = false;
}

/** A press: into the buffer when it can work soon enough, or an honest no. */
function ask(g: Game, skill: number, button: number) {
  if (readiness(g, skill, PLAYER.buffer) === Ready.No) { g.events.emit(Ev.Denied, g.player, -1, skill); return; }
  P.buf = skill; P.bufButton = button; P.bufLeft = PLAYER.buffer;
}

/** Starts the buffered skill, or the next swing of Reap, as soon as what she is doing allows it. */
function beginSkills(g: Game) {
  const e = g.player, { input, world } = g;
  if (P.buf !== 0 && canInterrupt(P.buf)) {
    const r = readiness(g, P.buf, P.bufLeft);
    if (r === Ready.No) P.buf = 0;
    else if (r === Ready.Yes) {
      const skill = P.buf;
      P.buf = 0;
      const h = world.deref(input.hover);
      if (skill === SkillId.Snuff) { const t = pointed(g, 1.2); setLunge(g, t >= 0 && reachTo(g, t) < SNUFF.lunge ? t : -1); aimAt(g, t >= 0 ? Transform.x[t]! : input.aimX, t >= 0 ? Transform.z[t]! : input.aimZ); }
      else if (skill !== SkillId.Wickstep && isFoe(g, h)) aimAt(g, Transform.x[h]!, Transform.z[h]!);
      else { P.dirX = Math.sin(Transform.rot[e]!); P.dirZ = Math.cos(Transform.rot[e]!); aimAt(g, input.aimX, input.aimZ); }
      startSkill(g, skill);
      return;
    }
  }
  if (!canInterrupt(SkillId.Reap) || readiness(g, SkillId.Reap, 0) !== Ready.Yes) return;
  if (g.time <= P.standUntil) {
    aimAt(g, input.aimX, input.aimZ); P.standUntil = 0; startSkill(g, SkillId.Reap);
    return;
  }
  const t = world.deref(P.target);
  if (!isFoe(g, t)) { P.target = 0; return; }
  if (reachTo(g, t) <= REAP.start && g.nav.sight(Transform.x[e]!, Transform.z[e]!, Transform.x[t]!, Transform.z[t]!)) {
    P.going = false;
    aimAt(g, Transform.x[t]!, Transform.z[t]!);
    startSkill(g, SkillId.Reap);
  }
}

/** Distance from the player's centre to the edge of a body. */
function reachTo(g: Game, t: number): number {
  const dx = Transform.x[t]! - Transform.x[g.player]!, dz = Transform.z[t]! - Transform.z[g.player]!;
  return Math.sqrt(dx * dx + dz * dz) - Motion.radius[t]!;
}

/** Whether she has somewhere to be, so that the end of a swing may be cut short. */
function wantsToWalk(g: Game): boolean {
  if (P.going) return true;
  const t = g.world.deref(P.target);
  return isFoe(g, t) && reachTo(g, t) > REAP.start + 0.2;
}

function act(g: Game, dt: number) {
  const e = g.player, { input } = g;
  if (P.act === SkillId.Censer) {
    if (censerOver(g, (input.held & Button.Censer) !== 0)) { endAction(g); return; }
    stepAction(g, dt);
    // She walks while she swings; the clip does the turning.
    walkTo(g, dt, CENSER.move);
    return;
  }
  const drinking = P.act === SkillId.Chrism;
  if (drinking) {
    stepAction(g, dt);
    if (P.going) { walkTo(g, dt, CHRISM.move); return; }
  }
  else {
    // Until it leaves her hand, the Lance follows the pointer.
    if (P.act === SkillId.Lance && !P.fired) { const h = g.world.deref(input.hover); if (isFoe(g, h)) aimAt(g, Transform.x[h]!, Transform.z[h]!); else aimAt(g, input.aimX, input.aimZ); }
    stepAction(g, dt);
  }
  if (!drinking) Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(P.dirX, P.dirZ), PLAYER.turnAttack * dt);
}

// ---------------------------------------------------------------------------------------- walking

function stand(e: number) { play(e, Clip.idle, 1, 0.14, true); }

function walk(g: Game, dt: number) {
  const e = g.player, t = g.world.deref(P.target);
  if (P.target !== 0) {
    if (!isFoe(g, t)) { P.target = 0; P.going = false; }
    else if (reachTo(g, t) > REAP.start) setGoal(g, Transform.x[t]!, Transform.z[t]!);
    else { P.going = false; Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(Transform.x[t]! - Transform.x[e]!, Transform.z[t]! - Transform.z[e]!), PLAYER.turnRun * dt); }
  }
  walkTo(g, dt, 1);
  const vx = Motion.vx[e]!, vz = Motion.vz[e]!, v = Math.sqrt(vx * vx + vz * vz);
  if (v < 0.1) stand(e);
  else play(e, v < 2.6 ? Clip.walk : Clip.run, v < 2.6 ? v / 1.6 : v / PLAYER.speed, 0.1, true);
}

/** Sets speed and facing towards the goal: straight when nothing is in the way, otherwise by the worker's path. */
function walkTo(g: Game, dt: number, share: number) {
  const e = g.player, { nav } = g, r = PLAYER.radius, x = Transform.x[e]!, z = Transform.z[e]!;
  Motion.vx[e] = 0; Motion.vz[e] = 0;
  if (!P.going) return;
  let tx = P.goalX, tz = P.goalZ, last = true;
  if (nav.lineClear(x, z, tx, tz, r)) P.asked = P.usable = false;
  else {
    const path = nav.path(SLOT);
    const moved = (P.goalX - P.askX) ** 2 + (P.goalZ - P.askZ) ** 2 > 0.6 * 0.6;
    if (!P.asked || (moved && g.time >= P.askAt + 0.12)) {
      if (!P.asked) P.usable = false;
      P.asked = true; P.askX = P.goalX; P.askZ = P.goalZ; P.askAt = g.time; P.version = path.version;
      nav.requestPath(SLOT, x, z, P.goalX, P.goalZ, r);
    }
    if (path.version !== P.version) {
      // An answer. An old one, to somewhere else, is not worth following.
      P.version = path.version; P.corner = 0;
      const n = path.count * 2;
      if (path.count > 0) P.usable = (path.points[n - 2]! - P.askX) ** 2 + (path.points[n - 1]! - P.askZ) ** 2 < 2.25;
      else if (!P.usable) { P.going = false; P.asked = false; return; }
    }
    // Until the answer comes she sets off towards the goal and slides along whatever is in the way.
    if (P.usable) {
      const p = path.points;
      while (P.corner < path.count - 1 && ((p[P.corner * 2]! - x) ** 2 + (p[P.corner * 2 + 1]! - z) ** 2 < 0.12 || nav.lineClear(x, z, p[P.corner * 2 + 2]!, p[P.corner * 2 + 3]!, r))) P.corner++;
      tx = p[P.corner * 2]!; tz = p[P.corner * 2 + 1]!; last = P.corner >= path.count - 1;
    }
  }
  const dx = tx - x, dz = tz - z, d = Math.sqrt(dx * dx + dz * dz);
  if (last && d < 0.06) { P.going = false; return; }
  let speed = PLAYER.speed * share * speedMul(g);
  if (hasEffect(g.ps, EffectBit.lampwalk) && g.ps.flame > g.ps.flameMax * EFFECT.lampwalk.over) speed *= 1 + EFFECT.lampwalk.speed;
  const v = last ? Math.min(speed, d / dt) : speed, k = d > 1e-4 ? v / d : 0;
  Motion.vx[e] = dx * k; Motion.vz[e] = dz * k;
  if (d > 0.1) Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(dx, dz), PLAYER.turnRun * dt);
  // Running on the spot against a crowd or a corner: give up, unless the button is still held.
  if (g.time >= P.checkAt) {
    const stuck = (x - P.checkX) ** 2 + (z - P.checkZ) ** 2 < 0.04;
    P.checkAt = g.time + 0.4; P.checkX = x; P.checkZ = z;
    if (stuck && P.target === 0 && !(g.input.held & Button.Move)) P.going = false;
  }
}
