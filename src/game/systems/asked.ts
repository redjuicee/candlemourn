/**
 * Asked After: one of the fifteen somebody at home has asked for (data/asked.ts, words/asked.ts, askedafter.ts), in a hall far from the first stair.
 * On a night when nobody is there this does nothing at all: no draw from g.rng, no body, no event.
 *
 * Everything that hurts goes through `strike`, so it is on the floor first. Ev.Asked, by `c`: AskedNews; v: who (place in ASKED).
 */
import { Ev, type EventReader } from '../../core/events.ts';
import { Rng } from '../../core/math.ts';
import { play } from '../anim.ts';
import { ASKED, ASKED_PAY as PAY, ASKED_WHEN as W, Quirk, QUIRKS as Q } from '../data/asked.ts';
import { ASKED_GIFTS } from '../data/askedgifts.ts';
import { ENEMIES } from '../data/enemies.ts';
import { growth } from '../data/home.ts';
import { FOUND_IDS, HOW_MANY, PAID, timesFound, whoTonight } from '../askedafter.ts';
import { Brain, Corpse, Fighter, Health, Model, Motion, Transform } from '../components.ts';
import { spawnEnemy, wake } from '../enemies/index.ts';
import { enter, her, Mind, S } from '../enemies/mind.ts';
import { landed, strike } from '../enemies/strikes.ts';
import { STEP, type Game, type Item, type System } from '../game.ts';
import { Clip, Rarity, roleOf, SkillId, TelegraphShape } from '../ids.ts';
import { findItem, rollItem } from '../keepsakes.ts';
import { count, earn, foundCherished } from '../register.ts';
import { strengthOf } from '../almanack.ts';
import { crown, stronger } from './elites.ts';
import { dropLoot, levelOf } from './loot.ts';
import { hand } from './notices.ts';
import { pay } from './trade.ts';

export const AskedNews = { Met: 0, Back: 1, On: 2, Took: 3, Gave: 4, Found: 5 } as const;
/** The name of one of them on a body (Elite.name): everybody else's is FINISHED, -1, or one of the Quarry's. */
export const ASKED_NAME = -20;
/** Places she stood in a moment ago. */
const MARKS = 4;
/** Tonight's. `who` -1: nobody. `n`: how far it has got with what only it does. */
export const tonightsOne = { who: -1, e: 0, x: 0, z: 0, there: false, met: false, over: false, n: 0, due: 0, step: 0, till: 0, held: 0, power: 1, mate1: 0, mate2: 0, touched: 0, markAt: 0, mark: 0, ux: 0, uz: 0, gift: null as Item | null };
const A = tonightsOne, clean = { ...A }, markX = new Float32Array(MARKS), markZ = new Float32Array(MARKS), spot = new Float32Array(2);
let news: EventReader | null = null;

function say(g: Game, what: number, e: number, x: number, z: number, b = -1) { g.events.emit(Ev.Asked, e, b, what, x, 0, z, A.who); }

/** Somewhere in the hall of lamp `i`, a few steps from it, into `spot`. */
function besideLamp(g: Game, i: number, turn: number): boolean {
  const l = g.level.lamps[i];
  if (!l) return false;
  for (let k = 0; k < 14; k++) {
    const a = turn + k * 2.399, d = W.from - k * 0.2;
    if (g.nav.nearestFree(l.x + Math.sin(a) * d, l.z + Math.cos(a) * d, 0.8, spot) && g.nav.lineClear(l.x + Math.sin(a) * 1.4, l.z + Math.cos(a) * 1.4, spot[0]!, spot[1]!, 0.3)) return true;
  }
  spot[0] = l.x + Math.sin(turn) * 2; spot[1] = l.z + Math.cos(turn) * 2;
  return g.nav.nearestFree(spot[0]!, spot[1]!, 0.8, spot);
}
/** One of the two lamps that are furthest from the first stair. */
function place(g: Game) {
  const { lamps } = g.level, { start } = g.dungeon, rng = new Rng((g.dungeon.seed ^ 0x3a11ed) >>> 0);
  const far = lamps.map((_, i) => i).sort((a, b) => (lamps[b]!.x - start.x) ** 2 + (lamps[b]!.z - start.z) ** 2 - (lamps[a]!.x - start.x) ** 2 - (lamps[a]!.z - start.z) ** 2); // alloc-ok: once a night
  if (!far.length || !besideLamp(g, far[rng.int(0, Math.min(2, far.length))]!, rng.range(0, 6.28))) { A.who = -1; return; }
  A.x = spot[0]!; A.z = spot[1]!;
}
function put(g: Game, x: number, z: number, share: number): number {
  const D = ASKED[A.who]!, e = spawnEnemy(g, D.model, x, z, Math.atan2(her.x - x, her.z - z), -1, 'idle', 1 + g.level.lampsLit, D.quirk === Quirk.drawer ? 'ink' : '');
  if (e < 0) return -1;
  crown(g, e, D.trait, D.trait2, ASKED_NAME - A.who, -1); stronger(e, D.hp, D.damage, D.scale);
  Model.hidden[e] = 0; Mind.again[e] = 1;
  Health.hp[e] = Health.max[e]! * share;
  A.e = g.world.ref(e); A.there = true; A.held = 0;
  return e;
}

