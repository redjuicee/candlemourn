/**
 * What all the happenings share (docs/NIGHTS.md, 9): the things that stand there tonight, how one is written down as done, who sits there, and whether she stands by.
 * The small ones are in systems/happenings.ts, the four bigger ones in systems/scenes.ts.
 */
import { Ev } from '../../core/events.ts';
import { stampOf, strengthOf } from '../almanack.ts';
import { play } from '../anim.ts';
import { Anim, Brain, Fighter, Model, Motion, Transform } from '../components.ts';
import { spawnFighter } from '../damage.ts';
import { ACROSS, HAPPEN as N, HAPPEN_COUNTS, HAPPENED, Is, Now, OWN_DONE, OWN_SLOT, RARE_DONE, RARE_SLOT } from '../data/happenings.ts';
import { growth } from '../data/home.ts';
import { Mind } from '../enemies/mind.ts';
import type { Game } from '../game.ts';
import type { Asked } from '../happenspots.ts';
import { Clip, ModelId } from '../ids.ts';
import { count } from '../register.ts';
import { P } from '../player/state.ts';
import { fighters } from '../spatial.ts';
import { awake } from './wakeful.ts';

export const MOST = 24;
/** Everything that belongs to tonight's, for whoever shows it. of: Happen, part: which of its things, is: Is, held: 0..1 while she stands by it, or how much of its time is gone. seen: she has been near. ref: its body, if it has one. */
export const things = {
  count: 0, of: new Uint8Array(MOST), slot: new Uint8Array(MOST), part: new Uint8Array(MOST), is: new Uint8Array(MOST), seen: new Uint8Array(MOST),
  x: new Float32Array(MOST), /** Height of the floor there. */ y: new Float32Array(MOST), z: new Float32Array(MOST), rot: new Float32Array(MOST), held: new Float32Array(MOST), ref: new Int32Array(MOST),
  /** What the three stones ask. */ asked: null as Asked | null,
};
const T = things;
/** On nobody's side. */
const NOBODY = 2;
/** Whose night it is. */
export const coat = { who: 0 };

export const say = (g: Game, i: number, what: number, v = 0) => { g.events.emit(Ev.Happen, T.ref[i] ? g.world.deref(T.ref[i]!) : -1, what, T.of[i]!, T.x[i]!, 0, T.z[i]!, v); };
export const find = (of: number, part: number) => { for (let i = 0; i < T.count; i++) if (T.of[i] === of && T.part[i] === part) return i; return -1; };

/** Written down at once: this one is over for tonight, whichever way. */
export function close(g: Game, i: number, done: boolean, v = 0) {
  const { counts } = g.home.register, key = HAPPENED[coat.who]!, was = counts[key] ?? 0, tonight = stampOf(g) * 4;
  if (T.slot[i] === OWN_SLOT) counts[OWN_DONE[coat.who]!] = stampOf(g);
  else if (T.slot[i]! >= RARE_SLOT) counts[RARE_DONE[coat.who]!] = rareSoFar(g) | (1 << (T.slot[i]! - RARE_SLOT));
  else counts[key] = (was >= tonight && was < tonight + 4 ? was : tonight) | (1 << T.slot[i]!);
  for (let k = 0; k < T.count; k++) if (T.of[k] === T.of[i]) { T.is[k] = Is.Done; T.held[k] = 0; }
  if (done) count(g, HAPPEN_COUNTS[T.of[i]!]!);
  g.home.saveVersion++;
  say(g, i, done ? Now.Done : Now.Over, v);
}
/** What is done of the bigger ones tonight, as it is written down: night * 4 and a bit for each. */
const rareSoFar = (g: Game) => { const was = g.home.register.counts[RARE_DONE[coat.who]!] ?? 0, now = stampOf(g) * 4; return was >= now && was < now + 4 ? was : now; };
export const isDone = (g: Game, slot: number) => { if (slot >= RARE_SLOT) return (rareSoFar(g) & (1 << (slot - RARE_SLOT))) !== 0; if (slot === OWN_SLOT) return g.home.register.counts[OWN_DONE[coat.who]!] === stampOf(g); const was = g.home.register.counts[HAPPENED[coat.who]!] ?? 0, tonight = stampOf(g) * 4; return was >= tonight && was < tonight + 4 && (was & (1 << slot)) !== 0; };
export const more = (g: Game, n: number, each: number) => n + each * growth(strengthOf(g));

