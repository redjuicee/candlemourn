/**
 * The Sin-Eater: eats what the dead have done, and carries it (player/sins.ts). The more they carry the harder they hit, and the harder
 * they are hit. Say Grace and Second Helping fill the bowl, Let It Lie halves it, The Whole Table empties it.
 *
 * Ev.Impact by `c`: Commons (b the blow), Crust (b 0 the first piece, 1 a crumb), Second (b 0 the bowl goes out, 1 it is drunk), LetLie (b 0 a loaf is put
 * down, 1 somebody takes it up, 2 it is passed on: a is who), OnMyHead (b 0 it begins, 1 a blow is kept, 2 it goes out), Table (b 0 it is laid, 1 all of
 * it is eaten; v how long, dx/dz along it), Leave (b 0 the chair stands, 1 it is gone), Burden (b 0 a sin goes from x/z to them, v how many; 1 one goes off by itself).
 */
import { MAX_ENTITIES } from '../../../core/ecs.ts';
import { Ev, EventReader, HitFlag } from '../../../core/events.ts';
import { play, playFor } from '../../anim.ts';
import { Anim, Brain, Corpse, Fighter, Health, Model, Motion, Projectile, Transform, Zone } from '../../components.ts';
import { damage, slow, spawnFighter, stun } from '../../damage.ts';
import { COMMONS, CRUMBS, CRUST, EATER, HEAD, LEAVE, LOAF, POURED, SECOND, SINS, SMALL, SWALLOWED, TABLE, THEIRS } from '../../data/eater.ts';
import { FIND, Find, worth } from '../../data/finds.ts';
import { EFFECT } from '../../data/items.ts';
import { KINDNESS, Kind } from '../../data/nights.ts';
import { CHRISM, HITSTOP, isBoss } from '../../data/skills.ts';
import { KNACK, Knack, knack, lasts } from '../../data/trade.ts';
import { sitDown } from '../../enemies/index.ts';
import type { Game } from '../../game.ts';
import { Bar, ClassId, Clip, ModelId, Side, SkillId } from '../../ids.ts';
import { fighters } from '../../spatial.ts';
import { addWave, addZone, collectArc, collectCircle, collectLine, fireProjectile, hitStop, hits, shake, strike } from '../../systems/combat.ts';
import { throwBack } from '../../systems/finds.ts';
import { pay } from '../../systems/trade.ts';
import { mul } from '../boons.ts';
import type { Kit } from '../kit.ts';
import { sins } from '../sins.ts';
import { burnAll, cool, isFoe, lateGuest, nearestFirst, pointed, spend, warmHands } from '../skills.ts';
import { P, fireMul, gainFlame } from '../state.ts';
import { way } from '../way.ts';
import { atTable, clear2, layOne, onTheirs, passOn, pourOut, putIn, reset2, step2, strew, theirs } from './eater2.ts';

const BLOWS = [Clip.reap1, Clip.reap2, Clip.reap3] as const;
const has = (g: Game, k: number) => g.run.gifts[k]! > 0;
const groundAt = (g: Game, x: number, z: number) => g.dungeon.ground?.[Math.floor(z) * g.dungeon.w + Math.floor(x)] ?? 0;

/** What only they have to remember. */
const M = {
  world: null as Game['world'] | null,
  /** The last blow either way, and when the next sin goes off by itself. */
  foughtAt: -99, goesAt: 0,
  /** Late Guest: the same blow again. */
  againAt: 0, swing: 0, ax: 0, az: 0, adx: 0, adz: 0,
  /** Until when the bowl is held out, and what it does then as a share. */
  bowlUntil: 0, bowlShare: 1,
  /** How many went into the last loaf; whether a sixpence is due. */
  lastPut: 0, sixpence: false,
  /** Bertram Loy's Ladle Ring: the bowl is being held out, and for how long it has been. */
  holding: false, heldFor: 0,
};
let news: EventReader | null = null;
const nearby = new Int32Array(256);

/** Whoever has been hit with a crust, until when. */
const owes = new Float64Array(MAX_ENTITIES), owesRef = new Int32Array(MAX_ENTITIES);
/** Those who carry the loaf: who, until when, the next bite, how much of it, whether it has been passed on already. */
const CARRIERS = 32, carry = { ref: new Int32Array(CARRIERS), until: new Float64Array(CARRIERS), next: new Float64Array(CARRIERS), dps: new Float32Array(CARRIERS), passed: new Uint8Array(CARRIERS) };
/** By body: its place among them, one more. */
const carries = new Uint8Array(MAX_ENTITIES);
/** Loaves on the floor, and what each does a second. */
const LOAVES = 4, loaves = new Int32Array(LOAVES), loafDps = new Float32Array(LOAVES);
/** Tables that are laid. A second one only when it is Said Twice, or for Second Sitting. */
const TABLES = 3, tables = { ref: new Int32Array(TABLES), x: new Float32Array(TABLES), z: new Float32Array(TABLES), dx: new Float32Array(TABLES), dz: new Float32Array(TABLES), len: new Float32Array(TABLES), eatAt: new Float64Array(TABLES), goesAt: new Float64Array(TABLES), much: new Float32Array(TABLES), share: new Float32Array(TABLES), again: new Uint8Array(TABLES) };
/** Chairs on their side, and when each is taken away. */
const CHAIRS = 4, chairs = new Int32Array(CHAIRS), chairGoes = new Float64Array(CHAIRS);

