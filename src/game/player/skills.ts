/** What every class does alike with a skill: when it may start, starting it, the step, the Chrism, ending it. What is their own is in kits/. */
import { roadStep } from '../jobs/road.ts';
import { Ev } from '../../core/events.ts';
import { playFor } from '../anim.ts';
import { Corpse, Fighter, Health, Model, Motion, Projectile, Transform } from '../components.ts';
import { AFFIX_IDS, EFFECT, EffectBit, hasEffect } from '../data/items.ts';
import { KINDNESS, Kind } from '../data/nights.ts';
import { CHRISM, PLAYER } from '../data/skills.ts';
import { WAY_NEEDS, WAY_OPEN, WAY_USES, WAYS } from '../data/ways.ts';
import type { Game } from '../game.ts';
import { netted } from '../held.ts';
import { Bar, Clip, Side, SkillId } from '../ids.ts';
import { fighters } from '../spatial.ts';
import { fireProjectile, hits } from '../systems/combat.ts';
import { foundFor } from '../systems/finds.ts';
import { mul } from './boons.ts';
import { way } from './way.ts';
import { P, fireMul, gainFlame, kit } from './state.ts';
import { canPay, isOut, paidFor } from './turned.ts';
import { Find, worth } from '../data/finds.ts';

const CHRISM_STAT = AFFIX_IDS.indexOf('chrism');

const contactOf = (skill: number) => (skill === SkillId.Chrism ? CHRISM.contact : kit.contact(skill));
const totalOf = (skill: number) => (skill === SkillId.Chrism ? CHRISM.total : kit.total(skill));
/** A skill that goes on by itself until it is over. */
export const runs = (skill: number) => kit.runs !== undefined && skill !== SkillId.None && kit.runs(skill);
/** Share of her speed at which she walks on while she does it. */
export const walks = (skill: number) => (skill === SkillId.Chrism ? CHRISM.move : kit.walks ? kit.walks(skill) : 0);

/** Whether what she is doing now lets `skill` begin. The step cancels anything; the rest wait for the blow to land. */
export function canInterrupt(skill: number): boolean {
  const stride = kit.bar[Bar.Step];
  if (P.act === SkillId.None) return true;
  if (P.act === stride) return false;
  if (skill === stride) return true;
  if (runs(P.act)) return P.t >= (kit.shortest ? kit.shortest(P.act) : 0) && skill !== P.act;
  return P.fired;
}
/** Whether walking may end what she is doing now. */
export const canWalkOff = () => P.act === SkillId.None || (P.fired && P.act !== kit.bar[Bar.Step] && !runs(P.act));

export const Ready = { Yes: 0, Soon: 1, No: 2 } as const;
/** Yes, or Soon when only the clock stands in the way and it will be over within `wait` seconds. */
export function readiness(g: Game, skill: number, wait: number): number {
  const { ps } = g;
  if (!ps.unlocked[skill]) return Ready.No;
  // What has been thrown has to come home first; and what is paid for in health needs some.
  if (ps.found > 0) { if ((skill === SkillId.Knock || (skill === SkillId.Lance && way[Bar.Second] === 0 && worth(ps, Find.comesHome) > 0)) && isOut(g)) return skill === SkillId.Knock ? Ready.Soon : Ready.No; if (!canPay(g, skill)) return Ready.No; }
  if (skill === kit.bar[Bar.Main]) return g.time >= P.mainReady ? Ready.Yes : Ready.Soon;
  // Under a net she cannot step.
  if (skill === kit.bar[Bar.Step]) return netted() ? Ready.No : ps.stepCharges > 0 ? Ready.Yes : ps.cooldown[skill]! <= wait ? Ready.Soon : Ready.No;
  if (skill === SkillId.Chrism && (ps.chrism <= 0 || Health.hp[g.player]! >= Health.max[g.player]!)) return Ready.No;
  if (!ps.godMode && ps.flame < ps.cost[skill]!) return Ready.No;
  if (skill === kit.bar[Bar.Second]) return g.time >= P.secondReady ? Ready.Yes : Ready.Soon;
  return ps.cooldown[skill]! <= 0 ? Ready.Yes : ps.cooldown[skill]! <= wait ? Ready.Soon : Ready.No;
}

export function spend(g: Game, n: number) { if (!g.ps.godMode && P.free === 0 && !(g.ps.found > 0 && foundFor(g, n))) g.ps.flame = Math.max(0, g.ps.flame - n); }
export function cool(g: Game, skill: number) { if (P.free === 0) g.ps.cooldown[skill] = g.ps.godMode ? 0 : g.ps.cooldownMax[skill]!; }

