import type { Builder } from './build.ts';
import { MID, SHEET, solidDistance } from './build.ts';
import { FLOORS, PIECE_ID, SOLID, type Piece } from './kit.ts';
import { DOOR, LECTERN, NOTICE_BOARD } from './homespots.ts';
import { Tile, type HomeSpec, type PointSpec } from './types.ts';

/**
 * The Late House (docs/HOME.md): one room, always the same and always the same way round, on a free
 * corner of the abbey's own sheet, and the door frames beside the vigil lamps that lead to it.
 *
 * The camera looks towards -x, -z, so the walls at z = 0 and x = 0 are tall and everything that is worth
 * looking at stands along them. The near sides get the low wall.
 */
export const HOUSE = { w: 12, d: 10, /** metres of nothing between the house and the abbey, so that neither is ever in the picture of the other (its far corners are 21 m off, more on a wide screen); and the least, for the one plan in a hundred with no such corner */ apart: 30, least: 22 } as const;
/** Largest level edge: the light cookie is made for this. */
const EDGE = 128;
const DEG = Math.PI / 180;

/** Local metres from the far corner; rot in degrees, 0 faces +z, 90 faces +x. */
interface Thing { p: Piece; x: number; z: number; rot?: number; y?: number; scale?: number }
const HEARTH = { x: 4, z: 0 };
/** The six coats, by the fire: this side of the cupboard, which would hide them from the camera. */
const PEGS = { x: 0, z: 2.95 };
const THINGS: readonly Thing[] = [
  // The hearth, and Ida's corner round it.
  { p: 'hearth', ...HEARTH }, { p: 'firewood', x: 6.05, z: 0.3 }, { p: 'kettle', x: 5.0, z: 1.45, rot: 200 },
  { p: 'armchair', x: 2.2, z: 1.9, rot: 55 }, { p: 'stool', x: 2.75, z: 2.95, rot: 20 }, { p: 'cupboard', x: 0.36, z: 0.98, rot: 90 },
  { p: 'rug', x: 4.5, z: 3.0 },
  // The register, where the light of the window and of the fire both fall.
  { p: 'lectern', ...LECTERN },
  // What people have written to it, where nobody can go out without seeing it.
  { p: 'notice_board', ...NOTICE_BOARD, scale: 1.1 },
  // Bess, between the window and the door.
  { p: 'shelf_clothes', x: 8.7, z: 0.27 }, { p: 'counter', x: 8.3, z: 2.3 }, { p: 'dress_form', x: 9.75, z: 1.25, rot: 25 }, { p: 'candles_b', x: 9.0, z: 2.25, y: 0.94, scale: 0.6 },
  // Tobit, with his back to the other wall.
  { p: 'shelf_things', x: 0.24, z: 7, rot: 90 }, { p: 'counter', x: 2.25, z: 7, rot: 90 }, { p: 'candles_a', x: 2.2, z: 7.7, y: 0.94, scale: 0.6 },
  // Maud, where the wax can drip.
  { p: 'dipping_pot', x: 9.7, z: 5.9 }, { p: 'stool', x: 11.2, z: 8.6, rot: -30 }, { p: 'candles_c', x: 10.9, z: 9.3, scale: 0.9 },
  // Supper.
  { p: 'table_laid', x: 6.2, z: 6.7 }, { p: 'bench', x: 6.2, z: 5.75 }, { p: 'bench', x: 6.2, z: 7.65, rot: 180 },
  // By the door, and in the last corner.
  { p: 'coat_pegs', ...PEGS, rot: 90 }, { p: 'barrel', x: 0.55, z: 9.35 }, { p: 'crate', x: 1.45, z: 9.4, rot: 12, scale: 0.85 },
  // Overhead, along the tops of the walls: across the room they would only be in the picture's way.
  { p: 'beam', x: 3.4, z: 0.42 }, { p: 'beam', x: 9, z: 0.42 }, { p: 'beam', x: 0.42, z: 3.6, rot: 90 }, { p: 'beam', x: 0.42, z: 7.2, rot: 90, y: -0.02 },
  { p: 'hanging_lamp', x: 7.4, z: 1.7 }, { p: 'hanging_lamp', x: 1.5, z: 8.3 }, { p: 'hanging_lamp', x: 6.2, z: 6.7 },
];
/** By NpcId: where they are and which way they look, and where she stops. */
const PEOPLE: readonly (readonly [number, number, number, number, number])[] = [
  [0, 0, 0, 0, 0],
  [2.2, 1.9, 55, 3.75, 3.1],
  [8.3, 1.35, 0, 8.3, 3.4],
  [1.3, 7, 90, 3.35, 7],
  [8.72, 5.98, 90, 10.0, 7.4],
];
const WINDOWS_N = [7], WINDOWS_W = [5, 9];