export const eater: Kit = {
  cls: ClassId.Eater, model: ModelId.Eater,
  bar: [SkillId.Commons, SkillId.Crust, SkillId.Second, SkillId.LetLie, SkillId.OnMyHead, SkillId.Table, SkillId.Leave, SkillId.Chrism],
  hp: EATER.hp, hpPerLevel: EATER.hpPerLevel, speed: EATER.speed, step: LEAVE, start: COMMONS.start, memory: COMMONS.memory, chain: 3,
  numbers: [
    { cost: 0, cooldown: 0 }, { cost: CRUST.cost, cooldown: CRUST.total }, { cost: SECOND.cost, cooldown: SECOND.cooldown }, { cost: LOAF.cost, cooldown: LOAF.cooldown },
    { cost: HEAD.cost, cooldown: HEAD.cooldown }, { cost: TABLE.least, cooldown: TABLE.cooldown }, { cost: 0, cooldown: LEAVE.recharge }, { cost: 0, cooldown: CHRISM.cooldown },
  ],
  ways: [null, { cost: CRUMBS.cost, cooldown: CRUMBS.total }, { cost: POURED.cost, cooldown: POURED.cooldown }, { cost: SWALLOWED.cost, cooldown: SWALLOWED.cooldown }, { cost: THEIRS.cost, cooldown: THEIRS.cooldown }, { cost: SMALL.least, cooldown: SMALL.cooldown }, null, null],
  contact(skill) {
    switch (skill) { case SkillId.Commons: return COMMONS.contact[P.swing]!; case SkillId.Crust: return CRUST.contact; case SkillId.Second: return way[Bar.Q] ? POURED.contact : SECOND.contact; case SkillId.LetLie: return LOAF.contact; case SkillId.OnMyHead: return HEAD.contact; default: return TABLE.contact; }
  },
  total(skill) {
    switch (skill) { case SkillId.Commons: return COMMONS.total[P.swing]!; case SkillId.Crust: return CRUST.total; case SkillId.Second: return way[Bar.Q] ? POURED.total : SECOND.total; case SkillId.LetLie: return LOAF.total; case SkillId.OnMyHead: return HEAD.total; default: return way[Bar.R] ? SMALL.total : TABLE.total; }
  },
  begin(g, skill) {
    const e = g.player, total = eater.total(skill);
    P.twice = skill === SkillId.Commons && lateGuest(g);
    switch (skill) {
      case SkillId.Commons: playFor(e, ModelId.Eater, BLOWS[P.swing]!, total, 0.05); return reach(g, P.swing);
      case SkillId.Crust: playFor(e, ModelId.Eater, Clip.lance, total, 0.06); return CRUST.reach;
      case SkillId.Second: M.holding = !way[Bar.Q] && worth(g.ps, Find.heldOut) > 0; M.heldFor = 0; playFor(e, ModelId.Eater, Clip.censer, total, 0.06); return bowlWide(g);
      case SkillId.LetLie: playFor(e, ModelId.Eater, Clip.snuff, total, 0.06); return LOAF.radius;
      case SkillId.OnMyHead: playFor(e, ModelId.Eater, Clip.vigil, total, 0.06); return HEAD.radius;
      default: playFor(e, ModelId.Eater, Clip.dawnfall, total, 0.06); return TABLE.length;
    }
  },
  stepped(g, x, z) { leaveChair(g, x, z); },
  runs: (skill) => skill === SkillId.Second && M.holding,
  run: (g, _skill, held, dt) => holdOut(g, held, dt),
  shortest: () => Infinity,
  ended(g, skill) { if (skill === SkillId.Second && M.holding) { M.holding = false; if (M.bowlUntil > 0) M.bowlUntil = g.time; } },
  into(_g, skill) { return skill === SkillId.Commons ? COMMONS.step[P.swing]! : 0; },
  follows: (skill) => skill === SkillId.Crust || skill === SkillId.Table || (skill === SkillId.LetLie && way[Bar.W] === 1),
  before(g) { listen(g); step2(g); fade(g); stepSecondBlow(g); stepBowl(g); stepLoaves(g); stepCarriers(g); if (sins.headUntil > 0) { if (g.time >= sins.headUntil) goesOut(g); else g.ps.cost[SkillId.OnMyHead] = 0; } stepTables(g); stepChairs(g); },
  /** Down, it all goes on its way: nothing is eaten and nobody carries anything on. */
  died(g) { clear(g); },
  death(g, e) {
    if (Fighter.side[e] !== Side.Dead) return;
    pass(g, e); atTable(g, e);
    if (owes[e]! < g.time || owesRef[e] !== g.world.ref(e)) return;
    owes[e] = 0;
    eat(g, CRUST.eats, Transform.x[e]!, Transform.z[e]!); mend(g, CRUST.mends, SkillId.Crust);
    // Nan Orchard's Bread Fork: the debt goes on to the next.
    const k = worth(g.ps, Find.owesToo);
    if (k <= 0) return;
    const t = nearestOf(g, Transform.x[e]!, Transform.z[e]!, FIND.owesToo.reach * k, true);
    if (t >= 0) { owe(g, t); const i = g.events.emit(Ev.Find, t, -1, Find.owesToo, Transform.x[e], 0, Transform.z[e], 0); g.events.dx[i] = Transform.x[t]! - Transform.x[e]!; g.events.dz[i] = Transform.z[t]! - Transform.z[e]!; }
  },
  shotHit(g, shot, t) {
    if (Projectile.skill[shot] !== SkillId.Crust) return;
    const first = Projectile.lastHit[shot] === 0;
    if (!g.world.has(t, Corpse)) owe(g, t);
    // Finished by it at once, they never got to owe: they pay all the same.
    else if (owes[t]! < g.time || owesRef[t] !== g.world.ref(t)) { owes[t] = g.time + 1; owesRef[t] = g.world.ref(t); }
    g.events.emit(Ev.Impact, g.player, first ? 0 : 1, SkillId.Crust, Transform.x[t], CRUST.height, Transform.z[t], CRUST.radius);
    if (first) crumble(g, shot, t);
  },
  /** Said Twice: the same table is eaten from once more, and what was kept goes out again. */
  again(g, skill) { if (skill === SkillId.Second) M.heldFor = 0; if (way[eater.bar.indexOf(skill)]) land(g, skill); else if (skill === SkillId.OnMyHead) { if (sins.headUntil > 0) sins.headUntil += HEAD.life * P.free; } else if (skill !== SkillId.Table || !eatAgain(g)) land(g, skill); },
  againAfter: (_g, skill) => (skill === SkillId.Table && !way[Bar.R] ? TABLE.sits * 0.5 : KINDNESS.saidTwice.after),
  reset(g) {
    if (g && sins.headUntil > 0) g.ps.cost[SkillId.OnMyHead] = HEAD.cost;
    if (M.world && (!g || M.world === g.world)) sweep(M.world);
    loaves.fill(0); tables.ref.fill(0); tables.eatAt.fill(0); chairs.fill(0); owes.fill(0); carry.ref.fill(0); carries.fill(0);
    M.world = g ? g.world : null; M.foughtAt = -99; M.goesAt = M.againAt = M.bowlUntil = 0;
    sins.count = 0; sins.headUntil = 0; sins.took = sins.blows = 0; sins.ateAt = -9; reset2(g); weigh();
    news = g ? new EventReader(g.events) : null; // alloc-ok: only on a new game, on getting up again and at a door
  },
  land,
};

