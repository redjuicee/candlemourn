/**
 * The Top Orchard: "Bring them in". Night, a frost, and the trees in blossom at the wrong time of the year. Twelve lanterns hang in
 * them. Where one burns an apple falls now and then, and nothing freezes round it; she carries four at a time to the cart. The frost
 * comes in from the edge in a white ring, faster the more lanterns are out, and the dead put them out and make off with apples.
 * Thirty in the cart before the frost has it all.
 *
 * `picking` is all of its state, for whoever shows it. Ev.Job says what happens (OrchardDoes in c).
 */
import type { EventReader } from '../../core/events.ts';
import { Ev, HitFlag } from '../../core/events.ts';
import { Brain, Corpse, Health, Model, Status, Transform } from '../components.ts';
import { damage } from '../damage.ts';
import { ORCHARD as K } from '../data/jobs2.ts';
import { errand, giveUp, send } from '../enemies/chore.ts';
import { sitDown } from '../enemies/index.ts';
import { S } from '../enemies/mind.ts';
import { foundFree } from '../systems/finds.ts';
import type { Game } from '../game.ts';
import { AreaId, ModelId } from '../ids.ts';
import { JobId } from '../data/jobs.ts';
import { say, type Job } from './job.ts';
import { arrive, busy, everybody, gather, keep, people, whom } from './people.ts';

/** What Ev.Job says of the orchard, in c (from JobNews.Own on). a: who, b: which lantern or apple, x/z. */
export const OrchardDoes = { Lit: 10, Out: 11, Falls: 12, Picked: 13, InCart: 14, Knocked: 15, Stolen: 16, Lost: 17, Bites: 18, Won: 19, Frozen: 20 } as const;
/** Errands. */
export const To = { Snuff: 1, Steal: 2, Off: 3, Cart: 4 } as const;
/** An apple: on its way down, on the ground, in one of their aprons. */
export const Apple = { None: 0, Falling: 1, Lies: 2, Taken: 3 } as const;
const L = K.lanterns, MOST = 48;

export const picking = {
  /** 0 to 2. */
  round: 0,
  /** The middle of the ground and how wide it is, and where the cart stands. */
  x: 0, z: 0, r: 12, cartX: 0, cartZ: 0,
  /** Seconds left, how many are in the cart, how many she carries. */
  left: 0, cart: 0, carried: 0,
  /** How far from the middle the frost stands. */
  ring: 0,
  /** 0 it goes on, 1 all in, 2 the frost has it. `at`: since when. */
  over: 0, at: 0,
  /** The trees with a lantern: where, whether it burns, how far she is with lighting it (0..1), how far somebody is with putting it out, how much the frost has left of it. */
  tx: new Float32Array(L), tz: new Float32Array(L), lit: new Uint8Array(L), kindled: new Float32Array(L), snuffed: new Float32Array(L), warm: new Float32Array(L), nLit: 0,
  /** Apples: what each does, where, where from and since when; who has it (a handle). */
  is: new Uint8Array(MOST), ax: new Float32Array(MOST), az: new Float32Array(MOST), fx: new Float32Array(MOST), fz: new Float32Array(MOST), from: new Float64Array(MOST), tree: new Int8Array(MOST), by: new Int32Array(MOST),
  /** When she last stood in the frost (0: she does not). */
  cold: 0,
};
const O = picking, ripe = new Float32Array(L), out = new Float32Array(2);
let news: EventReader, comes = 0, sends = 0, bites = 0, tips = 0, mowers = 0, side = 0;

const tell = (g: Game, c: number, a: number, b: number, x: number, z: number, y = 0, v = 0) => g.events.emit(Ev.Job, a, b, c, x, y, z, v);

