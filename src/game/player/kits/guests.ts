/**
 * The Bidder's company. Up to 13 Fighters on her side: they keep a little behind her, go for whoever she names, walk through nobody
 * but her, and step out of the dark beside her when they are left behind. They have no Brain: what they think is in the arrays here,
 * by place in the company (0..12). Stepped from the kit, once a step. What the dead do about them is in game/enemies/allies.ts.
 */
import { MAX_ENTITIES, type World } from '../../../core/ecs.ts';
import { Ev } from '../../../core/events.ts';
import { angleDelta, clamp, TAU, turn } from '../../../core/math.ts';
import { play, playFor } from '../../anim.ts';
import { Anim, Brain, Corpse, Fighter, Health, Model, Motion, Status, Transform } from '../../components.ts';
import { damage, spawnFighter, stun } from '../../damage.ts';
import { BIDDER_EFFECT, CARRIED, GREAT, GUEST, KNOCK, LIFT, RANKS, ROW, VILLAGE } from '../../data/bidder.ts';
import { FIND, Find, worth } from '../../data/finds.ts';
import { AFFIX_IDS, EffectBit, hasEffect } from '../../data/items.ts';
import { KNACK, Knack, knack } from '../../data/trade.ts';
import { KINDNESS, Kind } from '../../data/nights.ts';
import { FLAME, isBoss, PLAYER } from '../../data/skills.ts';
import { S } from '../../enemies/mind.ts';
import { companyHealth, companyPower } from '../../foes.ts';
import type { Game } from '../../game.ts';
import { Bar, Clip, ModelId, Side, SkillId } from '../../ids.ts';
import { fighters } from '../../spatial.ts';
import { collectCircle, hits, hitStop, shake, strike } from '../../systems/combat.ts';
import { onLevelFloor } from '../../systems/movement.ts';
import { mul } from '../boons.ts';
import { isFoe } from '../skills.ts';
import { gainFlame, P } from '../state.ts';
import { way } from '../way.ts';

const N = GUEST.most, CRIT = AFFIX_IDS.indexOf('critical');
/** What one is doing. */
const Do = { Keep: 0, Blow: 1, Rush: 2, Leave: 3, /** Under the Bidder's feet; in the row. */ Carry: 4, Line: 5 } as const;

const id = new Int32Array(N), village = new Uint8Array(N), doing = new Uint8Array(N), t = new Float32Array(N), until = new Float64Array(N), share = new Float32Array(N);
const foe = new Int32Array(N), restUntil = new Float64Array(N), stuckFor = new Float32Array(N), straight = new Uint8Array(N), struck = new Uint8Array(N), other = new Uint8Array(N);
const toX = new Float32Array(N), toZ = new Float32Array(N);
/** The one who comes when Ask is done the other way; and until when he is on his way to bring both fists down. */
const great = new Uint8Array(N), slams = new Uint8Array(N);
/** Guest or not, by entity: place + 1. */
const placeOf = new Uint8Array(MAX_ENTITIES);

/** For the kit, the effects and the tests. */
export const company = {
  /** Those who stay, and everybody. */
  staying: 0, all: 0,
  /** Whom she has named, until when. */
  named: 0, namedUntil: 0,
  /** Until when they stand round her, and until when everybody is quicker. */
  ranksUntil: 0, quickUntil: 0,
  /** When the great one fell last. */
  greatFell: -99,
  /** They carry him (kits/bidder2.ts). */
  carried: false,
  /** Come out as soon as she is out in the abbey. */
  owed: 0,
};
let world: World | null = null, alongAt = 0, heading = 0, heaveAt = 0, heaveX = 0, heaveZ = 0, heaves = 0, heaveShare = 1, turnTaken = 0;
const out = new Float32Array(2), spot = new Float32Array(2);

/** The body in one place of the company, or -1. */
export const guestAt = (g: Game, i: number) => (world === g.world ? g.world.deref(id[i]!) : -1);
export const isGuest = (e: number) => e >= 0 && placeOf[e]! > 0;
export const isVillage = (e: number) => placeOf[e]! > 0 && village[placeOf[e]! - 1] === 1;
export const GUESTS = N;
export const isGreat = (e: number) => placeOf[e]! > 0 && great[placeOf[e]! - 1] === 1;
/** Their number, the great one counted for as many as he is worth. */
export function hands(g: Game): number { let n = company.all; for (let i = 0; i < N; i++) if (great[i] && guestAt(g, i) >= 0) n += GREAT.counts - 1; return n; }
/** The row, when they walk side by side: its middle, which way, until when. */
export const row = { until: 0, x: 0, z: 0, dx: 0, dz: 1, moves: true };
/** Whose own had to make room for those who got up (Dilys Brand's Second Boots). */
const fewer = (g: Game) => (worth(g.ps, Find.standsUp) > 0 && !way[Bar.Second] ? FIND.standsUp.fewer : 0);
export const mayKeep = (g: Game) => (way[Bar.Second] ? 1 : GUEST.keeps - fewer(g)) + (hasEffect(g.ps, EffectBit.oneMore) ? BIDDER_EFFECT.oneMore : 0) + (g.run.gifts[Kind.andYourSister] ? KINDNESS.andYourSister.keeps : 0);