function sweep(world: Game['world']) {
  for (let i = 0; i < LOAVES; i++) { const e = world.deref(loaves[i]!); if (e >= 0) world.kill(e); }
  for (let i = 0; i < TABLES; i++) { const e = world.deref(tables.ref[i]!); if (e >= 0) world.kill(e); }
  for (let i = 0; i < CHAIRS; i++) { const e = world.deref(chairs[i]!); if (e >= 0) world.kill(e); }
}
function clear(g: Game) {
  sweep(g.world); loaves.fill(0); tables.ref.fill(0); tables.eatAt.fill(0); chairs.fill(0); owes.fill(0); carry.ref.fill(0); carries.fill(0);
  if (sins.headUntil > 0) g.ps.cost[SkillId.OnMyHead] = HEAD.cost;
  M.bowlUntil = M.againAt = 0; sins.headUntil = 0; sins.count = 0; clear2(g); weigh();
}

// -------------------------------------------------------------------------------------------- sins

/** What is carried, said again in the numbers everybody asks for. */
export function weigh() {
  const n = sins.count, on = sins.headUntil > 0;
  sins.deals = 1 + SINS.harder * n; sins.takes = (1 + SINS.worse * n) * (on ? 1 - HEAD.less : theirs.until > 0 ? 1 - THEIRS.less : 1); sins.walk = n >= SINS.heavy ? SINS.slow : 1;
}
/** So many of somebody's at (x, z). What no longer goes in is left. */
export function eat(g: Game, n: number, x: number, z: number) {
  M.foughtAt = g.time;
  const got = Math.min(n, SINS.most - sins.count);
  if (got <= 0) return;
  const before = sins.ever, S = FIND.sixpence, k = worth(g.ps, Find.sixpence);
  sins.count += got; sins.ever += got; sins.ateAt = g.time; weigh();
  const i = g.events.emit(Ev.Impact, g.player, 0, SkillId.Burden, x, 1, z, got);
  g.events.dx[i] = Transform.x[g.player]! - x; g.events.dz[i] = Transform.z[g.player]! - z;
  if (k > 0 && Math.floor(before / S.every) !== Math.floor(sins.ever / S.every)) M.sixpence = true;
}
export function mend(g: Game, share: number, skill: number) {
  const p = g.player, got = Math.min(Health.max[p]! - Health.hp[p]!, Health.max[p]! * share);
  if (got <= 0 || g.ps.dead) return;
  Health.hp[p] = Health.hp[p]! + got;
  g.events.emit(Ev.Heal, p, -1, skill, Transform.x[p], 1.1, Transform.z[p], got);
}
/** What has been struck since the last step, either way. */
function listen(g: Game) {
  const r = news, ev = g.events, p = g.player;
  while (r && r.next()) {
    const i = r.i;
    if (ev.type[i] !== Ev.Hit) continue;
    if (ev.b[i] === p && ev.a[i] !== p) { M.foughtAt = g.time; continue; }
    if (ev.a[i] !== p) continue;
    M.foughtAt = g.time;
    if (theirs.until > g.time && !(ev.c[i]! & HitFlag.Burn)) {
      const b = ev.b[i]!, on = b >= 0 && g.world.isAlive(b), took = ev.v[i]! / Math.max(0.05, sins.takes * (1 - Health.armor[p]!));
      eat(g, THEIRS.eats, on ? Transform.x[b]! : ev.x[i]!, on ? Transform.z[b]! : ev.z[i]!); passOn(g, took);
      if (has(g, Kind.broadBack)) mend(g, KINDNESS.broadBack.mends, SkillId.OnMyHead);
      continue;
    }
    if (sins.headUntil <= 0 || ev.c[i]! & HitFlag.Burn) continue;
    sins.took += ev.v[i]! / Math.max(0.05, sins.takes * (1 - Health.armor[p]!)); sins.blows++;
    const b = ev.b[i]!, on = b >= 0 && g.world.isAlive(b);
    eat(g, HEAD.eats, on ? Transform.x[b]! : ev.x[i]!, on ? Transform.z[b]! : ev.z[i]!);
    g.events.emit(Ev.Impact, p, 1, SkillId.OnMyHead, Transform.x[p], 1.4, Transform.z[p], sins.blows);
    if (has(g, Kind.broadBack)) mend(g, KINDNESS.broadBack.mends, SkillId.OnMyHead);
  }
  if (M.sixpence) { M.sixpence = false; const S = FIND.sixpence, k = worth(g.ps, Find.sixpence), x = Transform.x[p]!, z = Transform.z[p]!; if (k > 0) { throwBack(g, Find.sixpence, x, z, S.damage * k, S.radius, S.push, S.stun); pay(g, 1, x, z); } }
}
/** Away from it all, they go off by themselves. */
function fade(g: Game) {
  if (sins.count === 0 || g.time - M.foughtAt < SINS.rest) { M.goesAt = g.time + SINS.every; return; }
  if (g.time < M.goesAt) return;
  M.goesAt = g.time + SINS.every; sins.count--; weigh();
  g.events.emit(Ev.Impact, g.player, 1, SkillId.Burden, Transform.x[g.player], 1, Transform.z[g.player], 1);
}

