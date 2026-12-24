import { Rng, clamp, smooth } from '../core/math.ts';
import { solidDistance } from './build.ts';
import { HOUSE } from './home.ts';
import { DOOR } from './homespots.ts';
import { PACK, noise, type Square } from './paving.ts';
import type { DungeonData } from './types.ts';

/**
 * The floor of the Late House, board by board: old oak from wall to wall, cut where a joist is and nailed there, mended with paler lengths where somebody put a chair
 * through it; quarry tiles under Maud's pot, because wax and boards do not go together, and flags inside the door. And one sheet over all of it that says where three
 * hundred years of feet went, where wax ran down, what was spilled, and how dark it is beside what stands there. It is made of the layers that every place has, so the
 * house is the same on every night and costs no file. For the eye only: the floor of the rules is flat, and nothing here stands higher than it.
 */
/** Layers of the textures all places share (tools/art/layout.py). */
export const OAK = 6, TILES = 2, FLAGS = 2;
/** Four bytes a texel: how trodden, wax, dirt, how open. */
export interface HousePaving { square: Square; x: number; z: number; sheet: Uint8Array; w: number; h: number; per: number }
const PER = 32, HIGHEST = -0.003, BED = -0.045, MARGIN = 0.25;
type P2 = readonly [number, number];
const clouds = (x: number, z: number) => noise(x, z) * 0.55 + noise(x * 2.1 + 7, z * 2.1 + 3) * 0.28 + noise(x * 4.3 + 1, z * 4.3 + 9) * 0.17;
/** What is not laid with boards, in the house's own metres: x0 z0 x1 z1. */
const POT = [8.72, 4.88, 10.82, 6.98] as const, SILL = [9.96, 0, 12, 1.66] as const;
/** Where one goes in this house: from the mat to the fire, to each of the four, to the table and back. */
const WAYS: readonly (readonly P2[])[] = [
  [[DOOR.x, 0.6], [10.7, 2.6], [9.6, 3.6], [8.3, 3.5], [6.6, 3.9], [4.9, 3.5], [4.0, 2.2]], [[8.3, 3.5], [7.4, 4.9], [8.0, 6.6], [8.6, 7.7], [10.0, 7.5]], [[6.6, 4.4], [4.6, 5.0], [3.5, 6.2], [3.35, 7.2]], [[3.5, 6.2], [3.9, 8.0], [5.6, 8.6], [8.4, 8.2]],
  [[4.0, 2.4], [2.6, 3.6], [1.2, 3.1]], [[4.6, 5.0], [6.2, 5.2], [7.4, 4.9]], [[10.7, 2.6], [11.2, 4.4], [11.3, 7.2], [10.0, 7.5]], [[3.3, 7.0], [2.9, 8.6], [1.6, 8.6]],
];
/** Where wax has run down: x, z, how far. */
const DRIPS: readonly (readonly [number, number, number])[] = [[9.7, 5.9, 1.25], [10.7, 6.8, 0.6], [8.75, 6.6, 0.5], [11.5, 3.2, 0.55], [9.0, 2.8, 0.22], [2.75, 7.7, 0.25], [6.2, 6.7, 0.35], [10.9, 9.3, 0.5], [6.2, 0.9, 0.18]];
const toLine = (x: number, z: number, way: readonly P2[]) => { let best = 9; for (let i = 0; i + 1 < way.length; i++) { const a = way[i]!, b = way[i + 1]!, dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return best; };

export function paveHouse(d: DungeonData): HousePaving | null {
  if (!d.home) return null;
  const ox = d.home.mat.x - DOOR.x, oz = d.home.mat.z - 1.35, { w: W, d: D } = HOUSE, rng = new Rng(0x1a7e), cx = W / 2, cz = D / 2;
  const pos: number[] = [], nor: number[] = [], tex: number[] = [], sto: number[] = [], idx: number[] = [];
  const corner = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, l: number, shade: number, warm: number, wear: number) => { const k = 1 / (Math.hypot(nx, ny, nz) || 1); pos.push(x, y, z); nor.push(nx * k, ny * k, nz * k); tex.push(u, v); sto.push(l, clamp(shade, 0, 1), clamp(warm, 0, 1), wear); return pos.length / 3 - 1; };
  /** One piece with worn edges: a flat face, a shoulder round it and a side down into the dark, but only on the two sides that the camera sees. */
  const lay = (a0: number, b0: number, a1: number, b1: number, top: number, tilt: P2, edge: number, layer: number, shade: number, warm: number, at: (x: number, z: number) => P2) => {
    const mx = (a0 + a1) / 2, mz = (b0 + b1) / 2, y = (x: number, z: number) => Math.min(HIGHEST, top + (x - mx) * tilt[0] + (z - mz) * tilt[1]), base = pos.length / 3;
    const ring: readonly (readonly [number, number, number, number])[] = [[a0, b0, -1, -1], [a1, b0, 1, -1], [a1, b1, 1, 1], [a0, b1, -1, 1]];
    for (const [x, z, sx, sz] of ring) {
      const [u, v] = at(x, z), ix = x - sx * edge, iz = z - sz * edge, [p, q] = at(ix, iz), h = y(ix, iz);
      corner(x, BED, z, sx, 0.2, sz, u, v, layer, shade, warm, -1); corner(x, h - edge * 0.42, z, sx * 0.75, 0.8, sz * 0.75, u, v, layer, shade, warm, 0.1); corner(ix, h, iz, -tilt[0], 1, -tilt[1], p, q, layer, shade, warm, 1);
    }
    for (let i = 0; i < 4; i++) { const a = base + i * 3, b = base + ((i + 1) % 4) * 3; idx.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1); if (i === 1 || i === 2) idx.push(a, a + 1, b + 1, a, b + 1, b); }
    idx.push(base + 2, base + 8, base + 5, base + 2, base + 11, base + 8);
  };
  const nail = (x: number, z: number) => { const r = rng.range(0.0055, 0.0075), y = HIGHEST + 0.0012, b = pos.length / 3; for (const [a, c] of [[-1, 0], [0, -1], [1, 0], [0, 1]] as const) corner(x + a * r, y, z + c * r, a * 0.5, 1, c * 0.5, 0.31, 0.77, 5, 0.12, 0.5, 0.9); idx.push(b, b + 2, b + 1, b, b + 3, b + 2); };
  // Under all of it the dark between the joists.
  { const b = pos.length / 3; for (const [x, z] of [[0, 0], [W, 0], [W, D], [0, D]] as const) corner(x, BED, z, 0, 1, 0, x / 2, z / 2, OAK, 0, 0.3, -1); idx.push(b, b + 2, b + 1, b, b + 3, b + 2); }

  // ---- boards, from the wall with the windows to the low one
  for (let z = 0, strip = 0; z < D - 0.02; strip++) {
    let wide = [0.24, 0.29, 0.215, 0.33, 0.26, 0.195][rng.int(0, 6)]! * rng.range(0.94, 1.06); if (D - z - wide < 0.13) wide = D - z;
    // A strip that only half meets the tiles is ripped at their edge.
    for (const r of [POT, SILL]) for (const e of [r[1], r[3]]) if (z < e - 0.005 && z + wide > e - 0.08) wide = e - z;
    const mz = z + wide / 2, runs: P2[] = []; let from = 0;
    for (const r of [SILL, POT]) if (mz > r[1] && mz < r[3]) { runs.push([from, r[0]]); from = r[2]; }
    if (from < W) runs.push([from, W]);
    for (const [u0, u1] of runs) for (let u = u0, first = rng.range(0.6, 3.6); u < u1 - 0.02;) {
      let e = Math.min(u1, Math.round((u + first) / 0.6) * 0.6); if (e - u < 0.35) e = Math.min(u1, e + 0.6); if (u1 - e < 0.55) e = u1; first = rng.range(1.7, 4.4);
      const mx = (u + e) / 2, age = clouds(mx * 0.31 + 4, mz * 0.31 + 11), fresh = rng.chance(age > 0.62 ? 0.12 : 0.025), g = rng.range(0.0012, 0.0032);
      const shade = fresh ? rng.range(0.80, 0.95) : clamp(0.46 + rng.range(-0.30, 0.30) + (age - 0.5) * 0.5, 0.06, 0.78), warm = fresh ? 0.9 : rng.range(0.15, 0.85), top = HIGHEST - 0.001 - noise(mx * 0.7, mz * 0.7) * 0.005 - rng.range(0, 0.0035) - (rng.chance(0.06) ? 0.006 : 0), cup = rng.range(-1, 1) * (rng.chance(0.15) ? 0.022 : 0.008), lie = rng.range(-1, 1) * 0.0012;
      const pick = rng.next(), flip = rng.chance(0.5) ? -1 : 1, start = rng.range(0, 4) + 0.5, us = u, zs = z; // one place in the picture for the whole board, or it wraps in the middle of one
      lay(u + g, z + g, e - g, z + wide - g, top, [lie, cup], Math.min(0.011, wide * 0.05), OAK, shade, warm, (x, q) => [start + (x - us) * 0.5, pick + 1 + (q - zs) * 0.5 * flip]);
      // Two nails wherever it crosses a joist.
      for (let j = Math.ceil(u / 0.6) * 0.6; j <= e + 0.01; j += 0.6) { const x = clamp(j + rng.range(-0.012, 0.012), u + 0.035, e - 0.035); if (e - u > 1.4 && j > u + 0.2 && j < e - 0.2 && rng.chance(0.35)) continue; for (const s of [0.2, 0.8]) if (!rng.chance(0.08)) nail(x, z + wide * s + rng.range(-0.01, 0.01)); }
      u = e;
    }
    z += wide;
  }
  // ---- quarry tiles round the pot, red ones, a pale one here and there, one gone; and a kerb of oak round them
  { const [a, b, c, e] = POT, n = 9, s = (c - a) / n, m = Math.round((e - b) / s), t = (e - b) / m;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const o = rng.range(0, 1), q = rng.range(0, 1), x = a + i * s, z = b + j * t, pale = rng.chance(0.09); lay(x + 0.004, z + 0.004, x + s - 0.004, z + t - 0.004, HIGHEST - 0.003 - rng.range(0, 0.004), [rng.range(-0.012, 0.012), rng.range(-0.012, 0.012)], 0.007, TILES, pale ? 0.9 : rng.range(0.25, 0.7), pale ? 0.45 : rng.range(0.65, 1), (X, Z) => [o + 1 + (X - x) * 0.5, q + 1 + (Z - z) * 0.5]); } }
  // ---- flags inside the door, hollow in the middle
  { const [a, b, c, e] = SILL, rows = [0.62, 0.50, e - b - 1.12]; let z = b;
    for (const deep of rows) { for (let x = a; x < c - 0.05;) { let l = rng.range(0.55, 0.95); if (c - x - l < 0.35) l = c - x; const o = rng.range(0, 1), q = rng.range(0, 1), X0 = x, Z0 = z; lay(x + 0.007, z + 0.007, x + l - 0.007, z + deep - 0.007, HIGHEST - 0.004 - rng.range(0, 0.005), [rng.range(-0.008, 0.008), rng.range(-0.008, 0.008)], 0.016, FLAGS, rng.range(0.35, 0.8), rng.range(0.2, 0.6), (X, Z) => [o + 1 + (X - X0) * 0.5, q + 1 + (Z - Z0) * 0.5]); x += l; } z += deep; } }

  // ---- the sheet
  const w = Math.round((W + MARGIN * 2) * PER), h = Math.round((D + MARGIN * 2) * PER), sheet = new Uint8Array(w * h * 4), S = d.solids, near: number[] = [];
  if (S) for (let k = 0; k < S.length; k += 5) if (S[k]! > ox - 1 && S[k]! < ox + W + 1 && S[k + 1]! > oz - 1 && S[k + 1]! < oz + D + 1) near.push(k);
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
    const x = (a + 0.5) / PER - MARGIN, z = (b + 0.5) / PER - MARGIN, o = (b * w + a) * 4, edge = Math.min(x, z, W - x, D - z);
    let to = 9; for (const q of WAYS) to = Math.min(to, toLine(x, z, q));
    const shaky = (clouds(x * 0.9 + 3, z * 0.9 + 5) - 0.5) * 0.9, trodden = smooth(0.95, 0.12, to + shaky);
    let foot = Math.exp(-Math.max(0, edge) / 0.30), stands = 9; if (S) for (const k of near) stands = Math.min(stands, solidDistance(S, k, ox + x, oz + z));
    let wax = 0; for (const [p, q, r] of DRIPS) { const far = Math.hypot(x - p, z - q); if (far < r * 1.6) wax = Math.max(wax, smooth(0.70, 0.84, noise(x * 11 + p, z * 11 + q) * 0.62 + noise(x * 27, z * 27) * 0.22 + 0.32 * (1 - far / r))); }
    // Ash before the fire, and what a coat by the door and a wet hem leave.
    const fire = Math.exp(-(((x - 4) / 1.5) ** 2 + ((z - 1.35) / 0.55) ** 2)), wet = Math.exp(-(((x - 0.6) / 0.6) ** 2 + ((z - 3.0) / 1.1) ** 2)) * 0.7;
    const spilt = smooth(0.60, 0.70, clouds(x * 0.8 + 41, z * 0.8 + 17)) * 0.55, ring = smooth(0.05, 0.02, Math.abs(Math.hypot(x - 7.35, z - 7.9) - 0.13 + noise(x * 6, z * 6) * 0.03)) * 0.7;
    foot *= 0.6 + clouds(x * 1.7, z * 1.7);
    sheet[o] = clamp(trodden, 0, 1) * 255; sheet[o + 1] = clamp(wax, 0, 1) * 255;
    sheet[o + 2] = clamp(Math.max(foot * 0.95, fire * 0.9 * (0.5 + noise(x * 5, z * 5)), wet, spilt, ring, 0.5 * Math.exp(-Math.max(0, stands) / 0.22)), 0, 1) * 255;
    sheet[o + 3] = clamp((1 - 0.62 * Math.exp(-Math.max(0, edge) / 0.26)) * (1 - 0.74 * Math.exp(-Math.max(0, stands) / 0.17)), 0.05, 1) * 255;
  }

  const n = pos.length / 3, position = new Int16Array(n * 3), normal = new Int8Array(n * 3), uv = new Uint16Array(n * 2), stone = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    position[i * 3] = Math.round((pos[i * 3]! - cx) / PACK.reach * 32767); position[i * 3 + 1] = Math.round(pos[i * 3 + 1]! / PACK.reach * 32767); position[i * 3 + 2] = Math.round((pos[i * 3 + 2]! - cz) / PACK.reach * 32767);
    for (let j = 0; j < 3; j++) normal[i * 3 + j] = Math.round(nor[i * 3 + j]! * 127);
    uv[i * 2] = Math.round(tex[i * 2]! / PACK.uv * 65535); uv[i * 2 + 1] = Math.round(tex[i * 2 + 1]! / PACK.uv * 65535);
    stone[i * 4] = sto[i * 4]!; stone[i * 4 + 1] = Math.round(sto[i * 4 + 1]! * 255); stone[i * 4 + 2] = Math.round(sto[i * 4 + 2]! * 255); stone[i * 4 + 3] = Math.round((sto[i * 4 + 3]! + 1) * 127.5);
  }
  return { square: { x: ox + cx, z: oz + cz, position, normal, uv, stone, index: new Uint16Array(idx) }, x: ox - MARGIN, z: oz - MARGIN, sheet, w, h, per: PER };
}