/** Finds room for the house, builds it there and says where things are. Call it when the abbey's own walls stand: it brings its own. */
export function layHouse(b: Builder): Omit<HomeSpec, 'doors'> {
  const [ox, oz] = room(b), f = { ox, oz, t: 0 as const }, { w, d } = HOUSE;
  const id = b.room(f, 'house', 0, 0, w, d, 'plain');
  b.paint(f, id, 0, 0, w, d, null);
  const put = (p: Piece, x: number, z: number, rot = 0, y = 0, scale = 1) => { b.put(p, ox + x, y, oz + z, rot * DEG, scale); };
  for (let z = 1; z < d; z += 2) for (let x = 1; x < w; x += 2) put('house_floor', x, z, ((x * 3 + z) % 4 < 2 ? 0 : 180));
  // The door stands in the wall in the place of a length of it.
  for (let x = 1; x < w; x += 2) if (x !== DOOR.x) put(WINDOWS_N.includes(x) ? 'house_wall_window' : 'house_wall', x, 0);
  for (let z = 1; z < d; z += 2) put(WINDOWS_W.includes(z) ? 'house_wall_window' : 'house_wall', 0, z, 90);
  put('house_door', DOOR.x, DOOR.z);
  put('house_corner', 0, 0); put('house_corner', w, 0); put('house_corner', 0, d);
  for (let x = 1; x < w; x += 2) put('house_wall_low', x, d, 180);
  for (let z = 1; z < d; z += 2) put('house_wall_low', w, z, -90);
  // Light goes over the low walls and stops at the tall ones.
  for (let x = 0; x < w; x++) b.low[b.at(ox + x, oz + d)] = 1;
  for (let z = 0; z < d; z++) b.low[b.at(ox + w, oz + z)] = 1;

  for (const t of THINGS) {
    put(t.p, t.x, t.z, t.rot ?? 0, t.y ?? 0, t.scale ?? 1);
    const s = SOLID[t.p], r = (t.rot ?? 0) * DEG, k = t.scale ?? 1;
    // What leans on a wall has its origin at the foot of that wall, so its box begins there.
    const out = BACKED.has(t.p) ? s?.[1] ?? 0 : 0;
    if (s) b.solid(ox + t.x + Math.sin(r) * out, oz + t.z + Math.cos(r) * out, s[0] * k, s[1] * k, r);
  }
  const at = (x: number, z: number, rot: number): PointSpec => ({ x: ox + x, z: oz + z, rot, place: 'house' });
  const people: PointSpec[] = [], stand: PointSpec[] = [];
  for (const [x, z, rot, sx, sz] of PEOPLE) {
    people.push(at(x, z, rot * DEG)); stand.push(at(sx, sz, Math.atan2(x - sx, z - sz)));
    if (x > 0) b.solid(ox + x, oz + z, 0.34, 0, 0);
  }

  const light = (x: number, y: number, z: number, tone: 'flame' | 'wax' | 'night', kind: 'torch' | 'candle' | 'brazier' | 'vat' | 'cold', radius: number, strength: number) => b.light(f, x, y, z, tone, kind, radius, strength, 9);
  light(HEARTH.x, 1.15, 1.35, 'flame', 'brazier', 13, 4.2);
  light(7.6, 2.0, 2.1, 'flame', 'torch', 5.5, 1.7);
  light(1.9, 2.0, 7.9, 'flame', 'torch', 5.5, 1.7);
  light(6.2, 2.0, 6.7, 'flame', 'torch', 6, 1.5);
  light(9.8, 1.35, 6.5, 'wax', 'vat', 7, 2.2);
  light(DOOR.x, 2.2, 1.3, 'flame', 'candle', 5, 2);
  // Night and rain, no further than the sill.
  for (const x of WINDOWS_N) light(x, 1.9, 0.55, 'night', 'cold', 2.6, 4);
  for (const z of WINDOWS_W) light(0.55, 1.9, z, 'night', 'cold', 2.6, 4);
  put('bundle', DOOR.x, 1.35, 0);
  return { room: id, mat: at(DOOR.x, 1.35, 0), door: at(DOOR.x, DOOR.z, 0), hearth: at(HEARTH.x, 0.42, 0), pegs: at(PEGS.x, PEGS.z, Math.PI / 2), coats: at(1.05, 3.05, -Math.PI / 2), people, stand };
}
/** Pieces with their origin at the foot of the wall behind them. */
const BACKED: ReadonlySet<Piece> = new Set<Piece>(['hearth', 'coat_pegs']);

