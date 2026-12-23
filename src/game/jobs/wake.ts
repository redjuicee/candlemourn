/**
 * The Wake: how long can she sit up? The dead come from all round, more and heavier by the minute, and never stop. Whoever is finished leaves wax; it comes
 * to her when she is near, and goes to the candle on the bier. A full ring makes it a ring taller, and everything stands still while she takes one of three
 * kindnesses (`hold`, called by Simulation.step instead of all systems). When she goes out, that is the end of it and no failure. Numbers: data/jobs3.ts.
 */
import { Ev, type EventReader } from '../../core/events.ts';
import type { Query } from '../../core/ecs.ts';
import { Brain, Corpse, Fighter, Health, Transform } from '../components.ts';
import { JobId } from '../data/jobs.ts';
import { WAKE as W } from '../data/jobs3.ts';
import { TRAIT_IDS } from '../data/nights.ts';
import { stun } from '../damage.ts';
import { isBig } from '../foes.ts';
import { Button, type Game } from '../game.ts';
import { AreaId, ModelId, Side } from '../ids.ts';
import { refreshStats } from '../player/state.ts';
import { fighters } from '../spatial.ts';
import { crown, suits } from '../systems/elites.ts';
import { drawKinds, give } from '../systems/kindness.ts';
import { FINISHED } from '../text.ts';
import { wake } from './tally.ts';
import { bring, JobNews, say, stands, type Job } from './job.ts';

/** Ev.Job of its own. Drip: wax falls (x, z, b: which). Got: it has reached her (v: how full the ring is). Ring: one more (b: how many now, x, z the candle). Took: her choice (b: Kind or -1). Lit, Out: a lantern (b). Comes: a new kind has joined (b: ModelId). */
export const WakeNews = { Drip: JobNews.Own, Got: JobNews.Own + 1, Ring: JobNews.Own + 2, Took: JobNews.Own + 3, Lit: JobNews.Own + 4, Out: JobNews.Own + 5, Comes: JobNews.Own + 6 } as const;
/** Wax on the ground, for whoever draws it: there while `n` is above 0. `goes`: seconds on its way to her. */
export const DRIPS = 96;
export const drips = { n: new Int16Array(DRIPS), x: new Float32Array(DRIPS), z: new Float32Array(DRIPS), from: new Float64Array(DRIPS), goes: new Float32Array(DRIPS) };
/** What the picture needs to know. */
export { wake };

const S = { /** Seconds the candle has been out. They don't count for her, but they do for whoever comes. */ dark: 0, told: 0, next: 0, led: 0, known: 0, owed: 0, wanted: -1, bag: 0 };
const guests = W.guests, NAMES: number[][] = [], KIND: Partial<Record<number, string>> = { [ModelId.Gleaner]: 'gleaner', [ModelId.Drowned]: 'drowned', [ModelId.TallowedA]: 'tallowed', [ModelId.Slate]: 'slate' };
let news: EventReader | null = null, all: Query;
const needOf = (n: number) => Math.round(W.ring.first + W.ring.more * n + W.ring.square * n * n);

/** One of the three, by number: 0, 1, 2. */
export const chooseAtWake = (i: number) => { S.wanted = i; };
/** Instead of a step, while she is asked: only the clock of the question goes on. */
export function hold(g: Game, dt: number) {
  const j = g.level.job!;
  j.asks += dt;
  if (j.asks < W.choose.deaf) { S.wanted = -1; return; }
  if (j.asks > W.choose.waits) S.wanted = 0;
  if (S.wanted < 0 || S.wanted >= wake.offered) { S.wanted = -1; return; }
  const k = wake.kinds[S.wanted]!; S.wanted = -1; j.asks = 0; wake.offered = 0;
  g.input.pressed = 0; g.input.held &= ~Button.Move;
  give(g, k); breathe(g, k);
}
/** The candle flares: everybody near is on the floor a moment, and she has had something warm. */
function breathe(g: Game, kind: number) {
  const { ps } = g, p = g.player, x = Transform.x[p]!, z = Transform.z[p]!, G = W.gives, n = fighters.near(x, z, G.reach);
  for (let i = 0; i < n; i++) { const e = fighters.found[i]!; if (Fighter.side[e] === Side.Dead) stun(g, e, G.stun); }
  const got = Math.min(Health.max[p]! - Health.hp[p]!, Health.max[p]! * (kind < 0 ? 1 : G.health));
  if (got > 0) { Health.hp[p] = Health.hp[p]! + got; g.events.emit(Ev.Heal, p, -1, 0, x, 1.1, z, got); }
  ps.chrism = Math.min(ps.chrismMax, ps.chrism + G.swallows);
  g.events.emit(Ev.Job, p, kind, WakeNews.Took, x, 0, z, G.reach);
}
function ring(g: Game) {
  const m = g.dungeon.job!.marks[0]!, j = g.level.job!;
  wake.wax = Math.max(0, wake.wax - wake.need); wake.rings++; wake.need = needOf(wake.rings);
  g.events.emit(Ev.Job, -1, wake.rings, WakeNews.Ring, m.x, 0, m.z);
  wake.offered = drawKinds(g, W.choose.many, wake.kinds); S.wanted = -1;
  refreshStats(g);
  if (wake.offered > 0) j.asks = 1e-4; else breathe(g, -1);
}

