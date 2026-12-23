/**
 * What the finds do (docs/NIGHTS.md, 7; numbers in data/finds.ts). The kits see to those that change a skill of theirs; the rest is here:
 * what happens by itself in the system, what is done to a blow or a step in the small functions that damage.ts, state.ts and skills.ts ask.
 *
 * Ev.Find, by `c`: washday, crowdIn, ofVoss, ofThorpe (x/z, v how far it reaches), atTheDoor, ofSlate, grip (a: who), fallsOn, ofPellow (a: who, x/z from where,
 * dx/dz the way there in metres), goodMiss, ofTasker, dryFeet (a: she). Those that only change a number say so as well, for the eye alone and
 * never often: stoodStill (v 0: it takes hold, else what it kept off her), turnAbout, goodRun (v 0..1), kettle (a: she), saveString (x/z the lamp,
 * v how many), brimful, unawares, firstName (a: who), insist (a: who, v how many times in a row), longReach (x/z, dx/dz, v how far). The kits say
 * carried, twoHums, ringHome, overShoulder, restful, callHome and smokedHoney (x/z, dx/dz where it has a way, v how far). Ev.Fond when a beloved
 * thing has got better. From the Ferry School: sitDown and ofTallis (x/z, v how far it reaches), bringsBack (a: she, dx/dz where from).
 */
import { MAX_ENTITIES } from '../../core/ecs.ts';
import { Ev, HitFlag, type EventReader } from '../../core/events.ts';
import { Brain, Corpse, Fighter, Health, Model, Motion, Transform } from '../components.ts';
import { burn, damage, slow, stun } from '../damage.ts';
import { FIND as K, Find, FIND_COUNT, fond, worth } from '../data/finds.ts';
import { isBoss } from '../data/skills.ts';
import { isBig } from '../foes.ts';
import type { Game, System } from '../game.ts';
import { Bar, Side, SkillId } from '../ids.ts';
import { remember, worthOf } from '../keepsakes.ts';
import { hers } from '../player/boons.ts';
import { namedOne } from '../player/kits/guests.ts';
import { fireMul, gainFlame, kit, P, refreshStats } from '../player/state.ts';
import { collectCircle, hits, hitStop, shake, strike } from './combat.ts';
import { awake } from './wakeful.ts';
import { runs } from '../player/skills.ts';
import { gaveBack } from '../player/turned.ts';

/** What has to be remembered between one blow and the next. */
const M = {
  washAt: 0, freeAt: 0, finished: 0, fallen: 0, /** Where she keeps to, and since when; when the next stone may come down. */ heldX: 0, heldZ: 0, heldFrom: 0, heldMore: 0, stoneAt: 0, /** What the last blows took from her, and has not been given back; how many stand close to her. */ owed: 0, close: 0,
  /** Steps taken, the last one a blow was missed in, and until when a miss still counts. */
  steps: 0, missedIn: 0, missUntil: 0,
  /** How much faster she goes, and until when. */
  faster: 0, fasterUntil: 0,
  /** A skill has been used and no plain blow since; until when the blow that follows is the harder one. */
  turned: false, turnUntil: 0,
  /** Metres run, since when she stands, how much harder the next blow lands and until when. */
  ran: 0, stoodAt: 0, runMore: 0, runUntil: 0, x: 0, z: 0,
  /** Whether the blanket is round her, and who was last called by their first name. */
  settled: false, named: -1,
  /** Noah Lisle's ring of light: where it is, since when, when it burns next. Tansy Rook: since when she has been on her feet, and when last. */
  ringX: 0, ringZ: 0, ringFrom: 0, ringAt: 0, onFeet: 0, movedAt: 0, through: false,
};
const clean = { ...M };
/** Blows in a row by body (Nessa Quick's Ring): how many, on whom, and when the last one was. */
const row = new Uint8Array(MAX_ENTITIES), rowOn = new Int32Array(MAX_ENTITIES), rowAt = new Float64Array(MAX_ENTITIES);
/** When each find may next be shown again. */
const shown = new Float64Array(FIND_COUNT);
/** When each of them has been run through, and may be again. */
const passed = new Float64Array(MAX_ENTITIES);
let news: EventReader | null = null;

