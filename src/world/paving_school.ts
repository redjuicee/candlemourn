import { Rng, clamp, smooth } from '../core/math.ts';
import { solidDistance } from './build.ts';
import { write } from './handwriting.ts';
import { onTheHill } from './paving_jobs.ts';
import { PACK, noise, tileOf, type Paving, type Square } from './paving.ts';
import type { DungeonData } from './types.ts';

/**
 * The floors of the Ferry School, board by board and stone by stone, in place of the kit's squares: deal in the rooms, each length cut to its joists,
 * some cupped, some split, some gone with the dark of the river under them, some new; planks on the landing, the Boards and the lamp's deck; setts in the
 * yard with a way of flags through them. On it what a school leaves: pages, leaves that came in at the door, chalk and ink.
 *
 * For the eye only, like the abbey's (paving.ts, which has the packing explained): from the plan and its seed, by dice of its own.
 * The sheet here: r what is written, under the middle ink and over it chalk; g how high water stands (`WATER`); b dirt; a how open the place is.
 */
/** Layers of the school's own textures (tools/art/layout.py): 8 lime, 9 tarred. */
export const SETT = 10, DEAL = 12, SHEETS = 13;
/** A byte of water's level in metres over the floor of the place, which may lie under the river. */
export const WATER = { low: -0.030, span: 0.036 } as const;
/** Nothing stands higher than this, but for a page that has curled. */
const HIGHEST = -0.004;
const COV = 25;
type P2 = readonly [number, number];
type Kind = 0 | 1 | 2 | 3;
const BOARD = 1, STAGE = 2, YARD = 3;
const KIND: Readonly<Record<string, Kind>> = { board_a: BOARD, board_b: BOARD, stage_a: STAGE, stage_b: STAGE, stage_new: STAGE, sett_a: YARD, sett_b: YARD };
/** Where people sit and write, and what falls off it. */
const WRITES = /^(form_desk|table|high_desk|teacher_chair|blackboard|cupboard)$/;
const clouds = (x: number, z: number) => noise(x, z) * 0.55 + noise(x * 2.1 + 7, z * 2.1 + 3) * 0.28 + noise(x * 4.3 + 1, z * 4.3 + 9) * 0.17;
/** Who has a place chalked on the floor: nine, and the tenth has a line and no name. */
const NAMES = ['EDWIN', 'DORA', 'NAN', 'WILF', 'IVY', 'NED', 'TILLY', 'MARK', 'ROSE'];

export function paveSchool(d: DungeonData): Paving[] {
  const { w: W, h: H, pieces: P, pieceNames } = d, places = new Map<string, number[]>(), kind = new Uint8Array(W * H), fresh = new Uint8Array(W * H);
  for (let i = 0; i < P.count; i++) {
    const n = pieceNames[P.piece[i]!]!, k = KIND[n], x = P.x[i]!, z = P.z[i]!; if (!k || onTheHill(d, P.y[i]!) || (P.scale[i] || 1) !== 1) continue;
    const room = d.roomOf[Math.floor(z - 0.5) * W + Math.floor(x - 0.5)] || d.roomOf[Math.floor(z) * W + Math.floor(x)]; if (!room) continue;
    for (let b = -1; b < 1; b++) for (let a = -1; a < 1; a++) { const c = (Math.round(z) + b) * W + Math.round(x) + a; kind[c] = k; if (n === 'stage_new') fresh[c] = 1; }
    const place = d.rooms[room - 1]!.place, list = places.get(place) ?? []; list.push(i); places.set(place, list);
  }
  return [...places].map(([place, list]) => floorOf(d, place, list, kind, fresh)).filter((p): p is Paving => p !== null);
}