/** Moonlight through the windows, for the light cookie: cold panes lying on the boards under each, longer than they should be. */
export function windows(home: Pick<HomeSpec, 'mat'>): { x: number; z: number; w: number; d: number; rot: number; shape: 6; strength: number }[] {
  const ox = home.mat.x - DOOR.x, oz = home.mat.z - 1.35, out = [];
  for (const x of WINDOWS_N) out.push({ x: ox + x + 0.25, z: oz + 1.35, w: 1.05, d: 1.7, rot: 0, shape: 6 as const, strength: 0.55 });
  for (const z of WINDOWS_W) out.push({ x: ox + 1.75, z: oz + z + 0.2, w: 1.05, d: 2.2, rot: Math.PI / 2, shape: 6 as const, strength: 1 });
  return out;
}

/** The place for the house's far corner: 30 m clear of every floor of the abbey, making the level as little larger as can be. */
function room(b: Builder): [number, number] {
  const N = SHEET, { tile } = b, sum = new Int32Array((N + 1) * (N + 1)), { w, d } = HOUSE;
  let x0 = N, z0 = N, x1 = 0, z1 = 0;
  for (let z = 0; z < N; z++) for (let x = 0, run = 0; x < N; x++) {
    if (tile[z * N + x]) { run++; if (x < x0) x0 = x; if (x + 1 > x1) x1 = x + 1; if (z < z0) z0 = z; if (z + 1 > z1) z1 = z + 1; }
    sum[(z + 1) * (N + 1) + x + 1] = sum[z * (N + 1) + x + 1]! + run;
  }
  const cap = (v: number) => Math.max(0, Math.min(N, v));
  for (let gap = HOUSE.apart as number; gap >= HOUSE.least; gap--) {
    let best = Infinity, bx = 0, bz = 0;
    for (let z = 3; z + d < N - 3; z++) for (let x = 3; x + w < N - 3; x++) {
      const W = Math.max(x1, x + w) - Math.min(x0, x) + 4, H = Math.max(z1, z + d) - Math.min(z0, z) + 4;
      if (W * H >= best || W > EDGE || H > EDGE) continue;
      const a = cap(x - gap), c = cap(z - gap), e = cap(x + w + gap), g = cap(z + d + gap);
      if (sum[g * (N + 1) + e]! - sum[c * (N + 1) + e]! - sum[g * (N + 1) + a]! + sum[c * (N + 1) + a]! > 0) continue;
      best = W * H; bx = x; bz = z;
    }
    if (best < Infinity) return [bx - MID, bz - MID];
  }
  throw new Error('no room for the house');
}

// -------------------------------------------------------------------------------- the abbey's doors

/** Half width and half depth of a door frame. */
const FRAME = SOLID.door_frame!;
/**
 * Puts a door frame beside a lamp: with its back to a far wall if there is one near, otherwise on open floor
 * with room to walk all round it. Its front is towards the camera. Call it when all props stand.
 */