function say(g: Game, find: number, a: number, x: number, z: number, v = 0) { return g.events.emit(Ev.Find, a, -1, find, x, 0, z, v); }
/** The same for what happens at every blow: at most once in `every` seconds. */
function sayNow(g: Game, find: number, a: number, x: number, z: number, v: number, every: number) { if (g.time < shown[find]!) return; shown[find] = g.time + every; say(g, find, a, x, z, v); }
/** From (x, z) to a body: the way there goes along. */
function sayTo(g: Game, find: number, t: number, x: number, z: number) { const i = say(g, find, t, x, z); g.events.dx[i] = Transform.x[t]! - x; g.events.dz[i] = Transform.z[t]! - z; }

// --------------------------------------------------------------------- asked by others. Only while ps.found > 0

/** A blow of her side on one of the dead (damage.ts). */
export function foundDealt(g: Game, target: number, source: number, amount: number, flags: number): number {
  const { ps } = g;
  let k = worth(ps, Find.saveString);
  if (k > 0) amount *= 1 + K.saveString.each * k * g.level.lampsLit;
  k = worth(ps, Find.firstName);
  if (k > 0 && target === namedOne(g)) amount *= 1 + K.firstName.more * k;
  if (flags & HitFlag.Burn) return amount;
  k = worth(ps, Find.unawares);
  if (k > 0 && g.world.has(target, Brain) && !awake(g, target)) { amount *= 1 + K.unawares.more * k; if (!(flags & HitFlag.Kind)) sayNow(g, Find.unawares, target, Transform.x[target]!, Transform.z[target]!, 0, 0.12); }
  if (source !== g.player || flags & HitFlag.Kind) return amount;
  k = worth(ps, Find.insist);
  if (k > 0) {
    const ref = g.world.ref(target);
    if (rowOn[target] !== ref || g.time - rowAt[target]! > K.insist.memory) row[target] = 0;
    amount *= 1 + K.insist.each * k * row[target]!;
    if (row[target]! > 1) sayNow(g, Find.insist, target, Transform.x[target]!, Transform.z[target]!, row[target]!, 0.1);
    rowOn[target] = ref; rowAt[target] = g.time; row[target] = Math.min(K.insist.most, row[target]! + 1);
  }
  k = worth(ps, Find.roundTheBack);
  if (k > 0) { const r = Transform.rot[target]!; if (Math.sin(r) * (Transform.x[target]! - Transform.x[source]!) + Math.cos(r) * (Transform.z[target]! - Transform.z[source]!) > 0) { amount *= 1 + K.roundTheBack.more * k; sayNow(g, Find.roundTheBack, target, Transform.x[target]!, Transform.z[target]!, 0, 0.25); } }
  if (M.owed > 0) { if (worth(ps, Find.givenBack) > 0) { amount += M.owed; sayNow(g, Find.givenBack, target, Transform.x[target]!, Transform.z[target]!, 0, 0.4); } M.owed = 0; }
  if (g.time < M.turnUntil) amount *= 1 + K.turnAbout.more * worth(ps, Find.turnAbout);
  if (g.time < M.runUntil) amount *= 1 + M.runMore;
  if (M.heldMore > 0) amount *= 1 + M.heldMore;
  k = worth(ps, Find.ofQuay);
  if (k > 0) { const Q = K.ofQuay, less = 1 - Health.hp[source]! / Math.max(1, Health.max[source]!) / Q.under; if (less > 0) { amount *= 1 + Q.more * k * less; if (less > 0.4) sayNow(g, Find.ofQuay, source, Transform.x[source]!, Transform.z[source]!, less, 0.5); } }
  return amount;
}
/** What is left of a blow meant for her. */
export function foundBorne(g: Game, amount: number): number {
  const w = worth(g.ps, Find.wideCoat);
  if (w > 0 && M.close > 0) { amount *= 1 - Math.min(K.wideCoat.most, K.wideCoat.each * w * M.close); sayNow(g, Find.wideCoat, g.player, Transform.x[g.player]!, Transform.z[g.player]!, M.close, 0.6); }
  if (worth(g.ps, Find.ofQuay) > 0 && Health.hp[g.player]! < Health.max[g.player]! * K.ofQuay.low) amount *= 1 - K.ofQuay.less * worth(g.ps, Find.ofQuay);
  const k = worth(g.ps, Find.stoodStill);
  if (k <= 0 || g.time - P.stillSince <= K.stoodStill.after) return amount;
  const off = amount * Math.min(K.stoodStill.most, K.stoodStill.less * k);
  sayNow(g, Find.stoodStill, g.player, Transform.x[g.player]!, Transform.z[g.player]!, Math.max(0.1, off), 0.3);
  return amount - off;
}
/** A blow has gone through her while nothing could hurt her: a good miss, once for each step. */
export function foundMissed(g: Game, flags: number) {
  const k = worth(g.ps, Find.goodMiss);
  if (k <= 0 || flags & HitFlag.Burn || M.missedIn === M.steps || g.time > M.missUntil) return;
  M.missedIn = M.steps;
  gainFlame(g, K.goodMiss.flame * k, false);
  g.ps.stepCharges = Math.min(g.ps.stepChargesMax, g.ps.stepCharges + 1);
  say(g, Find.goodMiss, g.player, Transform.x[g.player]!, Transform.z[g.player]!);
}
/** Something would slow her. True when it does not: Duchess's Rain Boots. */
export function foundFree(g: Game): boolean {
  const k = worth(g.ps, Find.dryFeet);
  if (k <= 0) return false;
  if (g.time > M.fasterUntil) say(g, Find.dryFeet, g.player, Transform.x[g.player]!, Transform.z[g.player]!);
  hurry(g, K.dryFeet.faster * k, K.dryFeet.lasts);
  return true;
}
function hurry(g: Game, faster: number, seconds: number) {
  M.faster = g.time < M.fasterUntil ? Math.max(M.faster, faster) : faster; M.fasterUntil = Math.max(M.fasterUntil, g.time + seconds);
}
/** Times her speed. */
export const foundSpeed = (g: Game) => (g.time < M.fasterUntil ? 1 + M.faster : 1);
/** Whether this one is on the house (Old Fen Tasker). Never the great skill. */
export function foundFor(g: Game, cost: number): boolean {
  const k = worth(g.ps, Find.ofTasker);
  if (k <= 0 || cost <= 0 || cost > K.ofTasker.most || g.time < M.freeAt) return false;
  M.freeAt = g.time + K.ofTasker.every / k;
  say(g, Find.ofTasker, g.player, Transform.x[g.player]!, Transform.z[g.player]!);
  return true;
}

