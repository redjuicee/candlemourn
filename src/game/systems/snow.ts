/**
 * The snow of the Round (docs/PLACES-5.md). It lies knee deep but where somebody has walked: cells of 0.4 m, 255 deep and 0 trodden. Everybody
 * who walks treads it down, so paths grow where the fight goes, and it snows over again in about a minute, a slice of the map each step. The rules
 * read it (`snowAt`, movement.ts), the picture draws it (`snow.deep`, and only the box `snow.dirty` has changed since the picture last asked).
 *
 * It is only there when DungeonData.area is the Round, and never in a small job. DungeonData.ice says where the ground is ice: no snow lies there,
 * and whoever is on it goes on sliding for a moment (movement.ts). Garbage free once the level is laid.
 */
import { MAX_ENTITIES, type Query } from '../../core/ecs.ts';
import { Corpse, Fighter, Model, Motion, Transform } from '../components.ts';
import { SNOW } from '../data/snowdead.ts';
import { BIG } from '../data/enemies.ts';
import type { Game, System } from '../game.ts';
import { AreaId, ModelId } from '../ids.ts';
import type { DungeonData } from '../../world/types.ts';

/** Metres along one cell, and cells in a metre. */
export const SNOW_CELL = 0.4;
const PER = 1 / SNOW_CELL;

export interface SnowMap {
  /** False in every other place: nothing below means anything then. */
  on: boolean;
  /** Size in cells; cell (cx, cz) covers x in [cx, cx + 1) * SNOW_CELL. */
  w: number; h: number;
  /** How deep it lies now, 0..255, row-major. */
  deep: Uint8Array;
  /** How deep it may ever lie there: 0 under a roof, on ice, in a wall, and where something has melted it for good. */
  most: Uint8Array;
  /** What has changed since the picture last looked, in cells, both ends included; x1 < x0 is nothing. The picture calls `snowDrawn()` when it has taken it. */
  dirty: { x0: number; z0: number; x1: number; z1: number };
  /** Bumped when a level lays a new map. */
  version: number;
}
export const snow: SnowMap = { on: false, w: 0, h: 0, deep: new Uint8Array(0), most: new Uint8Array(0), dirty: { x0: 0, z0: 0, x1: -1, z1: -1 }, version: 0 };
export function snowDrawn() { const d = snow.dirty; d.x0 = snow.w; d.z0 = snow.h; d.x1 = -1; d.z1 = -1; }
function soil(x0: number, z0: number, x1: number, z1: number) {
  const d = snow.dirty;
  if (x0 < d.x0) d.x0 = x0; if (z0 < d.z0) d.z0 = z0; if (x1 > d.x1) d.x1 = x1; if (z1 > d.z1) d.z1 = z1;
}

/** How deep it lies at (x, z), 0..255. Whole numbers, so that asking costs nothing. */
export function snowAt(x: number, z: number): number {
  if (!snow.on) return 0;
  const cx = Math.floor(x * PER), cz = Math.floor(z * PER);
  return cx < 0 || cz < 0 || cx >= snow.w || cz >= snow.h ? 0 : snow.deep[cz * snow.w + cx]!;
}
/** How deep it lies where e, who goes (vx, vz), is about to tread: what lies under it already is trodden down. */
export function snowBefore(e: number, vx: number, vz: number): number {
  const k = (Motion.radius[e]! + SNOW.before) / Math.max(0.01, Math.sqrt(vx * vx + vz * vz));
  return snowAt(Transform.x[e]! + vx * k, Transform.z[e]! + vz * k);
}
/** Whether the ground there is ice. */
export function iceAt(d: DungeonData, x: number, z: number): boolean { return d.ice !== undefined && d.ice[Math.floor(z) * d.w + Math.floor(x)] === 1; }

/** Melts a round of it, soft at the edge: for good (a lamp that takes), or until it has snowed over again (coals, a small light set down). */
export function melt(x: number, z: number, r: number, forGood = false) {
  if (!snow.on) return;
  const x0 = Math.max(0, Math.floor((x - r) * PER)), x1 = Math.min(snow.w - 1, Math.floor((x + r) * PER)), z0 = Math.max(0, Math.floor((z - r) * PER)), z1 = Math.min(snow.h - 1, Math.floor((z + r) * PER));
  if (x1 < x0 || z1 < z0) return;
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
    const dx = (cx + 0.5) * SNOW_CELL - x, dz = (cz + 0.5) * SNOW_CELL - z, d = Math.sqrt(dx * dx + dz * dz);
    if (d >= r) continue;
    const i = cz * snow.w + cx, left = Math.max(0, Math.round((d / r - 0.75) * 4 * 255));
    if (snow.deep[i]! > left) snow.deep[i] = left;
    if (forGood && snow.most[i]! > left) snow.most[i] = left;
  }
  soil(x0, z0, x1, z1);
}
/** Feet: what lies within r of (x, z) goes down by `by`. */
function tread(x: number, z: number, r: number, by: number) {
  const { deep, w, h } = snow, x0 = Math.max(0, Math.floor((x - r) * PER)), x1 = Math.min(w - 1, Math.floor((x + r) * PER)), z0 = Math.max(0, Math.floor((z - r) * PER)), z1 = Math.min(h - 1, Math.floor((z + r) * PER));
  let any = false;
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
    const i = cz * w + cx, was = deep[i]!;
    if (was === 0) continue;
    const dx = (cx + 0.5) * SNOW_CELL - x, dz = (cz + 0.5) * SNOW_CELL - z;
    if (dx * dx + dz * dz > r * r) continue;
    deep[i] = was > by ? was - by : 0; any = true;
  }
  if (any) soil(x0, z0, x1, z1);
}

