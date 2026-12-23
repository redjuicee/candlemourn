/**
 * The Sin-Eater's other ways (game/ways.ts): bread broken over the ground, the bowl poured out, the loaf inside one of them, what is meant for
 * them on the heads of whoever the lantern lights, and a table laid for one that stays. eater.ts asks for them; what a sin is stays there.
 *
 * Ev.Impact by `c`: CrustWay (b -1 it is strewn, v how wide, 1 somebody stops to eat: a is who), SecondWay (b 0 it is poured, v how wide, w how many went with it),
 * LetLieWay (b 0 a swallows it: from the Sin-Eater along dx/dz, 1 he goes off, v how wide, w how many it was, 2 it is handed on), OnMyHeadWay (b 0 it begins, 1 a blow has
 * fallen on a's head: along dx/dz from them, 2 it is over), TableWay (b 0 it is laid, v how wide, 1 somebody was eaten at x/z: dx/dz to the table, 2 it is cleared, 3 a round of it).
 */
import type { Query, World } from '../../../core/ecs.ts';
import { Ev, HitFlag } from '../../../core/events.ts';
import { Brain, Corpse, Fighter, Health, Model, Motion, Transform, Zone } from '../../components.ts';
import { damage, slow, stun } from '../../damage.ts';
import { CRUMBS, POURED, SMALL, SWALLOWED, THEIRS } from '../../data/eater.ts';
import { FIND, Find, worth } from '../../data/finds.ts';
import { KINDNESS, Kind } from '../../data/nights.ts';
import { HITSTOP, isBoss } from '../../data/skills.ts';
import { Knack, knack, lasts } from '../../data/trade.ts';
import { sitDown } from '../../enemies/index.ts';
import type { Game } from '../../game.ts';
import { Bar, Side, SkillId } from '../../ids.ts';
import { fighters } from '../../spatial.ts';
import { collectCircle, fireProjectile, hitStop, hits, shake, strike } from '../../systems/combat.ts';
import { mul } from '../boons.ts';
import { sins } from '../sins.ts';
import { burnAll, cool, isFoe, nearestFirst, pointed, reachTo, spend } from '../skills.ts';
import { P, fireMul } from '../state.ts';
import { eat, mend, owe, owesFor, weigh } from './eater.ts';

const has = (g: Game, k: number) => g.run.gifts[k]! > 0;
const groundAt = (g: Game, x: number, z: number) => g.dungeon.ground?.[Math.floor(z) * g.dungeon.w + Math.floor(x)] ?? 0;
const px = (g: Game) => Transform.x[g.player]!, pz = (g: Game) => Transform.z[g.player]!;
function say(g: Game, skill: number, what: number, a: number, x: number, z: number, v: number, dx = 0, dz = 0, w = 0) { const i = g.events.emit(Ev.Impact, a, what, skill, x, 1, z, v); g.events.dx[i] = dx; g.events.dz[i] = dz; g.events.w[i] = w; }

/** On their heads: until when. `fell`: blows that have gone on. */
export const theirs = { until: 0, from: 0, fell: 0 };
/** The small table. `flame`: what was burnt for it, `share`: how hard they were when they laid it. */
export const small = { until: 0, from: 0, next: 0, x: 0, z: 0, y: 0, flame: 0, share: 1, eaten: 0, goes: 0 };
/** Those who have swallowed it: who, when he goes off, what it was, how much of it, whether it was handed on already. */
const MOUTHS = 6;
export const mouths = { ref: new Int32Array(MOUTHS), at: new Float64Array(MOUTHS), from: new Float64Array(MOUTHS), much: new Float32Array(MOUTHS), goes: new Uint8Array(MOUTHS), handed: new Uint8Array(MOUTHS) };
/** What was put into the last one, for Said Twice; what was poured out last. */
let lastGoes = 0, poured = 0, world: World | null = null, zones: Query;
const nearby = new Int32Array(256);