/** The great skill: all the Flame there is, and never less than `least`. `keeps`: the share that stays in the lantern. Says how much went in. */
export function burnAll(g: Game, least: number, keeps = 0): number {
  if (P.free > 0) return P.burnt;
  P.burnt = Math.max(g.ps.flame, least);
  spend(g, g.ps.flame * (1 - keeps));
  return P.burnt;
}

const foe = (g: Game, e: number) => e >= 0 && g.world.isAlive(e) && Fighter.side[e] === Side.Dead && g.world.has(e, Health) && !g.world.has(e, Corpse);

/** The enemy nearest to (x, z) whose body is within `r` of it, or -1. */
export function nearestFoe(g: Game, x: number, z: number, r: number): number {
  const n = fighters.near(x, z, r + 1.6);
  let best = -1, bestGap = r;
  for (let i = 0; i < n; i++) {
    const e = fighters.found[i]!;
    if (!foe(g, e) || Model.hidden[e]) continue;
    const gap = Math.sqrt((Transform.x[e]! - x) ** 2 + (Transform.z[e]! - z) ** 2) - Motion.radius[e]!;
    if (gap < bestGap || (gap === bestGap && best < 0)) { bestGap = gap; best = e; }
  }
  return best;
}
export { foe as isFoe };

/** Turns the action towards a point. Keeps the old direction when the point is on top of her. */
export function aimAt(g: Game, x: number, z: number) {
  const dx = x - Transform.x[g.player]!, dz = z - Transform.z[g.player]!, d = Math.sqrt(dx * dx + dz * dz);
  if (d > 0.15) { P.dirX = dx / d; P.dirZ = dz / d; }
}

/** Distance from the player's centre to the edge of a body. */
export function reachTo(g: Game, t: number): number {
  const dx = Transform.x[t]! - Transform.x[g.player]!, dz = Transform.z[t]! - Transform.z[g.player]!;
  return Math.sqrt(dx * dx + dz * dz) - Motion.radius[t]!;
}
/** Whoever the pointer means: the one under it, or the nearest within a hand's breadth of it. */
export function pointed(g: Game, slack: number): number {
  const { input } = g, h = g.world.deref(input.hover);
  return foe(g, h) ? h : nearestFoe(g, input.aimX, input.aimZ, slack);
}

/** Begins a skill. The caller has checked canInterrupt and readiness, and set the direction with aimAt. */
export function startSkill(g: Game, skill: number) {
  const e = g.player, { events } = g, x = Transform.x[e]!, z = Transform.z[e]!, main = skill === kit.bar[Bar.Main], stride = skill === kit.bar[Bar.Step];
  if (P.act !== SkillId.None) endAction(g);
  P.act = skill; P.t = 0; P.fired = false; P.twice = false; P.counted = false;
  P.glideX = Motion.vx[e]!; P.glideZ = Motion.vz[e]!;
  let length = 0;
  if (stride) { startStep(g, skill, x, z); length = kit.step.length; }
  else if (skill === SkillId.Chrism) playFor(e, kit.model, Clip.drink, CHRISM.total, 0.06);
  else {
    if (main) {
      P.swing = g.time <= P.chainUntil ? (P.swing + 1) % kit.chain : 0;
      P.mainReady = g.time + kit.total(skill);
      P.chainUntil = P.mainReady + kit.memory;
    } else if (skill === kit.bar[Bar.Second]) P.secondReady = g.time + kit.total(skill);
    length = kit.begin(g, skill);
  }
  const i = events.emit(Ev.Cast, e, main ? P.swing : -1, skill, x, 1.1, z, length);
  events.dx[i] = P.dirX; events.dz[i] = P.dirZ; events.w[i] = stride ? 0 : contactOf(skill);
}

/** Stops whatever is going on, landed or not. A skill cut short before its blow costs nothing. */
export function endAction(g: Game) {
  const skill = P.act;
  if (skill === SkillId.None) return;
  if (skill === kit.bar[Bar.Step]) Motion.ghost[g.player] = 0;
  if (P.fired) said(g, skill);
  P.act = SkillId.None;
  kit.ended?.(g, skill);
}

