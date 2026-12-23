/**
 * Ten more things for those who have been there often: two for each of the five who keep a light (data/more.ts, docs/NIGHTS.md). Their own files say when they breathe; this says whether it is
 * time (`moreDue`), begins one (`moreStart`) and plays it (`moreStep`) while its keeper stands. Everything is a `strike`, so everything is on the floor before it lands.
 */
import { Ev } from '../../core/events.ts';
import { clamp, TAU, turn } from '../../core/math.ts';
import { play } from '../anim.ts';
import { Anim, Motion, Transform } from '../components.ts';
import { CONDITION_WEIGHT, ON_SCALE } from '../data/nights.ts';
import { APART, HEAVY_NIGHT, MORE, MORE_IDS, MORE_OF, THIRD } from '../data/more.ts';
import { onScale } from '../foes.ts';
import type { Game } from '../game.ts';
import { ARC_DEPTH, Clip, TelegraphShape } from '../ids.ts';
import { lane } from '../lane.ts';
import { met, soon } from './again.ts';
import { setPuddle, strike } from './strikes.ts';

const K = { Trail: 0, Lamps: 1, Boat: 2, Close: 3, Round: 4, Flail: 5, Nine: 6, Statues: 7, Across: 8, Tracks: 9 } as const;
const SHAPE = TelegraphShape;

/** Whether tonight is one of the heavy ones: by the scale, or by what the notice says. */
export function heavyNight(g: Game): boolean {
  const n = g.run.notice;
  return onScale(g, ON_SCALE.errand) || (n !== null && (CONDITION_WEIGHT[n.condition] ?? 0) + (n.with === undefined ? 0 : CONDITION_WEIGHT[n.with] ?? 0) >= HEAVY_NIGHT);
}

/** Only one of the five is there at a time, so this is one object. `safeTill`: until when a spot is shown that is left out, and where it is (fx/more.ts). */
const X = {
  kind: -1, n: 0, next: 0, until: 0, last: -99, cx: 0, cz: 0, ux: 0, uz: 1, ax: 0, az: 0, way: 1, still: false, went: 0, stood: 0, face: 0, turns: false, lamp: 0,
  /** When it began, and until when the ring lies in which she is to stand still (at `ax`, `az`). */ from: 0, hold: 0,
  safeX: 0, safeZ: 0, safe: 0, safeFrom: 0, safeTill: 0,
  /** For pictures and tests: this one next, whatever the time, or -1. */ ask: -1,
};
/** By MORE_IDS: when each may be done next, and when it was done last. */
const due = new Float64Array(MORE_IDS.length).fill(Infinity), was = new Float64Array(MORE_IDS.length).fill(-99);
/** Where she has been: the last few spots, `space` metres apart. */
const TRACKS = MORE.tracks.most, trackX = new Float64Array(TRACKS), trackZ = new Float64Array(TRACKS);
let tracks = 0;

/** They have gone back to where they were, or are there for the first time. */
export function moreForget() { due.fill(Infinity); was.fill(-99); X.kind = -1; X.last = -99; X.safeTill = 0; tracks = 0; }
/** Whatever was going on is off: she is down, or it is over, or he has been stopped. */
export function moreStop(g: Game) { if (X.kind >= 0 && g.time < X.until) X.last = g.time; X.until = 0; X.kind = -1; X.safeTill = 0; X.hold = 0; }
/** A part of the fight begins, at `from`. `who`: AreaId of whoever keeps this light. */
export function morePart(g: Game, who: number, part: number, from: number) {
  X.kind = -1; X.safeTill = 0;
  for (let i = 0; i < 2; i++) {
    const k = MORE_OF[who]![i]!, m = MORE[MORE_IDS[k]!], open = m.on && (m.parts as readonly number[]).includes(part) && (i === 0 ? met(g) >= THIRD : heavyNight(g));
    due[k] = open ? Math.max(from + m.first, was[k]! + soon(g, m.again)) : Infinity;
  }
}
/** The one that is to be done now, or -1. `other`: when this keeper last did what is meant for the second meeting. */
export function moreDue(g: Game, who: number, other: number): number {
  const now = g.time, of = MORE_OF[who]!;
  if (X.ask >= 0) { const k = X.ask; X.ask = -1; return k; }
  if (now < X.last + APART || now < other + APART) return -1;
  const a = now >= due[of[0]]!, b = now >= due[of[1]]! && (of[1] !== K.Flail || near(g, MORE.flail.near));
  // Of two that might be, the one she has not seen for longer.
  return a && b ? (was[of[0]]! < was[of[1]]! ? of[0] : of[1]) : a ? of[0] : b ? of[1] : -1;
}

