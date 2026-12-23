/**
 * The Teller's other ways (game/ways.ts): the smoke is drawn round herself, the hive goes on her back, the honey on her coat, the ribbon is
 * tied between two, and the Queen flies at her side. teller.ts asks for them; the bees are its own.
 *
 * Ev.Impact by `c`: SmokeWay (b 0 it closes round her, 1 one of her bees has told on her, 2 it has thinned out by itself; 3 the smoke that a bee has carried along),
 * SkepWay (b 0 it is on her back, 1 bees leave it, 2 it is set down for good), HoneyWay (b 0 it is on her, 1 somebody sticks: a is who, 2 it has run off),
 * CrapeWay (b 0 it is tied: from x/z along dx/dz to the other, 1 the free end is tied to the next, 2 one has felt it: a is who, v how much, 3 it is undone),
 * QueenWay (b 0 she comes, 1 she has stung: from dx/dz to x/z, 2 the last one, 3 she has gone, 4 on to the next: a is who, the v-th, from dx/dz).
 */
import { MAX_ENTITIES } from '../../../core/ecs.ts';
import { Ev, EventReader, HitFlag } from '../../../core/events.ts';
import { Corpse, Fighter, Health, Model, Motion, Transform } from '../../components.ts';
import { damage, slow } from '../../damage.ts';
import { Find, worth as wearing } from '../../data/finds.ts';
import { AFFIX_IDS, EffectBit, hasEffect } from '../../data/items.ts';
import { KNACK, Knack, knack, lasts } from '../../data/trade.ts';
import { KINDNESS, Kind } from '../../data/nights.ts';
import { isBoss } from '../../data/skills.ts';
import { QUEEN, COURT, HONEY, PACKED, SHROUD, SMEARED, TIED } from '../../data/teller.ts';
import type { Game } from '../../game.ts';
import { Bar, Side, SkillId } from '../../ids.ts';
import { collectCircle, hits, hitStop, shake } from '../../systems/combat.ts';
import { hers, mul } from '../boons.ts';
import { burnAll, cool, isFoe as foe, nearestFirst, pointed, reachTo, spend } from '../skills.ts';
import { P, fireMul } from '../state.ts';
import { unseen } from '../unseen.ts';
import { Bee, choose, keener, luck, sees, send, setHive, smell, sting, swarmOut } from './teller.ts';

const has = (g: Game, k: number) => g.run.gifts[k]! > 0, ARMOUR = AFFIX_IDS.indexOf('armour');

/** Until when each of them lasts, 0 when it is not there. Read by the effects. */
export const shroud = { until: 0, from: 0 };
export const pack = { until: 0, from: 0, next: 0 };
export const smear = { until: 0, from: 0, mended: 0, on: false };
/** Those on one ribbon: two, or three with The Whole Row. */
export const tie2 = { until: 0, next: 0, moves: 0, n: 0, ref: new Int32Array(TIED.most), x: new Float32Array(TIED.most), z: new Float32Array(TIED.most) };
/** At her side. `x`, `z`: whom she stung last, for the way she flies. */
export const court = { until: 0, from: 0, next: 0, each: 0, n: 0, target: 0, stungAt: -9, x: 0, z: 0 };

/** What was felt since the last step, by place on the ribbon. */
const felt = new Float32Array(TIED.most);
/** By body: until when it is stuck to her honey. */
export const stuckTill = new Float64Array(MAX_ENTITIES);
let news: EventReader | null = null;

function say(g: Game, skill: number, what: number, a: number, x: number, z: number, v: number, dx = 0, dz = 0) { const i = g.events.emit(Ev.Impact, a, what, skill, x, 0, z, v); g.events.dx[i] = dx; g.events.dz[i] = dz; }
const px = (g: Game) => Transform.x[g.player]!, pz = (g: Game) => Transform.z[g.player]!;