export function reset2(g: Game | null) {
  if (g && g.world === world) sweepCrumbs(g);
  if (g && g.world !== world) { world = g.world; zones = g.world.query(Transform, Zone); }
  theirs.until = small.until = 0; small.eaten = 0; mouths.ref.fill(0); lastGoes = poured = 0;
}
function sweepCrumbs(g: Game) { for (let i = zones.count - 1; i >= 0; i--) { const e = zones.ids[i]!; if (Zone.skill[e] === SkillId.CrustWay) g.world.kill(e); } }
/** They have gone out: nobody stops to eat any more, and nobody goes off. */
export function clear2(g: Game) { if (g.world === world) sweepCrumbs(g); theirs.until = small.until = 0; small.eaten = 0; mouths.ref.fill(0); }

// ------------------------------------------------------------------------------------------ Crust

/** It goes up out of the hand in one piece and comes down in many. */
export function strew(g: Game) {
  const e = g.player, x = px(g), z = pz(g), h = pointed(g, 0.6), tx = h >= 0 ? Transform.x[h]! : g.input.aimX, tz = h >= 0 ? Transform.z[h]! : g.input.aimZ;
  spend(g, g.ps.cost[SkillId.Crust]!);
  let dx = tx - x, dz = tz - z, d = Math.sqrt(dx * dx + dz * dz);
  if (d > CRUMBS.reach) { dx *= CRUMBS.reach / d; dz *= CRUMBS.reach / d; d = CRUMBS.reach; }
  for (let k = 0; k < 12 && !g.nav.sight(x, z, x + dx, z + dz); k++) { dx *= 0.85; dz *= 0.85; }
  const t = Math.min(CRUMBS.longest, Math.max(CRUMBS.shortest, d / CRUMBS.speed)), much = CRUMBS.damage * Fighter.power[e]! * fireMul(g) * mul[Bar.Second]!;
  fireProjectile(g, SkillId.CrustWay, Side.Mourner, e, x, CRUMBS.height, z, dx / t, (0.5 * CRUMBS.gravity * t * t - CRUMBS.height) / t, dz / t, 0.25, 3, much, 0);
}
/** Whoever walks over it stops for it, once, and owes for it. */
function stepCrumbs(g: Game) {
  let n = 0, oldest = -1;
  for (let i = zones.count - 1; i >= 0; i--) {
    const q = zones.ids[i]!;
    if (Zone.skill[q] !== SkillId.CrustWay || !g.world.isAlive(q)) continue;
    n++; if (oldest < 0 || Zone.life[q]! < Zone.life[oldest]!) oldest = q;
    if ((g.tick + i) % 4 !== 0) continue;
    if (has(g, Kind.morningsBread)) Zone.radius[q] = CRUMBS.radius * 1.3;
    const m = collectCircle(g, Side.Mourner, Transform.x[q]!, Transform.z[q]!, Zone.radius[q]! * 0.9);
    for (let k = 0; k < m; k++) {
      const t = hits[k]!, big = isBoss(Model.id[t]!) || Motion.mass[t]! >= 5;
      if (big) slow(g, t, CRUMBS.slow, 0.2);
      if (Model.hidden[t] || owesFor(g, t) > 0) continue;
      owe(g, t);
      say(g, SkillId.CrustWay, 1, t, Transform.x[t]!, Transform.z[t]!, big ? 0 : 1);
      if (big) continue;
      if (g.world.has(t, Brain)) sitDown(g, t, g.time + CRUMBS.eats); else stun(g, t, CRUMBS.eats);
    }
  }
  if (n > CRUMBS.most && oldest >= 0) g.world.kill(oldest);
}

// ------------------------------------------------------------------------------------------ Second Helping

/** Everything in the bowl, over everybody. */
export function pourOut(g: Game) {
  const e = g.player, x = px(g), z = pz(g), went = P.free > 0 ? poured : sins.count, deep = has(g, Kind.deepDish), wide = (POURED.radius + POURED.wider * went) * (deep ? KINDNESS.deepDish.wide : 1);
  spend(g, g.ps.cost[SkillId.Second]!); cool(g, SkillId.Second);
  const n = collectCircle(g, Side.Mourner, x, z, wide), amount = (POURED.damage + POURED.each * went) * mul[Bar.Q]! * Fighter.power[e]!;
  let struck = 0;
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    owe(g, t);
    if (strike(g, e, t, amount, HitFlag.Heavy, dx / d, dz / d, POURED.push) <= 0) continue;
    struck++; if (!isBoss(Model.id[t]!)) stun(g, t, POURED.stun);
  }
  if (P.free === 0) { poured = went; sins.count = 0; weigh(); }
  if (struck > 0) { hitStop(g, HITSTOP.heavy); if (deep) mend(g, KINDNESS.deepDish.mends * Math.min(KINDNESS.deepDish.most, struck), SkillId.Second); }
  shake(g, 0.2 + went * 0.025, 0.25);
  say(g, SkillId.SecondWay, 0, e, x, z, wide, 0, 0, went);
}