/** Said Twice: which skill is to happen again, when, and which way. */
const once = { skill: 0, at: 0, dx: 0, dz: 0 };
/** One of her skills has landed, and counts towards another way of doing it. Every so many, it is said again a moment later. */
function said(g: Game, skill: number) {
  if (P.counted) return;
  P.counted = true;
  const at = kit.bar.indexOf(skill), T = KINDNESS.saidTwice;
  if (at < Bar.Second || at > Bar.R) return;
  used(g, at);
  if (!g.run.gifts[Kind.saidTwice] || ++P.said < T.every) return;
  P.said = 0;
  once.skill = skill; once.at = g.time + (kit.againAfter ? kit.againAfter(g, skill) : T.after); once.dx = P.dirX; once.dz = P.dirZ;
}
/** Used among the dead: so often, and there is another way of it. */
function used(g: Game, at: number) {
  const { cls } = g.ps, { counts } = g.home.register, id = WAY_USES[cls]![at]!, need = WAY_NEEDS[cls]![at]!, n = counts[id] ?? 0;
  if (n >= need || !kit.ways?.[at] || nearestFoe(g, Transform.x[g.player]!, Transform.z[g.player]!, WAYS.near) < 0) return;
  counts[id] = n + 1;
  if (n + 1 < need) return;
  counts[WAY_OPEN[cls]![at]!] = 1; g.home.saveVersion++;
  g.events.emit(Ev.Way, g.player, at, 0, Transform.x[g.player], 0, Transform.z[g.player]);
}
/** The same skill from where she stands now, the way it went before. It costs nothing, and she goes on with whatever she does. */
export function stepSaid(g: Game) {
  if (once.at === 0) return;
  if (g.home.inside) { once.at = 0; return; }
  if (g.time < once.at) return;
  once.at = 0;
  const e = g.player, power = Fighter.power[e]!, dx = P.dirX, dz = P.dirZ, twice = P.twice;
  P.free = KINDNESS.saidTwice.share; P.dirX = once.dx; P.dirZ = once.dz; P.twice = false; Fighter.power[e] = power * P.free;
  g.events.emit(Ev.Kind, -1, once.skill, Kind.saidTwice, Transform.x[e], 0, Transform.z[e], 2);
  if (kit.again) kit.again(g, once.skill); else kit.land(g, once.skill);
  P.free = 0; P.dirX = dx; P.dirZ = dz; P.twice = twice; Fighter.power[e] = power;
}
/** Nothing is said again any more: a new game, or she has gone out. */
export function unsaid() { once.at = 0; }

function startStep(g: Game, skill: number, x: number, z: number) {
  const e = g.player, { ps } = g, S = kit.step;
  if (!ps.godMode) {
    if (ps.stepCharges === ps.stepChargesMax) ps.cooldown[skill] = ps.cooldownMax[skill]!;
    ps.stepCharges--;
  }
  P.dashLeft = S.length * roadStep(); P.lastX = x; P.lastZ = z;
  Motion.ghost[e] = 2; Motion.kx[e] = 0; Motion.kz[e] = 0;
  Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + S.time + S.grace + (hasEffect(ps, EffectBit.sureFoot) ? EFFECT.sureFoot.grace : 0));
  Transform.rot[e] = Math.atan2(P.dirX, P.dirZ);
  kit.stepped?.(g, x, z);
  playFor(e, kit.model, Clip.dash, S.time, 0.04);
}

/** Moves the present action on by one step and sets her speed. Call only while `P.act` is set, and not for one that `runs`. */
export function stepAction(g: Game, dt: number) {
  const e = g.player;
  P.t += dt;
  if (P.act === kit.bar[Bar.Step]) { stepDash(g, dt); return; }
  // What is left of her run carries into the swing, and the swing itself steps in.
  const glide = Math.max(0, 1 - P.t / 0.12) * 0.45;
  let vx = P.glideX * glide, vz = P.glideZ * glide;
  if (!P.fired && kit.into && P.act !== SkillId.Chrism) {
    const step = kit.into(g, P.act);
    if (step > 0 && roomAhead(g) > 0.35) { vx += P.dirX * step; vz += P.dirZ * step; }
  }
  Motion.vx[e] = vx; Motion.vz[e] = vz;
  if (!P.fired && P.t >= contactOf(P.act) - 1e-4) { P.fired = true; if (P.act === SkillId.Chrism) drink(g); else { kit.land(g, P.act); if (g.ps.found > 0) paidFor(g, P.act); said(g, P.act); } }
  if (P.act !== SkillId.None && P.t >= totalOf(P.act) - 1e-4) endAction(g);
}

