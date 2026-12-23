/**
 * A Dog That Likes You (docs/NIGHTS.md, 1): one of the hounds, up to two, on her side. A Fighter without a Brain, like the Bidder's guests;
 * what it thinks is here. It keeps at her heel, goes for whoever is awake near her, and when it has had enough it lies down for a while and
 * gets up again: it never dies, and nobody counts it. Stepped by systems/kindness.ts.
 * Its head is dark (Model.flame 0): warm heads are always the dead.
 */
import { angleDelta, clamp, turn } from '../../core/math.ts';
import { Ev } from '../../core/events.ts';
import { play, playFor } from '../anim.ts';
import { Anim, Fighter, Health, Model, Motion, Status, Transform } from '../components.ts';
import { spawnFighter } from '../damage.ts';
import { KINDNESS, Kind } from '../data/nights.ts';
import type { Game } from '../game.ts';
import { Clip, ModelId, Side } from '../ids.ts';
import { fighters } from '../spatial.ts';
import { HitFlag } from '../../core/events.ts';
import { strike } from './combat.ts';
import { awake } from './wakeful.ts';

export const DOGS = 2;
export const DOG = {
  run: 7.6, walk: 2.6, radius: 0.38, mass: 1.5, armor: 0.1,
  /** Looks this far round itself, and never goes farther from her than this. */
  look: 7, leash: 9,
  /** One bite: seconds until it lands and until it is over, the rest after it, and the gap between two skins at which it begins and still lands. */
  contact: 0.3, total: 0.6, rest: 0.45, room: 0.75, lands: 1.1, push: 1.5,
  /** Left behind by this much, or in nobody's sight for `stuck` seconds, it comes out of the dark beside her. */
  lost: 12, stuck: 1.2, come: 0.35,
  /** Its health grows with her level. */
  perLevel: 0.2,
} as const;
/** What each is doing. Read by whoever shows it. */
export const DogDo = { Heel: 0, Bite: 1, Down: 2 } as const;
/** The last place is for one that is only being walked somewhere (systems/happenings.ts): it keeps at her heel and bites nobody. */
export const WALKED = DOGS, PLACES = DOGS + 1;
export const dogs = { ref: new Int32Array(PLACES), doing: new Uint8Array(PLACES), upAt: new Float64Array(PLACES) };
/** Two dogs run round and round (systems/farthing.ts): until when, about where, and from which side it began. */
export const romp = { until: 0, x: 0, z: 0, at: 0, r: 2.3, speed: 2.1 };
const ROMP = 4.9 * romp.speed + Math.PI;
/** Lying down it is on nobody's side. */
const NOBODY = 2;
const t = new Float32Array(PLACES), restUntil = new Float64Array(PLACES), foe = new Int32Array(PLACES), bitten = new Uint8Array(PLACES), stuckFor = new Float32Array(PLACES), straight = new Uint8Array(PLACES);
const spot = new Float32Array(2), out = new Float32Array(2);

/** The dog's body, or -1. */
export const dogAt = (g: Game, i = 0) => g.world.deref(dogs.ref[i]!);

/** A new game: whatever was there belongs to another world. */
export function resetDogs() { dogs.ref.fill(0); dogs.doing.fill(0); dogs.upAt.fill(0); foe.fill(0); }
/** They wait outside. */
export function dogsAway(g: Game) { for (let i = 0; i < DOGS; i++) { const e = dogAt(g, i); if (e >= 0) g.world.kill(e); dogs.ref[i] = 0; } }

const say = (g: Game, e: number, what: number) => { g.events.emit(Ev.Kind, e, what, Kind.dog, Transform.x[e], 0, Transform.z[e], 1); };
const most = (g: Game) => KINDNESS.dog.hp * (1 + DOG.perLevel * (g.ps.level - 1));