// ------------------------------------------------------------------------------------------ Let It Lie

const holds = (g: Game, e: number) => { const r = g.world.ref(e); for (let i = 0; i < MOUTHS; i++) if (mouths.ref[i] === r) return i; return -1; };
/** Share of the time until he goes off, 0..1, or -1 when he has not swallowed anything. */
export const swelling = (g: Game, e: number) => { const i = holds(g, e); return i < 0 ? -1 : 1 - Math.max(0, mouths.at[i]! - g.time) / SWALLOWED.fuse; };
function swallow(g: Game, t: number, much: number, goes: number, fuse: number, handed: boolean, fx: number, fz: number) {
  let i = 0; while (i < MOUTHS && mouths.ref[i] !== 0) i++;
  if (i === MOUTHS) return;
  mouths.ref[i] = g.world.ref(t); mouths.from[i] = g.time; mouths.at[i] = g.time + fuse; mouths.much[i] = much; mouths.goes[i] = goes; mouths.handed[i] = handed ? 1 : 0;
  say(g, SkillId.LetLieWay, handed ? 2 : 0, t, Transform.x[t]!, Transform.z[t]!, Motion.radius[t]!, Transform.x[t]! - fx, Transform.z[t]! - fz);
}
/** The nearest to a spot who has nothing in him yet. */
function empty(g: Game, x: number, z: number, r: number, not = -1): number {
  const n = fighters.near(x, z, r, nearby);
  let best = -1, least = r * r;
  for (let i = 0; i < n; i++) { const t = nearby[i]!, d = (Transform.x[t]! - x) ** 2 + (Transform.z[t]! - z) ** 2; if (t === not || d > least || !isFoe(g, t) || Model.hidden[t] || holds(g, t) >= 0 || !g.nav.sight(x, z, Transform.x[t]!, Transform.z[t]!)) continue; least = d; best = t; }
  return best;
}
/** False when there is nobody to give it to: it costs nothing then. */
export function putIn(g: Game): boolean {
  const x = px(g), z = pz(g);
  let t = pointed(g, 1.2);
  if (t >= 0 && (reachTo(g, t) > SWALLOWED.reach || holds(g, t) >= 0 || !g.nav.sight(x, z, Transform.x[t]!, Transform.z[t]!))) t = -1;
  if (t < 0) { t = empty(g, g.input.aimX, g.input.aimZ, 3.5); if (t >= 0 && reachTo(g, t) > SWALLOWED.reach) t = -1; }
  if (t < 0) t = empty(g, x, z, SWALLOWED.reach);
  if (t < 0) { if (P.free === 0) g.events.emit(Ev.Denied, g.player, -1, SkillId.LetLie); return false; }
  spend(g, g.ps.cost[SkillId.LetLie]!); cool(g, SkillId.LetLie);
  const goes = P.free > 0 ? lastGoes : Math.ceil(sins.count * SWALLOWED.puts), much = (SWALLOWED.damage + SWALLOWED.each * goes) * mul[Bar.W]! * Fighter.power[g.player]! * fireMul(g);
  if (P.free === 0) { lastGoes = goes; const k = worth(g.ps, Find.noWaste); sins.count -= Math.max(0, goes - Math.floor(goes * Math.min(1, FIND.noWaste.keeps * k))); weigh(); }
  swallow(g, t, much, goes, SWALLOWED.fuse, false, x, z);
  // Two Loaves: another one, for the next.
  if (has(g, Kind.twoLoaves)) { const o = empty(g, Transform.x[t]!, Transform.z[t]!, SWALLOWED.look, t); if (o >= 0) swallow(g, o, much, goes, SWALLOWED.fuse + 0.35, false, x, z); }
  return true;
}
function stepMouths(g: Game) {
  for (let i = 0; i < MOUTHS; i++) {
    if (mouths.ref[i] === 0) continue;
    const t = g.world.deref(mouths.ref[i]!);
    if (t < 0) { mouths.ref[i] = 0; continue; }
    if (g.time >= mouths.at[i]! || g.world.has(t, Corpse)) { goOff(g, i, t); continue; }
    if (isBoss(Model.id[t]!) || Motion.mass[t]! >= 5) continue;
    slow(g, t, SWALLOWED.slow, 0.2);
    // It wants company.
    const o = nextTo(g, t);
    if (o < 0) continue;
    const dx = Transform.x[o]! - Transform.x[t]!, dz = Transform.z[o]! - Transform.z[t]!, d = Math.sqrt(dx * dx + dz * dz), along = d > 1e-3 ? (Motion.kx[t]! * dx + Motion.kz[t]! * dz) / d : 0;
    if (d < Motion.radius[t]! + Motion.radius[o]! + 0.25 || along >= SWALLOWED.drawn) continue;
    Motion.kx[t] = Motion.kx[t]! + (dx / d) * (SWALLOWED.drawn - along); Motion.kz[t] = Motion.kz[t]! + (dz / d) * (SWALLOWED.drawn - along);
  }
}
function nextTo(g: Game, t: number): number {
  const x = Transform.x[t]!, z = Transform.z[t]!, n = fighters.near(x, z, SWALLOWED.look, nearby);
  let best = -1, least = Infinity;
  for (let i = 0; i < n; i++) { const o = nearby[i]!, d = (Transform.x[o]! - x) ** 2 + (Transform.z[o]! - z) ** 2; if (o !== t && d < least && isFoe(g, o) && !Model.hidden[o]) { least = d; best = o; } }
  return best;
}
function goOff(g: Game, i: number, t: number) {
  const x = Transform.x[t]!, z = Transform.z[t]!, much = mouths.much[i]!, goes = mouths.goes[i]!, last = mouths.handed[i] === 1, e = g.player;
  mouths.ref[i] = 0;
  const n = collectCircle(g, Side.Mourner, x, z, SWALLOWED.radius);
  let next = -1;
  for (let k = 0; k < n; k++) {
    const o = hits[k]!, dx = Transform.x[o]! - x, dz = Transform.z[o]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1, own = o === t;
    if (strike(g, e, o, much * (own ? SWALLOWED.own : 1), HitFlag.Heavy, dx / d, dz / d, own ? 0 : SWALLOWED.push) <= 0) continue;
    if (!isBoss(Model.id[o]!)) stun(g, o, SWALLOWED.stun);
    if (!own && next < 0 && !g.world.has(o, Corpse)) next = o;
  }
  hitStop(g, HITSTOP.heavy); shake(g, 0.35 + goes * 0.03, 0.3);
  say(g, SkillId.LetLieWay, 1, t, x, z, SWALLOWED.radius, 0, 0, goes);
  // The Rest of It: the next one has what is left.
  if (!last && next >= 0 && knack(g, Knack.way)) swallow(g, next, much * SWALLOWED.handed, goes, SWALLOWED.fuse * 0.5, true, x, z);
}