export function reset2(g: Game | null) {
  if (g) { uncoat(g); if (g.player >= 0) Model.dissolve[g.player] = 0; }
  shroud.until = pack.until = smear.until = tie2.until = court.until = 0; tie2.n = 0; smear.on = false; unseen.until = 0; court.stungAt = -9;
  stuckTill.fill(0);
  news = g ? new EventReader(g.events) : null; // alloc-ok: only on a new game, on getting up again and at a door
}
/** She has gone out: everything goes with her. */
export function died2(g: Game) { shroud.until = pack.until = smear.until = tie2.until = court.until = 0; tie2.n = 0; unseen.until = 0; Model.dissolve[g.player] = 0; uncoat(g); }

// ------------------------------------------------------------------------------------------ smoke

export function drawRound(g: Game) {
  spend(g, g.ps.cost[SkillId.Smoke]!);
  const wet = has(g, Kind.wetLeaves) ? KINDNESS.wetLeaves.longer : 1, x = px(g), z = pz(g);
  shroud.from = g.time; shroud.until = unseen.until = Math.max(shroud.until, g.time + SHROUD.life * wet); unseen.x = x; unseen.z = z;
  P.secondReady = Math.max(P.secondReady, g.time + SHROUD.rest * wet);
  // Whoever stands on top of her has it in his clothes.
  smell(g, x, z, SHROUD.carries * 0.7);
  say(g, SkillId.SmokeWay, 0, g.player, x, z, SHROUD.life * wet);
}
/** Whether the bees that leave now leave out of the smoke. */
export const hidden = (g: Game) => shroud.until > g.time;
/** One of them has arrived: everybody near him smells of it, and they know where it came from. */
export function foundOut(g: Game, t: number) {
  const r = SHROUD.carries * (has(g, Kind.wetLeaves) ? KINDNESS.wetLeaves.wide : 1);
  smell(g, Transform.x[t]!, Transform.z[t]!, r);
  say(g, SkillId.SmokeWay, 3, t, Transform.x[t]!, Transform.z[t]!, r);
  show(g);
}
/** Whatever hurts somebody at once shows where she is. */
export function show(g: Game) {
  if (shroud.until <= g.time) return;
  shroud.until = unseen.until = 0; P.secondReady = Math.min(P.secondReady, g.time + SHROUD.after);
  say(g, SkillId.SmokeWay, 1, g.player, px(g), pz(g), 1);
}

// ------------------------------------------------------------------------------------------- the hive

export function takeUp(g: Game) {
  spend(g, g.ps.cost[SkillId.Skep]!); cool(g, SkillId.Skep);
  pack.from = g.time; pack.next = Math.min(pack.until > g.time ? pack.next : Infinity, g.time + PACKED.first);
  pack.until = Math.max(g.time, P.free > 0 ? pack.until : 0) + (PACKED.life + lasts(g)) * (P.free || 1);
  say(g, SkillId.SkepWay, 0, g.player, px(g), pz(g), PACKED.reach);
}
function stepPack(g: Game) {
  const x = px(g), z = pz(g), power = mul[Bar.Q]! * fireMul(g);
  if (g.time >= pack.until) {
    pack.until = 0;
    if (knack(g, Knack.other)) swarmOut(g, SkillId.Sting, x, z, KNACK.turnedOut.bees, PACKED.damage * power);
    say(g, SkillId.SkepWay, 2, g.player, x, z, 1);
    return;
  }
  if (g.time < pack.next) return;
  const many = PACKED.bees + (has(g, Kind.threeSkeps) ? KINDNESS.threeSkeps.more : 0);
  let n = collectCircle(g, Side.Mourner, x, z, PACKED.reach);
  // Whoever she is after with the Queen comes first, for these as for every other.
  const meant = court.until > g.time ? g.world.deref(court.target) : -1;
  if (n === 0 && !foe(g, meant)) { pack.next = g.time + 0.1; return; }
  pack.next = Math.max(pack.next + PACKED.every, g.time + PACKED.every * 0.5);
  nearestFirst(n, x, z, many);
  if (foe(g, meant)) { hits[0] = meant; n = Math.max(1, n); }
  for (let i = 0; i < many; i++) {
    const t = hits[i % n]!, a = Math.atan2(Transform.x[t]! - x, Transform.z[t]! - z);
    send(g, SkillId.Sting, x, z, a + (i & 1 ? 1 : -1) * (0.8 + 0.2 * i), PACKED.speed, PACKED.reach + 3, t, PACKED.damage * power, Bee.Free);
  }
  say(g, SkillId.SkepWay, 1, g.player, x, z, many);
  const close = collectCircle(g, Side.Mourner, x, z, PACKED.face);
  for (let i = 0; i < close; i++) {
    const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1, k = PACKED.push / Math.max(1, Motion.mass[t]!);
    if (isBoss(Model.id[t]!)) continue;
    slow(g, t, PACKED.slow, PACKED.every + 0.1); Motion.kx[t] = Motion.kx[t]! + dx / d * k; Motion.kz[t] = Motion.kz[t]! + dz / d * k;
  }
}