/** Whether whoever keeps the light stands within `d` metres of her. */
function near(g: Game, d: number) { const e = g.world.deref(g.level.boss), p = g.player; return e >= 0 && (Transform.x[e]! - Transform.x[p]!) ** 2 + (Transform.z[e]! - Transform.z[p]!) ** 2 < d * d; }

const rot = (e: number, x: number, z: number) => Math.atan2(x - Transform.x[e]!, z - Transform.z[e]!);
/** `cx`, `cz`: the middle of the floor. `ux`, `uz`: which way the river runs, where there is one. */
export function moreStart(g: Game, e: number, kind: number, cx: number, cz: number, ux = 0, uz = 1) {
  const m = MORE[MORE_IDS[kind]!], now = g.time, p = g.player, px = Transform.x[p]!, pz = Transform.z[p]!;
  X.kind = kind; X.n = 0; X.next = now; X.until = Infinity; X.cx = cx; X.cz = cz; X.ux = ux; X.uz = uz; X.way = g.rng.chance(0.5) ? 1 : -1; X.turns = true; X.safeTill = 0; X.from = now; X.hold = 0;
  due[kind] = now + soon(g, m.again); was[kind] = now;
  Anim.rate[e] = 1;
  g.events.emit(Ev.More, e, -1, kind, Transform.x[e], 0, Transform.z[e]);
  switch (kind) {
    case K.Trail: play(e, Clip.reach, 0.6, 0.2, true, true); break;
    case K.Lamps: play(e, Clip.snuffout, 1, 0.2, false, true); X.lamp = -1; break;
    case K.Boat: play(e, Clip.summon, 1, 0.2, false, true); break;
    case K.Close: play(e, Clip.circle, 1, 0.3, true, true); X.turns = false; break;
    case K.Round: {
      play(e, Clip.circle, 1.3, 0.2, true, true); X.turns = false;
      // It begins on the far side of the field from you.
      X.face = Math.atan2(cx - px, cz - pz);
      break;
    }
    case K.Flail: {
      const d = Math.sqrt((px - Transform.x[e]!) ** 2 + (pz - Transform.z[e]!) ** 2), a = rot(e, px, pz) + X.way * Math.acos(clamp(MORE.flail.beside / Math.max(0.1, d), -1, 1));
      X.ax = Transform.x[e]!; X.az = Transform.z[e]!; X.face = a; X.turns = false;
      break;
    }
    case K.Nine: {
      // Nine of them about where you stand, all on the deck.
      const s = MORE.nine.size, room = 12.6 - s * 1.5;
      X.ax = cx + clamp(px - cx, -room, room); X.az = cz + clamp(pz - cz, -room, room);
      play(e, Clip.reach, 1, 0.2, true, true);
      break;
    }
    case K.Statues: X.went = X.stood = 0; break;
    case K.Across: play(e, Clip.speak, 1, 0.2, true, true); break;
    default: play(e, Clip.kneel, 1, 0.25, true, true); X.turns = false;
  }
}
/** Seconds they stand open after the one that has just been done. */
export const moreRest = () => MORE[MORE_IDS[Math.max(0, X.kind)]!].rest;

/** Plays on; true when it is over. Nobody goes anywhere meanwhile. */
export function moreStep(g: Game, e: number, dt: number): boolean {
  const now = g.time, k = Math.max(0, 1 - dt * 7);
  Motion.vx[e] = Motion.vx[e]! * k; Motion.vz[e] = Motion.vz[e]! * k;
  const face = X.turns ? rot(e, Transform.x[g.player]!, Transform.z[g.player]!) : X.kind === K.Flail ? X.face + (X.n % 2 ? 0 : Math.PI) : -99;
  if (face > -90) Transform.rot[e] = turn(Transform.rot[e]!, face, 3 * dt);
  while (now >= X.next) {
    switch (X.kind) {
      case K.Trail: trail(g, e); break;
      case K.Lamps: lamps(g, e); break;
      case K.Boat: boat(g, e); break;
      case K.Close: close(g, e); break;
      case K.Round: round(g, e); break;
      case K.Flail: flail(g, e); break;
      case K.Nine: nine(g, e); break;
      case K.Statues: statues(g, e); break;
      case K.Across: across(g, e); break;
      default: follow(g, e);
    }
    X.n++;
  }
  if (now < X.until) return false;
  X.last = now; Anim.rate[e] = 1;
  return true;
}
/** That was all of it: over when the last of it has landed, `after` seconds from now. */
function done(g: Game, after: number) { X.next = Infinity; X.until = g.time + after; }