export function layDoor(b: Builder, lamp: PointSpec): PointSpec {
  const R = 6, solids: number[] = [], small: number[] = [];
  for (let i = 0; i < b.solids.length; i += 5) if (Math.hypot(b.solids[i]! - lamp.x, b.solids[i + 1]! - lamp.z) < R + 3.5) for (let k = 0; k < 5; k++) solids.push(b.solids[i + k]!);
  for (let i = 0; i < b.piece.length; i++) {
    const x = b.px[i]! - lamp.x, z = b.pz[i]! - lamp.z;
    if (!FLOORS.has(b.piece[i]!) && x * x + z * z < (R + 2) ** 2 && !BEHIND.has(b.piece[i]!)) small.push(b.px[i]!, b.pz[i]!);
  }
  const lampR = SOLID.vigil_lamp![0], fx = lamp.x + Math.sin(lamp.rot) * 1.7, fz = lamp.z + Math.cos(lamp.rot) * 1.7;
  /** Distance from a point to stone, and to the nearest prop but the lamp. */
  const stone = (x: number, z: number, most: number) => {
    let near = most;
    for (let cz = Math.floor(z - most); cz <= Math.floor(z + most); cz++) for (let cx = Math.floor(x - most); cx <= Math.floor(x + most); cx++) {
      if (b.tile[b.at(cx, cz)] === Tile.Floor && b.ground[b.at(cx, cz)] === 0) continue;
      const dx = Math.max(cx - x, 0, x - cx - 1), dz = Math.max(cz - z, 0, z - cz - 1);
      near = Math.min(near, Math.sqrt(dx * dx + dz * dz));
    }
    return near;
  };
  const props = (x: number, z: number, most: number) => { let near = most; for (let i = 0; i < solids.length; i += 5) if (Math.abs(solids[i]! - lamp.x) + Math.abs(solids[i + 1]! - lamp.z) > 0.1) near = Math.min(near, solidDistance(solids, i, x, z)); return near; };
  let best = Infinity, out: PointSpec | null = null;
  for (let turn = 0; turn < 2; turn++) {
    const s = turn, c = 1 - turn; // forward: +z or +x
    for (let i = -R * 4; i <= R * 4; i++) for (let j = -R * 4; j <= R * 4; j++) {
      const x = Math.round((lamp.x + i / 4) * 4) / 4, z = Math.round((lamp.z + j / 4) * 4) / 4, far = Math.hypot(x - lamp.x, z - lamp.z);
      if (far < 1.85 || far > R) continue;
      // The stone behind it: exactly behind, or nowhere near.
      const X = x + s * 0.02, Z = z + c * 0.02, back = !floorAt(b, x - s * (FRAME[1] + 0.35), z - c * (FRAME[1] + 0.35));
      let score = Math.abs(far - 2.9) + (back ? 0 : 1.6);
      // Not in the way between her and the lamp, where she stands to light it and gets up again.
      if (Math.hypot(x - fx, z - fz) < 1.7) continue;
      if (score >= best) continue;
      let ok = true;
      // Three points along the frame, then the way in: a metre and two before it, and to both sides of that.
      for (let u = -1; ok && u <= 1; u++) {
        const px = X + c * u * FRAME[0], pz = Z + s * u * FRAME[0];
        ok = back ? stone(px + s * 0.12, pz + c * 0.12, 0.3) >= 0.25 && props(px, pz, 1) > 0.5 : stone(px, pz, 1.4) >= 1.35 && props(px, pz, 1.4) >= 1.3 && far > lampR + 1.35;
        for (let v = 1; ok && v <= 2; v++) { const qx = px + s * v * 0.95, qz = pz + c * v * 0.95; ok = stone(qx, qz, 0.6) >= 0.55 && props(qx, qz, 0.6) >= 0.55 && Math.hypot(qx - lamp.x, qz - lamp.z) > lampR + 0.6; }
      }
      for (let k = 0; ok && k < small.length; k += 2) { const dx = small[k]! - x, dz = small[k + 1]! - z, u = Math.abs(dx * c - dz * s), v = dx * s + dz * c; ok = !(u < 1.15 && v > -0.6 && v < 1.1); }
      if (ok) { best = score; out = { x, z, rot: turn ? Math.PI / 2 : 0, place: lamp.place }; }
    }
  }
  if (!out) throw new Error(`no room for a door beside the ${lamp.place} lamp`);
  b.put('door_frame', out.x, 0, out.z, out.rot, 1); b.put('door_light', out.x, 0, out.z, out.rot, 1);
  b.solid(out.x, out.z, FRAME[0], FRAME[1], out.rot);
  return out;
}
const floorAt = (b: Builder, x: number, z: number) => b.tile[b.at(x, z)] === Tile.Floor;
/** Pieces of the walls themselves, which a door may stand against. */
const BEHIND: ReadonlySet<number> = new Set(['wall_a', 'wall_b', 'wall_c', 'wall_low', 'wall_arch', 'wall_niches', 'river_wall_a', 'river_wall_b', 'paling_a', 'paling_b', 'log_wall', 'mill_wall_a', 'mill_wall_b', 'cottage_a', 'cottage_b', 'cottage_c', 'quay_stone', 'quay_rope', 'lime_wall_a', 'lime_wall_b', 'window_wall', 'shed_wall', 'low_wall', 'quay_rail', 'cot_wall_a', 'cot_wall_b', 'cot_wall_c', 'holly_hedge', 'snow_wall'].map((p) => PIECE_ID[p as Piece]));