function drop(g: Game, x: number, z: number, n: number) {
  const { arenaLamps: lamps } = g.level, R = W.lamp.reach;
  for (let i = 0; i < lamps.length; i++) if (lamps[i]!.lit && (lamps[i]!.x - x) ** 2 + (lamps[i]!.z - z) ** 2 < R * R) { n *= W.drip.lit; break; }
  let at = 0;
  for (let i = 0; i < DRIPS; i++) { if (drips.n[i] === 0) { at = i; break; } if (drips.from[i]! < drips.from[at]!) at = i; }
  // No room: the oldest goes along with this one.
  drips.n[at] = drips.n[at]! + n; drips.from[at] = g.time; drips.goes[at] = 0;
  const a = g.rng.range(0, 6.28), d = g.rng.range(0.1, 0.6);
  drips.x[at] = x + Math.sin(a) * d; drips.z[at] = z + Math.cos(a) * d;
  g.events.emit(Ev.Job, -1, at, WakeNews.Drip, drips.x[at], 0, drips.z[at], n);
}
function gather(g: Game, x: number, z: number, dt: number) {
  const D = W.drip;
  for (let i = 0; i < DRIPS; i++) {
    if (drips.n[i] === 0) continue;
    const dx = x - drips.x[i]!, dz = z - drips.z[i]!, d = Math.sqrt(dx * dx + dz * dz), age = g.time - drips.from[i]!;
    if (drips.goes[i] === 0) { if (age > D.lies) { drips.n[i] = 0; continue; } if (age < 0.35 || d > D.near) continue; }
    drips.goes[i] = drips.goes[i]! + dt;
    if (d > D.took) { const go = Math.min(d, D.speed * Math.min(1, 0.3 + drips.goes[i]! * 2) * dt); drips.x[i] = drips.x[i]! + dx / d * go; drips.z[i] = drips.z[i]! + dz / d * go; continue; }
    wake.wax += drips.n[i]!; wake.light = Math.min(W.burns.holds, wake.light + drips.n[i]! * W.burns.each); drips.n[i] = 0;
    g.events.emit(Ev.Job, g.player, i, WakeNews.Got, x, 0.9, z, Math.min(1, wake.wax / wake.need));
  }
}

const heavier = (t: number, by: readonly [number, number, number]) => by[0] + by[1] * t + by[2] * t * t;
const waxIn = (model: number) => { for (let i = 0; i < guests.length; i++) if (guests[i]!.model === model) return guests[i]!.wax; return 1; };
/** One more out of the dark: up one of the four roads, or out of the grass by the hedge. */
function step(g: Game, i: number, t: number) {
  const { marks, x, z, r } = g.dungeon.job!, who = guests[i]!.model, road = isBig(who) || g.rng.chance(0.6), a = g.rng.range(0, 6.283), m = marks[g.rng.int(1, 5)]!;
  const model = who === ModelId.TallowedA && g.rng.chance(0.5) ? ModelId.TallowedB : who;
  return bring(g, model, road ? m.x + g.rng.range(-1.2, 1.2) : x + Math.sin(a) * (r - 1.4), road ? m.z + g.rng.range(-1.2, 1.2) : z + Math.cos(a) * (r - 1.4), -1, 0.05, heavier(t, W.hp), heavier(t, W.power));
}
function pickGuest(g: Game, t: number, far: boolean, big: boolean): number {
  let sum = 0;
  // Whoever has come last comes most: the abbey's go on ahead when the river's arrive.
  for (let i = 0; i < guests.length; i++) { const q = guests[i]!; if (t >= q.at && !(far && q.heft === 1.5) && !(big && q.heft > 2)) sum += q.share * (t - q.at < 2 ? 1.6 : 1); }
  let at = g.rng.range(0, sum);
  for (let i = 0; i < guests.length; i++) { const q = guests[i]!; if (t >= q.at && !(far && q.heft === 1.5) && !(big && q.heft > 2) && (at -= q.share * (t - q.at < 2 ? 1.6 : 1)) <= 0) return i; }
  return 0;
}
/** Somebody they all remember: one of those on foot who are here by now, with two traits that go together and a name. */
function remembered(g: Game, t: number) {
  let i = -1;
  for (let k = 0; k < 24 && i < 0; k++) { const at = g.rng.int(0, guests.length), q = guests[at]!; if (t >= q.at && NAMES[q.model]!.length > 0) i = at; }
  const e = step(g, Math.max(0, i), t); if (e < 0) return;
  const model = Brain.kind[e]!, of = NAMES[model === ModelId.TallowedB ? ModelId.TallowedA : model]!, one = trait(g, model, 0), two = trait(g, model, one);
  crown(g, e, one, t > W.led.two ? two : 0, of.length ? of[g.rng.int(0, of.length)]! : -1, -1);
}
function trait(g: Game, model: number, not: number) { for (let k = 0; k < 40; k++) { const t = g.rng.int(1, TRAIT_IDS.length); if (t !== not && suits(model, t)) return t; } return 0; }