function trail(g: Game, e: number) {
  const m = MORE.trail, p = g.player;
  setPuddle(strike(g, e, m.skill, SHAPE.Circle, Transform.x[p]!, Transform.z[p]!, 0, 1, m.radius, 0, m.warn, m.damage, m.push, true), m.stays, m.dps, m.pool);
  if (X.n === m.count - 1) done(g, m.warn); else X.next += m.every;
}

/** Everything but a square: a strip on either side of it, and what is left before and behind it. */
function allBut(g: Game, e: number, skill: number, x: number, z: number, half: number, H: number, wait: number, amount: number, push: number) {
  const left = x - half - (X.cx - H), right = X.cx + H - (x + half), fore = z - half - (X.cz - H), aft = X.cz + H - (z + half);
  if (left > 0.1) strike(g, e, skill, SHAPE.Line, X.cx - H, X.cz, 1, 0, left, H, wait, amount, push, true);
  if (right > 0.1) strike(g, e, skill, SHAPE.Line, x + half, X.cz, 1, 0, right, H, wait, amount, push, true);
  if (fore > 0.1) strike(g, e, skill, SHAPE.Line, x, X.cz - H, 0, 1, fore, half, wait, amount, push, true);
  if (aft > 0.1) strike(g, e, skill, SHAPE.Line, x, z + half, 0, 1, aft, half, wait, amount, push, true);
  X.safeX = x; X.safeZ = z; X.safe = half; X.safeFrom = g.time; X.safeTill = g.time + wait;
}
/** The four lamps are listed row by row; this goes round them. */
const ROUNDABOUT: readonly number[] = [0, 1, 3, 2];
function lamps(g: Game, e: number) {
  const m = MORE.lamps, l = g.level.arenaLamps, p = g.player, px = Transform.x[p]!, pz = Transform.z[p]!;
  let best = -1, bs = Infinity;
  for (let i = 0; i < l.length; i++) {
    // The first is the nearest to you that he does not stand at himself; the next is beside it.
    if (X.lamp >= 0 && l.length === 4) { const d = Math.abs(ROUNDABOUT.indexOf(i) - ROUNDABOUT.indexOf(X.lamp)); if (d !== 1 && d !== 3) continue; }
    spotBy(g, i);
    const s = Math.sqrt((X.ax - px) ** 2 + (X.az - pz) ** 2) + ((X.ax - Transform.x[e]!) ** 2 + (X.az - Transform.z[e]!) ** 2 < m.clear ** 2 ? 30 : 0) + (g.nav.free(X.ax, X.az, 0.6) ? 0 : 60);
    if (s < bs) { bs = s; best = i; }
  }
  if (best < 0) { done(g, 0); return; }
  spotBy(g, best); X.lamp = best;
  const wait = Math.max(X.n ? m.next : m.warn, Math.sqrt((X.ax - px) ** 2 + (X.az - pz) ** 2) / m.pace + 0.6);
  allBut(g, e, m.skill, X.ax, X.az, m.half, m.hall, wait, m.damage, m.push);
  if (X.n > 0) play(e, Clip.attack2, 0.7, 0.2, false, true);
  if (X.n === m.calls - 1) done(g, wait); else X.next = g.time + wait;
}
/** Beside lamp `i`, on the side of the middle. */
function spotBy(g: Game, i: number) {
  const l = g.level.arenaLamps[i]!, ox = X.cx - l.x, oz = X.cz - l.z, d = Math.max(0.1, Math.sqrt(ox * ox + oz * oz));
  X.ax = l.x + (ox / d) * MORE.lamps.in; X.az = l.z + (oz / d) * MORE.lamps.in;
}