/** Whom deep snow is nothing to: the big ones, whoever still has one to deliver, and the geese, who walk on it. */
const WADES = new Uint8Array(64);
for (const m of BIG) WADES[m] = 1;
WADES[ModelId.Goose] = 1; WADES[ModelId.Perrin] = 1; WADES[ModelId.FerryDog] = 1;
export const minds = (model: number): boolean => WADES[model] !== 1;

const floorAt = (d: DungeonData, x: number, z: number): boolean => { const t = d.tile[Math.floor(z) * d.w + Math.floor(x)]; return t === 1 || t === 3; };
/** Somebody's way from (x, z) along (dx, dz), never quite straight, till it comes out on another or has gone `long` metres. `out`: only over the walls; `left`: what still lies in it. */
function way(d: DungeonData, x: number, z: number, dx: number, dz: number, long: number, half: number, out: boolean, left: number) {
  const { most, w, h } = snow, reach = Math.ceil(half * PER);
  for (let s = 0; s < long; s += 0.2) {
    const off = 0.32 * Math.sin(s * 0.9 + x) + Math.sin(s * 0.31 + z) * Math.min(1, s * 0.08), px = x + dx * s + dz * off, pz = z + dz * s - dx * off, cx = Math.floor(px * PER), cz = Math.floor(pz * PER);
    if (cx < 1 || cz < 1 || cx >= w - 1 || cz >= h - 1 || (s > 1 && floorAt(d, px, pz) === out)) return;
    if (!out && s > 1.2 && most[cz * w + cx] === 0 && most[Math.floor((pz + dz * 0.8) * PER) * w + Math.floor((px + dx * 0.8) * PER)] === 0) return;
    for (let v = Math.max(0, cz - reach); v <= Math.min(h - 1, cz + reach); v++) for (let u = Math.max(0, cx - reach); u <= Math.min(w - 1, cx + reach); u++) {
      const e = Math.hypot((u + 0.5) * SNOW_CELL - px, (v + 0.5) * SNOW_CELL - pz), i = v * w + u;
      if (e < half && floorAt(d, (u + 0.5) * SNOW_CELL, (v + 0.5) * SNOW_CELL) !== out && most[i]! > left) most[i] = left;
    }
  }
}
/** To every door that is used there is a way, inside and over the walls; and somebody has been across the fields with a sledge. */
function paths(d: DungeonData) {
  const P = d.pieces;
  for (let i = 0, heaps = 0; i < P.count; i++) {
    const n = d.pieceNames[P.piece[i]!]!, r = P.rot[i]!, dx = Math.sin(r), dz = Math.cos(r), x = P.x[i]!, z = P.z[i]!;
    if (n.startsWith('cot_door')) way(d, x + dx * 0.5, z + dz * 0.5, dx, dz, 9, 0.6, false, 0);
    else if (n === 'far_cottage') way(d, x + dx * 1.9, z + dz * 1.9, dx, dz, 9, 0.5, true, 0);
    else if (n === 'last_house') way(d, x + dx * 0.5 - dz * 0.25, z + dz * 0.5 + dx * 0.25, dx, dz, 2.6, 0.6, true, 0);
    else if (n === 'snow_heap' && !floorAt(d, x, z) && heaps++ % 5 === 0) for (const s of [-0.6, 0.6]) way(d, x + dx * 1.2 + dz * s, z + dz * 1.2 - dx * s, dx, dz, 15, 0.3, true, 90);
  }
}