// ------------------------------------------------------------------------------------------ the honey

export function smearOn(g: Game) {
  spend(g, g.ps.cost[SkillId.Honey]!); cool(g, SkillId.Honey);
  smear.from = g.time; smear.until = Math.max(g.time, P.free > 0 ? smear.until : 0) + SMEARED.life * (P.free || 1); smear.mended = g.time;
  say(g, SkillId.HoneyWay, 0, g.player, px(g), pz(g), 1);
}
/** Her own coat again. */
function uncoat(g: Game) { if (smear.on && g.player >= 0) Health.armor[g.player] = g.ps.stats[ARMOUR]! / 100; smear.on = false; }
function stepSmear(g: Game) {
  const x = px(g), z = pz(g);
  if (g.time >= smear.until) { smear.until = 0; uncoat(g); say(g, SkillId.HoneyWay, 2, g.player, x, z, 1); return; }
  Health.armor[g.player] = 1 - (1 - g.ps.stats[ARMOUR]! / 100) * (1 - SMEARED.less); smear.on = true;
  if (g.tick % 6 !== 0) return;
  const n = collectCircle(g, Side.Mourner, x, z, SMEARED.touch), smokes = wearing(g.ps, Find.smokedHoney) > 0;
  for (let i = 0; i < n; i++) if (!isBoss(Model.id[hits[i]!]!)) slow(g, hits[i]!, SMEARED.drags, 0.2);
  if (smokes) smell(g, x, z, SMEARED.touch);
  if (hasEffect(g.ps, EffectBit.winterHoney)) Health.hp[g.player] = Math.min(Health.max[g.player]!, Health.hp[g.player]! + Health.max[g.player]! * HONEY.mends * (g.time - smear.mended));
  smear.mended = g.time;
}
/** Somebody has struck her while it is on her, and is still holding on to it. */
function sticks(g: Game, t: number) {
  if (!foe(g, t) || reachTo(g, t) > SMEARED.hand || stuckTill[t]! > g.time) return;
  stuckTill[t] = g.time + SMEARED.stuck;
  slow(g, t, isBoss(Model.id[t]!) ? SMEARED.boss : SMEARED.speed, SMEARED.stuck);
  if (wearing(g.ps, Find.smokedHoney) > 0) smell(g, Transform.x[t]!, Transform.z[t]!, 0.1);
  // Comb and All: it stings whoever is in it.
  const C = KINDNESS.comb, more = has(g, Kind.comb) ? C.dps * SMEARED.stuck : 0;
  say(g, SkillId.HoneyWay, 1, t, Transform.x[t]!, Transform.z[t]!, Motion.radius[t]!);
  if (damage(g, t, g.player, (SMEARED.damage + more) * mul[Bar.W]! * Fighter.power[g.player]! * keener(g, t) * luck(g), 0, 0, 0, 0) > 0) sting(g, t);
}

// ------------------------------------------------------------------------------------------ the ribbon