const idle = (e: number) => { const s = Brain.state[e]!; return s === S.Hunt || s === S.Circle || s === S.Retreat || s === S.Baulk || s === S.Flee; };
function call(e: number, seconds: number) { enter(e, S.Call, seconds); play(e, Clip.alert, 0.6 / seconds, 0.12, false, true); }
const circle = (g: Game, e: number, x: number, z: number, r: number, warn: number, damage: number, push = 0) => strike(g, e, SkillId.Remembered, TelegraphShape.Circle, x, z, 0, 1, r, 0, warn, damage, push, true);
const ring = (g: Game, e: number, x: number, z: number, r: number, inner: number, warn: number, damage: number) => strike(g, e, SkillId.Remembered, TelegraphShape.Ring, x, z, 0, 1, r, inner, warn, damage, 3, true);

/** What nobody else does. Called each step while it is awake; `x`, `z`: where it stands. */
function doing(g: Game, e: number, quirk: number, x: number, z: number) {
  const now = g.time, share = Health.hp[e]! / Health.max[e]!, dx = her.x - x, dz = her.z - z, d = Math.sqrt(dx * dx + dz * dz) || 1;
  if (A.due === 0) A.due = now + Q.first;
  const may = now >= A.due && d < 12 && Mind.sees[e] === 1 && idle(e);
  switch (quirk) {
    case Quirk.bell: {
      const B = Q.bell;
      if (A.step === 1 && now >= A.till) {
        A.step = 0;
        if (landed.owner === e && landed.skill === SkillId.Remembered && now - landed.time < 0.05) g.ps.flame = Math.min(g.ps.flame, g.ps.flameMax * B.leaves);
      }
      if (may) { call(e, B.warn); circle(g, e, x, z, B.radius, B.warn, B.damage); A.due = now + B.every; A.step = 1; A.till = now + B.warn + 1 / 60; }
      return;
    }
    case Quirk.dropped: {
      const D = Q.dropped;
      if (now >= A.markAt) { A.markAt = now + D.mark; markX[A.mark] = her.x; markZ[A.mark] = her.z; A.mark = (A.mark + 1) % MARKS; }
      if (!may) return;
      A.due = now + D.every; call(e, 0.7);
      for (let i = 0; i < MARKS; i++) { const k = (A.mark + i) % MARKS; circle(g, e, markX[k]!, markZ[k]!, D.radius, D.warn + i * D.apart, D.damage); }
      return;
    }
    case Quirk.walksOff: {
      if (A.n === 0 && share <= Q.walksOff.at) { A.n = 1; A.till = now + Q.walksOff.gone; Health.invuln[e] = A.till + 0.1; call(e, Q.walksOff.gone); }
      else if (A.n === 1) {
        Model.dissolve[e] = Math.min(1, 1 - (A.till - now) / Q.walksOff.gone);
        if (now >= A.till) goesOn(g, e, x, z);
      }
      return;
    }
    case Quirk.net: {
      if (!may) return;
      const N = Q.net, gap = g.rng.int(0, 6);
      A.due = now + N.every; call(e, 0.8);
      circle(g, e, her.x, her.z, N.radius, N.warn, N.damage);
      for (let i = 0; i < 6; i++) if (i !== gap) { const a = i * Math.PI / 3; circle(g, e, her.x + Math.sin(a) * N.out, her.z + Math.cos(a) * N.out, N.radius, N.warn, N.damage); }
      return;
    }
    case Quirk.gate: {
      const G = Q.gate, st = Brain.state[e]!, r = Transform.rot[e]!, away = now < A.till && st === S.Call;
      if (away) Transform.rot[e] = Math.atan2(-dx, -dz);
      const open = away || st === S.Stun || st === S.Stagger || (Math.sin(r) * dx + Math.cos(r) * dz) / d < 0.1;
      Health.armor[e] = open ? ENEMIES[Model.id[e]!]!.armor : G.armor;
      if (A.step === 1 && now >= A.due) { A.step = 0; A.due = now + G.every; if (st === S.Call || idle(e)) { enter(e, S.Call, G.turned); A.till = now + G.turned; } return; }
      if (!may || A.step === 1) return;
      call(e, G.warn); A.step = 1; A.due = now + G.warn;
      strike(g, e, SkillId.Remembered, TelegraphShape.Cone, x, z, dx / d, dz / d, G.radius, G.half, G.warn, G.damage, G.push, true);
      return;
    }
    case Quirk.three: {
      const T = Q.three, a = up(g, A.mate1), b = up(g, A.mate2);
      Health.armor[e] = a || b ? T.armor : ENEMIES[Model.id[e]!]!.armor;
      if (A.n < T.at.length && share < T.at[A.n]! && !a && !b) { A.n++; A.mate1 = another(g, e, x, z, 1); A.mate2 = another(g, e, x, z, -1); }
      return;
    }
    case Quirk.company: {
      if (!may) return;
      const C = Q.company; A.due = now + C.every; call(e, C.warn + 0.3); ring(g, e, x, z, C.radius, C.inner, C.warn, C.damage);
      return;
    }
    case Quirk.swathes: {
      if (!may) return;
      const V = Q.swathes, ux = dx / d, uz = dz / d;
      A.due = now + V.every; call(e, V.warn);
      for (let i = 0; i < V.lanes; i++) {
        const off = (i - (V.lanes - 1) / 2) * V.wide;
        strike(g, e, SkillId.Remembered, TelegraphShape.Line, x + uz * off - ux * 3, z - ux * off - uz * 3, ux, uz, V.long, V.wide / 2, V.warn + (i % 2) * V.then, V.damage, 2, true);
      }
      return;
    }
    case Quirk.inOut: {
      if (!may) return;
      const I = Q.inOut; A.due = now + I.every; call(e, I.warn + I.then);
      circle(g, e, x, z, I.radius, I.warn, I.damage, 4); ring(g, e, x, z, I.outer, I.radius, I.warn + I.then, I.damage);
      return;
    }
    case Quirk.statues: {
      if (!may) return;
      const T = Q.statues; A.due = now + T.every; call(e, T.warn + 0.2); ring(g, e, her.x, her.z, T.radius, T.inner, T.warn, T.damage);
      return;
    }
    case Quirk.arm: {
      const W = Q.arm;
      if (A.step > 0) {
        // Somebody has stopped her: then she sees nobody home for now.
        if (Brain.state[e] !== S.Call) { A.step = 0; return; }
        if (A.step > 1) {
          const v = W.stride / W.then * STEP; Transform.x[e] = x + A.ux * v; Transform.z[e] = z + A.uz * v; Transform.rot[e] = Math.atan2(A.ux, A.uz);
        }
        if (now < A.till) return;
        if (A.step >= W.times) { A.step = 0; return; }
        if (A.step++ === 1) play(e, Clip.walk, 1, 0.2, true, true);
        A.till = now + W.then; ring(g, e, x + A.ux * W.stride, z + A.uz * W.stride, W.radius, W.inner, W.then, W.damage);
        return;
      }
      if (!may) return;
      // Some way or other that is free for all of it, from her side of the lane first.
      const turn = Math.atan2(dx, dz), far = W.stride * (W.times - 1);
      for (let i = 0; i < 9; i++) {
        const a = turn + (i % 2 ? 1 : -1) * ((i + 1) >> 1) * 0.7; A.ux = Math.sin(a); A.uz = Math.cos(a);
        if (!g.nav.lineClear(x, z, x + A.ux * far, z + A.uz * far, 0.6)) continue;
        A.due = now + W.every; A.step = 1; A.till = now + W.warn; call(e, W.warn + W.then * (W.times - 1) + 0.2); ring(g, e, x, z, W.radius, W.inner, W.warn, W.damage);
        return;
      }
      A.due = now + 1;
      return;
    }
    case Quirk.lamps: {
      if (!may) return;
      const L = Q.lamps, turn = Math.atan2(dx, dz);
      A.due = now + L.every; call(e, L.warn);
      for (let i = 0; i < L.many; i++) { const a = turn + i * 2 * Math.PI / L.many; circle(g, e, her.x + Math.sin(a) * L.out, her.z + Math.cos(a) * L.out, L.radius, L.warn + (i % 2) * L.then, L.damage); }
      circle(g, e, her.x, her.z, L.radius, L.warn + L.then, L.damage);
      return;
    }
    case Quirk.coat: {
      const C = Q.coat, st = Brain.state[e]!, open = A.step === 2 && now < A.till && st === S.Call;
      Health.armor[e] = open ? C.bare : st === S.Stun || st === S.Stagger ? ENEMIES[Model.id[e]!]!.armor : C.armor;
      if (A.step === 1 && now >= A.till) { A.step = 0; if (st === S.Call || idle(e)) { A.step = 2; A.till = now + C.open; enter(e, S.Call, C.open); play(e, Clip.stuck, 1, 0.2, true, true); } return; }
      if (A.step === 2 && !open) A.step = 0;
      if (!may || A.step > 0) return;
      call(e, C.warn); A.step = 1; A.till = now + C.warn; A.due = now + C.warn + C.open + C.every;
      circle(g, e, x, z, C.radius, C.warn, C.damage, C.push);
      for (let i = 0, a = Math.atan2(dx, dz); i < C.coals; i++, a += 2 * Math.PI / C.coals) circle(g, e, x + Math.sin(a) * C.out, z + Math.cos(a) * C.out, C.coal, C.warn + C.later, C.hot);
      return;
    }
    case Quirk.drawer: {
      if (Mind.touched[e]! > A.touched) {
        const first = A.touched === 0 || now >= A.due; A.touched = Mind.touched[e]!;
        if (first && A.held < Q.drawer.most && g.ps.chrism > 0) { g.ps.chrism--; A.held++; A.due = now + Q.drawer.every; say(g, AskedNews.Took, e, x, z); }
      }
      // Half way through she gives one back by herself: it was only ever until Friday.
      if (A.n === 0 && share < 0.5) { A.n = 1; if (A.held > 0) { A.held--; g.ps.chrism++; say(g, AskedNews.Gave, e, x, z); } }
    }
  }
}
const up = (g: Game, ref: number) => { const e = g.world.deref(ref); return ref !== 0 && e >= 0 && !g.world.has(e, Corpse); };
/** Dressed like her, and nothing in it. */
function another(g: Game, e: number, x: number, z: number, side: number): number {
  const T = Q.three, r = Transform.rot[e]!;
  if (!g.nav.nearestFree(x + Math.cos(r) * T.apart * side, z - Math.sin(r) * T.apart * side, 0.5, spot) || !g.nav.lineClear(x, z, spot[0]!, spot[1]!, 0.3)) { spot[0] = x; spot[1] = z; }
  const b = spawnEnemy(g, Model.id[e]!, spot[0]!, spot[1]!, r, -1, 'idle', Math.max(1, Fighter.level[e]!));
  if (b < 0) return 0;
  Health.hp[b] = Health.max[b] = Health.max[e]! * T.hp * 0.5; Model.scale[b] = Model.scale[e]!; Model.hidden[b] = 0; Mind.again[b] = 1; Mind.ember[b] = Model.glow[b] = Model.glow[e]! * 0.5;
  wake(g, b, 0);
  return g.world.ref(b);
}
/** On to a hall whose lamp does not burn yet, or to the one that is furthest from here. */
function goesOn(g: Game, e: number, x: number, z: number) {
  A.n = 2; Model.dissolve[e] = 0;
  const { lamps } = g.level;
  let best = -1, most = -1;
  for (let i = 0; i < lamps.length; i++) { const far = Math.hypot(lamps[i]!.x - x, lamps[i]!.z - z); if (far < 14) continue; const v = (lamps[i]!.lit ? 0 : 1000) - far; if (v > most || best < 0) { most = v; best = i; } }
  enter(e, S.Hunt);
  if (best < 0 || !besideLamp(g, best, g.rng.range(0, 6.28))) return;
  Transform.x[e] = Transform.px[e] = Brain.homeX[e] = A.x = spot[0]!; Transform.z[e] = Transform.pz[e] = Brain.homeZ[e] = A.z = spot[1]!;
  Mind.vx[e] = Mind.vz[e] = Motion.vx[e] = Motion.vz[e] = 0; Mind.ring[e] = -1; Mind.pose[e] = S.Idle; enter(e, S.Idle); play(e, Clip.idle, 1, 0, true, true);
  say(g, AskedNews.On, e, x, z);
}