/** Everybody goes, at once, and will be there again when she is out in the abbey: as many as were with her, and never fewer than she begins with. */
export function resetGuests(g: Game | null) {
  const same = g !== null && world === g.world;
  let n = 0;
  for (let i = 0; i < N; i++) {
    const e = world && (same || !g) ? world.deref(id[i]!) : -1;
    if (e >= 0) { if (!village[i] && doing[i] !== Do.Leave && !world!.has(e, Corpse)) n++; world!.kill(e); }
    id[i] = 0; doing[i] = Do.Keep; foe[i] = 0; village[i] = 0; great[i] = slams[i] = 0;
  }
  placeOf.fill(0); tossed = 0; row.until = 0; company.carried = false;
  company.owed = Math.max(GUEST.first, same ? company.owed : 0, n);
  company.staying = company.all = 0; company.greatFell = -99; company.named = 0; company.namedUntil = company.ranksUntil = company.quickUntil = 0; heaveAt = 0;
  world = g ? g.world : null; alongAt = 0;
  heading = g && g.player >= 0 ? Transform.rot[g.player]! : 0;
}

/** Somebody comes out of the dark at (x, z). Returns the place, or -1 when the company is full. `life`: seconds until this one goes home again, 0 to stay. */
export function invite(g: Game, x: number, z: number, life: number, much: number): number {
  let i = 0;
  while (i < N && id[i] !== 0) i++;
  if (i === N) return -1;
  const p = g.player, e = spawnFighter(g, ModelId.Guest, Side.Mourner, x, z, Transform.rot[p]!, 1, GUEST.radius, GUEST.mass);
  if (e < 0) return -1;
  id[i] = g.world.ref(e); placeOf[e] = i + 1; kept[i] = 0; great[i] = slams[i] = 0; village[i] = life > 0 ? 1 : 0; until[i] = life > 0 ? g.time + life : Infinity; share[i] = much;
  doing[i] = Do.Keep; t[i] = 0; foe[i] = 0; restUntil[i] = g.time + GUEST.come; stuckFor[i] = 0; straight[i] = 1;
  Health.hp[e] = Health.max[e] = healthOf(g, i);
  Health.armor[e] = GUEST.armor; Health.invuln[e] = g.time + GUEST.come;
  Fighter.poise[e] = Fighter.poiseLeft[e] = Health.max[e]! * GUEST.poise; Fighter.power[e] = Fighter.power[p]!;
  Model.scale[e] = 0.95 + Model.seed[e]! * 0.1; Model.dissolve[e] = 1; Model.flame[e] = 0;
  play(e, Clip.idle, 1, 0, true, true);
  if (life > 0) { company.all++; } else { company.staying++; company.all++; }
  announce(g, SkillId.Ask, e, x, z, 1);
  return i;
}
const healthOf = (g: Game, i: number) => Health.max[g.player]! * GUEST.hp * (village[i] ? VILLAGE.hp : great[i] ? GREAT.hp : 1) * companyHealth(g);
/** The great one comes. Returns the body, or -1. */
export function inviteGreat(g: Game, x: number, z: number): number {
  const i = invite(g, x, z, 0, 1);
  if (i < 0) return -1;
  const e = guestAt(g, i);
  great[i] = 1; Motion.radius[e] = GREAT.radius; Motion.mass[e] = GREAT.mass; Model.scale[e] = GREAT.size;
  Health.hp[e] = Health.max[e] = healthOf(g, i); Health.armor[e] = GREAT.armor; Fighter.poise[e] = Fighter.poiseLeft[e] = Health.max[e]! * GUEST.poise;
  announce(g, SkillId.AskWay, e, x, z, 0);
  return e;
}
export function greats(g: Game): number { let n = 0; for (let i = 0; i < N; i++) { const e = great[i] ? guestAt(g, i) : -1; if (e >= 0 && !g.world.has(e, Corpse) && doing[i] !== Do.Leave) n++; } return n; }
/** He comes down at (x, z). False when none of them can. */
export function slam(g: Game, x: number, z: number, much: number): boolean {
  let best = -1, least = Infinity;
  for (let i = 0; i < N; i++) {
    const e = great[i] ? guestAt(g, i) : -1;
    if (e < 0 || g.world.has(e, Corpse) || doing[i] === Do.Leave || slams[i]) continue;
    const d = (Transform.x[e]! - x) ** 2 + (Transform.z[e]! - z) ** 2;
    if (d < least) { least = d; best = i; }
  }
  if (best < 0) return false;
  const e = guestAt(g, best);
  toX[best] = x; toZ[best] = z; slams[best] = 1; slamShare = much;
  if (!g.nav.lineClear(Transform.x[e]!, Transform.z[e]!, x, z, 0.25)) place(g, best, e, x, z);
  doing[best] = Do.Rush; t[best] = 0; Motion.ghost[e] = 2; foe[best] = 0; Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + LIFT.rush);
  Health.hp[e] = Math.min(Health.max[e]!, Health.hp[e]! + Health.max[e]! * GREAT.mends);
  playFor(e, ModelId.Guest, Clip.attack2, LIFT.rush * 1.9, 0.05);
  return true;
}
let slamShare = 1;
function slamDown(g: Game, i: number, e: number) {
  slams[i] = 0; restUntil[i] = g.time + 0.35;
  const p = g.player, x = Transform.x[e]!, z = Transform.z[e]!, n = collectCircle(g, Side.Mourner, x, z, GREAT.radius1), amount = GREAT.slam * slamShare * (1 + (mul[Bar.Second]! - 1)) * Fighter.power[p]!;
  for (let k = 0; k < n; k++) {
    const o = hits[k]!, dx = Transform.x[o]! - x, dz = Transform.z[o]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    const boss = isBoss(Model.id[o]!);
    if (strike(g, p, o, amount * (boss ? GREAT.keeper : 1), 4, dx / d, dz / d, GREAT.push1) > 0 && !boss) stun(g, o, GREAT.stun);
  }
  if (n > 0) hitStop(g, 0.09);
  shake(g, 0.35, 0.25);
  announce(g, SkillId.AskWay, e, x, z, GREAT.radius1);
}
function announce(g: Game, skill: SkillId, e: number, x: number, z: number, size: number) { g.events.emit(Ev.Impact, e, -1, skill, x, 0, z, size); }