const on = (g: Game, e: number) => { const r = g.world.ref(e); for (let i = 0; i < tie2.n; i++) if (tie2.ref[i] === r) return true; return false; };
/** The nearest to (x, z) who is not on it yet. */
function another(g: Game, x: number, z: number): number {
  const n = collectCircle(g, Side.Mourner, x, z, TIED.hop);
  nearestFirst(n, x, z, Math.min(n, TIED.most + 1));
  for (let i = 0; i < n; i++) if (!on(g, hits[i]!) && !Model.hidden[hits[i]!]) return hits[i]!;
  return -1;
}
/** Ties `t` on at the end of it. */
function tieOn(g: Game, t: number, first: boolean) {
  const at = tie2.n++, x = Transform.x[t]!, z = Transform.z[t]!, fx = at > 0 ? tie2.x[at - 1]! : px(g), fz = at > 0 ? tie2.z[at - 1]! : pz(g);
  tie2.ref[at] = g.world.ref(t); tie2.x[at] = x; tie2.z[at] = z; felt[at] = 0;
  say(g, SkillId.CrapeWay, first ? 0 : 1, t, x, z, Motion.radius[t]!, x - fx, z - fz);
}
/** True when there was somebody to tie it to. */
export function tieBetween(g: Game, aimX: number, aimZ: number) {
  spend(g, g.ps.cost[SkillId.Crape]!); cool(g, SkillId.Crape);
  const x = px(g), z = pz(g);
  // Said Twice: the same ribbon, for longer.
  if (P.free > 0 && tie2.until > g.time) { tie2.until += TIED.life * P.free; return; }
  let t = pointed(g, 2);
  if (t >= 0 && (reachTo(g, t) > TIED.reach || !sees(g, x, z, t))) t = -1;
  if (t < 0) t = choose(g, aimX, aimZ, TIED.hop * 0.6, -1);
  tie2.n = 0; tie2.until = g.time + TIED.life; tie2.next = g.time + TIED.every; tie2.moves = TIED.moves;
  if (t < 0) { tie2.until = 0; say(g, SkillId.CrapeWay, 3, -1, aimX, aimZ, 0); return; }
  tieOn(g, t, true);
  const most = has(g, Kind.wholeRow) ? KINDNESS.wholeRow.many : 2;
  while (tie2.n < Math.min(TIED.most, most)) { const o = another(g, tie2.x[tie2.n - 1]!, tie2.z[tie2.n - 1]!); if (o < 0) break; tieOn(g, o, true); }
}
/** One of them is finished: the free end goes to the next. */
export function untie(g: Game, e: number) {
  const r = g.world.ref(e);
  for (let i = 0; i < tie2.n; i++) {
    if (tie2.ref[i] !== r) continue;
    const x = Transform.x[e]!, z = Transform.z[e]!;
    tie2.n--;
    for (let k = i; k < tie2.n; k++) { tie2.ref[k] = tie2.ref[k + 1]!; tie2.x[k] = tie2.x[k + 1]!; tie2.z[k] = tie2.z[k + 1]!; felt[k] = felt[k + 1]!; }
    if (hasEffect(g.ps, EffectBit.newHive)) setHive(g, x, z, true);
    if (tie2.moves === 0) return;
    const o = another(g, x, z);
    if (o >= 0) { tie2.moves--; tie2.until += TIED.more; tieOn(g, o, false); }
    return;
  }
}
function stepTie(g: Game) {
  const p = g.player, power = Fighter.power[p]! * fireMul(g);
  for (let i = tie2.n - 1; i >= 0; i--) {
    const e = g.world.deref(tie2.ref[i]!);
    if (!foe(g, e)) { tie2.n--; for (let k = i; k < tie2.n; k++) { tie2.ref[k] = tie2.ref[k + 1]!; tie2.x[k] = tie2.x[k + 1]!; tie2.z[k] = tie2.z[k + 1]!; felt[k] = felt[k + 1]!; } continue; }
    tie2.x[i] = Transform.x[e]!; tie2.z[i] = Transform.z[e]!;
  }
  if (tie2.n === 0 || g.time >= tie2.until) { tie2.until = 0; tie2.n = 0; say(g, SkillId.CrapeWay, 3, -1, tie2.x[0]!, tie2.z[0]!, 1); return; }
  const n = tie2.n, bites = g.time >= tie2.next;
  // It has no more give than it has.
  for (let i = 1; i < n; i++) {
    const a = g.world.deref(tie2.ref[i - 1]!), b = g.world.deref(tie2.ref[i]!), dx = tie2.x[i]! - tie2.x[i - 1]!, dz = tie2.z[i]! - tie2.z[i - 1]!, d = Math.sqrt(dx * dx + dz * dz);
    if (d <= TIED.long) continue;
    pull(a, dx / d, dz / d); pull(b, -dx / d, -dz / d);
  }
  if (bites) tie2.next += TIED.every;
  // Whoever goes down of this frees his place, so they are looked up by who they are.
  for (let i = 0; i < n; i++) { ends[i] = tie2.ref[i]!; much[i] = felt[i]!; felt[i] = 0; }
  for (let i = 0; i < n; i++) {
    const e = g.world.deref(ends[i]!);
    if (!foe(g, e)) continue;
    let from = n === 1 ? much[i]! * TIED.alone : 0;
    for (let k = 0; k < n; k++) if (k !== i) from += much[k]! * TIED.share;
    if (bites) damage(g, e, p, TIED.dps * TIED.every * power * luck(g) * keener(g, e), HitFlag.Burn, 0, 0, 0);
    if (from <= 0 || g.world.has(e, Corpse)) continue;
    say(g, SkillId.CrapeWay, 2, e, Transform.x[e]!, Transform.z[e]!, from);
    damage(g, e, p, from, HitFlag.Burn, 0, 0, 0);
  }
}
const ends = new Int32Array(TIED.most), much = new Float32Array(TIED.most);
function pull(e: number, ux: number, uz: number) {
  if (isBoss(Model.id[e]!) || Motion.mass[e]! >= 5) return;
  const along = Motion.kx[e]! * ux + Motion.kz[e]! * uz;
  if (along < TIED.pull) { Motion.kx[e] = Motion.kx[e]! + ux * (TIED.pull - along); Motion.kz[e] = Motion.kz[e]! + uz * (TIED.pull - along); }
}

