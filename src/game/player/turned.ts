/**
 * Cherished things that turn a skill into something else to play (data/finds.ts, TURNS): what they have in common.
 *
 *   inLife(g, skill)       the share of her health a skill is paid with instead of Flame, 0 for the usual way
 *   paidFor(g, skill)      it has landed: takes it. Whoever she finishes soon after gives some back (gaveBack, from systems/finds.ts)
 *   throwOut, stepOut      something thrown that comes home: the Mourner's Lance, the Bidder's staff. `isOut(g)` while it is on its way
 *
 * The others are where their skill is: Peal held and whoever rings by themselves (kits/ringer.ts), graves and stones (kits/sexton.ts), one bee and one
 * hive (kits/teller.ts), whoever gets up (kits/bidder.ts), the bowl held out (kits/eater.ts).
 */
import { Ev } from '../../core/events.ts';
import { Health, Projectile, Transform } from '../components.ts';
import { FIND, Find, worth } from '../data/finds.ts';
import type { Game } from '../game.ts';
import { Side, SkillId } from '../ids.ts';
import { fireProjectile } from '../systems/combat.ts';
import { gainFlame } from './state.ts';

const T = {
  /** Until when somebody finished gives health back, how often still, and how much of it each time. */
  until: 0, times: 0, back: 0,
  /** What is out: the shot, whether it is on its way home, where it was last, when she stops waiting for it. */
  shot: 0, home: false, x: 0, z: 0, y: 0, gone: 0,
  skill: 0, find: 0, speed: 0, radius: 0, amount: 0, data: 0, flame: 0,
};
const clean = { ...T };
export function resetTurned(g: Game | null) { if (g && T.shot !== 0) { const e = g.world.deref(T.shot); if (e >= 0 && g.world.has(e, Projectile) && Projectile.skill[e] === T.skill) g.world.kill(e); } Object.assign(T, clean); } // alloc-ok: only on a new game, on getting up again and at a door

// ------------------------------------------------------------------------------------------- paid in life

const findOf = (skill: number) => (skill === SkillId.Snuff ? Find.ownHand : skill === SkillId.Crust ? Find.ownCrust : -1);
const numbersOf = (skill: number) => (skill === SkillId.Snuff ? FIND.ownHand : FIND.ownCrust);
export function inLife(g: Game, skill: number): number { const f = findOf(skill); return f >= 0 && worth(g.ps, f) > 0 ? numbersOf(skill).share : 0; }
/** Whether she has that much to give. */
export function canPay(g: Game, skill: number): boolean { const share = inLife(g, skill); return share <= 0 || g.ps.godMode || Health.hp[g.player]! >= Health.max[g.player]! * (share + numbersOf(skill).least); }
export function paidFor(g: Game, skill: number) {
  const share = inLife(g, skill), p = g.player;
  if (share <= 0 || g.ps.dead) return;
  const K = numbersOf(skill), f = findOf(skill);
  if (!g.ps.godMode) Health.hp[p] = Math.max(1, Health.hp[p]! - Health.max[p]! * share);
  T.until = g.time + K.within; T.times = K.times; T.back = K.back * worth(g.ps, f);
  g.events.emit(Ev.Find, p, 0, f, Transform.x[p], 0, Transform.z[p], share);
}
/** She has finished somebody at (x, z). */
export function gaveBack(g: Game, x: number, z: number) {
  if (T.times <= 0 || g.time > T.until) return;
  T.times--;
  const p = g.player, got = Math.min(Health.max[p]! - Health.hp[p]!, Health.max[p]! * T.back);
  if (got <= 0) return;
  Health.hp[p] = Health.hp[p]! + got;
  g.events.emit(Ev.Heal, p, -1, 0, Transform.x[p], 1.1, Transform.z[p], got);
  const i = g.events.emit(Ev.Find, p, 1, worth(g.ps, Find.ownHand) > 0 ? Find.ownHand : Find.ownCrust, x, 0, z, 0); g.events.dx[i] = Transform.x[p]! - x; g.events.dz[i] = Transform.z[p]! - z;
}

// ------------------------------------------------------------------------------------- out and home again

export const isOut = (g: Game) => T.shot !== 0 && g.time < T.gone;
/** This shot has just left her hand, and is to come back. */
export function throwOut(g: Game, shot: number, find: number, speed: number, flame: number, waits: number) {
  if (shot < 0) return;
  T.shot = g.world.ref(shot); T.home = false; T.gone = g.time + waits; T.find = find; T.speed = speed; T.flame = flame;
  T.skill = Projectile.skill[shot]!; T.radius = Projectile.radius[shot]!; T.amount = Projectile.damage[shot]!; T.data = Projectile.data[shot]!;
  T.x = Transform.x[shot]!; T.z = Transform.z[shot]!; T.y = Transform.y[shot]!;
}
/** For the one that is on its way home: so much Flame more when she has it. */
export const addFlame = (n: number, most: number) => { T.flame = Math.min(most, T.flame + n); };
export function stepOut(g: Game) {
  if (T.shot === 0) return;
  const p = g.player, e = g.world.deref(T.shot), px = Transform.x[p]!, pz = Transform.z[p]!;
  if (e < 0 || !g.world.has(e, Projectile) || Projectile.skill[e] !== T.skill) {
    // It has gone as far as it goes, or a wall was there. On the way home a wall keeps it.
    if (T.home || g.time >= T.gone || g.ps.dead) { T.shot = 0; return; }
    const dx = px - T.x, dz = pz - T.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    const back = fireProjectile(g, T.skill, Side.Mourner, p, T.x, T.y, T.z, dx / d * T.speed, 0, dz / d * T.speed, T.radius, T.gone - g.time, T.amount, 99);
    if (back < 0) { T.shot = 0; return; }
    Projectile.lastHit[back] = 1; Projectile.data[back] = T.data; T.shot = g.world.ref(back); T.home = true;
    const i = g.events.emit(Ev.Find, p, 0, T.find, T.x, T.y, T.z, 0); g.events.dx[i] = dx; g.events.dz[i] = dz;
    return;
  }
  const x = Transform.x[e]!, z = Transform.z[e]!;
  T.x = x; T.z = z;
  if (!T.home) return;
  const dx = px - x, dz = pz - z, d = Math.sqrt(dx * dx + dz * dz);
  if (d < FIND.comesHome.catches) {
    g.world.kill(e); T.shot = 0;
    if (g.ps.dead) return;
    gainFlame(g, T.flame, false);
    g.events.emit(Ev.Find, p, 1, T.find, px, 0, pz, 1);
    return;
  }
  // It goes round a corner after her as far as it can see her.
  Projectile.vx[e] = dx / d * T.speed; Projectile.vz[e] = dz / d * T.speed; Transform.rot[e] = Math.atan2(dx, dz);
}