function beside(g: Game, i: number) {
  const p = g.player, x = Transform.x[p]!, z = Transform.z[p]!, rot = Transform.rot[p]!;
  for (let k = 0; k < 8; k++) {
    const a = rot + (i ? -2.2 : 2.2) + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.8, sx = x + Math.sin(a) * 1.5, sz = z + Math.cos(a) * 1.5;
    if (g.nav.free(sx, sz, DOG.radius) && g.nav.lineClear(x, z, sx, sz, 0.3)) { spot[0] = sx; spot[1] = sz; return; }
  }
  spot[0] = x; spot[1] = z;
}
function come(g: Game, i: number) {
  beside(g, i);
  const p = g.player, e = spawnFighter(g, ModelId.Wickhound, Side.Mourner, spot[0]!, spot[1]!, Transform.rot[p]!, most(g), DOG.radius, DOG.mass);
  if (e < 0) return;
  Fighter.poise[e] = Fighter.poiseLeft[e] = Health.max[e]! * 0.5; Health.armor[e] = DOG.armor; Health.invuln[e] = g.time + DOG.come;
  Model.dissolve[e] = 1; Model.flame[e] = 0;
  play(e, Clip.idle, 1, 0, true, true);
  dogs.ref[i] = g.world.ref(e); dogs.doing[i] = DogDo.Heel; foe[i] = 0; restUntil[i] = g.time + 0.4; stuckFor[i] = 0; straight[i] = 1;
  say(g, e, 0);
}

/** One step of the one that is being walked: `e` comes along, and is afraid of everybody. */
export function walkDog(g: Game, e: number, dt: number) { dogs.ref[WALKED] = g.world.ref(e); one(g, WALKED, e, true, dt); }
/** From now on it is one of hers: the first free place is its own. False when there is none, or when she has not been given a dog. */
export function adopt(g: Game, e: number): boolean {
  dogs.ref[WALKED] = 0;
  for (let i = 0; i < DOGS; i++) if (dogAt(g, i) < 0) { dogs.ref[i] = g.world.ref(e); dogs.doing[i] = DogDo.Heel; foe[i] = 0; restUntil[i] = g.time + 0.4; stuckFor[i] = 0; straight[i] = 1; return true; }
  return false;
}

/** `n`: how many she has; `calm`: nobody is to be bitten now. */
export function stepDogs(g: Game, n: number, calm: boolean, dt: number) {
  for (let i = 0; i < DOGS; i++) {
    const e = dogAt(g, i);
    if (i >= n) { if (e >= 0) g.world.kill(e); dogs.ref[i] = 0; continue; }
    if (e < 0) { if (!g.ps.dead) come(g, i); continue; }
    one(g, i, e, calm, dt);
  }
}