// ------------------------------------------------------------------------------------------ On My Head

export function onTheirs(g: Game) {
  const e = g.player;
  spend(g, g.ps.cost[SkillId.OnMyHead]!); cool(g, SkillId.OnMyHead);
  theirs.until = Math.max(g.time, P.free > 0 ? theirs.until : 0) + (THEIRS.life + lasts(g)) * (P.free || 1); theirs.from = g.time; theirs.fell = 0; weigh();
  say(g, SkillId.OnMyHeadWay, 0, e, px(g), pz(g), lit(g));
}
/** How far the light is worth anything. */
export const lit = (g: Game) => Math.max(THEIRS.least, g.ps.lanternRadius * 0.8);
/** Something was meant for them, `took` of it: it falls on whoever stands in the light. */
export function passOn(g: Game, took: number) {
  if (theirs.until <= g.time) return;
  const e = g.player, x = px(g), z = pz(g), n = Math.min(THEIRS.many, sorted(g, x, z)), amount = THEIRS.damage * Fighter.power[e]! * fireMul(g) + Math.min(THEIRS.most * Fighter.power[e]!, took * THEIRS.back);
  theirs.fell++;
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (strike(g, e, t, amount, 0, dx / d, dz / d, 1.5) <= 0) continue;
    if (!isBoss(Model.id[t]!)) stun(g, t, THEIRS.stun);
    say(g, SkillId.OnMyHeadWay, 1, t, Transform.x[t]!, Transform.z[t]!, 1, dx, dz);
  }
  if (n > 0) shake(g, 0.15, 0.12);
}
function sorted(g: Game, x: number, z: number) { const n = collectCircle(g, Side.Mourner, x, z, lit(g)); nearestFirst(n, x, z, THEIRS.many); return n; }