// ------------------------------------------------------------------------------------------- blows

const reach = (g: Game, s: number) => COMMONS.range[s]! + (s === 2 && has(g, Kind.saidProperly) ? KINDNESS.saidProperly.further : 0);
const bowlWide = (g: Game) => SECOND.radius * (has(g, Kind.deepDish) ? KINDNESS.deepDish.wide : 1);

function land(g: Game, act: number) {
  const e = g.player, { ps } = g, x = Transform.x[e]!, z = Transform.z[e]!;
  if (act !== SkillId.Commons && way[eater.bar.indexOf(act)]) {
    switch (act) { case SkillId.Crust: strew(g); return; case SkillId.Second: pourOut(g); return; case SkillId.LetLie: putIn(g); return; case SkillId.OnMyHead: onTheirs(g); return; default: layOne(g); return; }
  }
  switch (act) {
    case SkillId.Commons:
      grace(g, P.swing, x, z, P.dirX, P.dirZ, false);
      if (P.twice) { M.againAt = g.time + EFFECT.lateGuest.after; M.swing = P.swing; M.ax = x; M.az = z; M.adx = P.dirX; M.adz = P.dirZ; }
      return;
    case SkillId.Crust: {
      spend(g, ps.cost[act]!);
      const ahead = g.nav.sight(x, z, x + P.dirX * 0.5, z + P.dirZ * 0.5) ? 0.5 : 0, much = CRUST.damage * Fighter.power[e]! * fireMul(g) * mul[Bar.Second]!;
      fireProjectile(g, SkillId.Crust, Side.Mourner, e, x + P.dirX * ahead, CRUST.height, z + P.dirZ * ahead, P.dirX * CRUST.speed, 0, P.dirZ * CRUST.speed, CRUST.radius, CRUST.reach / CRUST.speed, much, 0);
      return;
    }
    case SkillId.Second:
      spend(g, ps.cost[act]!); cool(g, act);
      M.bowlUntil = g.time + SECOND.drawn; M.bowlShare = Fighter.power[e]!;
      g.events.emit(Ev.Impact, e, 0, SkillId.Second, x, groundAt(g, x, z), z, bowlWide(g));
      return;
    case SkillId.LetLie: spend(g, ps.cost[act]!); cool(g, act); putDown(g, x, z); return;
    case SkillId.OnMyHead:
      // The second press: all of it goes out now.
      if (sins.headUntil > 0) { goesOut(g); return; }
      spend(g, ps.cost[act]!);
      sins.headUntil = g.time + HEAD.life + lasts(g); sins.took = sins.blows = 0; weigh();
      // It can be let go of whenever they like, for nothing: it rests from then on.
      ps.cost[act] = 0;
      g.events.emit(Ev.Impact, e, 0, SkillId.OnMyHead, x, groundAt(g, x, z), z, HEAD.radius);
      return;
    default: lay(g, x, z);
  }
}

/** One blow of the stick. The third eats from everybody it touches. */
function grace(g: Game, s: number, x: number, z: number, dx: number, dz: number, echo: boolean) {
  const e = g.player, round = s === 2 && has(g, Kind.saidProperly), range = reach(g, s), eats = s === 2, helping = worth(g.ps, Find.thirdHelping), amount = COMMONS.damage[s]! * mul[Bar.Main]! * Fighter.power[e]! * (eats ? 1 + FIND.thirdHelping.harder * helping : 1);
  const n = round ? collectCircle(g, Side.Mourner, x, z, range) : collectArc(g, Side.Mourner, x, z, Math.atan2(dx, dz), range, COMMONS.arc[s]!);
  let struck = 0;
  nearestFirst(n, x, z, COMMONS.full[s]!);
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, ox = Transform.x[t]! - x, oz = Transform.z[t]! - z, d = Math.sqrt(ox * ox + oz * oz) || 1;
    if (strike(g, e, t, amount * (i < COMMONS.full[s]! ? 1 : COMMONS.rest[s]!), eats ? HitFlag.Heavy : 0, ox / d, oz / d, COMMONS.push[s]!) <= 0) continue;
    struck++;
    if (eats && !echo) eat(g, COMMONS.eats + (helping > 0 ? FIND.thirdHelping.more : 0), Transform.x[t]!, Transform.z[t]!);
  }
  if (struck > 0 && !echo) {
    gainFlame(g, COMMONS.flame + (struck - 1) * COMMONS.flameRest);
    hitStop(g, eats ? HITSTOP.heavy : HITSTOP.light);
    if (eats) { shake(g, 0.14, 0.12); warmHands(g, struck); }
    const k = worth(g.ps, Find.fullBowl);
    if (k > 0 && sins.count >= SINS.heavy) mend(g, FIND.fullBowl.mends * k, SkillId.Commons);
  }
  const i = g.events.emit(Ev.Impact, e, s, SkillId.Commons, x, 0, z, range);
  g.events.dx[i] = dx; g.events.dz[i] = dz;
}
function stepSecondBlow(g: Game) { if (M.againAt === 0 || g.time < M.againAt) return; M.againAt = 0; grace(g, M.swing, M.ax, M.az, M.adx, M.adz, true); }

/** The nearest of the dead within `r` of a spot who may still be given something: no debt yet, or nothing to carry yet. */
function nearestOf(g: Game, x: number, z: number, r: number, debt: boolean): number {
  const n = fighters.near(x, z, r, nearby);
  let best = -1, least = r * r;
  for (let i = 0; i < n; i++) {
    const t = nearby[i]!, d = (Transform.x[t]! - x) ** 2 + (Transform.z[t]! - z) ** 2;
    if (d > least || !isFoe(g, t) || Model.hidden[t] || (debt ? owes[t]! > g.time && owesRef[t] === g.world.ref(t) : carries[t]! > 0) || !g.nav.sight(x, z, Transform.x[t]!, Transform.z[t]!)) continue;
    least = d; best = t;
  }
  return best;
}
export function owe(g: Game, t: number) { owes[t] = g.time + CRUST.owes; owesRef[t] = g.world.ref(t); }
/** Seconds this one still owes, 0 for nothing. */
export const owesFor = (g: Game, e: number) => (owesRef[e] === g.world.ref(e) ? Math.max(0, owes[e]! - g.time) : 0);