function one(g: Game, i: number, e: number, calm: boolean, dt: number) {
  const p = g.player, x = Transform.x[e]!, z = Transform.z[e]!;
  if (dogs.doing[i] === DogDo.Down) {
    Motion.vx[e] = 0; Motion.vz[e] = 0;
    if (g.time < dogs.upAt[i]!) return;
    dogs.doing[i] = DogDo.Heel; Fighter.side[e] = Side.Mourner; Motion.ghost[e] = 0; Health.hp[e] = Health.max[e]!; Health.invuln[e] = g.time + 0.8; restUntil[i] = g.time + 0.5;
    play(e, Clip.alert, 1, 0.25, false, true);
    say(g, e, 3);
    return;
  }
  if (Health.hp[e]! <= 0) {
    // It has had enough. Out of everybody's way until it has slept on it.
    dogs.doing[i] = DogDo.Down; dogs.upAt[i] = g.time + KINDNESS.dog.back; foe[i] = 0;
    Fighter.side[e] = NOBODY; Motion.ghost[e] = 2; Motion.kx[e] = Motion.kz[e] = 0; Health.invuln[e] = Infinity; Status.burnUntil[e] = 0;
    play(e, Clip.death, 1, 0.1);
    say(g, e, 2);
    return;
  }
  Fighter.power[e] = Fighter.power[p]!;
  const full = most(g);
  if (Health.max[e] !== full && Math.abs(Health.max[e]! - full) > 0.01) { Health.hp[e] = Health.hp[e]! * (full / Health.max[e]!); Health.max[e] = full; }
  if (Model.dissolve[e]! > 0) Model.dissolve[e] = Math.max(0, Model.dissolve[e]! - dt / DOG.come);
  if (Status.stunUntil[e]! > g.time) { dogs.doing[i] = DogDo.Heel; Motion.vx[e] = 0; Motion.vz[e] = 0; return; }
  const hx = Transform.x[p]! - x, hz = Transform.z[p]! - z, away = Math.sqrt(hx * hx + hz * hz);
  if (dogs.doing[i] === DogDo.Bite) { bite(g, i, e, dt); return; }
  if (away > DOG.lost || stuckFor[i]! > DOG.stuck) {
    beside(g, i);
    Transform.x[e] = Transform.px[e] = spot[0]!; Transform.z[e] = Transform.pz[e] = spot[1]!; Motion.vx[e] = Motion.vz[e] = 0;
    Model.dissolve[e] = 1; stuckFor[i] = 0; straight[i] = 1; foe[i] = 0;
    say(g, e, 0);
    return;
  }
  if (calm || g.ps.dead) foe[i] = 0; else if ((g.tick + i * 5) % 10 === 0) choose(g, i, x, z);
  const f = foe[i] === 0 ? -1 : g.world.deref(foe[i]!);
  if (f >= 0 && awake(g, f)) {
    const dx = Transform.x[f]! - x, dz = Transform.z[f]! - z, d = Math.sqrt(dx * dx + dz * dz), gap = d - Motion.radius[f]! - DOG.radius;
    if (gap < DOG.room) {
      halt(e, dt); face(e, dx, dz, dt);
      if (g.time >= restUntil[i]! && Math.abs(angleDelta(Transform.rot[e]!, Math.atan2(dx, dz))) < 0.6) { dogs.doing[i] = DogDo.Bite; t[i] = 0; bitten[i] = 0; playFor(e, ModelId.Wickhound, Clip.attack, DOG.total, 0.06); } else gait(e);
      return;
    }
    go(g, i, e, dx, dz, DOG.run, dt);
    return;
  }
  // Half a round behind the other one.
  if (i === 0 && g.time < romp.until) {
    const a = romp.at + (g.time - romp.until) * romp.speed + ROMP, tx = romp.x + Math.sin(a) * romp.r, tz = romp.z + Math.cos(a) * romp.r;
    if (g.nav.free(tx, tz, DOG.radius)) { go(g, i, e, tx - x, tz - z, 5.4, dt); return; }
  }
  // At her heel, one to each side.
  const rot = Transform.rot[p]! + (i ? -2.3 : 2.3), dx = hx + Math.sin(rot) * 1.5, dz = hz + Math.cos(rot) * 1.5, d = Math.sqrt(dx * dx + dz * dz), v = Math.sqrt(Motion.vx[p]! ** 2 + Motion.vz[p]! ** 2);
  if (d < (v > 0.5 ? 0.3 : 1.3)) { halt(e, dt); stuckFor[i] = 0; gait(e); return; }
  go(g, i, e, dx, dz, away > 4 ? DOG.run : Math.min(DOG.run, 1 + d * 3), dt);
}

/** Whoever she is fighting, or whoever is awake and nearest to it, but never far from her. */
function choose(g: Game, i: number, x: number, z: number) {
  const n = fighters.near(x, z, DOG.look + 1), px = Transform.x[g.player]!, pz = Transform.z[g.player]!;
  let best = -1, least: number = DOG.look;
  for (let k = 0; k < n; k++) {
    const o = fighters.found[k]!;
    if (!awake(g, o)) continue;
    const ox = Transform.x[o]!, oz = Transform.z[o]!;
    if ((ox - px) ** 2 + (oz - pz) ** 2 > DOG.leash * DOG.leash) continue;
    const d = Math.sqrt((ox - x) ** 2 + (oz - z) ** 2) - Motion.radius[o]! - (g.world.ref(o) === foe[i] ? 1.5 : 0) + (i > 0 && g.world.ref(o) === foe[0] ? 1.5 : 0);
    if (d < least) { least = d; best = o; }
  }
  foe[i] = best >= 0 && g.nav.sight(x, z, Transform.x[best]!, Transform.z[best]!) ? g.world.ref(best) : 0;
}