/** Finished: the one who comes back does, once; anybody else has been found. */
function finished(g: Game, x: number, z: number) {
  const D = ASKED[A.who]!;
  if (D.quirk === Quirk.comesBack && A.n === 0) { A.n = 1; A.till = g.time + Q.comesBack.after; A.x = x; A.z = z; say(g, AskedNews.Back, -1, x, z); return; }
  A.over = true;
  if (A.held > 0) { g.ps.chrism += A.held; A.held = 0; say(g, AskedNews.Gave, -1, x, z); }
  const { home } = g, { counts } = home.register, first = timesFound(counts, A.who) === 0;
  count(g, FOUND_IDS[A.who]!); if (first) count(g, HOW_MANY); count(g, 'asked.times'); counts[PAID[g.ps.cls]!] = home.night;
  pay(g, PAY.pennies + PAY.more * growth(strengthOf(g)), x, z); earn(g, PAY.years);
  if (first) {
    const base = findItem(ASKED_GIFTS[A.who] ?? '');
    if (base) { A.gift = rollItem(g.rng, base, Rarity.Cherished, levelOf(g) + 1); hand(g, A.gift); foundCherished(g, base.id); }
  } else if (g.rng.chance(PAY.treasure)) dropLoot(g, x, z, levelOf(g), Rarity.Cherished);
  home.saveVersion++; home.saveAtOnce++;
  say(g, AskedNews.Found, -1, x, z, first ? 1 : 0);
}
/** In again on her other side. The place is on the floor first. */
function back(g: Game) {
  const C = Q.comesBack, p = g.player;
  if (g.ps.dead || g.home.inside) { A.till = g.time + 1; return; }
  if (A.n === 1) {
    const x = Transform.x[p]!, z = Transform.z[p]!, ax = x - A.x, az = z - A.z, d = Math.sqrt(ax * ax + az * az) || 1;
    let bx = x + ax / d * 2.6, bz = z + az / d * 2.6;
    if (d < 0.2) { bx = x + her.fx * -2.6; bz = z + her.fz * -2.6; }
    if (!g.nav.nearestFree(bx, bz, 0.6, spot) || !g.nav.lineClear(x, z, spot[0]!, spot[1]!, 0.3)) { spot[0] = x; spot[1] = z; }
    A.x = spot[0]!; A.z = spot[1]!; A.n = 2; A.till = g.time + C.warn;
    strike(g, -1, SkillId.Remembered, TelegraphShape.Circle, A.x, A.z, 0, 1, C.radius, 0, C.warn, C.damage * A.power, C.push, false);
    return;
  }
  A.n = 3;
  const e = put(g, A.x, A.z, C.hp);
  if (e >= 0) wake(g, e, 0);
}