/** As it is before she begins: twelve lanterns that burn. The ground says where (world/jobs.ts: marks 0 the cart, 1 to 12 the trees). */
function lie(g: Game) {
  const d = g.dungeon.job!;
  O.round = g.run.round - 1; O.x = d.x; O.z = d.z; O.r = d.r; O.cartX = d.marks[0]!.x; O.cartZ = d.marks[0]!.z;
  O.left = K.night[O.round]!; O.cart = O.carried = 0; O.over = 0; O.at = 0; O.cold = 0; O.ring = d.r + K.ring.from;
  O.is.fill(0); O.by.fill(0); O.kindled.fill(0); O.snuffed.fill(0); O.warm.fill(1); O.lit.fill(1); O.nLit = L;
  for (let i = 0; i < L; i++) { O.tx[i] = d.marks[i + 1]!.x; O.tz[i] = d.marks[i + 1]!.z; ripe[i] = K.apples.first + ((i * 5) % L) * (K.apples.every[O.round]! / L); if (g.level.arenaLamps[i]) g.level.arenaLamps[i]!.lit = true; }
}
function step(g: Game, dt: number) {
  keep(g, dt);
  const p = g.player, px = Transform.x[p]!, pz = Transform.z[p]!, awake = !g.ps.dead;
  listen(g, px, pz);
  if (O.over > 0) { end(g, dt); return; }
  O.left = Math.max(0, O.left - dt);
  lanterns(g, dt, px, pz, awake);
  apples(g, dt, px, pz, awake);
  frost(g, dt, px, pz, awake);
  if (g.time >= sends) { sends = g.time + K.sent.every; sending(g, px, pz); }
  coming(g);
  if (O.cart >= K.goal) { O.over = 1; O.at = g.time; tell(g, OrchardDoes.Won, p, 0, O.cartX, O.cartZ); once(g, Line.all); }
}

/** A blow knocks apples out of her arms. Frost and fire do not. */
function listen(g: Game, px: number, pz: number) {
  const ev = g.events;
  while (news.next()) {
    const i = news.i;
    if (ev.type[i] !== Ev.Hit || ev.a[i] !== g.player || (ev.c[i]! & HitFlag.Burn) !== 0 || O.carried === 0) continue;
    for (let n = K.apples.lost[O.round]!; n > 0 && O.carried > 0; n--) {
      const k = free();
      O.carried--;
      if (k < 0) continue;
      const a = Math.atan2(ev.dx[i]!, ev.dz[i]!) + g.rng.range(-1.1, 1.1), far = K.apples.roll * g.rng.range(0.7, 1.2);
      g.nav.nearestFree(px + Math.sin(a) * far, pz + Math.cos(a) * far, 0.25, out);
      drop(g, k, px, pz, out[0]!, out[1]!, -1);
      tell(g, OrchardDoes.Knocked, g.player, k, px, pz, 1);
    }
  }
}
function free(): number { for (let k = 0; k < MOST; k++) if (O.is[k] === Apple.None) return k; return -1; }
function drop(g: Game, k: number, fx: number, fz: number, x: number, z: number, tree: number) { O.is[k] = Apple.Falling; O.fx[k] = fx; O.fz[k] = fz; O.ax[k] = x; O.az[k] = z; O.from[k] = g.time; O.tree[k] = tree; O.by[k] = 0; }

function lanterns(g: Game, dt: number, px: number, pz: number, awake: boolean) {
  let n = 0;
  for (let i = 0; i < L; i++) {
    const x = O.tx[i]!, z = O.tz[i]!, here = awake && (x - px) ** 2 + (z - pz) ** 2 < K.light.near ** 2, frozen = (x - O.x) ** 2 + (z - O.z) ** 2 > O.ring * O.ring;
    if (O.lit[i]) {
      if (frozen) O.warm[i] = Math.max(0, O.warm[i]! - dt / K.out.frost); else O.warm[i] = Math.min(1, O.warm[i]! + dt / 3);
      if (here) O.warm[i] = Math.min(1, O.warm[i]! + dt / K.light.takes);
      O.snuffed[i] = busy(To.Snuff, i, true) > 0 ? O.snuffed[i]! + dt / K.out.takes : Math.max(0, O.snuffed[i]! - dt);
      if (O.warm[i]! <= 0 || O.snuffed[i]! >= 1) { goesOut(g, i); continue; }
      n++;
      ripe[i] = ripe[i]! - dt;
      if (ripe[i]! <= 0) { ripe[i] = K.apples.every[O.round]! * g.rng.range(0.75, 1.25); falls(g, i); }
    } else if (here) {
      O.kindled[i] = O.kindled[i]! + dt / K.light.takes;
      if (O.kindled[i]! >= 1) { O.lit[i] = 1; O.warm[i] = 1; O.kindled[i] = O.snuffed[i] = 0; ripe[i] = K.apples.first; O.ring = Math.min(O.r + K.ring.from, O.ring + K.ring.back); n++; tell(g, OrchardDoes.Lit, g.player, i, x, z); }
    } else O.kindled[i] = Math.max(0, O.kindled[i]! - dt * K.light.forgets);
  }
  O.nLit = n;
  shine(g);
}
/** The lanterns themselves are the ground's: their light and their flame follow level.arenaLamps. */
function shine(g: Game) { const a = g.level.arenaLamps; for (let i = 0; i < L && i < a.length; i++) { a[i]!.lit = O.lit[i] === 1; a[i]!.progress = O.kindled[i]!; } }
function goesOut(g: Game, i: number) {
  O.lit[i] = 0; O.warm[i] = O.snuffed[i] = O.kindled[i] = 0;
  tell(g, OrchardDoes.Out, -1, i, O.tx[i]!, O.tz[i]!);
  if (O.over === 0) once(g, Line.out);
}
function falls(g: Game, i: number) {
  let n = 0;
  for (let k = 0; k < MOST; k++) if (O.tree[k] === i && (O.is[k] === Apple.Lies || O.is[k] === Apple.Falling)) n++;
  const k = n < K.apples.under ? free() : -1;
  if (k < 0) return;
  const a = g.rng.next() * 6.283, far = g.rng.range(K.apples.round0, K.apples.round1);
  if (!g.nav.nearestFree(O.tx[i]! + Math.sin(a) * far, O.tz[i]! + Math.cos(a) * far, 0.3, out)) return;
  drop(g, k, out[0]!, out[1]!, out[0]!, out[1]!, i);
  tell(g, OrchardDoes.Falls, -1, k, out[0]!, out[1]!);
}