// ------------------------------------------------------------------------------------ what happens by itself

/** Everybody round (x, z) is hit, thrown outwards and stunned; with fire on top when `dps` is given. */
export function throwBack(g: Game, find: number, x: number, z: number, amount: number, radius: number, push: number, stunFor: number, dps = 0, seconds = 0) {
  const p = g.player, power = Fighter.power[p]!, n = collectCircle(g, Side.Mourner, x, z, radius);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (strike(g, p, t, amount * power, HitFlag.Kind, dx / d, dz / d, push) <= 0 || g.world.has(t, Corpse)) continue;
    if (stunFor > 0 && !isBoss(Model.id[t]!)) stun(g, t, stunFor);
    if (dps > 0) burn(g, t, p, dps * power * fireMul(g), seconds);
  }
  if (n > 0) { hitStop(g, 0.05); shake(g, 0.2, 0.18); }
  say(g, find, -1, x, z, radius);
}

/** The nearest of the dead who is up, within `r` of a body and not that one; -1 for nobody. */
function next(g: Game, from: number, r: number): number {
  const x = Transform.x[from]!, z = Transform.z[from]!, n = collectCircle(g, Side.Mourner, x, z, r);
  let best = -1, least = Infinity;
  for (let i = 0; i < n; i++) { const t = hits[i]!, d = (Transform.x[t]! - x) ** 2 + (Transform.z[t]! - z) ** 2; if (t !== from && d < least && awake(g, t)) { least = d; best = t; } }
  return best;
}
/** From one body to another. */
function passOn(g: Game, find: number, from: number, to: number, amount: number, push: number) {
  const x = Transform.x[from]!, z = Transform.z[from]!, dx = Transform.x[to]! - x, dz = Transform.z[to]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
  sayTo(g, find, to, x, z);
  damage(g, to, g.player, amount, HitFlag.Kind, dx / d, dz / d, push);
}