/** Spots are w along the river and s across it, from the middle. */
function boat(g: Game, e: number) {
  const m = MORE.boat, p = g.player, { ux, uz } = X, deep = (m.floor * 2) / m.rows, first = X.n === 0;
  if (first) X.ax = clamp((Transform.x[p]! - X.cx) * uz - (Transform.z[p]! - X.cz) * ux, -m.edge, m.edge);
  const s = X.ax;
  for (let i = 0; i < m.rows; i++) {
    const w = -m.floor + i * deep;
    if (first) { strike(g, e, m.skill, SHAPE.Line, X.cx + uz * s + ux * w, X.cz - ux * s + uz * w, ux, uz, deep, m.half, m.warn + i * m.each, m.damage, m.push, true); continue; }
    const wait = m.warn - m.show + m.behind + i * m.each, at = w + deep / 2;
    for (let side = -1; side <= 1; side += 2) {
      const from = s + side * m.half, long = m.floor - side * from;
      strike(g, e, m.skill, SHAPE.Line, X.cx + uz * from + ux * at, X.cz - ux * from + uz * at, uz * side, -ux * side, long, deep / 2, wait, m.damage, m.push, true);
    }
  }
  if (first) X.next += m.show; else done(g, m.warn - m.show + m.behind + (m.rows - 1) * m.each);
}

function close(g: Game, e: number) {
  const m = MORE.close, p = g.player, x = Transform.x[e]!, z = Transform.z[e]!, off = X.n % 2 === 1;
  if (off) {
    strike(g, e, m.skill, SHAPE.Circle, x, z, 0, 1, m.off, 0, m.offWarn, m.damage, m.push, true);
    play(e, Clip.frenzy, 0.5, 0.2, false, true);
    if (X.n === m.calls * 2 - 1) done(g, m.offWarn); else X.next += m.offWarn;
    return;
  }
  const far = Math.sqrt((Transform.x[p]! - x) ** 2 + (Transform.z[p]! - z) ** 2), wait = Math.max(X.n ? m.next : m.warn, (far - m.near) / m.pace + 1.1);
  // Strips and a lit square, as under Osmer's lamps: one ring over half the floor could not be read from its far side.
  allBut(g, e, m.skill, x, z, m.near, MORE.boat.floor, wait, m.damage, 0);
  play(e, Clip.circle, 1, 0.3, true, true);
  X.next = g.time + wait;
}

function round(g: Game, e: number) {
  const m = MORE.round;
  let i = X.n, ring = 0;
  while (ring < m.strokes.length && i >= m.strokes[ring]!) { i -= m.strokes[ring]!; ring++; }
  const out = m.out - ring * ARC_DEPTH;
  if (ring === m.strokes.length) { strike(g, e, m.skill, SHAPE.Circle, X.cx, X.cz, 0, 1, out, 0, m.warn, m.damage, m.push, true); done(g, m.warn); return; }
  const n = m.strokes[ring]!, a = X.face + X.way * ((i + 0.5) / n) * TAU;
  strike(g, e, m.skill, SHAPE.Arc, X.cx, X.cz, Math.sin(a), Math.cos(a), out, Math.PI / n, m.warn, m.damage, m.push, true);
  X.next += m.each;
}

function flail(g: Game, e: number) {
  const m = MORE.flail, a = X.face + (X.n % 2 ? Math.PI : 0);
  strike(g, e, m.skill, SHAPE.Cone, X.ax, X.az, Math.sin(a), Math.cos(a), m.reach, Math.PI / 2, X.n ? m.every : m.warn, m.damage, m.push, true);
  play(e, X.n % 2 ? Clip.attack2 : Clip.attack, 0.7 / (X.n ? m.every : m.warn), 0.12, false, true);
  if (X.n === m.count - 1) done(g, m.every); else X.next += X.n ? m.every : m.warn;
}