export const askedSystem: System = {
  name: 'asked',
  init(g) { Object.assign(A, clean); news = g.events.reader(); A.who = whoTonight(g); if (A.who >= 0) place(g); },
  step(g) {
    if (A.who < 0) return;
    const r = news!, ev = g.events, p = g.player;
    while (r.next()) {
      const type = ev.type[r.i];
      if (type === Ev.Death && A.e !== 0 && ev.a[r.i]! >= 0 && g.world.ref(ev.a[r.i]!) === A.e && !A.over) { A.e = 0; finished(g, ev.x[r.i]!, ev.z[r.i]!); }
      else if (type === Ev.PlayerDead) { const e = g.world.deref(A.e); if (A.e !== 0 && e >= 0 && !g.world.has(e, Corpse)) Health.hp[e] = Health.hp[e]! + (Health.max[e]! - Health.hp[e]!) * PAY.mends; }
    }
    if (A.over || p < 0 || g.home.inside || g.level.state !== 'playing') return;
    if (!A.there) {
      const dx = A.x - Transform.x[p]!, dz = A.z - Transform.z[p]!;
      if (g.tick % 15 === 0 && dx * dx + dz * dz < W.near * W.near) put(g, A.x, A.z, 1);
      return;
    }
    if (A.e === 0) { if ((A.n === 1 || A.n === 2) && g.time >= A.till) back(g); return; }
    const e = g.world.deref(A.e);
    if (e < 0 || g.world.has(e, Corpse) || !g.world.has(e, Brain)) return;
    A.power = Fighter.power[e]!;
    const st = Brain.state[e]!, role = roleOf(g.level.place);
    if (st < S.Alert || st === S.Alert || st === S.Rise || st === S.Return || st === S.Calm || st === S.Seated || role === 'keep') return;
    if (!A.met) { A.met = true; say(g, AskedNews.Met, e, Transform.x[e]!, Transform.z[e]!); }
    doing(g, e, ASKED[A.who]!.quirk, Transform.x[e]!, Transform.z[e]!);
  },
};