/** A free place near her, `side` radians from where she faces. The answer is in `spot`. */
export function besideHer(g: Game, side: number, far: number): Float32Array {
  const p = g.player, x = Transform.x[p]!, z = Transform.z[p]!, rot = Transform.rot[p]!;
  for (let k = 0; k < 8; k++) {
    const a = rot + side + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.8, sx = x + Math.sin(a) * far, sz = z + Math.cos(a) * far;
    if (g.nav.free(sx, sz, GUEST.radius) && g.nav.lineClear(x, z, sx, sz, 0.3)) { spot[0] = sx; spot[1] = sz; return spot; }
  }
  spot[0] = x; spot[1] = z;
  return spot;
}

/** Everybody is whole again. Returns whether that was any use. */
export function warmAll(g: Game): boolean {
  let any = false;
  for (let i = 0; i < N; i++) { const e = guestAt(g, i); if (e >= 0 && !g.world.has(e, Corpse) && Health.hp[e]! < Health.max[e]! - 0.5) { Health.hp[e] = Health.max[e]!; any = true; announce(g, SkillId.Ask, e, Transform.x[e]!, Transform.z[e]!, 0); } }
  return any;
}

/** This one: everybody goes for him, for a while. */
export function name(g: Game, e: number) { company.named = g.world.ref(e); company.namedUntil = g.time + KNOCK.named; }
export function namedOne(g: Game): number { const e = g.time < company.namedUntil ? g.world.deref(company.named) : -1; return isFoe(g, e) ? e : -1; }

/** They run to (x, z) and heave. False when there is nobody to do it. */
export function lift(g: Game, x: number, z: number, much = P.free || 1): boolean {
  if (company.all === 0) return false;
  let k = 0;
  for (let i = 0; i < N; i++) {
    const e = guestAt(g, i);
    if (e < 0 || g.world.has(e, Corpse) || doing[i] === Do.Leave) continue;
    const a = (k++ / Math.max(1, company.all)) * TAU + 0.4, sx = x + Math.sin(a) * 1.15, sz = z + Math.cos(a) * 1.15, ok = g.nav.free(sx, sz, GUEST.radius);
    toX[i] = ok ? sx : x; toZ[i] = ok ? sz : z;
    // Those who have no straight way there go through the dark.
    if (!g.nav.lineClear(Transform.x[e]!, Transform.z[e]!, toX[i]!, toZ[i]!, 0.25)) place(g, i, e, toX[i]!, toZ[i]!);
    doing[i] = Do.Rush; t[i] = 0; Motion.ghost[e] = 2; Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + LIFT.rush);
    play(e, Clip.run, 1.8, 0.06, true);
  }
  if (k === 0) return false;
  heaveAt = g.time + LIFT.rush; heaveX = x; heaveZ = z; heaveShare = much;
  // And Again: it got stuck in every doorway.
  heaves = g.run.gifts[Kind.andAgain] ? 2 : 1;
  return true;
}

/** Puts one somewhere else, out of the dark. */
function place(g: Game, i: number, e: number, x: number, z: number) {
  Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z; Transform.y[e] = Transform.py[e] = 0;
  onLevelFloor(e);
  Motion.vx[e] = Motion.vz[e] = Motion.kx[e] = Motion.kz[e] = 0;
  Model.dissolve[e] = 1; stuckFor[i] = 0; straight[i] = 1;
  announce(g, SkillId.Ask, e, x, z, 0);
}

/** She changes places with this one: he goes where she stands now. */
export function trade(g: Game, e: number, x: number, z: number, seconds: number) {
  const i = placeOf[e]! - 1;
  if (i < 0) return;
  toX[i] = x; toZ[i] = z; doing[i] = Do.Rush; t[i] = LIFT.rush - seconds; Motion.ghost[e] = 2; foe[i] = 0;
}
/** Who of them stands nearest to a point, within `r`. */
export function guestNear(g: Game, x: number, z: number, r: number): number {
  let best = -1, least = r * r;
  for (let i = 0; i < N; i++) {
    const e = guestAt(g, i);
    if (e < 0 || g.world.has(e, Corpse) || doing[i] === Do.Leave) continue;
    const d = (Transform.x[e]! - x) ** 2 + (Transform.z[e]! - z) ** 2;
    if (d < least) { least = d; best = e; }
  }
  return best;
}

