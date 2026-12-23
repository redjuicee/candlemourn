/**
 * The player, whichever of the five she is: reads the input of the step, decides, and sets her speed, facing and clip.
 * Order within a step: news (events) -> resources -> orders and buffer -> present action -> walking -> clip.
 */
import type { EventReader } from '../../core/events.ts';
import { stepOut } from './turned.ts';
import { Ev } from '../../core/events.ts';
import { clamp, damp, turn } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Fighter, Health, Loot, Model, Motion, Status, Transform } from '../components.ts';
import { spawnFighter } from '../damage.ts';
import { xpAt } from '../data/enemies.ts';
import { EFFECT, EffectBit, hasEffect } from '../data/items.ts';
import { FLAME, LANTERN, PLAYER, levelCap, xpFor } from '../data/skills.ts';
import { birdLight } from '../birds.ts';
import { draughtLight } from '../draught.ts';
import { herLight } from '../foes.ts';
import { netted } from '../held.ts';
import { Button, steers, type Game, type System } from '../game.ts';
import { Bar, BAR_COUNT, Clip, Side, SkillId } from '../ids.ts';
import { burningNear, shake } from '../systems/combat.ts';
import { P, dragged, gainFlame, kit, refreshStats, resetPlayerState, speedMul, wearKit } from './state.ts';
import { stepSaid, unsaid, Ready, aimAt, canInterrupt, canWalkOff, endAction, isFoe, nearestFoe, pointed, reachTo, readiness, runs, startSkill, stepAction, walks } from './skills.ts';

/** Buttons that ask for a skill, and the place on the bar they mean. The step is last, so it wins when two go down together. */
const ASK_BUTTON = [Button.Second, Button.Q, Button.W, Button.E, Button.R, Button.Drink, Button.Step] as const;
const ASK_PLACE = [Bar.Second, Bar.Q, Bar.W, Bar.E, Bar.R, Bar.Drink, Bar.Step] as const;
/** The button of a skill of hers. */
const buttonOf = (skill: number) => ASK_BUTTON[(ASK_PLACE as readonly number[]).indexOf(kit.bar.indexOf(skill))] ?? 0;
/** Path slot of the worker that belongs to the player. */
const SLOT = 0;

const spot = new Float32Array(2);
let news: EventReader | null = null;

/** Puts the player at the start of the dungeon and tells the game who she is. */
export function spawnPlayer(g: Game): number {
  const s = g.dungeon.start;
  wearKit(g.ps.cls);
  const e = spawnFighter(g, kit.model, Side.Mourner, s.x, s.z, s.rot, kit.hp, PLAYER.radius, PLAYER.mass);
  g.player = e;
  Fighter.poise[e] = Fighter.poiseLeft[e] = 1e9;
  Model.seed[e] = 0.5; Model.flame[e] = 1;
  dressPlayer(g);
  return e;
}
/** Makes her the class of `ps.cls`, rested and at the start of an evening: also when the coat is changed before the first step. */
export function dressPlayer(g: Game) {
  const { ps, player: e } = g;
  wearKit(ps.cls); Model.id[e] = kit.model;
  ps.xpNext = xpFor(ps.level);
  ps.flame = FLAME.start;
  refreshStats(g);
  ps.stepCharges = ps.stepChargesMax; ps.chrism = ps.chrismMax;
  Health.hp[e] = Health.max[e]!;
  ps.lanternRadius = lanternFor(g);
  resetPlayerState(g);
  play(e, Clip.idle, 1, 0, true);
}

const lanternFor = (g: Game) => (LANTERN.near + (LANTERN.far - LANTERN.near) * Math.pow(clamp(g.ps.flame / g.ps.flameMax, 0, 1), LANTERN.curve)) * (1 + g.ps.stats[7]! / 100) * herLight(g) * birdLight(g) * draughtLight();