// ------------------------------------------------------------------------------------------ the Queen

export function askHer(g: Game) {
  const e = g.player, longer = has(g, Kind.longLiveHer) ? KINDNESS.longLiveHer.longer : 1, x = px(g), z = pz(g), flame = burnAll(g, COURT.least);
  cool(g, SkillId.Queen);
  P.gutterUntil = g.time + COURT.gutter;
  Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + 0.4);
  if (P.free > 0 && court.until > g.time) { court.until += COURT.life * P.free; return; }
  court.from = g.time; court.until = g.time + COURT.life * longer * (P.free || 1); court.next = g.time + COURT.first; court.n = 0; court.target = 0; court.x = x; court.z = z; court.stungAt = -9;
  court.each = flame * COURT.damagePerFlame * fireMul(g) * Fighter.power[e]!;
  hitStop(g, 0.04); shake(g, 0.35, 0.35);
  say(g, SkillId.QueenWay, 0, e, x, z, court.until - g.time);
}
function stepCourt(g: Game) {
  const p = g.player, x = px(g), z = pz(g), over = g.time >= court.until;
  if (over && court.n < 0) { court.until = 0; say(g, SkillId.QueenWay, 3, p, x, z, 1); return; }
  if (g.time < court.next && !over) return;
  let t = pointed(g, COURT.slack);
  if (t < 0 || reachTo(g, t) > COURT.reach || !sees(g, x, z, t)) t = g.world.deref(P.target);
  if (!foe(g, t) || reachTo(g, t) > COURT.reach || !sees(g, x, z, t)) t = choose(g, x, z, COURT.reach * 0.75, -1);
  if (t < 0) { if (over) court.n = -1; else court.next = g.time + 0.1; return; }
  court.target = g.world.ref(t);
  court.next = g.time + COURT.every; court.n = over ? -1 : court.n + 1;
  const tx = Transform.x[t]!, tz = Transform.z[t]!, amount = court.each * (over ? COURT.last : 1) * luck(g), dx = tx - x, dz = tz - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
  if (strike2(g, t, amount * keener(g, t), over, dx / d, dz / d)) sting(g, t);
  // And has a word with the next, and the one after that.
  let fx = tx, fz = tz; been[0] = t;
  const more = Math.round(COURT.on * (over ? 1.6 : 1));
  for (let k = 1; k <= more; k++) {
    const n = collectCircle(g, Side.Mourner, fx, fz, COURT.near);
    let o = -1, least = Infinity;
    for (let i = 0; i < n; i++) { const e = hits[i]!, q = (Transform.x[e]! - fx) ** 2 + (Transform.z[e]! - fz) ** 2; let had = false; for (let m = 0; m < k; m++) if (been[m] === e) had = true; if (!had && q < least) { least = q; o = e; } }
    if (o < 0) break;
    been[k] = o;
    const ox = Transform.x[o]!, oz = Transform.z[o]!;
    say(g, SkillId.QueenWay, 4, o, ox, oz, k, ox - fx, oz - fz);
    if (damage(g, o, p, amount * COURT.share * keener(g, o), over ? HitFlag.Heavy : HitFlag.Burn, 0, 0, 0) > 0) sting(g, o);
    if (!over && !isBoss(Model.id[o]!) && Motion.mass[o]! < 5) { const ax = tx - ox, az = tz - oz, l = Math.sqrt(ax * ax + az * az); if (l > QUEEN.stop) { Motion.kx[o] = ax / l * COURT.pull; Motion.kz[o] = az / l * COURT.pull; } }
    fx = ox; fz = oz;
  }
  say(g, SkillId.QueenWay, over ? 2 : 1, t, tx, tz, Motion.radius[t]!, court.stungAt > g.time - 1 ? court.x - tx : x - tx, court.stungAt > g.time - 1 ? court.z - tz : z - tz);
  court.stungAt = g.time; court.x = tx; court.z = tz;
  if (over) { hitStop(g, 0.09); shake(g, 0.4, 0.3); }
  show(g);
}
const been = new Int32Array(16);
const strike2 = (g: Game, t: number, amount: number, last: boolean, dx: number, dz: number) => damage(g, t, g.player, amount, last ? HitFlag.Heavy : 0, dx, dz, last ? COURT.push * 4 : COURT.push) > 0;
/** Whom the hives send theirs to while she is out, or -1. */
export function courtTarget(g: Game): number { const t = court.until > g.time ? g.world.deref(court.target) : -1; return foe(g, t) ? t : -1; }