/** What was meant for her: shared out among them, one after the other. */
export function takeFor(g: Game, by: number, amount: number) {
  if (company.all === 0) return;
  const each = Math.max(1, amount / Math.min(3, company.all));
  for (let left = amount, k = 0; left > 0.01 && k < N; k++) {
    turnTaken = (turnTaken + 1) % N;
    const e = guestAt(g, turnTaken);
    if (e < 0 || g.world.has(e, Corpse) || doing[turnTaken] === Do.Leave) continue;
    damage(g, e, by, Math.min(each, left), 0, 0, 0, 0);
    left -= each;
  }
}

/** One of them has fallen (`fell`), or has finished somebody. */
export function guestDeath(g: Game, e: number, by: number) {
  if (isGuest(by) && Fighter.side[e] === Side.Dead) gainFlame(g, FLAME.finish[Model.id[e]!] ?? 0);
  // Come Along, Then: the one she had named gets up again on her side.
  if (knack(g, Knack.way) && Fighter.side[e] === Side.Dead && g.time < company.namedUntil && g.time >= alongAt && g.world.ref(e) === company.named && !isBoss(Model.id[e]!)) {
    alongAt = g.time + KNACK.comeAlong.rest;
    invite(g, Transform.x[e]!, Transform.z[e]!, KNACK.comeAlong.seconds, 1);
  }
  if (!isGuest(e)) return;
  const i = placeOf[e]! - 1;
  if (great[i]) company.greatFell = g.time;
  placeOf[e] = 0; id[i] = 0; foe[i] = 0; great[i] = 0;
  company.all = Math.max(0, company.all - 1); if (!village[i]) company.staying = Math.max(0, company.staying - 1);
  if (!hasEffect(g.ps, EffectBit.longFarewell)) return;
  const F = BIDDER_EFFECT.longFarewell, x = Transform.x[e]!, z = Transform.z[e]!, n = collectCircle(g, Side.Mourner, x, z, F.radius), amount = F.damage * Fighter.power[g.player]!;
  for (let k = 0; k < n; k++) {
    const o = hits[k]!, dx = Transform.x[o]! - x, dz = Transform.z[o]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (strike(g, g.player, o, amount, 0, dx / d, dz / d, F.push) > 0 && !isBoss(Model.id[o]!)) stun(g, o, F.stun);
  }
  announce(g, SkillId.Guest, e, x, z, F.radius);
}

/** She is down: they take off their hats and go. */
export function sendHome(g: Game) {
  for (let i = 0; i < N; i++) { const e = guestAt(g, i); if (e >= 0 && doing[i] !== Do.Leave) leave(g, i, e); }
}
function leave(g: Game, i: number, e: number) {
  doing[i] = Do.Leave; t[i] = 0; Motion.vx[e] = 0; Motion.vz[e] = 0; Health.invuln[e] = Infinity;
  play(e, Clip.idle, 1, 0.2, true);
  announce(g, SkillId.Guest, e, Transform.x[e]!, Transform.z[e]!, 0);
}

// ------------------------------------------------------------------------------------------ every step