// ------------------------------------------------------------------------------------------ The Whole Table

export function layOne(g: Game) {
  const e = g.player, x = px(g), z = pz(g), flame = burnAll(g, SMALL.least), longer = has(g, Kind.secondSitting) ? 1 + KINDNESS.secondSitting.share : 1;
  cool(g, SkillId.Table); P.gutterUntil = g.time + SMALL.gutter;
  if (P.free > 0 && small.until > g.time) { small.until += SMALL.life * P.free; return; }
  const ahead = g.nav.free(x + P.dirX * 1.3, z + P.dirZ * 1.3, 0.5) && g.nav.sight(x, z, x + P.dirX * 1.3, z + P.dirZ * 1.3) ? 1.3 : 0;
  small.x = x + P.dirX * ahead; small.z = z + P.dirZ * ahead; small.y = groundAt(g, small.x, small.z); small.from = g.time; small.until = g.time + SMALL.life * longer; small.next = g.time + 0.25;
  small.flame = flame; small.share = Fighter.power[e]! * fireMul(g); small.eaten = 0; small.goes = 0;
  Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + 0.4);
  shake(g, 0.3, 0.3); hitStop(g, HITSTOP.light);
  say(g, SkillId.TableWay, 0, e, small.x, small.z, SMALL.radius);
}
/** Somebody has been finished: at the table, or not. */
export function atTable(g: Game, e: number) {
  if (small.until <= g.time) return;
  const x = Transform.x[e]!, z = Transform.z[e]!, dx = small.x - x, dz = small.z - z;
  if (dx * dx + dz * dz > SMALL.radius * SMALL.radius) return;
  small.eaten++; small.goes++;
  eat(g, SMALL.eats, x, z); mend(g, SMALL.mends, SkillId.Table);
  say(g, SkillId.TableWay, 1, e, x, z, 1, dx, dz);
}
function stepSmall(g: Game) {
  if (g.time >= small.until) { small.until = 0; say(g, SkillId.TableWay, 2, g.player, small.x, small.z, 1); return; }
  const eaten = small.eaten, round = g.time >= small.next;
  if (eaten === 0 && !round) return;
  small.eaten = 0; if (round) small.next += SMALL.every;
  // However many it was in one go, it goes round once, and only a little harder.
  const amount = small.share * ((round ? small.flame * SMALL.perFlame : 0) + (eaten > 0 ? (small.flame * SMALL.eatenPerFlame + SMALL.each * sins.count) * Math.sqrt(eaten) : 0)), n = collectCircle(g, Side.Mourner, small.x, small.z, SMALL.radius);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, dx = Transform.x[t]! - small.x, dz = Transform.z[t]! - small.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (!isBoss(Model.id[t]!)) slow(g, t, SMALL.slow, SMALL.every + 0.1);
    if (eaten > 0) strike(g, g.player, t, amount, 0, -dx / d, -dz / d, SMALL.push); else damage(g, t, g.player, amount, HitFlag.Burn, 0, 0, 0);
  }
  if (eaten > 0) { shake(g, 0.16, 0.14); say(g, SkillId.TableWay, 3, g.player, small.x, small.z, SMALL.radius); }
}

// ------------------------------------------------------------------------------------------ every step

export function step2(g: Game) {
  if (g.world !== world) return;
  stepCrumbs(g); stepMouths(g);
  if (small.until > 0) stepSmall(g);
  if (theirs.until > 0 && g.time >= theirs.until) { theirs.until = 0; weigh(); say(g, SkillId.OnMyHeadWay, 2, g.player, px(g), pz(g), 1); }
}