const picked = new Int32Array(8);
/** It breaks on whoever it hits, and the pieces go to those next to them. */
function crumble(g: Game, shot: number, from: number) {
  const x = Transform.x[from]!, z = Transform.z[from]!, many = has(g, Kind.morningsBread) ? KINDNESS.morningsBread.many : CRUST.many, n = fighters.near(x, z, CRUST.near + 1, nearby);
  let got = 0;
  while (got < many) {
    let best = -1, least = CRUST.near * CRUST.near;
    for (let i = 0; i < n; i++) {
      const t = nearby[i]!, d = (Transform.x[t]! - x) ** 2 + (Transform.z[t]! - z) ** 2;
      if (t === from || d >= least || !isFoe(g, t) || Model.hidden[t]) continue;
      let had = false; for (let k = 0; k < got; k++) if (picked[k] === t) had = true;
      if (!had && g.nav.sight(x, z, Transform.x[t]!, Transform.z[t]!)) { least = d; best = t; }
    }
    if (best < 0) return;
    picked[got++] = best;
    // Off to the side it goes, so that it does not fall on the one it broke on.
    const dx = Transform.x[best]! - x, dz = Transform.z[best]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1, r = Math.min(Motion.radius[from]! + CRUST.radius + 0.05, d * 0.6);
    const f = fireProjectile(g, SkillId.Crust, Side.Mourner, g.player, x + (dx / d) * r, CRUST.height, z + (dz / d) * r, (dx / d) * CRUST.speed, 0, (dz / d) * CRUST.speed, CRUST.radius * 0.6, (d + 1) / CRUST.speed, Projectile.damage[shot]! * CRUST.share, 0);
    if (f >= 0) Projectile.lastHit[f] = 1;
  }
}

// -------------------------------------------------------------------------------------------- the bowl

/** The bowl stays out for as long as the button is down and there is Flame; then it is drunk as always. */
function holdOut(g: Game, held: boolean, dt: number): boolean {
  const H = FIND.heldOut, e = g.player;
  P.t += dt; Motion.vx[e] = 0; Motion.vz[e] = 0;
  if (P.t < SECOND.contact) return true;
  if (!P.fired) { P.fired = true; land(g, SkillId.Second); }
  M.heldFor += dt;
  if (!g.ps.godMode) g.ps.flame = Math.max(0, g.ps.flame - H.flame * dt);
  if (held && M.heldFor < H.most && g.ps.flame > 0) { M.bowlUntil = g.time + 0.12;
    // Each second helping more is seen.
    if (Math.floor(M.heldFor / H.every) > Math.floor((M.heldFor - dt) / H.every)) g.events.emit(Ev.Find, e, -1, Find.heldOut, Transform.x[e], 0, Transform.z[e], -M.heldFor / H.most);
    return true; }
  M.holding = false; M.bowlUntil = g.time + 0.06; P.t = Math.min(P.t, SECOND.total - 0.2);
  playFor(e, ModelId.Eater, Clip.censer, 0.4, 0.06);
  g.events.emit(Ev.Find, e, -1, Find.heldOut, Transform.x[e], 0, Transform.z[e], Math.min(1, M.heldFor / H.most));
  return true;
}
/** While it is held out they all come to it; then it is drunk. */
function stepBowl(g: Game) {
  if (M.bowlUntil === 0) return;
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, wide = bowlWide(g), n = collectCircle(g, Side.Mourner, x, z, wide), over = g.time >= M.bowlUntil;
  const longer = M.heldFor > 0 ? worth(g.ps, Find.heldOut) * M.heldFor : 0, much = SECOND.eats + Math.floor(longer / FIND.heldOut.every), hard = 1 + FIND.heldOut.harder * longer;
  let ate = 0;
  for (let i = 0; i < n; i++) {
    const t = hits[i]!, dx = x - Transform.x[t]!, dz = z - Transform.z[t]!, d = Math.sqrt(dx * dx + dz * dz) || 1, keeper = isBoss(Model.id[t]!), heavy = Motion.mass[t]! >= 5;
    if (!over) {
      if (keeper || d <= SECOND.stop + Motion.radius[t]! || Motion.ghost[t]! >= 2) continue;
      const v = Math.min(SECOND.pull * (heavy ? SECOND.big : 1), d * 7), along = Motion.kx[t]! * (dx / d) + Motion.kz[t]! * (dz / d);
      if (along < v) { Motion.kx[t] = Motion.kx[t]! + (dx / d) * (v - along); Motion.kz[t] = Motion.kz[t]! + (dz / d) * (v - along); }
      continue;
    }
    if (strike(g, e, t, SECOND.damage * hard * M.bowlShare * mul[Bar.Q]!, HitFlag.Heavy, dx / d, dz / d, 1) <= 0) continue;
    if (!keeper) stun(g, t, SECOND.stun);
    eat(g, much, Transform.x[t]!, Transform.z[t]!); ate++;
  }
  if (!over) return;
  M.bowlUntil = 0;
  if (ate > 0) { hitStop(g, HITSTOP.heavy); if (has(g, Kind.deepDish)) mend(g, KINDNESS.deepDish.mends * Math.min(KINDNESS.deepDish.most, ate), SkillId.Second); }
  shake(g, 0.2, 0.18);
  g.events.emit(Ev.Impact, e, 1, SkillId.Second, x, groundAt(g, x, z), z, wide);
}
/** How far the bowl has been held out, 0..1, or -1. For what is seen of it. */
export const bowlOut = (g: Game) => (M.bowlUntil > 0 ? 1 - Math.max(0, M.bowlUntil - g.time) / SECOND.drawn : -1);