function nine(g: Game, e: number) {
  const m = MORE.nine, p = g.player, s = m.size, i = X.n;
  if (i === 9) { strike(g, e, m.skill, SHAPE.Circle, Transform.x[p]!, Transform.z[p]!, 0, 1, m.tenth, 0, m.tenthWarn, m.damage, m.push, true); play(e, Clip.attack, 0.6, 0.15, false, true); done(g, m.tenthWarn); return; }
  // A hand's breadth of floor between one and the next, so that one can see where they end.
  strike(g, e, m.skill, SHAPE.Line, X.ax + ((i % 3) - 1.5) * s + 0.06, X.az + ((i / 3 | 0) - 1) * s, 1, 0, s - 0.12, s / 2 - 0.06, m.warn, m.damage, m.push, true);
  X.next += i === 8 ? m.warn * 0.6 : m.every;
}

function statues(g: Game, e: number) {
  const m = MORE.statues, p = g.player, x = Transform.x[p]!, z = Transform.z[p]!;
  // Never more than two alike in a row, and she begins with either.
  X.still = X.stood >= 2 ? false : X.went >= 2 ? true : g.rng.chance(0.5);
  if (X.still) { X.stood++; X.went = 0; } else { X.went++; X.stood = 0; }
  if (X.still) { X.ax = x; X.az = z; X.hold = g.time + m.warn; }
  if (X.still) strike(g, e, m.skill, SHAPE.Ring, x, z, 0, 1, m.ring, m.still, m.warn, m.damage, 0, true); else strike(g, e, m.skill, SHAPE.Circle, x, z, 0, 1, m.go, 0, m.warn, m.damage, m.push, true);
  play(e, X.still ? Clip.stuck : Clip.attack2, 0.8, 0.12, X.still, true);
  if (X.n === m.count - 1) done(g, m.warn); else X.next += m.warn + m.wait;
}

function across(g: Game, e: number) {
  const m = MORE.across, star = X.n % 2 === 0, q = lane.gates;
  for (let i = 0; i < (star ? 6 : 3); i++) {
    const j = (i + (star ? 2 : 3)) % 6, x = q[i * 2]!, z = q[i * 2 + 1]!, ox = q[j * 2]! - x, oz = q[j * 2 + 1]! - z, d = Math.max(1, Math.sqrt(ox * ox + oz * oz));
    strike(g, e, m.skill, SHAPE.Line, x, z, ox / d, oz / d, d, m.half, m.warn, m.damage, m.push, true);
  }
  lane.called = 63; lane.safe = -1; lane.from = g.time; lane.till = g.time + m.warn;
  if (X.n === m.calls - 1) done(g, m.warn); else X.next += m.next;
}

/** Every step, for whoever goes by her tracks. */
export function moreWatch(g: Game) {
  const p = g.player, x = Transform.x[p]!, z = Transform.z[p]!, n = tracks;
  if (n > 0) { const i = (n - 1) % TRACKS; if ((x - trackX[i]!) ** 2 + (z - trackZ[i]!) ** 2 < MORE.tracks.space ** 2) return; }
  trackX[n % TRACKS] = x; trackZ[n % TRACKS] = z; tracks = n + 1;
}
function follow(g: Game, e: number) {
  const m = MORE.tracks, p = g.player, px = Transform.x[p]!, pz = Transform.z[p]!;
  if (X.n % 2 === 1) {
    const h = m.lastHalf;
    strike(g, e, m.skill, SHAPE.Line, px - h, pz, 1, 0, h * 2, h, m.lastWarn, m.damage, m.push, true);
    if (X.n === m.runs * 2 - 1) done(g, m.lastWarn + 0.3); else X.next += m.next - m.last;
    return;
  }
  const n = Math.min(tracks, TRACKS);
  for (let i = 0; i < n; i++) {
    const a = (tracks - n + i) % TRACKS, b = (a + 1) % TRACKS, x = trackX[a]!, z = trackZ[a]!, ox = (i < n - 1 ? trackX[b]! : px) - x, oz = (i < n - 1 ? trackZ[b]! : pz) - z, d = Math.sqrt(ox * ox + oz * oz), ux = d > 0.05 ? ox / d : 0, uz = d > 0.05 ? oz / d : 1;
    strike(g, e, m.skill, SHAPE.Line, x - ux * m.half, z - uz * m.half, ux, uz, m.half * 2, m.half, m.warn + i * m.each, m.damage, m.push, true);
  }
  X.next += m.last;
}

/** For the effects, the overlay and the tests. */
export const moreMind: Readonly<typeof X> = X;
export { K as MoreKind };