function apples(g: Game, dt: number, px: number, pz: number, awake: boolean) {
  for (let k = 0; k < MOST; k++) {
    const is = O.is[k]!;
    if (is === Apple.None) continue;
    if (is === Apple.Falling) { if (g.time - O.from[k]! > (O.tree[k]! < 0 ? K.apples.again : K.apples.falls)) O.is[k] = Apple.Lies; continue; }
    if (is === Apple.Taken) { carriedOff(g, k); continue; }
    if (!awake || O.carried >= K.apples.carry || (O.ax[k]! - px) ** 2 + (O.az[k]! - pz) ** 2 > K.apples.near ** 2) continue;
    O.is[k] = Apple.None; O.carried++;
    tell(g, OrchardDoes.Picked, g.player, O.carried, O.ax[k]!, O.az[k]!, 0.3); if (O.carried === K.apples.carry) once(g, Line.full);
  }
  tips = Math.max(0, tips - dt);
  if (awake && O.carried > 0 && tips <= 0 && (O.cartX - px) ** 2 + (O.cartZ - pz) ** 2 < K.apples.cart ** 2) { O.carried--; O.cart++; tips = K.apples.tips; mend(g, K.apples.mends); tell(g, OrchardDoes.InCart, g.player, O.cart, O.cartX, O.cartZ, 1.2); if (O.cart === 10) once(g, Line.ten); else if (O.cart === 20) once(g, Line.twenty); }
}
function mend(g: Game, share: number) {
  const e = g.player, got = Math.min(Health.max[e]! * share, Health.max[e]! - Health.hp[e]!);
  if (got > 0) Health.hp[e] = Health.hp[e]! + got;
}
/** Somebody has it. Finished, or struck hard enough, they let it fall; past the hedge it is gone. */
function carriedOff(g: Game, k: number) {
  const e = g.world.deref(O.by[k]!);
  if (e >= 0 && g.world.has(e, Brain) && !g.world.has(e, Corpse) && Brain.state[e] === S.Chore && errand.what[e] === To.Off) {
    O.ax[k] = Transform.x[e]!; O.az[k] = Transform.z[e]!;
    if (!errand.there[e]) return;
    O.is[k] = Apple.None; giveUp(g, e, 6);
    tell(g, OrchardDoes.Lost, e, k, O.ax[k]!, O.az[k]!);
    return;
  }
  g.nav.nearestFree(O.ax[k]!, O.az[k]!, 0.25, out);
  drop(g, k, O.ax[k]!, O.az[k]!, out[0]!, out[1]!, -1);
}