// -------------------------------------------------------------------------------------------- the loaf

function putDown(g: Game, x: number, z: number) {
  const goes = Math.ceil(sins.count * LOAF.puts), h = pointed(g, 0.6), tx = h >= 0 ? Transform.x[h]! : g.input.aimX, tz = h >= 0 ? Transform.z[h]! : g.input.aimZ, dx = tx - x, dz = tz - z, far = Math.sqrt(dx * dx + dz * dz);
  // Said again it costs nothing more: the second is as heavy as what was put down before.
  const much = (LOAF.dps + LOAF.each * (P.free > 0 ? M.lastPut : goes)) * mul[Bar.W]! * Fighter.power[g.player]! * fireMul(g);
  if (P.free === 0) { M.lastPut = goes; const k = worth(g.ps, Find.noWaste); sins.count -= Math.max(0, goes - Math.floor(goes * Math.min(1, FIND.noWaste.keeps * k))); weigh(); }
  let d = Math.min(far, LOAF.reach);
  const ux = far > 0.01 ? dx / far : P.dirX, uz = far > 0.01 ? dz / far : P.dirZ;
  while (d > 0 && !(g.nav.free(x + ux * d, z + uz * d, 0.3) && g.nav.sight(x, z, x + ux * d, z + uz * d))) d = Math.max(0, d - 0.4);
  loaf(g, x + ux * d, z + uz * d, much, goes);
  // Two Loaves: the other one beside them, for whoever is close.
  if (has(g, Kind.twoLoaves)) loaf(g, x + ux * 0.9, z + uz * 0.9, much, goes);
}
function loaf(g: Game, x: number, z: number, dps: number, goes: number) {
  let at = 0;
  for (let i = 0; i < LOAVES; i++) { const e = g.world.deref(loaves[i]!); if (e < 0) { at = i; break; } if (Zone.life[e]! < (g.world.deref(loaves[at]!) >= 0 ? Zone.life[g.world.deref(loaves[at]!)]! : 0)) at = i; }
  const old = g.world.deref(loaves[at]!);
  if (old >= 0) g.world.kill(old);
  const e = addZone(g, SkillId.LetLie, Side.Mourner, g.player, x, z, LOAF.radius, LOAF.lies, 0, 0, 0, 0);
  if (e < 0) return;
  const y = groundAt(g, x, z);
  Transform.y[e] = Transform.py[e] = y; Transform.rot[e] = Transform.prot[e] = g.rng.next() * 6.28;
  g.world.add(e, Model); g.world.add(e, Anim);
  Model.id[e] = ModelId.Table; Model.scale[e] = 0.9 + goes * 0.05; Model.seed[e] = 0.5;
  play(e, Clip.stuck, 1, 0, true, true);
  loaves[at] = g.world.ref(e); loafDps[at] = dps;
  g.events.emit(Ev.Impact, g.player, 0, SkillId.LetLie, x, y, z, LOAF.radius);
  shake(g, 0.1, 0.12);
}
/** Whoever comes near takes it up. It is never less for being shared. */
function stepLoaves(g: Game) {
  for (let i = 0; i < LOAVES; i++) {
    const e = g.world.deref(loaves[i]!);
    if (e < 0) { loaves[i] = 0; continue; }
    if ((g.tick + i) % 4 !== 0) continue;
    const n = collectCircle(g, Side.Mourner, Transform.x[e]!, Transform.z[e]!, LOAF.radius);
    for (let k = 0; k < n; k++) if (carries[hits[k]!] === 0 && !Model.hidden[hits[k]!]) burden(g, hits[k]!, loafDps[i]!, false);
  }
}
function burden(g: Game, t: number, dps: number, passed: boolean): boolean {
  let i = 0;
  while (i < CARRIERS && carry.ref[i] !== 0) i++;
  if (i === CARRIERS) return false;
  carry.ref[i] = g.world.ref(t); carry.until[i] = g.time + LOAF.carried; carry.next[i] = g.time + 0.1; carry.dps[i] = dps; carry.passed[i] = passed ? 1 : 0; carries[t] = i + 1;
  g.events.emit(Ev.Impact, t, passed ? 2 : 1, SkillId.LetLie, Transform.x[t], 1, Transform.z[t], Motion.radius[t]);
  return true;
}
function stepCarriers(g: Game) {
  for (let i = 0; i < CARRIERS; i++) {
    if (carry.ref[i] === 0) continue;
    const t = g.world.deref(carry.ref[i]!);
    if (t < 0 || g.time >= carry.until[i]!) { release(i); continue; }
    if (g.time < carry.next[i]! || g.world.has(t, Corpse)) continue;
    carry.next[i] = carry.next[i]! + LOAF.every;
    slow(g, t, isBoss(Model.id[t]!) ? LOAF.boss : LOAF.slow, LOAF.every + 0.1);
    damage(g, t, g.player, carry.dps[i]! * LOAF.every, HitFlag.Burn, 0, 0, 0);
  }
}
function release(i: number) { carry.ref[i] = 0; const e = carries.indexOf(i + 1); if (e >= 0) carries[e] = 0; }
/** Somebody who carried it is finished: the nearest takes it over, once. The Rest of It: the two nearest. */
function pass(g: Game, e: number) {
  const at = carries[e]! - 1;
  if (at < 0 || carry.ref[at] !== g.world.ref(e)) return;
  const { dps, passed } = carry, much = dps[at]!, last = passed[at]! === 1, x = Transform.x[e]!, z = Transform.z[e]!;
  carry.ref[at] = 0; carries[e] = 0;
  if (last) return;
  for (let k = knack(g, Knack.way) ? 2 : 1; k > 0; k--) {
    const t = nearestOf(g, x, z, LOAF.hop, false);
    if (t < 0 || !burden(g, t, much, true)) return;
    const i = g.events.emit(Ev.Impact, t, 2, SkillId.LetLie, x, 1, z, 0);
    g.events.dx[i] = Transform.x[t]! - x; g.events.dz[i] = Transform.z[t]! - z;
  }
}
/** The share of the time somebody still has to carry it, 0 for nothing. */
export const carriesFor = (g: Game, e: number) => { const i = carries[e]! - 1; return i >= 0 && carry.ref[i] === g.world.ref(e) ? Math.max(0, (carry.until[i]! - g.time) / LOAF.carried) : 0; };