/** Free space between her and the first body straight ahead, up to 3 m. */
function roomAhead(g: Game): number {
  const x = Transform.x[g.player]!, z = Transform.z[g.player]!, n = fighters.near(x, z, 4);
  let room = 3;
  for (let i = 0; i < n; i++) {
    const t = fighters.found[i]!;
    if (!foe(g, t)) continue;
    const dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, along = dx * P.dirX + dz * P.dirZ, off = Math.abs(dx * P.dirZ - dz * P.dirX);
    if (along > 0 && off < Motion.radius[t]! + 0.3) room = Math.min(room, along - Motion.radius[t]! - PLAYER.radius);
  }
  return room;
}

/** For the third blow of a left button, after it has landed on `struck` bodies: Brother Hollis's Gloves. */
export function warmHands(g: Game, struck: number) {
  const e = g.player;
  if (struck > 0 && hasEffect(g.ps, EffectBit.warmHands)) Health.hp[e] = Math.min(Health.max[e]!, Health.hp[e]! + Health.max[e]! * EFFECT.warmHands.share * Math.min(struck, EFFECT.warmHands.most));
}
/** Whether the left button's blow that begins now should land twice: Barnaby Crewe's Boots. Ask in `begin`; the second blow comes EFFECT.lateGuest.after later, costs nothing and gives nothing. */
export const lateGuest = (g: Game) => hasEffect(g.ps, EffectBit.lateGuest) && g.time - P.stillSince >= EFFECT.lateGuest.still;

function drink(g: Game) {
  const e = g.player, { ps } = g;
  if (!ps.godMode) ps.chrism--;
  cool(g, SkillId.Chrism);
  const heal = Math.min(Health.max[e]! - Health.hp[e]!, Health.max[e]! * CHRISM.heal * (1 + ps.stats[CHRISM_STAT]! / 100));
  Health.hp[e] = Health.hp[e]! + heal;
  if (hasEffect(ps, EffectBit.secondCup)) gainFlame(g, EFFECT.secondCup.flame, false);
  g.events.emit(Ev.Heal, e, -1, SkillId.Chrism, Transform.x[e], 1.1, Transform.z[e], heal);
}

/** Moves the `k` nearest of the first `n` hits to the front. */
export function nearestFirst(n: number, x: number, z: number, k: number) {
  for (let i = 0; i < k && i < n; i++) {
    let best = i, bestD = Infinity;
    for (let j = i; j < n; j++) { const t = hits[j]!, d = (Transform.x[t]! - x) ** 2 + (Transform.z[t]! - z) ** 2; if (d < bestD) { bestD = d; best = j; } }
    const t = hits[i]!; hits[i] = hits[best]!; hits[best] = t;
  }
}

/** A shot of fire from her hand, `ahead` metres in front if no wall is that near, `aside` metres to one side of the line. Goes through everybody. Returns it, or -1. */
export function launch(g: Game, skill: number, ahead: number, height: number, speed: number, radius: number, life: number, amount: number, aside = 0): number {
  const e = g.player, x = Transform.x[e]! + P.dirZ * aside, z = Transform.z[e]! - P.dirX * aside;
  if (aside !== 0 && !g.nav.sight(Transform.x[e]!, Transform.z[e]!, x, z)) return -1;
  const d = g.nav.sight(x, z, x + P.dirX * ahead, z + P.dirZ * ahead) ? ahead : 0, scale = Fighter.power[e]! * fireMul(g) * mul[skill === kit.bar[Bar.Second] || skill === SkillId.LanceWay ? Bar.Second : Bar.Main]!;
  const shot = fireProjectile(g, skill, Side.Mourner, e, x + P.dirX * d, height, z + P.dirZ * d, P.dirX * speed, 0, P.dirZ * speed, radius, life, amount * scale, 99);
  if (shot >= 0) Projectile.data[shot] = scale;
  return shot;
}

function stepDash(g: Game, dt: number) {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, long = kit.step.length, speed = long / kit.step.time;
  // Ends a step late, so that the last move still passes through bodies.
  if (P.dashLeft <= 1e-4) { endAction(g); Motion.vx[e] = 0; Motion.vz[e] = 0; return; }
  // A wall ends the step: she covered much less than she should have since the last one.
  if (P.t > dt * 1.5) {
    const went = (x - P.lastX) * P.dirX + (z - P.lastZ) * P.dirZ;
    if (went < 0.25 * speed * dt && P.dashLeft < long - speed * dt * 1.5) P.dashLeft = 0;
  }
  P.lastX = x; P.lastZ = z;
  const d = Math.min(P.dashLeft, speed * dt);
  P.dashLeft -= d;
  Motion.vx[e] = P.dirX * (d / dt); Motion.vz[e] = P.dirZ * (d / dt);
}