export const playerSystem: System = {
  name: 'player',
  init(g) {
    news = g.events.reader();
    resetPlayerState(g); unsaid();
  },
  step(g, dt) {
    const e = g.player;
    if (e < 0) return;
    readNews(g);
    const { ps } = g;
    if (ps.dead) { if (!P.wasDead) { kit.died?.(g); unsaid(); } P.wasDead = true; Motion.vx[e] = 0; Motion.vz[e] = 0; kit.down?.(g, dt); return; }
    if (P.wasDead) { resetPlayerState(g); Motion.ghost[e] = 0; play(e, Clip.idle, 1, 0.1, true, true); }
    resources(g, dt);
    stepOut(g);
    kit.before?.(g, dt);
    stepSaid(g);
    readOrders(g, dt);
    byHand(g);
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
      kit.after?.(g, dt);
      // A dash that has just ended leaves the rest of this step for walking.
      if (P.act !== SkillId.None) return;
    } else kit.after?.(g, dt);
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
      kit.death?.(g, ev.a[i]!, ev.b[i]!);
      // One of her own company is no lesson and no fuel.
      if (Fighter.side[ev.a[i]!] === Side.Mourner) continue;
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
  const cap = levelCap(g.run.depth);
  if (ps.level >= cap || n <= 0) return;
  ps.xp += n;
  while (ps.level < cap && ps.xp >= ps.xpNext) {
    ps.xp -= ps.xpNext;
    ps.level++;
    ps.xpNext = xpFor(ps.level);
    if (ps.level >= cap) ps.xp = 0;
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
  for (let at = 0; at < BAR_COUNT; at++) { const s = kit.bar[at]!; if (ps.cooldown[s]! > 0) ps.cooldown[s] = Math.max(0, ps.cooldown[s]! - dt * P.hurry); }
  if (P.act !== SkillId.None || P.going || Motion.vx[e] !== 0 || Motion.vz[e] !== 0) P.stillSince = g.time;
  const stride = kit.bar[Bar.Step]!;
  if (ps.stepCharges < ps.stepChargesMax && ps.cooldown[stride]! <= 0) {
    ps.stepCharges++;
    ps.cooldown[stride] = ps.stepCharges < ps.stepChargesMax ? ps.cooldownMax[stride]! : 0;
  }
  if (ps.flame < FLAME.emberTo && !runs(P.act)) ps.flame = Math.min(FLAME.emberTo, ps.flame + FLAME.ember * dt);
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

/**
 * Whether she fights from a distance. Then the one she means comes to her while the hand stays where it is, so the hand has to move
 * before it means anything else, and she never runs up to somebody she can reach from where she stands.
 */
const far = () => kit.start > 3;
/** Takes somebody on. */
function take(g: Game, t: number) {
  P.target = g.world.ref(t); P.fighting = true; P.going = false; P.strayed = 0; P.rested = 0;
  P.handX = g.input.aimX - Transform.x[g.player]!; P.handZ = g.input.aimZ - Transform.z[g.player]!;
}
/** Whether the hand has moved by more than this since then. */
function moved(g: Game, by: number): boolean {
  const dx = g.input.aimX - Transform.x[g.player]! - P.handX, dz = g.input.aimZ - Transform.z[g.player]! - P.handZ;
  return dx * dx + dz * dz > by * by;
}
/** The thing she was sent to can't be got at. Whoever still holds the button has it back at once: it steers, or fights whoever is in the way. */
function giveUp(g: Game, blocked: boolean) {
  P.balked = true; P.loot = 0;
  if (P.target === 0) return;
  P.target = 0; P.fighting = false;
  if (!blocked || !(g.input.held & Button.Move)) return;
  const n = nearestFoe(g, Transform.x[g.player]!, Transform.z[g.player]!, kit.start);
  if (n >= 0 && sees(g, n)) take(g, n);
}
const sees = (g: Game, t: number) => g.nav.sight(Transform.x[g.player]!, Transform.z[g.player]!, Transform.x[t]!, Transform.z[t]!);
/** Somebody she would have to walk to before she can strike. */
const tooFar = (g: Game, t: number, slack: number) => reachTo(g, t) > kit.start + slack || (far() && !sees(g, t));
/** The next one for a hand that has stayed where it was: about the pointer, or else the nearest she can reach from here. */
function nextFrom(g: Game): number {
  const t = pointed(g, 3);
  if (t >= 0 && !tooFar(g, t, 0)) return t;
  const n = nearestFoe(g, Transform.x[g.player]!, Transform.z[g.player]!, kit.start);
  return n >= 0 && sees(g, n) ? n : t;
}

function readOrders(g: Game, dt: number) {
  const { input, world } = g, calm = g.level.state === 'naming' || g.level.state === 'ended' || g.home.inside || g.home.passing > 0;
  // While he is told the name, and after, and in the Late House, there is only walking.
  const pressed = calm ? input.pressed & Button.Move : input.pressed, held = calm ? (input.held | input.pressed) & Button.Move : input.held | pressed;
  if (calm) { P.buf = 0; P.target = 0; P.fighting = false; P.standUntil = 0; }
  // Skills: the newest press replaces the one that is waiting.
  if (P.buf !== 0) { if (!(input.held & P.bufButton) || P.buf === kit.bar[Bar.Step]) P.bufLeft -= dt; if (P.bufLeft <= 0) P.buf = 0; }
  for (let i = 0; i < ASK_BUTTON.length; i++) if (pressed & ASK_BUTTON[i]!) ask(g, kit.bar[ASK_PLACE[i]!]!, ASK_BUTTON[i]!);
  // Held, the right button goes on by itself.
  if (P.buf === 0 && held & Button.Second && readiness(g, kit.bar[Bar.Second]!, 0) !== Ready.No) { P.buf = kit.bar[Bar.Second]!; P.bufButton = Button.Second; P.bufLeft = PLAYER.buffer; }

  // Under a net there is nowhere to go: the button that walks is a hand that tears at it.
  if (held & Button.Move && (held & Button.Stand || netted())) {
    P.standUntil = g.time + PLAYER.buffer; P.going = false; P.target = 0; P.loot = 0; P.fighting = true;
    return;
  }
  if (pressed & Button.Move) {
    const t = calm ? -1 : pointed(g, far() ? 0.9 : 0.5), h = world.deref(input.hover);
    P.loot = 0; P.target = 0; P.fighting = false; P.strayed = 0; P.rested = 0; P.balked = false;
    P.pressX = input.aimX; P.pressZ = input.aimZ; P.wasX = Transform.x[g.player]!; P.wasZ = Transform.z[g.player]!;
    if (h >= 0 && world.has(h, Loot)) { P.loot = input.hover; setGoal(g, Transform.x[h]!, Transform.z[h]!); }
    else if (t >= 0) take(g, t);
    else steer(g);
  } else if (input.held & Button.Move && P.target !== 0 && strayed(g)) {
    // Dragged away from the one she was fighting: that is an order to go, or, from a distance, to turn to somebody else.
    const t = far() ? pointed(g, 0.9) : -1;
    if (t >= 0) take(g, t); else { P.target = 0; P.fighting = false; steer(g); }
  } else if (input.held & Button.Move && P.target !== 0) {
    // The pointer has come to rest on another one within reach: that one next. Farther ones wait until this one is finished.
    const t = far() && !moved(g, 0.35) ? -1 : pointed(g, 0.2);
    if (t >= 0 && reachTo(g, t) <= kit.start && world.ref(t) !== P.target) take(g, t);
  } else if (input.held & Button.Move && !P.led && (P.loot === 0 || dragged(g, PLAYER.dragged))) {
    P.loot = 0;
    // The one she was fighting is finished and the button is still down: the next one near the pointer, or walk on.
    // A hold that is walking, because it began on the floor or was dragged away, turns into a fight only with the pointer right on
    // somebody within her reach: so she never stands in front of one of them with the button down and does nothing.
    let t = calm ? -1 : far() && P.fighting && !moved(g, PLAYER.strayFrom) ? nextFrom(g) : pointed(g, P.fighting ? 1.3 : 0.2);
    if (t >= 0 && !P.fighting && reachTo(g, t) > kit.start) t = -1;
    // Running past somebody is not meaning him, for one who reaches across the room.
    if (t < 0) P.rested = 0;
    else if (!P.fighting && far()) { if (P.rested === 0) P.rested = g.time; if (g.time - P.rested < 0.2) t = -1; }
    if (t >= 0) take(g, t); else steer(g);
  }
  // Taking it is the loot system's business; it clears this when it has.
  if (P.loot !== 0 && world.deref(P.loot) < 0) { P.loot = 0; P.going = false; }
}

/**
 * Walked by hand: straight on, with no way to be found and nobody to walk up to. While the button that strikes is down she strikes, and
 * a stick only says where; so she is no faster at it than a mouse. Let go, she stands at once.
 */
function byHand(g: Game) {
  const { input } = g;
  if (!steers(g) || g.home.passing > 0) { if (P.steered) { P.steered = false; if (P.target === 0 && P.loot === 0 && !(input.held & Button.Move)) P.going = false; } return; }
  P.steered = true;
  if (input.held & Button.Move || netted()) { P.going = false; return; }
  P.target = 0; P.loot = 0; P.fighting = false; P.going = true; P.asked = P.usable = false;
  // A little way ahead, for whoever asks where she is going.
  P.goalX = Transform.x[g.player]! + input.stickX * 0.6; P.goalZ = Transform.z[g.player]! + input.stickZ * 0.6;
}

/** Whether the held pointer has left the enemy it was pressed on, for long enough to mean it. */
function strayed(g: Game): boolean {
  const { input } = g, t = g.world.deref(P.target);
  if (t < 0 || input.hover === P.target || (far() && !moved(g, PLAYER.strayFrom))) { P.strayed = 0; return false; }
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

/** Starts the buffered skill, or the next blow of the left button, as soon as what she is doing allows it. */
function beginSkills(g: Game) {
  const e = g.player, { input, world } = g;
  if (P.buf !== 0 && canInterrupt(P.buf)) {
    const r = readiness(g, P.buf, P.bufLeft);
    if (r === Ready.No) P.buf = 0;
    else if (r === Ready.Yes) {
      const skill = P.buf;
      P.buf = 0;
      const h = world.deref(input.hover);
      if (kit.aim?.(g, skill)) { /* it has seen to it */ }
      else if (skill === kit.bar[Bar.Step] && steers(g)) { P.dirX = Math.sin(Transform.rot[e]!); P.dirZ = Math.cos(Transform.rot[e]!); aimAt(g, Transform.x[e]! + input.stickX, Transform.z[e]! + input.stickZ); }
      else if (skill !== kit.bar[Bar.Step] && isFoe(g, h)) aimAt(g, Transform.x[h]!, Transform.z[h]!);
      else { P.dirX = Math.sin(Transform.rot[e]!); P.dirZ = Math.cos(Transform.rot[e]!); aimAt(g, input.aimX, input.aimZ); }
      startSkill(g, skill);
      return;
    }
  }
  const main = kit.bar[Bar.Main]!;
  if (!canInterrupt(main) || readiness(g, main, 0) !== Ready.Yes) return;
  if (g.time <= P.standUntil) {
    aimAt(g, input.aimX, input.aimZ); P.standUntil = 0; startSkill(g, main);
    return;
  }
  const t = world.deref(P.target);
  if (!isFoe(g, t)) { P.target = 0; return; }
  if (reachTo(g, t) <= kit.start && sees(g, t)) {
    P.going = false;
    aimAt(g, Transform.x[t]!, Transform.z[t]!);
    startSkill(g, main);
  }
}

/** Whether she has somewhere to be, so that the end of a swing may be cut short. */
function wantsToWalk(g: Game): boolean {
  if (P.going) return true;
  const t = g.world.deref(P.target);
  return isFoe(g, t) && tooFar(g, t, 0.2);
}

function act(g: Game, dt: number) {
  const e = g.player, { input } = g;
  if (runs(P.act)) {
    const share = walks(P.act);
    if (!kit.run!(g, P.act, (input.held & buttonOf(P.act)) !== 0, dt)) { endAction(g); return; }
    if (share > 0) walkTo(g, dt, share);
    return;
  }
  const drinking = walks(P.act) > 0;
  if (drinking) {
    stepAction(g, dt);
    if (P.going) { walkTo(g, dt, walks(P.act)); return; }
  }
  else {
    // Until it leaves her hand, a throw follows the pointer.
    if (!P.fired && kit.follows?.(P.act)) { const h = g.world.deref(input.hover); if (isFoe(g, h)) aimAt(g, Transform.x[h]!, Transform.z[h]!); else aimAt(g, input.aimX, input.aimZ); }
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
    else if (tooFar(g, t, 0)) setGoal(g, Transform.x[t]!, Transform.z[t]!);
    else { P.going = false; Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(Transform.x[t]! - Transform.x[e]!, Transform.z[t]! - Transform.z[e]!), PLAYER.turnRun * dt); }
  }
  walkTo(g, dt, 1);
  const vx = Motion.vx[e]!, vz = Motion.vz[e]!, v = Math.sqrt(vx * vx + vz * vz);
  if (kit.gait?.(g, v)) return;
  if (v < 0.1) stand(e);
  else play(e, v < 2.6 ? Clip.walk : Clip.run, v < 2.6 ? v / 1.6 : v / kit.speed, 0.1, true);
}

/** How fast she goes just now, in metres a second. */
const paceOf = (g: Game, share: number) => kit.speed * share * speedMul(g) * (hasEffect(g.ps, EffectBit.lampwalk) && g.ps.flame > g.ps.flameMax * EFFECT.lampwalk.over ? 1 + EFFECT.lampwalk.speed : 1);

/** Sets speed and facing towards the goal: straight when nothing is in the way, otherwise by the worker's path. */
function walkTo(g: Game, dt: number, share: number) {
  const e = g.player, { nav } = g, r = PLAYER.radius, x = Transform.x[e]!, z = Transform.z[e]!;
  Motion.vx[e] = 0; Motion.vz[e] = 0;
  if (!P.going) return;
  if (P.steered && steers(g)) {
    const { stickX, stickZ } = g.input, v = paceOf(g, share);
    Motion.vx[e] = stickX * v; Motion.vz[e] = stickZ * v;
    Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(stickX, stickZ), PLAYER.turnRun * dt);
    return;
  }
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
      // An answer, always to the last question.
      P.version = path.version; P.corner = 0;
      const n = path.count * 2;
      if (path.count > 0) {
        // Where there is no way it ends short of it. Then what she was sent to is out of reach, unless she can deal with it from there; she goes on straight towards it.
        const ex = path.points[n - 2]!, ez = path.points[n - 1]!;
        P.usable = (ex - P.askX) ** 2 + (ez - P.askZ) ** 2 < 2.25;
        if (!P.usable) { const t = g.world.deref(P.target); if (t < 0 || Math.sqrt((ex - Transform.x[t]!) ** 2 + (ez - Transform.z[t]!) ** 2) - Motion.radius[t]! > kit.start || (far() && !g.nav.sight(ex, ez, Transform.x[t]!, Transform.z[t]!))) giveUp(g, false); }
      } else if (!P.usable) { giveUp(g, false); P.going = false; P.asked = false; return; }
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
  const speed = paceOf(g, share), v = last ? Math.min(speed, d / dt) : speed, k = d > 1e-4 ? v / d : 0;
  Motion.vx[e] = dx * k; Motion.vz[e] = dz * k;
  if (d > 0.1) Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(dx, dz), PLAYER.turnRun * dt);
  // Running on the spot against a crowd or a corner: give up, unless the button is still held.
  if (g.time >= P.checkAt) {
    const stuck = (x - P.checkX) ** 2 + (z - P.checkZ) ** 2 < 0.04;
    P.checkAt = g.time + 0.4; P.checkX = x; P.checkZ = z;
    if (stuck) { if (g.input.held & Button.Move) giveUp(g, true); else if (P.target === 0) P.going = false; }
  }
}