// -------------------------------------------------------------------------------------- On My Head

/** Everything that was meant for them goes back the way it came. */
function goesOut(g: Game) {
  const e = g.player, x = Transform.x[e]!, z = Transform.z[e]!, skill = SkillId.OnMyHead, r = Math.min(HEAD.widest, HEAD.radius + HEAD.wider * sins.blows), power = Fighter.power[e]! * fireMul(g);
  sins.headUntil = 0; weigh();
  g.ps.cost[skill] = HEAD.cost; g.ps.cooldown[skill] = g.ps.godMode ? 0 : g.ps.cooldownMax[skill]!;
  // What was meant for them is as heavy as the night; their own share grows with them.
  addWave(g, skill, e, x, z, r, HEAD.speed, HEAD.damage * power + Math.min(HEAD.most * power, sins.took * HEAD.back), HEAD.push, HEAD.stun, HitFlag.Heavy);
  hitStop(g, sins.blows > 0 ? HITSTOP.heavy : HITSTOP.light); shake(g, 0.25 + Math.min(0.35, sins.blows * 0.05), 0.3);
  g.events.emit(Ev.Impact, e, 2, skill, x, groundAt(g, x, z), z, r);
}

// ------------------------------------------------------------------------------------------ the table

function lay(g: Game, x: number, z: number) {
  const e = g.player, flame = burnAll(g, TABLE.least), dx = P.dirX, dz = P.dirZ;
  cool(g, SkillId.Table); P.gutterUntil = g.time + TABLE.gutter;
  // From them outwards, and back past them where a wall is in the way: a table is as long as it is.
  let ahead = 0, back = 0;
  while (ahead < TABLE.length && g.nav.sight(x, z, x + dx * (ahead + 0.5), z + dz * (ahead + 0.5))) ahead += 0.5;
  while (ahead + back < TABLE.length && g.nav.sight(x, z, x - dx * (back + 0.5), z - dz * (back + 0.5))) back += 0.5;
  const len = Math.max(2, ahead + back), at = freeTable(g), sx = x - dx * back, sz = z - dz * back, mx = sx + dx * len * 0.5, mz = sz + dz * len * 0.5, y = groundAt(g, mx, mz), t = g.world.spawn();
  tables.ref[at] = 0; tables.x[at] = sx; tables.z[at] = sz; tables.dx[at] = dx; tables.dz[at] = dz; tables.len[at] = len;
  tables.eatAt[at] = g.time + TABLE.sits; tables.goesAt[at] = g.time + TABLE.stands; tables.much[at] = flame; tables.share[at] = Fighter.power[e]!; tables.again[at] = has(g, Kind.secondSitting) ? 1 : 0;
  if (t >= 0) {
    g.world.add(t, Transform); g.world.add(t, Model); g.world.add(t, Anim);
    Transform.x[t] = Transform.px[t] = mx; Transform.z[t] = Transform.pz[t] = mz; Transform.y[t] = Transform.py[t] = y; Transform.rot[t] = Transform.prot[t] = Math.atan2(dx, dz);
    Model.id[t] = ModelId.Table; Model.scale[t] = len / TABLE.length; Model.seed[t] = 0.5;
    // It comes down bay after bay, away from them.
    Anim.rate[t] = 1; Anim.blend[t] = 1; play(t, Clip.rise, 1, 0, false, true);
    tables.ref[at] = g.world.ref(t);
  }
  seat(g, at, g.time + TABLE.sits + 0.15);
  // Nobody hits whoever is laying the table.
  Health.invuln[e] = Math.max(Health.invuln[e]!, g.time + 0.4);
  shake(g, 0.35, 0.3); hitStop(g, HITSTOP.light);
  const i = g.events.emit(Ev.Impact, e, 0, SkillId.Table, sx, y, sz, len);
  g.events.dx[i] = dx; g.events.dz[i] = dz; g.events.w[i] = TABLE.sits;
}
function freeTable(g: Game) { let at = 0; for (let i = 0; i < TABLES; i++) { if (tables.eatAt[i] === 0 && g.world.deref(tables.ref[i]!) < 0) return i; if (tables.goesAt[i]! < tables.goesAt[at]!) at = i; } const e = g.world.deref(tables.ref[at]!); if (e >= 0) g.world.kill(e); return at; }