export function stepGuests(g: Game, dt: number) {
  const p = g.player, px = Transform.x[p]!, pz = Transform.z[p]!, calm = g.level.state !== 'playing' && g.level.state !== 'dead', v2 = Motion.vx[p]! * Motion.vx[p]! + Motion.vz[p]! * Motion.vz[p]!;
  if (company.owed > 0 && !g.ps.dead && !g.home.inside && g.home.passing === 0) {
    heading = Transform.rot[p]!;
    if (way[Bar.Second]) { const s = besideHer(g, Math.PI + 0.6, 1.9); inviteGreat(g, s[0]!, s[1]!); }
    else for (let k = 0; k < company.owed; k++) { const s = besideHer(g, Math.PI + (k & 1 ? 1 : -1) * (0.5 + (k >> 1) * 0.6), 1.7); invite(g, s[0]!, s[1]!, 0, 1); }
    company.owed = 0;
  }
  // Behind her is where she comes from: they do not swing round her whenever she turns to strike.
  if (v2 > 4) heading = turn(heading, Math.atan2(Motion.vx[p]!, Motion.vz[p]!), 3.2 * dt);
  if (heaveAt > 0 && g.time >= heaveAt) heave(g);
  toss(g, dt);
  const named = calm ? -1 : namedOne(g), ranks = g.time < company.ranksUntil, quick = g.time < company.quickUntil ? VILLAGE.quicker : 1;
  let all = 0, staying = 0, bearers = 0, inLine = 0;
  const lined = row.until > g.time, wide = lined ? company.all : 0;
  for (let i = 0; i < N; i++) {
    if (id[i] === 0) continue;
    const e = g.world.deref(id[i]!);
    if (e < 0) { id[i] = 0; continue; }
    if (g.world.has(e, Corpse)) continue;
    if (doing[i] !== Do.Leave) { all++; if (!village[i]) staying++; }
    Fighter.power[e] = Fighter.power[p]!; Health.armor[e] = ranks || lined ? Math.max(RANKS.armor, great[i] ? GREAT.armor : 0) : great[i] ? GREAT.armor : GUEST.armor;
    const most = healthOf(g, i);
    if (most !== Health.max[e]) { Health.hp[e] = Health.hp[e]! * (most / Health.max[e]!); Health.max[e] = most; }
    if (doing[i] === Do.Leave) {
      t[i] = t[i]! + dt; Motion.vx[e] = 0; Motion.vz[e] = 0;
      Model.dissolve[e] = Math.min(1, t[i]! / GUEST.go);
      if (t[i]! >= GUEST.go) { placeOf[e] = 0; id[i] = 0; g.world.kill(e); }
      continue;
    }
    if (Model.dissolve[e]! > 0) Model.dissolve[e] = Math.max(0, Model.dissolve[e]! - dt / GUEST.come);
    if (g.time >= until[i]!) {
      // They Stayed: two of the village, and never more than that beyond her own.
      if (village[i] && g.run.gifts[Kind.theyStayed] && staying < mayKeep(g) + KINDNESS.theyStayed.many && keptOn(g) < KINDNESS.theyStayed.many) { village[i] = 0; until[i] = Infinity; share[i] = 1; kept[i] = 1; announce(g, SkillId.Ask, e, Transform.x[e]!, Transform.z[e]!, 0); continue; }
      leave(g, i, e); continue;
    }
    if (doing[i] === Do.Rush) { rush(e, i, dt); if (slams[i] && doing[i] !== Do.Rush) slamDown(g, i, e); continue; }
    if (lined) { inRow(g, i, e, inLine++, wide, dt); continue; }
    if (company.carried && bearers < CARRIED.bearers) { bear(g, i, e, bearers++, dt); continue; }
    if (doing[i] === Do.Line || doing[i] === Do.Carry) { doing[i] = Do.Keep; Motion.ghost[e] = 0; restUntil[i] = g.time + 0.1; }
    if (Status.stunUntil[e]! > g.time) { doing[i] = Do.Keep; Motion.vx[e] = 0; Motion.vz[e] = 0; continue; }
    const dx = px - Transform.x[e]!, dz = pz - Transform.z[e]!, away = Math.sqrt(dx * dx + dz * dz);
    if (doing[i] === Do.Blow) { blow(g, i, e, dt * quick); continue; }
    if (away > GUEST.lost || stuckFor[i]! > GUEST.stuck) { const s = besideHer(g, Math.PI + (i & 1 ? 0.9 : -0.9), 1.6); place(g, i, e, s[0]!, s[1]!); foe[i] = 0; continue; }
    if (calm) foe[i] = 0; else if ((g.tick + i * 3) % 9 === 0 || named >= 0) choose(g, i, e, named, away, ranks);
    const f = foe[i] === 0 ? -1 : g.world.deref(foe[i]!);
    if (f >= 0 && isFoe(g, f)) {
      const fx = Transform.x[f]! - Transform.x[e]!, fz = Transform.z[f]! - Transform.z[e]!, d = Math.sqrt(fx * fx + fz * fz), gap = d - Motion.radius[f]! - Motion.radius[e]!;
      if (gap < (great[i] ? GREAT.room : GUEST.room)) {
        face(e, fx, fz, dt); slow(e, dt);
        if (g.time >= restUntil[i]! && Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(fx, fz))) < 0.6) begin(i, e, quick); else gait(e);
        continue;
      }
      if (!ranks) { approach(g, i, e, f, d, quick, dt); continue; }
    }
    keepUp(g, i, e, away, all - 1, ranks, dt);
  }
  company.all = all; company.staying = staying;
}

/** Those of the village who did not go home. */
const kept = new Uint8Array(N);
function keptOn(g: Game) { let n = 0; for (let i = 0; i < N; i++) if (kept[i] && guestAt(g, i) >= 0) n++; return n; }
/** The village stays on for this many seconds more. */
export function stayOn(seconds: number) { for (let i = 0; i < N; i++) if (village[i]) until[i] = until[i]! + seconds; }

/** Whom to go for: the named one, whoever is at hand, or nobody. Never somebody who has not noticed anything yet. */
function choose(g: Game, i: number, e: number, named: number, away: number, ranks: boolean) {
  if (named >= 0) {
    const d = (Transform.x[named]! - Transform.x[g.player]!) ** 2 + (Transform.z[named]! - Transform.z[g.player]!) ** 2;
    if (!ranks && d < KNOCK.nameReach * KNOCK.nameReach) { foe[i] = g.world.ref(named); return; }
  }
  if ((g.tick + i * 3) % 9 !== 0) return;
  const x = Transform.x[e]!, z = Transform.z[e]!, look = ranks ? 1.6 : GUEST.look, now = foe[i] === 0 ? -1 : g.world.deref(foe[i]!), n = away > GUEST.leash ? 0 : fighters.near(x, z, look + 1);
  let best = -1, least = 1e9;
  for (let k = 0; k < n; k++) {
    const o = fighters.found[k]!;
    if (!isFoe(g, o) || !awake(g, o)) continue;
    const ox = Transform.x[o]!, oz = Transform.z[o]!;
    if ((ox - Transform.x[g.player]!) ** 2 + (oz - Transform.z[g.player]!) ** 2 > GUEST.leash * GUEST.leash) continue;
    let cost = Math.sqrt((ox - x) ** 2 + (oz - z) ** 2) - Motion.radius[o]! - (o === now ? 1 : 0);
    // Not all on the same one, unless she says so.
    const r = g.world.ref(o);
    for (let m = 0; m < N; m++) if (m !== i && foe[m] === r) cost += 0.9;
    if (cost < least && cost < look + 1) { least = cost; best = o; }
  }
  if (best >= 0 && !g.nav.lineClear(x, z, Transform.x[best]!, Transform.z[best]!, 0.25)) best = -1;
  foe[i] = best < 0 ? 0 : g.world.ref(best);
}
function awake(g: Game, e: number) {
  if (isBoss(Model.id[e]!)) return g.level.bossPhase > 0;
  return !g.world.has(e, Brain) || (Brain.state[e]! >= S.Alert && Brain.state[e] !== S.Return && Brain.state[e] !== S.Calm);
}