function listen(g: Game) {
  const r = news!, ev = g.events, p = g.player;
  while (r.next()) {
    const i = r.i, type = ev.type[i]!, a = ev.a[i]!;
    if (type === Ev.Hit) hit(g, a, ev.b[i]!, ev.c[i]!, ev.v[i]!);
    else if (type === Ev.Death) { if (a >= 0 && a !== p && Fighter.side[a] === Side.Dead && hers(g, ev.b[i]!)) finished(g, a, ev.b[i]!); }
    else if (type === Ev.Cast) { if (a === p) cast(g, ev.c[i]!); }
    else if (type === Ev.BrazierLit) { if (ev.c[i]! <= 2 && worth(g.ps, Find.saveString) > 0) say(g, Find.saveString, p, ev.x[i]!, ev.z[i]!, g.level.lampsLit); }
    else if (type === Ev.Impact) {
      if (a !== p || ev.c[i] !== SkillId.Reap || worth(g.ps, Find.longReach) <= 0) continue;
      const n = say(g, Find.longReach, p, ev.x[i]!, ev.z[i]!, ev.v[i]!); ev.dx[n] = ev.dx[i]!; ev.dz[n] = ev.dz[i]!;
    } else if (type === Ev.Heal) {
      const k = worth(g.ps, Find.ofVoss), E = K.ofVoss;
      if (k > 0 && ev.c[i] === SkillId.Chrism) throwBack(g, Find.ofVoss, Transform.x[p]!, Transform.z[p]!, E.damage * k, E.radius, E.push, E.stun);
    } else if (type === Ev.Alert) {
      const k = worth(g.ps, Find.atTheDoor), far = g.ps.lanternRadius;
      if (k <= 0 || !awake(g, a) || isBoss(Model.id[a]!) || (Transform.x[a]! - Transform.x[p]!) ** 2 + (Transform.z[a]! - Transform.z[p]!) ** 2 > far * far) continue;
      stun(g, a, Math.min(K.atTheDoor.most, K.atTheDoor.stun * k));
      say(g, Find.atTheDoor, a, Transform.x[a]!, Transform.z[a]!);
    }
  }
}

function cast(g: Game, skill: number) {
  const { ps } = g, at = kit.bar.indexOf(skill), p = g.player;
  if (at === Bar.R) { const k = worth(ps, Find.letOut), E = K.letOut; if (k > 0) throwBack(g, Find.letOut, Transform.x[p]!, Transform.z[p]!, E.damage * k, E.radius, E.push, E.stun); }
  if (at === Bar.Step) {
    M.steps++; M.missUntil = g.time + kit.step.time + kit.step.grace + K.goodMiss.after;
    const k = worth(ps, Find.ofWroe);
    if (k > 0) hurry(g, K.ofWroe.faster * k, kit.step.time + K.ofWroe.lasts);
    const w = worth(ps, Find.ofTallis);
    if (w > 0) { const E = K.ofTallis, x = Transform.x[p]!, z = Transform.z[p]!; throwBack(g, Find.ofTallis, x, z, E.damage * w, E.radius, E.push * w, 0); const n = collectCircle(g, Side.Mourner, x, z, E.radius + 0.6); for (let i = 0; i < n; i++) if (!g.world.has(hits[i]!, Corpse)) slow(g, hits[i]!, E.slow, E.seconds * w); }
  } else if (at === Bar.Main) {
    M.turnUntil = M.turned && worth(ps, Find.turnAbout) > 0 ? g.time + K.turnAbout.lasts : 0; M.turned = false;
    if (M.turnUntil > 0) sayNow(g, Find.turnAbout, p, Transform.x[p]!, Transform.z[p]!, 0, 0.5);
    const k = worth(ps, Find.goodRun);
    M.runMore = K.goodRun.more * k * Math.min(1, M.ran / K.goodRun.metres); M.runUntil = M.runMore > 0.05 ? g.time + K.goodRun.lasts : 0;
    if (M.runMore > 0.2) sayNow(g, Find.goodRun, p, Transform.x[p]!, Transform.z[p]!, Math.min(1, M.ran / K.goodRun.metres), 0.4);
    M.ran = 0;
  } else if (at > 0 && at <= Bar.R) M.turned = true;
}