export const floor = (g: Game, x: number, z: number) => g.dungeon.ground?.[Math.floor(z) * g.dungeon.w + Math.floor(x)] ?? 0;
/** Something that only stands there: a stone, a bell in its frame. */
export function stands(g: Game, model: number, x: number, z: number, rot: number): number {
  const { world } = g, e = world.spawn();
  if (e < 0) return 0;
  world.add(e, Transform); world.add(e, Model); world.add(e, Anim);
  Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z; Transform.y[e] = Transform.py[e] = floor(g, x, z); Transform.rot[e] = Transform.prot[e] = rot;
  Model.id[e] = model; Model.scale[e] = 1; Model.seed[e] = 0.5;
  play(e, Clip.idle, 1, 0, true, true);
  Anim.rate[e] = 1;
  return world.ref(e);
}
/** Somebody who is not in the fight. */
export function somebody(g: Game, model: number, x: number, z: number, rot: number, clip: number): number {
  const e = spawnFighter(g, model, NOBODY, x, z, rot, 1e6, 0.4, 1e6);
  if (e < 0) return 0;
  Motion.ghost[e] = 2; Fighter.poise[e] = Fighter.poiseLeft[e] = 1e9; Mind.from[e] = -1; Mind.again[e] = 0;
  play(e, clip, 1, 0, false, true); if (clip === Clip.sit) Anim.time[e] = 9;
  return g.world.ref(e);
}

/** Whether she stands by thing `i` for as long as it wants. Nobody chooses anything in a fight, nor in passing. */
export function stood(g: Game, i: number, hold: number, dt: number, x: number, z: number, near: number = N.near): boolean {
  const p = g.player, dx = T.x[i]! - x, dz = T.z[i]! - z, v = Motion.vx[p]! * Motion.vx[p]! + Motion.vz[p]! * Motion.vz[p]!;
  if (dx * dx + dz * dz > near * near || v > 0.6 || !quiet(g, x, z, N.peace)) { T.held[i] = Math.max(0, T.held[i]! - dt * 2); return false; }
  T.held[i] = T.held[i]! + dt / hold;
  if (T.held[i]! < 1) return false;
  T.held[i] = 0;
  return true;
}
export function quiet(g: Game, x: number, z: number, r: number): boolean {
  const n = fighters.near(x, z, r);
  for (let i = 0; i < n; i++) { const e = fighters.found[i]!; if (Brain.kind[e] !== ModelId.FerryDog && awake(g, e)) return false; }
  return true;
}
export const beside = (i: number, x: number, z: number, r: number) => (T.x[i]! - x) ** 2 + (T.z[i]! - z) ** 2 < r * r;

/** It stands there, and she goes round it: thing `i` has a body `r` wide, her own reckoned in. Nobody runs against it for ever. */
export function firm(g: Game, i: number, r: number, dt: number) {
  const p = g.player, dx = Transform.x[p]! - T.x[i]!, dz = Transform.z[p]! - T.z[i]!, d = Math.sqrt(dx * dx + dz * dz);
  if (d >= r + 0.12) return;
  const ux = d > 0.01 ? dx / d : ACROSS, uz = d > 0.01 ? dz / d : ACROSS;
  // Sent to the thing itself, she is there when she is beside it.
  if (P.going && (P.goalX - T.x[i]!) ** 2 + (P.goalZ - T.z[i]!) ** 2 < r * r) { P.goalX = Transform.x[p]!; P.goalZ = Transform.z[p]!; Motion.vx[p] = Motion.vz[p] = 0; }
  if (d >= r) return;
  // Round it on the side where she is going, at about the pace she came.
  const side = !P.going ? 0 : uz * (P.goalX - T.x[i]!) - ux * (P.goalZ - T.z[i]!) < 0 ? -0.9 : 0.9;
  const out = Math.min(r - d, 9 * dt), x = Transform.x[p]! + (ux + uz * side) * out, z = Transform.z[p]! + (uz - ux * side) * out;
  if (g.nav.free(x, z, 0.35)) { Transform.x[p] = x; Transform.z[p] = z; }
}

/** Gets to its feet, with its light on, and looks that way. */
export function up(g: Game, i: number, x: number, z: number) {
  const e = i >= 0 ? g.world.deref(T.ref[i]!) : -1;
  if (e < 0) return;
  Model.flame[e] = 1; Transform.rot[e] = Math.atan2(x - Transform.x[e]!, z - Transform.z[e]!); play(e, Clip.idle, 1, 0.4, true, true);
}