// ------------------------------------------------------------------------------------------ every step

export function step2(g: Game) {
  listen(g);
  // Hardly there herself.
  const thin = shroud.until > g.time ? SHROUD.thin : 0, now = Model.dissolve[g.player]!;
  if (now !== thin) Model.dissolve[g.player] = Math.abs(thin - now) < 0.05 ? thin : now + (thin > now ? 0.05 : -0.05);
  if (shroud.until > 0 && g.time >= shroud.until) { shroud.until = 0; say(g, SkillId.SmokeWay, 2, g.player, px(g), pz(g), 1); }
  if (pack.until > 0) stepPack(g);
  if (smear.until > 0) stepSmear(g);
  if (tie2.until > 0) { stepTie(g); drain(); }
  if (court.until > 0) stepCourt(g);
}
/** What has been struck since the last step: she, with honey on her, or somebody on a ribbon. */
function listen(g: Game) {
  const r = news, ev = g.events, p = g.player;
  while (r && r.next()) {
    if (ev.type[r.i] !== Ev.Hit) continue;
    const a = ev.a[r.i]!, b = ev.b[r.i]!;
    if (a === p) { if (smear.until > g.time && b >= 0 && !(ev.c[r.i]! & HitFlag.Burn)) sticks(g, b); continue; }
    if (tie2.until === 0 || !hers(g, b)) continue;
    const h = g.world.ref(a);
    for (let i = 0; i < tie2.n; i++) if (tie2.ref[i] === h) { felt[i] = felt[i]! + ev.v[r.i]!; break; }
  }
}
/** What the ribbon itself did is not felt a second time. */
function drain() { const r = news; while (r && r.next()) { /* let go */ } }