function hit(g: Game, a: number, b: number, flags: number, dealt: number) {
  const { ps } = g, p = g.player;
  if (a < 0 || flags & (HitFlag.Kind | HitFlag.Burn) || ps.dead) return;
  if (a === p) {
    let k = worth(ps, Find.washday);
    if (k > 0 && g.time >= M.washAt) { const E = K.washday; M.washAt = g.time + E.every; throwBack(g, Find.washday, Transform.x[p]!, Transform.z[p]!, E.damage * k, E.radius, E.push, E.stun); }
    k = worth(ps, Find.givenBack);
    if (k > 0) M.owed = Math.min(Health.max[p]! * K.givenBack.most * k, M.owed + dealt * K.givenBack.times * k);
    k = worth(ps, Find.ofSlate);
    if (k > 0 && b >= 0 && awake(g, b)) {
      const E = K.ofSlate, dx = Transform.x[b]! - Transform.x[p]!, dz = Transform.z[b]! - Transform.z[p]!, d = Math.sqrt(dx * dx + dz * dz) || 1;
      if (d < E.near + Motion.radius[b]!) {
        const push = E.push * k / Math.max(0.6, Motion.mass[b]!);
        Motion.kx[b] = Motion.kx[b]! + dx / d * push; Motion.kz[b] = Motion.kz[b]! + dz / d * push;
        burn(g, b, p, E.dps * k * Fighter.power[p]! * fireMul(g), E.seconds);
        say(g, Find.ofSlate, b, Transform.x[b]!, Transform.z[b]!);
      }
    }
    return;
  }
  if (b !== p || Fighter.side[a] !== Side.Dead || g.world.has(a, Corpse)) return;
  let k = worth(ps, Find.brimful);
  if (k > 0 && ps.flame >= ps.flameMax * K.brimful.over) { burn(g, a, p, K.brimful.dps * k * Fighter.power[p]! * fireMul(g), K.brimful.seconds); sayNow(g, Find.brimful, a, Transform.x[a]!, Transform.z[a]!, 0, 0.25); }
  k = worth(ps, Find.grip);
  if (k > 0 && P.act === kit.bar[Bar.Main] && P.swing === 2 && !isBoss(Model.id[a]!)) { stun(g, a, K.grip.stun * k * (Motion.mass[a]! >= 5 ? K.grip.big : 1)); say(g, Find.grip, a, Transform.x[a]!, Transform.z[a]!); }
  k = worth(ps, Find.wedge);
  if (k > 0 && g.time >= M.stoneAt && P.act === kit.bar[Bar.Main] && P.swing === 2) { const E = K.wedge; M.stoneAt = g.time + E.every; throwBack(g, Find.wedge, Transform.x[a]!, Transform.z[a]!, E.damage * k, E.radius, E.push, E.stun); }
  k = worth(ps, Find.ofPellow);
  if (k > 0 && flags & HitFlag.Crit) { const t = next(g, a, K.ofPellow.reach); if (t >= 0) passOn(g, Find.ofPellow, a, t, dealt * K.ofPellow.share * k, 2); }
}