function bite(g: Game, i: number, e: number, dt: number) {
  t[i] = t[i]! + dt; Motion.vx[e] = 0; Motion.vz[e] = 0;
  const f = g.world.deref(foe[i]!);
  if (!bitten[i] && f >= 0 && awake(g, f)) {
    const dx = Transform.x[f]! - Transform.x[e]!, dz = Transform.z[f]! - Transform.z[e]!, d = Math.sqrt(dx * dx + dz * dz) || 1;
    if (t[i]! < DOG.contact) face(e, dx, dz, dt);
    else {
      bitten[i] = 1;
      if (d - Motion.radius[f]! - DOG.radius < DOG.lands && strike(g, e, f, KINDNESS.dog.damage * Fighter.power[e]!, HitFlag.Kind, dx / d, dz / d, DOG.push) > 0) say(g, e, 1);
    }
  }
  if (t[i]! >= DOG.total) { dogs.doing[i] = DogDo.Heel; restUntil[i] = g.time + DOG.rest; }
}

/** Straight if there is a way, else by the field that leads to her. */
function go(g: Game, i: number, e: number, dx: number, dz: number, speed: number, dt: number) {
  const x = Transform.x[e]!, z = Transform.z[e]!;
  let d = Math.sqrt(dx * dx + dz * dz);
  if ((g.tick + i) % 8 === 0) straight[i] = g.nav.lineClear(x, z, x + dx, z + dz, DOG.radius * 0.8) ? 1 : 0;
  if (!straight[i]) {
    foe[i] = 0;
    const w = g.nav.flow(x, z, out);
    if (w >= 0 && (out[0] !== 0 || out[1] !== 0)) { dx = out[0]!; dz = out[1]!; d = 1; } else stuckFor[i] = stuckFor[i]! + dt * 2;
  } else speed = Math.min(speed, d / Math.max(dt, 0.05));
  stuckFor[i] = Motion.blocked[e] ? stuckFor[i]! + dt : Math.max(0, stuckFor[i]! - dt);
  if (d > 1e-4) { dx /= d; dz /= d; }
  const ax = dx * speed - Motion.vx[e]!, az = dz * speed - Motion.vz[e]!, a = Math.sqrt(ax * ax + az * az), step = 40 * dt, k = a > step ? step / a : 1;
  Motion.vx[e] = Motion.vx[e]! + ax * k; Motion.vz[e] = Motion.vz[e]! + az * k;
  face(e, Motion.vx[e]!, Motion.vz[e]!, dt); gait(e);
}
function halt(e: number, dt: number) { const k = Math.max(0, 1 - 14 * dt); Motion.vx[e] = Motion.vx[e]! * k; Motion.vz[e] = Motion.vz[e]! * k; }
function face(e: number, dx: number, dz: number, dt: number) { if (dx * dx + dz * dz > 0.02) Transform.rot[e] = turn(Transform.rot[e]!, Math.atan2(dx, dz), 12 * dt); }
function gait(e: number) {
  const v = Math.sqrt(Motion.vx[e]! ** 2 + Motion.vz[e]! ** 2);
  if (v < 0.4) { play(e, Clip.idle, 1, 0.2, true); return; }
  const running = v > DOG.walk;
  play(e, running ? Clip.run : Clip.walk, 1, 0.14, true);
  Anim.rate[e] = clamp(v / (running ? 6 : 1.6), 0.5, 1.6);
}