function floorOf(d: DungeonData, place: string, list: readonly number[], kinds: Uint8Array, fresh: Uint8Array): Paving | null {
  const { w: W, h: H, pieces: P, pieceNames } = d, PER = d.road ? 8 : 20; let seed = 0; for (let i = 0; i < place.length; i++) seed = Math.imul(seed, 31) + place.charCodeAt(i);
  const rng = new Rng((Math.imul(d.seed, 2654435761) ^ 0x3c97 ^ seed) >>> 0), instead = new Uint8Array(P.count), on = new Uint8Array(W * H);
  let x0 = W, z0 = H, x1 = 0, z1 = 0;
  for (const i of list) { const x = Math.round(P.x[i]!), z = Math.round(P.z[i]!); instead[i] = 1; for (let b = -1; b < 1; b++) for (let a = -1; a < 1; a++) on[(z + b) * W + x + a] = 1; x0 = Math.min(x0, x - 1); x1 = Math.max(x1, x + 1); z0 = Math.min(z0, z - 1); z1 = Math.max(z1, z + 1); }
  if (x0 >= x1) return null;
  const cell = (x: number, z: number) => { const X = Math.floor(x), Z = Math.floor(z); return X >= 0 && Z >= 0 && X < W && Z < H && on[Z * W + X] ? Z * W + X : -1; };
  const low = (c: number) => d.ground?.[c] ?? 0, wetCell = (c: number) => (c >= 0 && d.water?.[c] ? 1 : 0);
  /** Metres to where the floor ends, up to 2. */
  const toEdge = (x: number, z: number) => { let best = 4; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const X = Math.floor(x) + a, Z = Math.floor(z) + b; if (cell(X, Z) >= 0) continue; const dx = Math.max(X - x, 0, x - X - 1), dz = Math.max(Z - z, 0, z - Z - 1), q = dx * dx + dz * dz; if (q < best) best = q; } return Math.sqrt(best); };
  const rooms = d.rooms.filter((r) => r.place === place), hall = rooms.reduce((a, r) => (r.w * r.d > a.w * a.d ? r : a)), hx = hall.x + hall.w / 2, hz = hall.z + hall.d / 2;
  /** Which way the boards of a cell run: along the longer side of their room, but across the walks. */
  const across = place === 'lamphead' ? true : hall.w >= hall.d;

  // ---- corners and triangles
  const pos: number[] = [], nor: number[] = [], tex: number[] = [], sto: number[] = [], idx: number[] = [];
  const corner = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, l: number, shade: number, warm: number, wear: number) => { const k = 1 / Math.hypot(nx, ny, nz); pos.push(x, y, z); nor.push(nx * k, ny * k, nz * k); tex.push(u, v); sto.push(l, clamp(shade, 0, 1), clamp(warm, 0, 2), wear); return pos.length / 3 - 1; };
  const face = (a: number, b: number, c: number) => { const A = a * 3, B = b * 3, C = c * 3, y = (pos[B + 2]! - pos[A + 2]!) * (pos[C]! - pos[A]!) - (pos[B]! - pos[A]!) * (pos[C + 2]! - pos[A + 2]!); if (y >= 0) idx.push(a, b, c); else idx.push(a, c, b); };
  /** A thing with a flat top and upright sides out of a convex outline that runs with the clock or against it. `at` gives a point its picture. */
  const slab = (poly: readonly P2[], top: (x: number, z: number) => number, deep: number, layer: number, shade: number, warm: number, wear: number, at: (x: number, z: number) => P2, tilt: P2 = [0, 0], round = 0) => {
    const n = poly.length; let area = 0; for (let i = 0; i < n; i++) { const a = poly[i]!, b = poly[(i + 1) % n]!; area += a[0] * b[1] - b[0] * a[1]; } const turn = area >= 0 ? 1 : -1, up: number[] = [];
    let mx = 0, mz = 0; for (const q of poly) { mx += q[0] / n; mz += q[1] / n; }
    for (const [x, z] of poly) { const [u, v] = at(x, z), l = Math.hypot(x - mx, z - mz) || 1; up.push(corner(x, top(x, z), z, tilt[0] + (x - mx) / l * round, 1, tilt[1] + (z - mz) / l * round, u, v, layer, shade, warm, wear)); }
    for (let i = 1; i < n - 1; i++) face(up[0]!, up[i]!, up[i + 1]!);
    for (let i = 0; i < n; i++) {
      const a = poly[i]!, b = poly[(i + 1) % n]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ox = (b[1] - a[1]) / l * turn, oz = -(b[0] - a[0]) / l * turn; if (ox * 0.71 + oz * 0.71 < -0.2) continue; // looks away from whoever looks
      const q = [a, b].flatMap(([x, z]) => { const [u, v] = at(x, z), y = top(x, z); return [corner(x, y, z, ox, 0.35, oz, u, v, layer, shade * 0.6, warm, 0), corner(x, y - deep, z, ox, 0.1, oz, u, v, layer, shade * 0.25, warm, layer === DEAL ? -0.12 : -1)]; });
      if (turn > 0) idx.push(q[0]!, q[2]!, q[1]!, q[1]!, q[2]!, q[3]!); else idx.push(q[0]!, q[1]!, q[2]!, q[1]!, q[3]!, q[2]!);
    }
  };

  // ---- boards. A strip runs right through the place; where the floor stops, drops under water or is of something else it is cut.
  const holes: number[][] = [], swap = (u: number, v: number): P2 => (across ? [u, v] : [v, u]), U0 = across ? x0 : z0, U1 = across ? x1 : z1, V0 = across ? z0 : x0, V1 = across ? z1 : x1;
  const what = (u: number, v: number) => { const [x, z] = swap(u, v), c = cell(x, z); if (c < 0) return 0; const k = kinds[c]!; return k === BOARD || k === STAGE ? k * 4 + (low(c) < -0.01 ? 2 : 0) + (fresh[c] ? 1 : 0) : 0; };
  const board = (u0: number, u1: number, v0: number, v1: number, key: number, broken0: boolean, broken1: boolean, strip: number) => {
    const stage = key >> 2 === STAGE, base = key & 2 ? -0.2 : 0, um = (u0 + u1) / 2, vm = (v0 + v1) / 2, [mx, mz] = swap(um, vm), g = stage ? rng.range(0.003, 0.008) : -0.0016;
    const age = clouds(mx * 0.16 + 40, mz * 0.16 + 9), fine = (key & 1) !== 0 && strip % 3 === 1, mended = !fine && rng.chance(age > 0.60 ? 0.13 : 0.015), sunk = rng.chance(0.07) ? rng.range(0.004, 0.012) : 0;
    const top = base + HIGHEST - 0.001 - noise(mx * 0.5, mz * 0.5) * 0.007 - rng.range(0, 0.005) - sunk, lean = rng.range(-1, 1) * (rng.chance(0.12) ? 0.030 : 0.010), rise = rng.range(-1, 1) * (rng.chance(0.10) ? 0.006 : 0.0015);
    const shade = fine ? 1 : mended ? rng.range(0.78, 0.95) : clamp(0.42 + rng.range(-0.34, 0.34) + (age - 0.5) * 0.5, 0, 1), warm = fine ? 0.95 : mended ? rng.range(0.6, 0.9) : stage ? rng.range(0, 0.35) : rng.range(0.1, 0.75);
    const pick = rng.int(0, 8), flip = rng.chance(0.5) ? -1 : 1, from = Math.round(rng.range(0, 4)) * 0.5 - (u0 % 0.5) + 2, wide = v1 - v0, start = (u0 - U0 + from) * 0.5 % 15 + 0.5; // once for the whole board, or it wraps in the middle of one
    const at = (x: number, z: number): P2 => { const u = across ? x : z, v = across ? z : x; return [start + (u - u0) * 0.5, (pick * 0.25 + 0.004 + clamp((v - vm) / wide * flip + 0.5, 0, 1) * 0.242) / 2]; };
    const h = (x: number, z: number) => Math.min(base + HIGHEST, top + ((across ? z : x) - vm) * lean + ((across ? x : z) - um) / Math.max(0.5, u1 - u0) * 2 * rise);
    const poly: P2[] = [], end = (u: number, s: number, torn: boolean) => { const a = u - s * g; if (!torn) { poly.push(swap(a, vm - s * (wide / 2 - g)), swap(a, vm + s * (wide / 2 - g))); return; } for (const [k, o] of [[-1, 0.06], [-0.4, 0.14], [0.2, 0.05], [0.55, 0.16], [1, 0.03]] as const) poly.push(swap(a - s * rng.range(0, o), vm + s * k * (wide / 2 - g))); };
    end(u0, -1, broken0); end(u1, 1, broken1);
    // The picture may not run past its sixteen bits: no board is longer than 15 m, and none starts far in.
    slab(poly, h, 0.05, DEAL, shade, warm, stage ? 0.4 : 0.8, at, across ? [0, -lean] : [-lean, 0]);
  };
  for (let v = V0, strip = 0; v < V1; strip++) {
    const wide = Math.min(V1 - v, [0.21, 0.235, 0.18, 0.255, 0.22][rng.int(0, 5)]! * (place === 'causeway' || place === 'lamphead' || place === 'stage' ? 1.18 : 1)), a = v, b = v + wide, mid = Math.floor(b - 1e-6) > Math.floor(a) ? Math.floor(b - 1e-6) : 0; v = b;
    // Where a strip lies over the border of two cells that differ it is ripped down the middle.
    const parts: [number, number, (u: number) => number][] = [], ka = (u: number) => what(u + 0.5, a + 1e-4), kb = (u: number) => what(u + 0.5, b - 1e-4);
    if (mid) parts.push([a, b, (u) => (ka(u) === kb(u) ? ka(u) : 0)], [a, mid, (u) => (ka(u) !== kb(u) ? ka(u) : 0)], [mid, b, (u) => (ka(u) !== kb(u) ? kb(u) : 0)]); else parts.push([a, b, ka]);
    for (const [p0, p1, key] of parts) {
      if (p1 - p0 < 0.012) continue;
      for (let u = U0; u < U1;) {
        const k = key(u); if (!k) { u++; continue; }
        let to = u + 1; while (to < U1 && key(to) === k) to++;
        let first = rng.range(0.4, 3.4);
        for (let s = u; s < to - 0.01;) {
          let e = Math.min(to, U0 + Math.round((s + first - U0) * 2) / 2); first = rng.range(1.5, 4.6); if (e - s < 0.45) e = Math.min(to, s + 0.5); if (to - e < 0.7) e = to;
          const [mx, mz] = swap((s + e) / 2, (p0 + p1) / 2), rot = clouds(mx * 0.23 + 7, mz * 0.23 + 2), out = k >> 2 === STAGE ? 0.022 : 0.009;
          // One is gone, or has broken through and hangs into the dark at both ends. Never beside an edge: there it would look like a mistake.
          if (!(k & 3) && p1 - p0 > 0.15 && toEdge(mx, mz) > 1.2 && rng.chance(rot > 0.60 ? 0.13 : out)) {
            const l = e - s, c0 = s + l * rng.range(0.1, 0.5), c1 = Math.min(e - 0.2, c0 + rng.range(0.3, 1.1)); holes.push(across ? [c0, p0, c1, p1] : [p0, c0, p1, c1]);
            if (c0 - s > 0.25) board(s, c0, p0, p1, k, false, true, strip); if (e - c1 > 0.25) board(c1, e, p0, p1, k, true, false, strip);
          } else board(s, e, p0, p1, k, false, false, strip);
          s = e;
        }
        u = to;
      }
    }
  }

  // ---- the yard: flags from the way in round the pump, setts in rows that sag between them, a gutter
  const covW = (x1 - x0) * COV, covH = (z1 - z0) * COV, covered = place === 'yard' ? new Uint8Array(covW * covH) : null;
  const stone = (cx: number, cz: number, hw: number, hd: number, turn: number, top: number, shade: number, warm: number, big: boolean) => {
    const c = Math.cos(turn), s = Math.sin(turn), j = big ? 0.02 : 0.007, poly: P2[] = [], cr = big ? 0.05 : 0.028;
    for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const a = px * hw + rng.range(-j, j), b = pz * hd + rng.range(-j, j); if (!big) { poly.push([cx + a * c - b * s, cz + a * s + b * c]); continue; } for (const [e, f] of [[a - px * cr, b], [a, b - pz * cr]] as const) poly.push([cx + e * c - f * s, cz + e * s + f * c]); }
    const ou = rng.range(0.5, 1.5), ov = rng.range(0.5, 1.5), r = rng.range(0, 6.28), cc = Math.cos(r) * 0.5, ss = Math.sin(r) * 0.5, tx = rng.range(-0.03, 0.03) * (big ? 0.4 : 1), tz = rng.range(-0.03, 0.03) * (big ? 0.4 : 1), base = low(cell(cx, cz));
    const hull = big ? around(poly, cx, cz) : poly;
    slab(hull, (x, z) => base + Math.min(HIGHEST, top + (x - cx) * tx + (z - cz) * tz), 0.05, SETT, shade, warm, 1, (x, z) => [(x - cx) * cc - (z - cz) * ss + ou, (x - cx) * ss + (z - cz) * cc + ov], [-tx, -tz], big ? 0.10 : 0.42);
    if (covered) { const r2 = Math.max(hw, hd) * 1.42; for (let b = Math.max(0, Math.floor((cz - r2 - z0) * COV)); b < Math.min(covH, (cz + r2 - z0) * COV); b++) for (let a = Math.max(0, Math.floor((cx - r2 - x0) * COV)); a < Math.min(covW, (cx + r2 - x0) * COV); a++) { const dx = x0 + (a + 0.5) / COV - cx, dz = z0 + (b + 0.5) / COV - cz; if (Math.abs(dx * c + dz * s) < hw && Math.abs(-dx * s + dz * c) < hd) covered[b * covW + a] = 1; } }
  };
  if (covered) {
    // Two courses of flags the way everybody walks, one across the other, and a ring about the pump that both end at.
    const R0 = 1.7, R1 = 2.75, flagsOk = (x: number, z: number) => { const c = cell(x, z); return c >= 0 && kinds[c] === YARD; };
    for (let r = R0, ring = 0; r < R1; r += 0.52, ring++) { const n = Math.round(6.283 * (r + 0.26) / 0.82), a0 = rng.range(0, 6); for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283, x = hx + Math.cos(a) * (r + 0.26), z = hz + Math.sin(a) * (r + 0.26); if (flagsOk(x, z)) stone(x, z, 0.245, 3.1416 * (r + 0.16) / n - 0.012, a, -0.008 - rng.range(0, 0.008), rng.range(0.45, 1), rng.next(), true); } }
    for (const way of [0, 1]) for (const lane of [-0.46, 0.46]) for (const side of [-1, 1]) for (let u = R1 + 0.05; u < 15;) { const l = rng.range(0.62, 1.15), v = lane + rng.range(-0.02, 0.02), c = side * (u + l / 2), x = way ? hx + c : hx + v, z = way ? hz + v : hz + c; u += l; if (flagsOk(x, z) && !rng.chance(0.04)) stone(x, z, way ? l / 2 - 0.012 : 0.44, way ? 0.44 : l / 2 - 0.012, rng.range(-0.012, 0.012), -0.006 - noise(x * 0.5, z * 0.5) * 0.014 - rng.range(0, 0.008), rng.range(0.40, 1), rng.next(), true); }
    const free = (x: number, z: number, r: number) => { for (let k = 0; k < 5; k++) { const a = k * 1.5708 + 0.785, q = k === 4 ? 0 : r, X = Math.floor((x + Math.cos(a) * q - x0) * COV), Z = Math.floor((z + Math.sin(a) * q - z0) * COV); if (X >= 0 && Z >= 0 && X < covW && Z < covH && covered[Z * covW + X]) return false; } return true; };
    const ROW = 0.172;
    for (let j = 0, z = z0; z < z1; j++, z += ROW) for (let x = x0 - rng.range(0, 0.2); x < x1;) {
      const long = rng.range(0.19, 0.31), mx = x + long / 2, sag = (q: number) => z + ROW / 2 + (noise(q * 0.33, z * 0.22) - 0.5) * 1.1 + (noise(q * 1.5 + 9, z * 1.1) - 0.5) * 0.06, Z = sag(mx); x += long; const c = cell(mx, Z);
      if (c < 0 || kinds[c] !== YARD || !free(mx, Z, ROW * 0.36) || rng.chance(0.016)) continue;
      stone(mx, Z, long / 2 - rng.range(0.006, 0.011), ROW / 2 - rng.range(0.005, 0.010), Math.atan2(sag(mx + 0.1) - sag(mx - 0.1), 0.2) + rng.range(-0.05, 0.05), -0.006 - noise(mx * 0.7, Z * 0.7) * 0.016 - rng.range(0, 0.010), rng.next() * 0.8, rng.next(), false);
    }
  }
  // Under all of it the dark: joists and river, or trodden earth.
  for (let z = z0; z < z1; z += 1) for (let x = x0; x < x1; x += 1) { const c = cell(x, z); if (c < 0) continue; const yard = kinds[c] === YARD, y = low(c) - (yard ? 0.036 : 0.17), l = yard ? SETT : 9, q = [[x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1]].map(([a, b]) => corner(a!, y, b!, 0, 1, 0, (x % 16 + a! - x) * 0.5 + 0.5, (z % 16 + b! - z) * 0.5 + 0.5, l, yard ? 0.12 : 0, yard ? 0.8 : 0.3, yard ? -0.35 : -0.8)); face(q[0]!, q[1]!, q[2]!); face(q[0]!, q[2]!, q[3]!); }

  // ---- what lies about: pages where somebody writes, leaves where a door stands open
  const solids = d.solids, clear = (x: number, z: number) => { const c = cell(x, z); if (c < 0 || wetCell(c)) return false; if (solids) for (let i = 0; i < solids.length; i += 5) if (solidDistance(solids, i, x, z) < 0.05) return false; for (const h of holes) if (x > h[0]! - 0.1 && x < h[2]! + 0.1 && z > h[1]! - 0.1 && z < h[3]! + 0.1) return false; return true; };
  let laid = 0;
  const page = (x: number, z: number) => {
    if (!clear(x, z)) return; const which = rng.int(0, 22), wideOne = which >= 20, col = wideOne ? (which - 20) * 2 : which % 4, row = wideOne ? 2 : (which >> 2) % 2, k = rng.range(0.62, 0.78), w = (wideOne ? 0.90 : 0.36) * k, h = 0.46 * k, a = rng.range(0, 6.283), c = Math.cos(a), s = Math.sin(a), y0 = 0.0006 + (laid++ % 5) * 0.0007, base = pos.length / 3, n = 3;
    const curl = [rng.next(), rng.next(), rng.next(), rng.next()].map((q) => q * q * q * 0.045), torn = !wideOne && rng.chance(0.25), at0 = [wideOne ? 0.05 : 0.07, 0.02] as const;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      let u = i / n; const v = j / n; if (torn && i === n) u = 0.62 + rng.range(-0.1, 0.1);
      const lift = curl[0]! * Math.pow(Math.max(0, 1 - u - v), 2) * 2.4 + curl[1]! * Math.pow(Math.max(0, u - v), 2) * 2.4 + curl[2]! * Math.pow(Math.max(0, u + v - 1), 2) * 2.4 + curl[3]! * Math.pow(Math.max(0, v - u), 2) * 2.4, px = (u - 0.5) * w, pz = (v - 0.5) * h;
      corner(x + px * c - pz * s, y0 + Math.min(0.030, lift * 0.5), z + px * s + pz * c, 0, 1, 0, (col * 0.5 + at0[0] + u * (wideOne ? 0.90 : 0.36)) / 2, (row * 0.5 + at0[1] + v * 0.46) / 2, SHEETS, rng.range(0.55, 0.62) + lift * 8, 0.5, 0);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = base + j * (n + 1) + i; if (torn && i === n - 1 && j === 0) continue; face(q, q + 1, q + n + 2); face(q, q + n + 2, q + n + 1); }
  };
  const leaf = (x: number, z: number) => {
    if (!clear(x, z)) return; const a = rng.range(0, 6.283), c = Math.cos(a), s = Math.sin(a), l = rng.range(0.055, 0.105), w = l * rng.range(0.28, 0.52), k = rng.int(0, 16), bend = rng.range(0.006, 0.020), base = pos.length / 3, y = 0.001;
    for (const [u, v] of [[-1, 0], [-0.35, 1], [0.35, 0.8], [1, 0], [0.35, -0.8], [-0.35, -1], [0, 0]] as const) corner(x + u * l * c - v * w * s, y + (v * v) * bend + (u > 0.9 ? bend : 0), z + u * l * s + v * w * c, -v * 0.3 * -s, 1, -v * 0.3 * c, ((k % 8) + 0.5 + u * 0.46) * 0.125, 0.75 + ((k >> 3) + 0.5 + v * 0.42) * 0.125, SHEETS, rng.range(0.45, 0.6), 0.5, 0);
    for (let i = 0; i < 6; i++) face(base + 6, base + i, base + (i + 1) % 6);
  };
  const stands: P2[] = [];
  for (let i = 0; i < P.count; i++) { const n = pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!; if (cell(x, z) < 0 || !WRITES.test(n)) continue; stands.push([x, z]); for (let k = rng.int(0, 4); k > 0; k--) { const a = rng.range(0, 6.283), r = rng.range(0.6, 1.7); page(x + Math.cos(a) * r, z + Math.sin(a) * r); } }
  // A pile that has been dropped, and what the draught made of it.
  const drops = place === 'longroom' ? 5 : place === 'infants' ? 3 : place === 'cloaks' ? 1 : 0;
  for (let k = 0; k < drops; k++) { const x = hall.x + rng.range(1.5, hall.w - 1.5), z = hall.z + rng.range(1.5, hall.d - 1.5), a = rng.range(0, 6.28); for (let i = 0; i < 13; i++) { const t = i / 13 * 2.6, q = rng.range(-0.1, 0.1) + (rng.next() - 0.5) * t * 0.7; page(x + Math.cos(a) * t - Math.sin(a) * q, z + Math.sin(a) * t + Math.cos(a) * q); } }
  const wind = place === 'yard' ? 34 : place === 'stage' ? 22 : place === 'causeway' ? 14 : place === 'lamphead' ? 18 : 9;
  for (let k = 0; k < wind; k++) {
    // They gather along whatever stops them.
    let x = x0 + rng.next() * (x1 - x0), z = z0 + rng.next() * (z1 - z0); for (let t = 0; t < 14 && (cell(x, z) < 0 || toEdge(x, z) > 1.3); t++) { x = x0 + rng.next() * (x1 - x0); z = z0 + rng.next() * (z1 - z0); }
    const wide = rng.range(0.3, 1.1); for (let i = rng.int(5, 20); i > 0; i--) { const a = rng.range(0, 6.283), q = wide * Math.sqrt(rng.next()); leaf(x + Math.cos(a) * q * 1.5, z + Math.sin(a) * q); }
  }

  // ---- the sheet
  const sw = Math.ceil((x1 - x0) * PER / 2) * 2, sh = Math.ceil((z1 - z0) * PER / 2) * 2, sheet = new Uint8Array(sw * sh * 4), chalk = new Float32Array(sw * sh), ink = new Float32Array(sw * sh), dark = new Float32Array(sw * sh).fill(1), dirt = new Float32Array(sw * sh);
  const over = (cx: number, cz: number, r: number, how: (x: number, z: number, i: number) => void) => { for (let b = Math.max(0, Math.floor((cz - r - z0) * PER)); b < Math.min(sh, (cz + r - z0) * PER); b++) for (let a = Math.max(0, Math.floor((cx - r - x0) * PER)); a < Math.min(sw, (cx + r - x0) * PER); a++) how(x0 + (a + 0.5) / PER, z0 + (b + 0.5) / PER, b * sw + a); };
  const mark = (ax: number, az: number, bx: number, bz: number, thick = 0.008, much = 1) => { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9; over((ax + bx) / 2, (az + bz) / 2, Math.sqrt(l2) / 2 + 0.16, (x, z, i) => { const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), s = Math.hypot(x - ax - dx * t, z - az - dz * t), v = clamp(1 - (s - thick) / 0.052, 0, 1) * much; if (v > chalk[i]!) chalk[i] = v; }); };
  const circle = (cx: number, cz: number, r: number, thick: number, much: number) => { const n = Math.round(r * 9); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, q = r + Math.sin(i * 1.7) * 0.03, p = r + Math.sin((i + 1) * 1.7) * 0.03; if (Math.sin(i * 0.9 + r) > -0.93) mark(cx + Math.cos(a) * q, cz + Math.sin(a) * q, cx + Math.cos(b) * p, cz + Math.sin(b) * p, thick, much); } };
  /** A line that reads from where one looks: along the picture's own way across, which is x with -z; so along whichever axis the hall has, turned by eighths. */
  const say = (text: string, x: number, z: number, size: number, turn: number, much = 1, thick = 0.004) => { const c = Math.cos(turn), s = Math.sin(turn); write(text, rng.range(0, 99), (px, py, qx, qy) => mark(x + (px * c - py * s) * size, z + (-px * s - py * c) * size, x + (qx * c - qy * s) * size, z + (-qx * s - qy * c) * size, thick, much)); };
  const tally = (x: number, z: number, size: number, turn: number) => { const c = Math.cos(turn), s = Math.sin(turn), at = (u: number, v: number): P2 => [x + (u * c - v * s) * size, z + (-u * s - v * c) * size]; for (let i = 0; i < 9; i++) { const u = i * 0.22 + (i > 4 ? 0.24 : 0) + rng.range(-0.02, 0.02); if (i === 4) { mark(...at(-0.12, 0.15), ...at(0.80, 0.85)); continue; } mark(...at(u, rng.range(0, 0.06)), ...at(u + rng.range(-0.03, 0.05), 1 - rng.range(0, 0.06))); } };
  const Q = Math.PI / 4, lamp = d.lamps.find((l) => (l.place as string) === place);
  if (place === 'infants') {
    const stove = P.piece.indexOf(pieceNames.indexOf('stove')), cx = stove < 0 ? hx : P.x[stove]!, cz = stove < 0 ? hz : P.z[stove]!; circle(cx, cz, 4.5, 0.014, 0.95); circle(cx, cz, 4.72, 0.004, 0.8);
    for (let i = 0; i < 9; i++) { const a = -0.6 + i / 9 * 6.2832, x = cx + Math.cos(a) * 5.35, z = cz + Math.sin(a) * 5.35; say(NAMES[i]!, x - 0.55, z + 0.55, 0.58, Q, 0.95); }
    say('NINE GONE HOME', hall.x + (across ? 3.2 : 2), hall.z + hall.d - 1.2, 0.78, Q, 0.95, 0.008);
  } else if (place === 'longroom') {
    for (let i = 0; i < 9; i++) { const v = 4 + i * (Math.max(hall.w, hall.d) - 9) / 9; if (across) say(NAMES[i]!, hall.x + v, hz + 0.6, 0.60, Q, 0.9); else say(NAMES[i]!, hx - 0.6, hall.z + v, 0.60, Q, 0.9); }
    for (let k = 0; k < 3; k++) tally(hall.x + rng.range(2, hall.w - 4), hall.z + rng.range(3, hall.d - 3), 0.55, across ? 0 : Math.PI / 2 * (k % 2));
  } else if (place === 'yard') {
    tally(hx + 3.6, hz + 4.4, 0.8, Q); circle(hx - 5.2, hz + 3.4, 1.25, 0.010, 0.9); circle(hx - 5.2, hz + 3.4, 0.30, 0.006, 0.9); say('SIM', hx - 6.2, hz - 4.6, 0.8, Q, 0.9);
  } else if (place === 'cloaks') { for (let i = 0; i < 6; i++) tally(hall.x + rng.range(2, hall.w - 4), hall.z + rng.range(2, hall.d - 2), rng.range(0.35, 0.55), Q * rng.int(0, 3)); }
  else if (place === 'lamphead' && lamp === undefined) { circle(hx, hz, 2.1, 0.010, 0.8); }
  if (place === 'causeway') say('ONE TO GO', hx - 2.2, hz + 1.6, 0.7, Q, 0.9);
  // Ink: round where people write, drips on the way to the well, and one bottle that went over.
  const blot = (x: number, z: number, r: number, k = 1) => over(x, z, r * 1.9 + 0.1, (X, Z, i) => { const dx = X - x, dz = Z - z, q = Math.hypot(dx, dz) / (r * (1 + (noise(X * 6 + 3, Z * 6) - 0.5) * 0.9 + (noise(X * 2 + 3, Z * 2) - 0.5) * 0.5)); ink[i] = Math.max(ink[i]!, clamp((1.5 - q) * 1.0, 0, 1) * k); });
  for (const [x, z] of stands) { for (let k = rng.int(1, 6); k > 0; k--) { const a = rng.range(0, 6.28), r = rng.range(0.3, 1.3); blot(x + Math.cos(a) * r, z + Math.sin(a) * r, rng.range(0.02, 0.05) + (rng.chance(0.16) ? rng.range(0.05, 0.16) : 0)); } if (rng.chance(0.12)) { let a = rng.range(0, 6.28), X = x + Math.cos(a) * 0.7, Z = z + Math.sin(a) * 0.7; blot(X, Z, rng.range(0.25, 0.42)); for (let i = 0; i < 26; i++) { a += rng.range(-0.25, 0.25); X += Math.cos(a) * 0.13; Z += Math.sin(a) * 0.13; blot(X, Z, rng.range(0.02, 0.05) * (1.5 - i / 26)); } } }
  if (solids) for (let k = 0; k < solids.length; k += 5) { const r = Math.max(solids[k + 2]!, solids[k + 3]!) * 1.3; if (cell(solids[k]!, solids[k + 1]!) < 0) continue; over(solids[k]!, solids[k + 1]!, r + 1.0, (x, z, i) => { const q = solidDistance(solids, k, x, z); dark[i] = dark[i]! * (1 - 0.66 * Math.exp(-Math.max(0, q) / 0.22)); dirt[i] = Math.max(dirt[i]!, 0.45 * Math.exp(-Math.max(0, q) / 0.3)); }); }
  for (const h of holes) over((h[0]! + h[2]!) / 2, (h[1]! + h[3]!) / 2, Math.max(h[2]! - h[0]!, h[3]! - h[1]!) / 2, (x, z, i) => { if (x > h[0]! && x < h[2]! && z > h[1]! && z < h[3]!) { dirt[i] = 1; dark[i] = 0.08; chalk[i] = 0; ink[i] = 0; } });
  // Out of doors it has rained since morning.
  const open = place === 'yard' || place === 'stage' || place === 'causeway' || place === 'lamphead', rain: P2 = place === 'yard' ? [0.44, 0.60] : open ? [0.47, 0.62] : [0.66, 0.80];
  const board0 = P.piece.indexOf(pieceNames.indexOf('blackboard')), dusty = board0 >= 0 && cell(P.x[board0]! + Math.sin(P.rot[board0]!), P.z[board0]! + Math.cos(P.rot[board0]!)) >= 0 ? [P.x[board0]!, P.z[board0]!] as const : null;
  for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) {
    const x = x0 + (a + 0.5) / PER, z = z0 + (b + 0.5) / PER, i = b * sw + a, o = i * 4, c = cell(x, z); if (c < 0) { sheet[o] = 128; sheet[o + 3] = 60; continue; }
    const near = toEdge(x, z), foot = Math.exp(-near / 0.38), wet = clouds(x * 0.30 + 90, z * 0.30 + 12), rub = clouds(x * 0.7 + 20, z * 0.7 + 4), rose = low(c) < -0.01 ? 1 : 0;
    // Dust lies where the board was wiped, and in a film over everything indoors that nobody has walked through.
    const film = open ? 0 : 0.30 * smooth(0.48, 0.72, clouds(x * 0.4 + 9, z * 0.4 + 70)) + (dusty ? 0.42 * Math.exp(-Math.hypot(x - dusty[0], z - dusty[1]) / 1.6) : 0);
    const c1 = Math.max(chalk[i]! * (1 - smooth(0.54, 0.76, rub) * 0.55), film), k1 = ink[i]!;
    sheet[o] = clamp(128 + (k1 > 0.02 && k1 >= c1 * 0.7 ? -k1 * 127 : c1 * 127), 0, 255);
    sheet[o + 1] = clamp(Math.max(smooth(rain[0], rain[1], wet + (noise(x * 2.3, z * 2.3) - 0.5) * 0.06) * 0.86, rose * 0.62), 0, 1) * 255;
    sheet[o + 2] = clamp(Math.max(dirt[i]!, foot * (0.55 + clouds(x * 1.2, z * 1.2) * 0.8)) + smooth(0.50, 0.74, clouds(x * 0.45 + 50, z * 0.45)) * 0.45, 0, 1) * 255;
    sheet[o + 3] = clamp(dark[i]! * (1 - (open ? 0.35 : 0.62) * foot), 0.05, 1) * 255;
  }

  const TILE = tileOf(d), wide = Math.ceil((x1 - x0) / TILE), rows = Math.ceil((z1 - z0) / TILE), squares: number[][] = Array.from({ length: wide * rows }, () => []);
  // A board belongs to the square its first corner lies in, and reaches out of it: so the squares are asked by the middle of each triangle, and long ones are cut.
  for (let i = 0; i < idx.length; i += 3) split(idx[i]!, idx[i + 1]!, idx[i + 2]!, 0);
  function split(a: number, b: number, c: number, deep: number) {
    const lx = (p: number, q: number) => Math.hypot(pos[p * 3]! - pos[q * 3]!, pos[p * 3 + 2]! - pos[q * 3 + 2]!), ab = lx(a, b), bc = lx(b, c), ca = lx(c, a), most = Math.max(ab, bc, ca);
    if (most > 5 && deep < 3) { const [p, q, r] = most === ab ? [a, b, c] : most === bc ? [b, c, a] : [c, a, b], m = halfway(p, q); split(p, m, r, deep + 1); split(m, q, r, deep + 1); return; }
    const x = (pos[a * 3]! + pos[b * 3]! + pos[c * 3]!) / 3, z = (pos[a * 3 + 2]! + pos[b * 3 + 2]! + pos[c * 3 + 2]!) / 3;
    squares[clamp(Math.floor((z - z0) / TILE), 0, rows - 1) * wide + clamp(Math.floor((x - x0) / TILE), 0, wide - 1)]!.push(a, b, c);
  }
  function halfway(p: number, q: number) { const m = (l: number[], n: number, k: number) => (l[p * n + k]! + l[q * n + k]!) / 2; return corner(m(pos, 3, 0), m(pos, 3, 1), m(pos, 3, 2), m(nor, 3, 0), m(nor, 3, 1), m(nor, 3, 2), m(tex, 2, 0), m(tex, 2, 1), sto[p * 4]!, m(sto, 4, 1), m(sto, 4, 2), m(sto, 4, 3)); }
  const parts: Square[] = [], mine = new Int32Array(pos.length / 3).fill(-1);
  squares.forEach((q, i) => {
    if (!q.length) return; const cx = x0 + ((i % wide) + 0.5) * TILE, cz = z0 + (Math.floor(i / wide) + 0.5) * TILE, had: number[] = [], index = new Uint16Array(q.length);
    q.forEach((c, k) => { if (mine[c]! < 0) { mine[c] = had.length; had.push(c); } index[k] = mine[c]!; });
    const n = had.length, position = new Int16Array(n * 3), normal = new Int8Array(n * 3), uv = new Uint16Array(n * 2), st = new Uint8Array(n * 4); if (n > 65535) throw new Error('too many corners in a square of floor');
    had.forEach((c, k) => {
      mine[c] = -1; const a = c * 3, b = k * 3, e = c * 4, f = k * 4;
      position[b] = Math.round((pos[a]! - cx) / PACK.reach * 32767); position[b + 1] = Math.round(pos[a + 1]! / PACK.reach * 32767); position[b + 2] = Math.round((pos[a + 2]! - cz) / PACK.reach * 32767);
      for (let j = 0; j < 3; j++) normal[b + j] = Math.round(nor[a + j]! * 127);
      uv[k * 2] = Math.round(tex[c * 2]! / PACK.uv * 65535); uv[k * 2 + 1] = Math.round(tex[c * 2 + 1]! / PACK.uv * 65535);
      st[f] = sto[e]!; st[f + 1] = Math.round(sto[e + 1]! * 255); st[f + 2] = Math.round(sto[e + 2]! * 127.5); st[f + 3] = Math.round((sto[e + 3]! + 1) * 127.5);
    });
    parts.push({ x: cx, z: cz, position, normal, uv, stone: st, index });
  });
  return { parts, x: x0, z: z0, w: sw / PER, d: sh / PER, sheet, sheetW: sw, sheetH: sh, near: new Uint8Array(4), nearW: 2, nearH: 2, instead, place, per: PER, tile: TILE };
}
/** Corners in order round a middle. */
const around = (p: readonly P2[], cx: number, cz: number): P2[] => [...p].sort((a, b) => Math.atan2(a[1] - cz, a[0] - cx) - Math.atan2(b[1] - cz, b[0] - cx));