function come(g: Game, dt: number) {
  const t = (g.level.job!.seconds + S.dark) / 60, C = W.crowd;
  // A new kind has walked over.
  while (S.known < guests.length && t >= guests[S.known]!.at) {
    const who = guests[S.known++]!.model;
    if (S.known > 1) g.events.emit(Ev.Job, -1, who, WakeNews.Comes);
    if (who === ModelId.TallowedA) say(g, 1); else if (who === ModelId.Drowned) say(g, 2); else if (who === ModelId.Slate) say(g, 3); else if (who === ModelId.Monitor) say(g, 4);
  }
  const led = Math.floor(t / W.led.every);
  if (led > S.led) { S.led = led; const past = led - W.led.handful / W.led.every, many = past < 0 ? 1 : W.led.many + past; say(g, many > 1 ? 6 : 5); S.owed += many; }
  if ((S.next -= dt) > 0) return;
  S.next = Math.max(W.gap.least, W.gap.from - W.gap.less * t);
  let heft = 0, bodies = 0, far = 0, big = 0;
  for (let i = 0; i < all.count; i++) {
    const e = all.ids[i]!; if (Fighter.side[e] !== Side.Dead || g.world.has(e, Corpse)) continue;
    const m = Brain.kind[e]!, b = isBig(m); bodies++; heft += b ? 4 : 1; if (b) big++; if (m === ModelId.Crowman || m === ModelId.Chandler || m === ModelId.Eelwife) far++;
  }
  if (bodies >= C.bodies) return;
  if (S.owed > 0) { S.owed--; remembered(g, t); return; }
  if (heft < Math.min(C.most, C.from + C.more * t)) step(g, pickGuest(g, t, far >= C.far, big >= 1 + Math.floor(t / C.bigEvery)), t);
}

function lanterns(g: Game, x: number, z: number, dt: number) {
  const L = W.lamp, lamps = g.level.arenaLamps;
  for (let i = 0; i < lamps.length; i++) {
    const l = lamps[i]!;
    if (l.lit) { if (g.time >= wake.till[i]!) { l.lit = false; l.progress = 0; g.events.emit(Ev.Job, -1, i, WakeNews.Out, l.x, 1.2, l.z); g.events.emit(Ev.BrazierOut, -1, -1, 3 + i, l.x, 0, l.z); } continue; }
    if ((l.x - x) ** 2 + (l.z - z) ** 2 > L.near * L.near || g.ps.dead) { l.progress = Math.max(0, l.progress - dt); continue; }
    if ((l.progress += dt / L.light) >= 1) { l.lit = true; wake.till[i] = g.time + L.burns; g.events.emit(Ev.Job, g.player, i, WakeNews.Lit, l.x, 1.2, l.z); g.events.emit(Ev.BrazierLit, g.player, -1, 3 + i, l.x, 0, l.z); }
  }
}

export const wakeJob: Job = {
  id: JobId.Wake, area: AreaId.Field, endless: true,
  init(g) {
    Object.assign(S, { dark: 0, told: 0, next: 0, led: 0, known: 0, owed: 0, wanted: -1 });
    drips.n.fill(0); wake.rings = wake.wax = wake.finished = wake.offered = 0; wake.need = needOf(0); wake.till.fill(0); wake.kinds.fill(-1); wake.light = W.burns.holds;
    for (const l of g.level.arenaLamps) { l.lit = false; l.progress = 0; }
    if (NAMES.length === 0) for (let m = 0; m < 40; m++) NAMES.push(KIND[m] ? FINISHED.flatMap((f, i) => ((f.kind as string) === KIND[m] ? [i] : [])) : []);
    all = g.world.query(Brain); news = g.events.reader();
  },
  enter(g) { while (news!.next()); S.next = 0.5; say(g, 8); }, // alloc-ok: once, as the job begins
  step(g, dt) {
    const x = Transform.x[g.player]!, z = Transform.z[g.player]!, ev = g.events, j = g.level.job!;
    while (news!.next()) {
      const i = news!.i, a = ev.a[i]!;
      if (ev.type[i] !== Ev.Death || a === g.player || Fighter.side[a] !== Side.Dead) continue;
      j.finished = ++wake.finished; drop(g, ev.x[i]!, ev.z[i]!, waxIn(ev.c[i]!));
    }
    // Burned down: the time stands still until somebody brings it wax.
    wake.light = Math.max(0, wake.light - dt);
    if (wake.light === 0) { j.seconds -= dt; S.dark += dt; if (g.time > S.told) { S.told = g.time + 25; say(g, 9); } }
    come(g, dt); lanterns(g, x, z, dt); gather(g, x, z, dt);
    if (wake.wax >= wake.need && j.asks === 0) ring(g);
  },
  goal(g) { const j = g.level.job!; j.goal = 0; j.n = wake.rings + 1; j.of = Math.floor(j.seconds); j.bar = Math.min(1, wake.wax / wake.need); j.danger = -1; },
  done: () => 0,
  score: (g) => Math.floor(g.level.job!.seconds),
};
void stands;