function frost(g: Game, dt: number, px: number, pz: number, awake: boolean) {
  const R = K.ring;
  if (O.left < 45 && O.cart < K.goal - 5) once(g, Line.sides);
  if (O.left <= 0) once(g, Line.late);
  if (O.left > 0) O.ring = Math.max(R.least, O.ring - dt * (R.dark + (R.lit - R.dark) * (O.nLit / L)));
  else {
    // It has all night now.
    O.ring -= dt * R.last;
    if (O.ring <= 0) { O.ring = 0; O.over = 2; O.at = g.time; for (let i = 0; i < L; i++) if (O.lit[i]) goesOut(g, i); O.nLit = 0; tell(g, OrchardDoes.Frozen, -1, 0, O.x, O.z); return; }
  }
  if (!awake || !coldAt(px, pz)) { O.cold = 0; return; }
  if (O.cold === 0) { O.cold = g.time; bites = g.time + K.bite.after; }
  if (g.time < bites) return;
  bites = g.time + K.bite.every;
  const e = g.player;
  if (!foundFree(g)) { Status.slow[e] = Status.slowUntil[e]! > g.time ? Math.min(Status.slow[e]!, K.bite.slow) : K.bite.slow; Status.slowUntil[e] = Math.max(Status.slowUntil[e]!, g.time + K.bite.every + 0.1); }
  damage(g, e, -1, Health.max[e]! * K.bite.share, HitFlag.Burn, 0, 0, 0);
  tell(g, OrchardDoes.Bites, e, 0, px, pz);
}
/** Whether it freezes at (x, z): outside the ring, and by no lantern that burns. */
export function coldAt(x: number, z: number): boolean {
  if ((x - O.x) ** 2 + (z - O.z) ** 2 < O.ring * O.ring) return false;
  for (let i = 0; i < L; i++) if (O.lit[i] && (x - O.tx[i]!) ** 2 + (z - O.tz[i]!) ** 2 < (K.warm * (0.35 + 0.65 * O.warm[i]!)) ** 2) return false;
  return true;
}

/** Sends some of the Gleaners about lanterns and apples. What they do there they do by themselves. */
function sending(g: Game, px: number, pz: number) {
  const T = K.sent, r = O.round, folk = everybody();
  // Those who have got to an apple, or to the cart: off with it.
  for (let i = 0; i < folk.count; i++) {
    const e = folk.ids[i]!, what = errand.what[e]!;
    if (Brain.state[e] !== S.Chore || !errand.there[e]) continue;
    if (what === To.Snuff) { if (!O.lit[errand.which[e]!]) giveUp(g, e, 1); continue; }
    if (what !== To.Steal && what !== To.Cart) continue;
    let k = errand.which[e]!;
    if (what === To.Cart) { k = O.cart > 0 ? free() : -1; if (k >= 0) { O.cart--; O.is[k] = Apple.Lies; O.tree[k] = -1; } }
    if (k < 0 || O.is[k] !== Apple.Lies) { giveUp(g, e, 1); continue; }
    O.is[k] = Apple.Taken; O.by[k] = g.world.ref(e); O.ax[k] = Transform.x[e]!; O.az[k] = Transform.z[e]!;
    const dx = Transform.x[e]! - px, dz = Transform.z[e]! - pz, a = Math.atan2(dx, dz) * 0.5 + Math.atan2(Transform.x[e]! - O.x, Transform.z[e]! - O.z) * 0.5;
    g.nav.nearestFree(O.x + Math.sin(a) * (O.r - 0.8), O.z + Math.cos(a) * (O.r - 0.8), 0.6, out);
    send(e, To.Off, k, out[0]!, out[1]!, 0.9, 0, T.off);
    tell(g, OrchardDoes.Stolen, e, k, O.ax[k]!, O.az[k]!); once(g, what === To.Cart ? Line.cart : Line.taken);
  }
  if (g.ps.dead) return;
  if (busy(To.Snuff, -1) < T.snuff[r]!) {
    // A lantern nobody is at, and rather one she is not at either.
    const from = g.rng.int(0, L);
    for (let n = 0; n < L; n++) {
      const i = (from + n) % L;
      if (!O.lit[i] || busy(To.Snuff, i) > 0 || (O.tx[i]! - px) ** 2 + (O.tz[i]! - pz) ** 2 < T.from * T.from) continue;
      const e = whom(g, O.tx[i]!, O.tz[i]!, T.from, ModelId.Gleaner);
      if (e >= 0) send(e, To.Snuff, i, O.tx[i]!, O.tz[i]!, T.near, T.shy, T.fast);
      break;
    }
  }
  if (busy(To.Steal, -1) + busy(To.Off, -1) < T.steal[r]!) {
    const from = g.rng.int(0, MOST);
    for (let n = 0; n < MOST; n++) {
      const k = (from + n) % MOST;
      if (O.is[k] !== Apple.Lies || busy(To.Steal, k) > 0) continue;
      const e = whom(g, O.ax[k]!, O.az[k]!, T.from, ModelId.Gleaner);
      if (e >= 0) send(e, To.Steal, k, O.ax[k]!, O.az[k]!, 0.8, T.shy, T.fast);
      break;
    }
  }
  if (O.cart >= 6 && busy(To.Cart, -1) < T.cart[r]! && (O.cartX - px) ** 2 + (O.cartZ - pz) ** 2 > 36 && g.rng.chance(0.35)) {
    const e = whom(g, O.cartX, O.cartZ, T.from, ModelId.Gleaner);
    if (e >= 0) send(e, To.Cart, 0, O.cartX, O.cartZ, 2, T.shy, T.fast);
  }
}