function begin(i: number, e: number, quick: number) {
  doing[i] = Do.Blow; t[i] = 0; struck[i] = 0; other[i] = other[i]! ^ 1;
  Motion.vx[e] = 0; Motion.vz[e] = 0;
  playFor(e, ModelId.Guest, other[i] ? Clip.attack : Clip.attack2, (great[i] ? GREAT.total0 : GUEST.total) / quick, 0.08);
}
/** One blow. Weighs little by itself; with her knock on somebody, more. */
function blow(g: Game, i: number, e: number, dt: number) {
  t[i] = t[i]! + dt;
  Motion.vx[e] = 0; Motion.vz[e] = 0;
  const f = g.world.deref(foe[i]!), G = great[i] === 1;
  if (!struck[i] && t[i]! >= (G ? GREAT.contact0 : GUEST.contact)) {
    struck[i] = 1;
    if (isFoe(g, f)) {
      const dx = Transform.x[f]! - Transform.x[e]!, dz = Transform.z[f]! - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (d - Motion.radius[f]! - Motion.radius[e]! < (G ? GREAT.lands : GUEST.lands)) {
        // Her luck is theirs, spread evenly over all their blows.
        const luck = 1 + (PLAYER.critChance + g.ps.stats[CRIT]! / 100) * (PLAYER.critDamage - 1);
        const amount = (G ? GREAT.damage : GUEST.damage) * companyPower(g) * share[i]! * (g.run.gifts[Kind.sundayBest] ? 1 + KINDNESS.sundayBest.more : 1) * (1 + (mul[Bar.Second]! - 1) * 0.5) * (1 + KNACK.own.harder * knack(g, Knack.first)) * luck * Fighter.power[e]!, n = collectCircle(g, Side.Mourner, Transform.x[f]!, Transform.z[f]!, G ? GREAT.wide : GUEST.wide);
        if (hit(g, e, f, amount * (f === namedOne(g) ? KNOCK.harder : 1) * (G && isBoss(Model.id[f]!) ? GREAT.keeper : 1), dx / d, dz / d) && hasEffect(g.ps, EffectBit.warmWelcome)) gainFlame(g, BIDDER_EFFECT.warmWelcome);
        for (let k = 0; k < n; k++) if (hits[k] !== f) hit(g, e, hits[k]!, amount * (G ? GREAT.beside : GUEST.beside), dx / d, dz / d);
        if (G) announce(g, SkillId.AskWay, e, Transform.x[f]!, Transform.z[f]!, 1);
      }
    }
  } else if (!struck[i] && isFoe(g, f)) face(e, Transform.x[f]! - Transform.x[e]!, Transform.z[f]! - Transform.z[e]!, dt);
  if (t[i]! >= (G ? GREAT.total0 : GUEST.total)) { const r0 = G ? GREAT.rest0 : GUEST.rest0, r1 = G ? GREAT.rest1 : GUEST.rest1; doing[i] = Do.Keep; restUntil[i] = g.time + r0 + (r1 - r0) * ((Model.seed[e]! * 7.3 + g.time * 1.7) % 1); }
}

function hit(g: Game, e: number, f: number, amount: number, dx: number, dz: number): boolean {
  const dealt = strike(g, e, f, amount, 0, dx, dz, isGreat(e) ? GREAT.push : GUEST.push);
  if (dealt > 0 && !g.world.has(f, Corpse) && !isGreat(e)) Fighter.poiseLeft[f] = Math.min(Fighter.poise[f]!, Fighter.poiseLeft[f]! + dealt * (1 - GUEST.jolt));
  return dealt > 0;
}

/** After somebody: straight there, a little to the side of the others who are after the same one. */
function approach(g: Game, i: number, e: number, f: number, d: number, quick: number, dt: number) {
  const x = Transform.x[e]!, z = Transform.z[e]!, fx = Transform.x[f]!, fz = Transform.z[f]!;
  let own = Math.atan2(x - fx, z - fz), side = 0;
  for (let m = 0; m < N; m++) {
    if (m === i || foe[m] !== foe[i]) continue;
    const o = guestAt(g, m);
    if (o < 0) continue;
    const off = angleDelta(Math.atan2(Transform.x[o]! - fx, Transform.z[o]! - fz), own);
    if (Math.abs(off) < 0.7) side += (off > 0 || (off === 0 && m < i) ? 1 : -1) * (0.7 - Math.abs(off));
  }
  own += clamp(side, -0.8, 0.8);
  const r = Motion.radius[f]! + Motion.radius[e]! + GUEST.room * 0.5;
  go(g, i, e, fx + Math.sin(own) * r - x, fz + Math.cos(own) * r - z, GUEST.run * quick, dt);
  if (d > 1) { /* on the way */ } else face(e, fx - x, fz - z, dt);
}