function finished(g: Game, e: number, by: number) {
  const { ps } = g, p = g.player;
  if (by === p) gaveBack(g, Transform.x[e]!, Transform.z[e]!);
  let k = worth(ps, Find.fallsOn);
  if (k > 0 && by === p) { const t = next(g, e, K.fallsOn.reach); if (t >= 0) passOn(g, Find.fallsOn, e, t, K.fallsOn.damage * k * Fighter.power[p]!, K.fallsOn.push); }
  k = worth(ps, Find.ofThorpe);
  if (k > 0 && ++M.finished >= K.ofThorpe.every && !ps.dead) { const E = K.ofThorpe; M.finished = 0; throwBack(g, Find.ofThorpe, Transform.x[p]!, Transform.z[p]!, E.damage * k * fireMul(g), E.radius, E.push, 0, E.burnDps * k, E.burnFor); }
  k = worth(ps, Find.windfall);
  if (k > 0 && ++M.fallen >= K.windfall.every && !ps.dead) {
    M.fallen = 0; gainFlame(g, K.windfall.flame * k, false);
    const got = Math.min(Health.max[p]! * K.windfall.mends * k, Health.max[p]! - Health.hp[p]!);
    if (got > 0) { Health.hp[p] = Health.hp[p]! + got; g.events.emit(Ev.Heal, p, -1, 0, Transform.x[p], 1.1, Transform.z[p], got); }
    say(g, Find.windfall, e, Transform.x[e]!, Transform.z[e]!);
  }
  k = worth(ps, Find.sitDown);
  if (k > 0 && isBig(Model.id[e]!)) {
    const E = K.sitDown, x = Transform.x[e]!, z = Transform.z[e]!, n = collectCircle(g, Side.Mourner, x, z, E.radius);
    for (let i = 0; i < n; i++) { const t = hits[i]!; if (t !== e && awake(g, t) && !isBoss(Model.id[t]!)) stun(g, t, Math.min(E.most, E.stun * k)); }
    say(g, Find.sitDown, -1, x, z, E.radius);
  }
  k = worth(ps, Find.bringsBack);
  if (k > 0 && !ps.dead && Health.hp[p]! < Health.max[p]!) {
    const E = K.bringsBack, dx = Transform.x[p]! - Transform.x[e]!, dz = Transform.z[p]! - Transform.z[e]!;
    if (dx * dx + dz * dz > E.from * E.from && g.time >= shown[Find.bringsBack]!) { shown[Find.bringsBack] = g.time + E.every; Health.hp[p] = Math.min(Health.max[p]!, Health.hp[p]! + E.health * k); const i = say(g, Find.bringsBack, p, Transform.x[e]!, Transform.z[e]!); g.events.dx[i] = dx; g.events.dz[i] = dz; }
  }
  // What is beloved remembers.
  for (let s = 0; s < ps.equipped.length; s++) {
    const it = ps.equipped[s];
    if (!it || !remember(it)) continue;
    refreshStats(g); ps.itemsVersion++; // alloc-ok: once in a hundred of the dead
    g.events.emit(Ev.Fond, p, s, Math.round((fond(it.count) - 1) * 50), Transform.x[p], 0, Transform.z[p], worthOf(it));
  }
}

/** Noah Lisle's: whoever keeps to one spot has a ring of light round them, and it grows. */
function ringOfLight(g: Game, k: number, x: number, z: number) {
  const R = K.ofLisle, p = g.player;
  if ((x - M.ringX) ** 2 + (z - M.ringZ) ** 2 > R.near * R.near) { M.ringX = x; M.ringZ = z; M.ringFrom = g.time; M.ringAt = 0; return; }
  const stood = g.time - M.ringFrom - R.after;
  if (stood < 0 || g.time < M.ringAt) return;
  M.ringAt = g.time + R.every;
  const wide = Math.min(R.most, R.from + R.grows * stood), n = collectCircle(g, Side.Mourner, M.ringX, M.ringZ, wide);
  for (let i = 0; i < n; i++) { const t = hits[i]!; if (g.world.has(t, Corpse)) continue; burn(g, t, p, R.dps * k * Fighter.power[p]! * fireMul(g), R.every + 0.3); slow(g, t, isBoss(Model.id[t]!) ? 0.95 : R.slow, R.every + 0.1); }
  say(g, Find.ofLisle, p, M.ringX, M.ringZ, wide);
}
/** She can be bumped into again. What runs by itself, like a Sally, sees to that when it is over. */
function solid(p: number) { if (Motion.ghost[p] === 1 && !runs(P.act)) Motion.ghost[p] = 0; }
/** Tansy Rook's: on her feet for long enough, she goes through them. Whatever she does with her hands only holds it up for a moment. */
function runThrough(g: Game, k: number, x: number, z: number) {
  const R = K.ofRook, p = g.player, d = Math.sqrt((x - M.x) ** 2 + (z - M.z) ** 2), free = P.act === SkillId.None, runs = free && d > 0.04 && d < 0.4;
  if (runs) { if (g.time - M.movedAt > R.stops) M.onFeet = g.time; M.movedAt = g.time; }
  const on = runs && g.time - M.onFeet >= R.after;
  if (on !== M.through) { if (on) say(g, Find.ofRook, p, x, z, 0); else solid(p); M.through = on; }
  if (!on) return;
  if (Motion.ghost[p] === 0) Motion.ghost[p] = 1;
  const n = collectCircle(g, Side.Mourner, x, z, R.near), dx = (x - M.x) / d, dz = (z - M.z) / d;
  for (let i = 0; i < n; i++) {
    const t = hits[i]!;
    if (g.time < passed[t]!) continue;
    passed[t] = g.time + R.again;
    const side = (Transform.x[t]! - x) * dz - (Transform.z[t]! - z) * dx >= 0 ? 1 : -1;
    damage(g, t, p, R.damage * k * Fighter.power[p]!, HitFlag.Kind, dz * side, -dx * side, R.push);
    sayTo(g, Find.ofRook, t, x, z);
  }
}