/** Everybody along it sits down, on whichever side they stand. */
function seat(g: Game, i: number, till: number) {
  const x = tables.x[i]!, z = tables.z[i]!, dx = tables.dx[i]!, dz = tables.dz[i]!, n = collectLine(g, Side.Mourner, x, z, dx, dz, tables.len[i]!, TABLE.half);
  for (let k = 0; k < n; k++) {
    const t = hits[k]!, ox = Transform.x[t]! - x, oz = Transform.z[t]! - z, along = ox * dx + oz * dz;
    if (isBoss(Model.id[t]!) || !g.nav.sight(x + dx * along, z + dz * along, Transform.x[t]!, Transform.z[t]!)) continue;
    // `aside` to the left or right of the cloth: up to it, never through it.
    const aside = ox * dz - oz * dx, want = (aside >= 0 ? 1 : -1) * (TABLE.seat + Motion.radius[t]! * 0.4), v = Motion.mass[t]! >= 5 ? 0 : (want - aside) * 9;
    Motion.kx[t] = dz * v; Motion.kz[t] = -dx * v;
    if (g.world.has(t, Brain)) sitDown(g, t, till); else stun(g, t, till - g.time);
    Transform.rot[t] = Math.atan2(-dz * (aside >= 0 ? 1 : -1), dx * (aside >= 0 ? 1 : -1));
  }
}
function stepTables(g: Game) {
  for (let i = 0; i < TABLES; i++) {
    const e = g.world.deref(tables.ref[i]!);
    if (tables.eatAt[i]! > 0 && g.time >= tables.eatAt[i]!) {
      const more = tables.again[i] === 1;
      dine(g, i);
      tables.again[i] = 0;
      if (more) { tables.eatAt[i] = g.time + KINDNESS.secondSitting.after; tables.goesAt[i] = tables.eatAt[i]! + TABLE.stands - TABLE.sits; tables.share[i] = tables.share[i]! * KINDNESS.secondSitting.share; seat(g, i, tables.eatAt[i]! + 0.1); } else tables.eatAt[i] = 0;
    }
    if (e < 0) { tables.ref[i] = 0; continue; }
    // When it has been cleared it goes into the floor, the way it came.
    if (g.time < tables.goesAt[i]!) continue;
    if (Anim.clip[e] !== Clip.death) play(e, Clip.death, 1, 0, false, true);
    else if (g.time >= tables.goesAt[i]! + TABLE.clears) { g.world.kill(e); tables.ref[i] = 0; }
  }
}
/** Said Twice: the table is still there. False when there is none. */
function eatAgain(g: Game): boolean {
  for (let i = 0; i < TABLES; i++) if (tables.eatAt[i]! > g.time && tables.again[i] === 0) { tables.again[i] = 1; return true; }
  return false;
}
/** All of it, at once: what lies on the table, and what they carried here. */
function dine(g: Game, i: number) {
  const e = g.player, x = tables.x[i]!, z = tables.z[i]!, dx = tables.dx[i]!, dz = tables.dz[i]!, n = collectLine(g, Side.Mourner, x, z, dx, dz, tables.len[i]!, TABLE.half + 0.25), carried = sins.count;
  const amount = (tables.much[i]! * TABLE.damagePerFlame + carried * TABLE.each) * tables.share[i]! * fireMul(g);
  let sat = 0;
  for (let k = 0; k < n; k++) {
    const t = hits[k]!, ox = Transform.x[t]! - x, oz = Transform.z[t]! - z, along = Math.max(0, Math.min(tables.len[i]!, ox * dx + oz * dz)), aside = ox * dz - oz * dx >= 0 ? 1 : -1;
    if (!g.nav.sight(x + dx * along, z + dz * along, Transform.x[t]!, Transform.z[t]!)) continue;
    if (strike(g, e, t, amount, HitFlag.Heavy, dz * aside, -dx * aside, TABLE.push) <= 0) continue;
    sat++;
    if (!isBoss(Model.id[t]!)) stun(g, t, TABLE.stun);
  }
  sins.count = 0; weigh();
  if (sat > 0) mend(g, TABLE.mends * Math.min(TABLE.mendsMost, sat), SkillId.Table);
  hitStop(g, HITSTOP.heavy); shake(g, 0.55 + Math.min(0.25, carried * 0.02), 0.45);
  const k = g.events.emit(Ev.Impact, e, 1, SkillId.Table, x, groundAt(g, x, z), z, tables.len[i]!);
  g.events.dx[k] = dx; g.events.dz[k] = dz; g.events.w[k] = carried;
}

// ------------------------------------------------------------------------------------------ the chair

/** They have just got up from it. The dead cannot leave an empty chair alone. */
function leaveChair(g: Game, x: number, z: number) {
  let at = 0;
  for (let i = 0; i < CHAIRS; i++) { if (g.world.deref(chairs[i]!) < 0) { at = i; break; } if (chairGoes[i]! < chairGoes[at]!) at = i; }
  if (g.world.deref(chairs[at]!) >= 0) takeAway(g, at);
  const p = g.player, e = spawnFighter(g, ModelId.Table, Side.Mourner, x, z, Transform.rot[p]! + 0.7, Health.max[p]! * LEAVE.hp, LEAVE.radius, 1e6);
  if (e < 0) return;
  Fighter.poise[e] = Fighter.poiseLeft[e] = 1e9; Fighter.level[e] = g.ps.level; Model.flame[e] = 0; Motion.ghost[e] = 1;
  Transform.y[e] = Transform.py[e] = groundAt(g, x, z);
  play(e, Clip.sit, 1, 0, true, true);
  chairs[at] = g.world.ref(e); chairGoes[at] = g.time + LEAVE.chair;
  g.events.emit(Ev.Impact, e, 0, SkillId.Leave, x, groundAt(g, x, z), z, 1);
}
function stepChairs(g: Game) {
  for (let i = 0; i < CHAIRS; i++) {
    const e = g.world.deref(chairs[i]!);
    if (e < 0) { chairs[i] = 0; continue; }
    if (g.world.has(e, Corpse) || g.time >= chairGoes[i]!) takeAway(g, i);
  }
}
function takeAway(g: Game, i: number) {
  const e = g.world.deref(chairs[i]!), x = Transform.x[e]!, z = Transform.z[e]!, C = KNACK.goesOver;
  chairs[i] = 0; Model.hidden[e] = 1; Motion.ghost[e] = 2; Health.hp[e] = 0;
  g.world.kill(e);
  g.events.emit(Ev.Impact, g.player, 1, SkillId.Leave, x, groundAt(g, x, z), z, 1);
  // Mind the Chair: it goes over with a bang, and whoever was round it leaves something in the bowl.
  if (!knack(g, Knack.other)) return;
  const n = collectCircle(g, Side.Mourner, x, z, C.radius);
  for (let k = 0; k < n; k++) {
    const t = hits[k]!, dx = Transform.x[t]! - x, dz = Transform.z[t]! - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (strike(g, g.player, t, C.damage * Fighter.power[g.player]!, HitFlag.Heavy, dx / d, dz / d, C.push) > 0 && k < C.eats) eat(g, 1, Transform.x[t]!, Transform.z[t]!);
  }
  g.events.emit(Ev.Impact, g.player, 0, SkillId.OnMyHead, x, groundAt(g, x, z), z, C.radius);
}