/** Nobody to see to: a little behind her, in rows of three; round her when she has asked for it. */
function keepUp(g: Game, i: number, e: number, away: number, rank: number, ranks: boolean, dt: number) {
  const p = g.player;
  let sx, sz;
  if (ranks) { const a = (rank / Math.max(1, company.all)) * TAU + heading + 0.5; sx = Math.sin(a) * RANKS.radius; sz = Math.cos(a) * RANKS.radius; }
  else {
    const row = rank < 2 ? 0 : Math.floor((rank - 2) / 3) + 1, at = rank < 2 ? rank * 2 - 1 : ((rank - 2) % 3) - 1;
    const across = at * (row === 0 ? 1.25 : 1.15), back = row === 0 ? 0.95 : 1.05 + row * 1.05, s = Math.sin(heading), c = Math.cos(heading);
    sx = c * across - s * back; sz = -s * across - c * back;
  }
  const dx = Transform.x[p]! + sx - Transform.x[e]!, dz = Transform.z[p]! + sz - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz), hers = Math.sqrt(Motion.vx[p]! ** 2 + Motion.vz[p]! ** 2);
  // Nobody shuffles after every step of hers.
  if (d < (hers > 0.5 || ranks ? 0.1 : 0.45)) { slow(e, dt); if (ranks) face(e, sx, sz, dt); else if (hers < 0.5) faceTo(e, Transform.rot[p]!, 3 * dt); gait(e); stuckFor[i] = 0; return; }
  go(g, i, e, dx, dz, ranks || away > 4.5 ? GUEST.hurry : Math.min(GUEST.run, 1.2 + d * 2.6), dt);
  // She has got away from him and he does not come nearer: he will come another way.
  if (away > GUEST.near && Motion.vx[e]! * Motion.vx[e]! + Motion.vz[e]! * Motion.vz[e]! > 1 && Motion.blocked[e]) stuckFor[i] = stuckFor[i]! + dt * 1.5; else if (away <= GUEST.near) stuckFor[i] = 0;
}

/** Walks along (dx, dz), straight if there is a way, else by the field that leads to her. */
function go(g: Game, i: number, e: number, dx: number, dz: number, speed: number, dt: number) {
  const x = Transform.x[e]!, z = Transform.z[e]!;
  let d = Math.sqrt(dx * dx + dz * dz);
  if ((g.tick + i) % 8 === 0) straight[i] = g.nav.lineClear(x, z, x + dx, z + dz, GUEST.radius * 0.8) ? 1 : 0;
  if (!straight[i]) {
    foe[i] = 0;
    const w = g.nav.flow(x, z, out);
    if (w >= 0 && (out[0] !== 0 || out[1] !== 0)) { dx = out[0]!; dz = out[1]!; d = 1; } else stuckFor[i] = stuckFor[i]! + dt * 2;
  }
  if (d > 1e-4) { dx /= d; dz /= d; }
  speed = Math.min(speed, straight[i] ? d / Math.max(dt, 0.05) : speed);
  // Out of her way: whoever is on top of her steps aside.
  const ox = x - Transform.x[g.player]!, oz = z - Transform.z[g.player]!, o2 = ox * ox + oz * oz;
  let wx = dx * speed, wz = dz * speed;
  if (o2 < 0.8 && o2 > 1e-4) { const o = Math.sqrt(o2), k = (0.9 - o) * 5 / o; wx += ox * k; wz += oz * k; }
  const vx = Motion.vx[e]!, vz = Motion.vz[e]!, ax = wx - vx, az = wz - vz, a = Math.sqrt(ax * ax + az * az), step = 34 * dt, k = a > step ? step / a : 1;
  Motion.vx[e] = vx + ax * k; Motion.vz[e] = vz + az * k;
  face(e, Motion.vx[e]!, Motion.vz[e]!, dt); gait(e);
}
function slow(e: number, dt: number) { const k = Math.max(0, 1 - 14 * dt); Motion.vx[e] = Motion.vx[e]! * k; Motion.vz[e] = Motion.vz[e]! * k; }
function face(e: number, dx: number, dz: number, dt: number) { if (dx * dx + dz * dz > 0.02) faceTo(e, Math.atan2(dx, dz), 11 * dt); }
function faceTo(e: number, rot: number, most: number) { Transform.rot[e] = turn(Transform.rot[e]!, rot, most); }
function gait(e: number) {
  const v = Math.sqrt(Motion.vx[e]! * Motion.vx[e]! + Motion.vz[e]! * Motion.vz[e]!), moving = Anim.clip[e] !== Clip.idle;
  if (v < (moving ? 0.3 : 0.5)) { play(e, Clip.idle, 1, 0.2, true); Anim.rate[e] = 0.85 + Model.seed[e]! * 0.3; return; }
  const running = v > (Anim.clip[e] === Clip.run ? 2.4 : 3);
  play(e, running ? Clip.run : Clip.walk, 1, 0.14, true);
  Anim.rate[e] = clamp(v / (running ? GUEST.runClip : GUEST.walkClip), 0.5, 2);
}

/** Running to where she pointed, or past her. */
function rush(e: number, i: number, dt: number) {
  t[i] = t[i]! + dt;
  const left = Math.max(dt, LIFT.rush - t[i]!), dx = toX[i]! - Transform.x[e]!, dz = toZ[i]! - Transform.z[e]!;
  Motion.vx[e] = dx / left; Motion.vz[e] = dz / left;
  face(e, dx, dz, dt * 2);
  if (t[i]! < LIFT.rush) return;
  doing[i] = Do.Keep; Motion.ghost[e] = 0; Motion.vx[e] = 0; Motion.vz[e] = 0; restUntil[i] = 0;
}