/** They come out of the hedge, a few at a time, from another side each time. */
function coming(g: Game) {
  const C = K.crowd, r = O.round, gone = K.night[O.round]! - O.left;
  if (mowers < K.mowers[r]!.length && gone > K.mowers[r]![mowers]!) { mowers++; from(g, ModelId.Mower, side + 2, 0); }
  if (g.time < comes) return;
  comes = g.time + C.every;
  const most = C.from[r]! + (C.to[r]! - C.from[r]!) * Math.min(1, gone / 120);
  if (people.up >= most) return;
  side += g.rng.range(1.2, 3.4);
  const n = Math.min(C.bunch[r]!, Math.ceil(most - people.up));
  for (let i = 0; i < n; i++) {
    const roll = g.rng.next(), model = roll < 1 / C.crowman ? ModelId.Crowman : roll < 1 / C.crowman + 1 / C.dog ? ModelId.Wickhound : ModelId.Gleaner;
    from(g, model, side + (i - n / 2) * 0.24, i * 0.12);
  }
}
function from(g: Game, model: number, a: number, delay: number) {
  const far = O.r - 1.1, e = arrive(g, model, O.x + Math.sin(a) * far, O.z + Math.cos(a) * far, 0.3 + delay, K.crowd.power);
  if (e >= 0) Model.flame[e] = 0.6;
}

/** The lines of it (words/jobs.ts), each once. The last few are only said when there is something to say. */
const Line = { out: 0, taken: 1, full: 2, ten: 3, twenty: 4, sides: 5, cart: 6, late: 7, all: 8 } as const;
let said = 0;
function once(g: Game, line: number) { if (said & (1 << line)) return; said |= 1 << line; say(g, line); }

/** What is left to do once it is decided: they stop, and look at the light, or at the snow. */
function end(g: Game, dt: number) {
  const folk = everybody();
  if (O.over === 2) { for (let i = 0; i < L; i++) O.warm[i] = 0; shine(g); return; }
  O.ring = Math.min(O.r + 6, O.ring + dt * 7);
  for (let i = 0; i < L; i++) if (!O.lit[i] && g.time - O.at > i * 0.11) { O.lit[i] = 1; O.nLit++; tell(g, OrchardDoes.Lit, -1, i, O.tx[i]!, O.tz[i]!); } else if (O.lit[i]) O.warm[i] = Math.min(1, O.warm[i]! + dt);
  shine(g);
  for (let i = 0; i < folk.count; i++) { const e = folk.ids[i]!; if (Brain.state[e] !== S.Seated && Brain.state[e]! >= S.Alert && g.time - O.at > 0.3 + (e % 10) * 0.12) sitDown(g, e, Infinity); }
}

export const orchard: Job = {
  id: JobId.Orchard, area: AreaId.Field,
  init(g) { gather(g); news = g.events.reader(); lie(g); },
  enter(g) { lie(g); while (news.next()) { /* what was before is over */ } comes = g.time + 1.2; sends = g.time + 9; bites = 0; tips = 0; mowers = 0; said = 0; side = g.rng.next() * 6; },
  step,
  goal(g) { const j = g.level.job!; j.goal = 0; j.n = O.cart; j.of = K.goal; j.bar = Math.min(1, O.cart / K.goal); j.danger = O.over === 1 ? 0 : 1 - O.left / K.night[O.round]!; },
  done: (g) => (O.over === 1 && g.time - O.at > K.ends ? 1 : O.over === 2 && g.time - O.at > 1 ? -1 : 0),
  /** By the time to spare. */
  score: () => K.score.done + O.left * K.score.second,
};