export const findSystem: System = {
  name: 'finds',
  init(g) { news = g.events.reader(); Object.assign(M, clean); row.fill(0); rowOn.fill(0); shown.fill(0); passed.fill(0); },
  step(g, dt) {
    const p = g.player, { ps } = g;
    if (p < 0) return;
    const x = Transform.x[p]!, z = Transform.z[p]!;
    if (g.home.inside || g.home.passing > 0) { while (news!.next()) { /* nothing in there counts */ } M.x = x; M.z = z; M.ran = 0; return; }
    listen(g);
    if (ps.found === 0 || ps.dead) return;
    if (g.tick % 10 === 0) M.close = worth(ps, Find.wideCoat) > 0 ? collectCircle(g, Side.Mourner, x, z, K.wideCoat.near) : 0;
    const h = worth(ps, Find.holdsFast), H = K.holdsFast;
    if (h <= 0 || (x - M.heldX) ** 2 + (z - M.heldZ) ** 2 > H.near * H.near) { M.heldX = x; M.heldZ = z; M.heldFrom = g.time; M.heldMore = 0; }
    else {
      const was = M.heldMore, most = H.most * h; M.heldMore = Math.min(most, H.each * h * (g.time - M.heldFrom));
      if (was < most && M.heldMore >= most) say(g, Find.holdsFast, p, M.heldX, M.heldZ, H.near);
    }
    if (worth(ps, Find.goodRun) > 0) {
      const d = Math.sqrt((x - M.x) ** 2 + (z - M.z) ** 2);
      // Only what is walked: a step is no run, and being put somewhere is none either.
      if (P.act === SkillId.None && d > 0.02 && d < 0.4) { M.ran = Math.min(K.goodRun.metres, M.ran + d); M.stoodAt = g.time; }
      else if (P.act === SkillId.None && g.time - M.stoodAt > K.goodRun.forgets) M.ran = 0;
      else if (P.act !== SkillId.None) M.stoodAt = g.time;
    }
    const l = worth(ps, Find.ofLisle), r = worth(ps, Find.ofRook);
    if (l > 0) ringOfLight(g, l, x, z);
    if (r > 0) runThrough(g, r, x, z); else if (M.through) { M.through = false; solid(p); }
    M.x = x; M.z = z;
    // It takes a moment to be tucked in.
    const still = worth(ps, Find.stoodStill) > 0 && g.time - P.stillSince > K.stoodStill.after;
    if (still && !M.settled) sayNow(g, Find.stoodStill, p, x, z, 0, 2.5);
    M.settled = still;
    if (worth(ps, Find.firstName) > 0) { const n = namedOne(g); if (n !== M.named && n >= 0) say(g, Find.firstName, n, Transform.x[n]!, Transform.z[n]!); M.named = n; }
    const k = worth(ps, Find.kettle), most = Health.max[p]! * K.kettle.under;
    if (k > 0 && Health.hp[p]! < most && Health.hp[p]! > 0) { Health.hp[p] = Math.min(most, Health.hp[p]! + Health.max[p]! * K.kettle.mends * k * dt); sayNow(g, Find.kettle, p, x, z, 0, 1.6); }
  },
};