/** Under him: at the four corners, a step ahead of where he goes. One great one by himself stands in the middle. */
function bear(g: Game, i: number, e: number, k: number, dt: number) {
  const p = g.player, lone = great[i] === 1 || company.all === 1, s = Math.sin(heading), c = Math.cos(heading), across = lone ? 0 : (k & 1 ? 1 : -1) * 0.36, along = lone ? 0 : (k < 2 ? 1 : -1) * 0.42;
  const dx = Transform.x[p]! + c * across + s * along - Transform.x[e]!, dz = Transform.z[p]! - s * across + c * along - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz);
  if (doing[i] !== Do.Carry) { doing[i] = Do.Carry; Motion.ghost[e] = 2; foe[i] = 0; if (d > 6) { place(g, i, e, Transform.x[p]!, Transform.z[p]!); return; } }
  if (d > 9) { place(g, i, e, Transform.x[p]!, Transform.z[p]!); return; }
  const v = Math.min(14, d * 14), q = d > 0.01 ? v / d : 0;
  Motion.vx[e] = Motion.vx[p]! + dx * q; Motion.vz[e] = Motion.vz[p]! + dz * q;
  faceTo(e, heading, 9 * dt); gait(e);
}
/** In the row, shoulder to shoulder, and a blow with every other step. */
function inRow(g: Game, i: number, e: number, k: number, n: number, dt: number) {
  const side = (k - (n - 1) / 2) * ROW.apart, dx = row.x + row.dz * side - Transform.x[e]!, dz = row.z - row.dx * side - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz), v = Math.min(11, d * 12), q = d > 0.01 ? v / d : 0, on = row.moves ? ROW.speed : 0;
  if (doing[i] !== Do.Line) { doing[i] = Do.Line; Motion.ghost[e] = 2; foe[i] = 0; t[i] = 0.2 + (k & 1) * 0.35; }
  Motion.vx[e] = row.dx * on + dx * q; Motion.vz[e] = row.dz * on + dz * q;
  face(e, row.dx, row.dz, dt * 1.5);
  t[i] = t[i]! - dt;
  if (t[i]! <= 0) { t[i] = 0.95; other[i] = other[i]! ^ 1; playFor(e, ModelId.Guest, other[i] ? Clip.attack : Clip.attack2, 0.62, 0.08); }
  else if (t[i]! < 0.35 || d > 1.5) gait(e);
}

/** All together. */
function heave(g: Game) {
  heaveAt = --heaves > 0 ? g.time + KINDNESS.andAgain.after : 0;
  const p = g.player, x = heaveX, z = heaveZ, amount = (LIFT.damage + LIFT.each * hands(g)) * heaveShare * mul[Bar.Q]! * Fighter.power[p]!, n = collectCircle(g, Side.Mourner, x, z, LIFT.radius);
  let any = false;
  for (let k = 0; k < n; k++) {
    const o = hits[k]!, dx = Transform.x[o]! - x, dz = Transform.z[o]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (strike(g, p, o, amount, 4, dx / d, dz / d, LIFT.push) <= 0) continue;
    any = true;
    if (!isBoss(Model.id[o]!)) { stun(g, o, LIFT.stun); if (Motion.mass[o]! < 5) up(g, o); }
  }
  for (let i = 0; i < N; i++) {
    const e = guestAt(g, i);
    if (e < 0 || g.world.has(e, Corpse) || doing[i] === Do.Leave) continue;
    if (slams[i]) continue;
    if (doing[i] === Do.Rush) { doing[i] = Do.Keep; Motion.ghost[e] = 0; Motion.vx[e] = 0; Motion.vz[e] = 0; }
    playFor(e, ModelId.Guest, Clip.attack2, 0.6, 0.05); restUntil[i] = g.time + 0.45;
  }
  if (any) { hitStop(g, 0.09); shake(g, 0.35, 0.25); }
  announce(g, SkillId.Lift, p, x, z, LIFT.radius);
}

// ------------------------------------------------------------------------------------------ thrown up

const TOSSED = 32, upWho = new Int32Array(TOSSED), upT = new Float32Array(TOSSED), upY = new Float32Array(TOSSED);
let tossed = 0;
function up(g: Game, e: number) { const h = g.world.ref(e); for (let i = 0; i < tossed; i++) if (upWho[i] === h) return; if (tossed < TOSSED) { upWho[tossed] = h; upT[tossed] = 0; upY[tossed] = 0; tossed++; } }
/** Up and down again. Only the change is added, so the floor may be where it likes. */
function toss(g: Game, dt: number) {
  for (let i = tossed - 1; i >= 0; i--) {
    const e = g.world.deref(upWho[i]!), s = Math.min(1, (upT[i] = upT[i]! + dt) / LIFT.air), y = 4 * LIFT.high * s * (1 - s);
    if (e >= 0) Transform.y[e] = Transform.y[e]! + y - upY[i]!;
    upY[i] = y;
    if (e < 0 || s >= 1) { tossed--; upWho[i] = upWho[tossed]!; upT[i] = upT[tossed]!; upY[i] = upY[tossed]!; }
  }
}