/** Lays it for a level, as deep as it has fallen: the lane is trodden and swept, and where a lamp burns none lies (world/snow.ts). */
export function laySnow(d: DungeonData) {
  const w = Math.ceil(d.w * PER), h = Math.ceil(d.h * PER), house = d.home ? d.home.room + 1 : -1;
  if (snow.deep.length !== w * h) { snow.deep = new Uint8Array(w * h); snow.most = new Uint8Array(w * h); }
  snow.w = w; snow.h = h; snow.on = true; snow.version++;
  for (let cz = 0; cz < h; cz++) for (let cx = 0; cx < w; cx++) {
    const t = Math.min(d.h - 1, Math.floor((cz + 0.5) * SNOW_CELL)) * d.w + Math.min(d.w - 1, Math.floor((cx + 0.5) * SNOW_CELL));
    // Over the walls it lies as deep as anywhere, for the picture.
    snow.most[cz * w + cx] = d.roomOf[t] === house || d.ice?.[t] === 1 ? 0 : 255;
  }
  // Down the lanes, on swept flags and in the brook there is none to begin with, and none stays.
  const P = d.pieces, bare = new Uint8Array(d.w * d.h);
  for (let i = 0; i < P.count; i++) {
    const n = d.pieceNames[P.piece[i]!]!, k = n.startsWith('brook_') ? 2 : /^(lane_[ab]|yard_)/.test(n) ? 1 : 0;
    if (k) for (let q = 0; q < 4; q++) { const c = Math.floor(P.z[i]! - 0.5 + (q >> 1)) * d.w + Math.floor(P.x[i]! - 0.5 + (q & 1)); if (c >= 0 && c < bare.length) bare[c] = k; }
  }
  // Nobody keeps to the edge of a lane, and it blows in from both sides: what is bare wanders up to 0.9 m either way. The brook does not.
  for (let cz = 0; cz < h; cz++) for (let cx = 0; cx < w; cx++) {
    const i = cz * w + cx, x = (cx + 0.5) * SNOW_CELL, z = (cz + 0.5) * SNOW_CELL;
    if (snow.most[i] === 0 || !floorAt(d, x, z)) continue;
    const u = x + 0.6 * Math.sin(z * 1.13 + 1.7 * Math.sin(x * 0.47)) + 0.3 * Math.sin(z * 3.1 + x), v = z + 0.6 * Math.sin(x * 1.21 + 1.6 * Math.sin(z * 0.53)) + 0.3 * Math.sin(x * 2.9 - z);
    if (bare[Math.floor(z) * d.w + Math.floor(x)] === 2 || bare[Math.floor(v) * d.w + Math.floor(u)] === 1) snow.most[i] = 0;
  }
  paths(d);
  snow.deep.set(snow.most);
  snow.dirty.x0 = 0; snow.dirty.z0 = 0; snow.dirty.x1 = w - 1; snow.dirty.z1 = h - 1;
}

const wasX = new Float32Array(MAX_ENTITIES), wasZ = new Float32Array(MAX_ENTITIES), lit = new Uint8Array(8);
let bodies: Query, row = 0, more = 0;

export const snowSystem: System = {
  name: 'snow',
  init(g) {
    snow.on = false; bodies = g.world.query(Transform, Motion, Fighter); row = 0; more = 0; lit.fill(0);
    if (g.dungeon.area === AreaId.Snow && g.run.job === 0) laySnow(g.dungeon);
  },
  step(g) {
    if (!snow.on) return;
    const { ids, count } = bodies, half = g.tick & 1;
    for (let i = 0; i < count; i++) {
      const e = ids[i]!;
      if ((e & 1) !== half || g.world.has(e, Corpse) || Model.hidden[e] === 1) continue;
      const x = Transform.x[e]!, z = Transform.z[e]!, dx = x - wasX[e]!, dz = z - wasZ[e]!;
      // Whoever stands in it goes on standing in it.
      if (dx * dx + dz * dz < 1e-5) continue;
      wasX[e] = x; wasZ[e] = z;
      tread(x, z, Motion.radius[e]! + SNOW.tread, SNOW.press);
    }
    again();
    lamps(g);
  },
};
/** It goes on snowing: every row once in SNOW.every steps, one deeper by turns than the last time. */
function again() {
  const { deep, most, w, h } = snow, to = Math.min(h, row + Math.ceil(h / SNOW.every));
  let x0 = w, x1 = -1;
  for (let i = row * w, n = to * w; i < n; i++) {
    const d = deep[i]!, m = most[i]!;
    if (d >= m) continue;
    deep[i] = Math.min(m, d + SNOW.falls + more);
    const cx = i % w; if (cx < x0) x0 = cx; if (cx > x1) x1 = cx;
  }
  if (x1 >= x0) soil(x0, row, x1, to - 1);
  row = to;
  if (row >= h) { row = 0; more = (more + 1) & 1; }
}
/** A lamp that has taken keeps a round of the ground clear for good. */
function lamps(g: Game) {
  const all = g.level.lamps;
  for (let i = 0; i < all.length && i < lit.length; i++) if (all[i]!.lit && lit[i] === 0) { lit[i] = 1; melt(all[i]!.x, all[i]!.z, SNOW.lamp, true); }
}
