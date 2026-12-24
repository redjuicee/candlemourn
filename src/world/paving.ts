import { Rng, clamp, smooth } from '../core/math.ts';
import { solidDistance } from './build.ts';
import type { DungeonData } from './types.ts';

/**
 * The floor of the Pouring Hall, stone by stone. Elsewhere in the abbey a floor is one square of flags put down again and again; here every
 * stone is its own: worn flags in uneven courses, some split, sunk, tilted or gone; cobbles where the vats stand and wherever somebody mended
 * the flags with what there was; a brick channel down the hall; trodden earth under all of it. And a sheet that says, twenty times to the
 * metre, how high wax and water stand there: they fill what is low first, so the stones themselves decide where a pool ends.
 *
 * For the eye only: made while loading, from the plan and its seed, by its own dice. Nobody walks on it; the floor of the rules is flat.
 */
export interface Paving {
  /** The triangles in squares of TILE metres, so that only those in the picture are drawn: first corner, count, and the middle of the square. */
  parts: { from: number; count: number; x: number; z: number }[];
  /** A corner, 24 bytes: x, y, z / nx, ny, nz as signed bytes / u, v in 65535ths of PACK.uv / layer (as it is), shade, half its warmth, wear from -1 to 1: bytes. */
  position: Float32Array; normal: Int8Array; uv: Uint16Array; stone: Uint8Array; index: Uint32Array;
  /** Metres: where the sheet begins and how large it is. */
  x: number; z: number; w: number; d: number;
  /** Four bytes a texel: how high wax stands, how high water stands (`level`), soot and dirt, and how open the place is (255 is wide open). */
  sheet: Uint8Array; sheetW: number; sheetH: number;
  /** One byte for two by two of those: the highest that wax or water could come from anywhere within reach of the place (`level`). Whatever lies higher is bare stone, and nobody has to ask. */
  near: Uint8Array; nearW: number; nearH: number;
  /** 1 for every floor piece of the plan this takes the place of. */
  instead: Uint8Array;
}
/** Layers of the abbey's own textures (tools/art/layout.py). */
export const FLAG = 8, GRIT = 9, POUR = 10, FURNACE = 11;
/** How many times the picture may repeat over one stone, for its corners' sixteen bits. */
export const PACK = { uv: 32 } as const;
/** Side of a square that is drawn or not, metres. */
export const TILE = 9;
/** Texels to a metre. */
const PER = 20;
/** A byte of level in metres: 0 is under every stone. */
export const LEVEL = { low: -0.075, span: 0.125 } as const;
const byLevel = (m: number) => clamp((m - LEVEL.low) / LEVEL.span, 0, 1) * 255;
/** How far over its own level wax and water still change what a pixel looks like: the wax's own grain, the damp that climbs a stone. Metres. */
const NEAR = { wax: 0.006, water: 0.031 } as const;
/** How deep the earth lies under the stones. */
const BED = -0.062;
/** Nothing of a stone stands higher than this. */
const HIGHEST = -0.004;
/** How wide a course of flags may be. */
const DEEP = [0.62, 0.74, 0.86, 0.98, 1.12] as const;

type P2 = [number, number];
const hash = (x: number, z: number) => { let h = (Math.imul(x, 374761393) + Math.imul(z, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Value noise, 0..1. */
export function noise(x: number, z: number): number {
  const X = Math.floor(x), Z = Math.floor(z), a = x - X, b = z - Z, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), p = hash(X, Z), q = hash(X + 1, Z), r = hash(X, Z + 1), s = hash(X + 1, Z + 1);
  return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v;
}
const clouds = (x: number, z: number) => noise(x, z) * 0.55 + noise(x * 2.1 + 7, z * 2.1 + 3) * 0.28 + noise(x * 4.3 + 1, z * 4.3 + 9) * 0.17;

/** What is left of a convex outline on the left of a line through (px, pz) with direction (dx, dz). */
function cut(poly: P2[], px: number, pz: number, dx: number, dz: number, gap = 0): P2[] {
  const side = (q: P2) => (q[0] - px) * -dz + (q[1] - pz) * dx - gap, out: P2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!, sa = side(a), sb = side(b);
    if (sa >= 0) out.push(a);
    if ((sa >= 0) !== (sb >= 0)) { const t = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
function area(p: P2[]) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
const middle = (p: P2[]): P2 => { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; };

export function pave(d: DungeonData, place = 'pouring'): Paving | null {
  const { w: W, h: H, pieces: P, pieceNames } = d, rng = new Rng((Math.imul(d.seed, 2654435761) ^ 0x51ab) >>> 0), on = new Uint8Array(W * H), instead = new Uint8Array(P.count);
  // Only where the plan laid common slabs: a room off the hall with boards in it keeps them.
  let x0 = W, z0 = H, x1 = 0, z1 = 0;
  for (let i = 0; i < P.count; i++) {
    const n = pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!;
    if ((n !== 'floor_a' && n !== 'floor_b' && n !== 'floor_c') || (P.scale[i] || 1) !== 1 || Math.abs(P.y[i]!) > 0.015) continue;
    const room = d.roomOf[Math.floor(z - 0.5) * W + Math.floor(x - 0.5)] || d.roomOf[Math.floor(z) * W + Math.floor(x)]; if (!room || d.rooms[room - 1]!.place !== place) continue;
    instead[i] = 1;
    for (let b = -1; b < 1; b++) for (let a = -1; a < 1; a++) on[(Math.round(z) + b) * W + Math.round(x) + a] = 1;
    x0 = Math.min(x0, x - 1); x1 = Math.max(x1, x + 1); z0 = Math.min(z0, z - 1); z1 = Math.max(z1, z + 1);
  }
  if (x0 >= x1) return null;
  const at = (x: number, z: number) => { const X = Math.floor(x), Z = Math.floor(z); return X >= 0 && Z >= 0 && X < W && Z < H && on[Z * W + X] === 1; };
  /** Metres to where the floor ends, up to 2. */
  const toEdge = (x: number, z: number) => { let best = 2; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const X = Math.floor(x) + a, Z = Math.floor(z) + b; if (X >= 0 && Z >= 0 && X < W && Z < H && on[Z * W + X]) continue; const dx = Math.max(X - x, 0, x - X - 1), dz = Math.max(Z - z, 0, z - Z - 1), q = Math.sqrt(dx * dx + dz * dz); if (q < best) best = q; } return best; };
  const hall = d.rooms.filter((r) => r.place === place).reduce((a, r) => (r.w * r.d > a.w * a.d ? r : a)), alongX = hall.w >= hall.d;
  const vats: P2[] = [], candles: [number, number, number][] = [];
  for (let i = 0; i < P.count; i++) { const n = pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!; if (!at(x, z) && !/^drip/.test(n)) continue; if (n === 'vat') vats.push([x, z]); else if (P.y[i]! < 0.2 && (/^candles|^candelabrum/.test(n) || (/^drip/.test(n) && x > x0 - 1 && x < x1 + 1 && z > z0 - 1 && z < z1 + 1))) candles.push([x + Math.sin(P.rot[i]!) * (/^drip/.test(n) ? 0.35 : 0), z + Math.cos(P.rot[i]!) * (/^drip/.test(n) ? 0.35 : 0), /^drip/.test(n) ? 0.95 : 0.55]); }
  // The channel: along the hall, on the side of the vats' line that the camera looks at, bending as whoever laid it did.
  const mid = alongX ? hall.z + hall.d / 2 : hall.x + hall.w / 2, from = (alongX ? hall.x : hall.z) + 1.6, to = (alongX ? hall.x + hall.w : hall.z + hall.d) - 2.2;
  const lane = (u: number) => mid + 2.45 + Math.sin(u * 0.21 + d.seed) * 0.22, HALF = 0.145, KERB = 0.125;
  const inLane = (x: number, z: number) => { const u = alongX ? x : z, v = alongX ? z : x; return u > from - 0.1 && u < to + 0.1 ? Math.abs(v - lane(u)) : 9; };
  /** Above 0.5 there are cobbles: round the vats, and here and there where flags have been robbed. */
  const cobbled = (x: number, z: number) => { let k = 0; for (const v of vats) k = Math.max(k, 1.28 - (Math.hypot(x - v[0], z - v[1]) + (clouds(x * 0.8, z * 0.8) - 0.5) * 2.6) / 3.0); const patch = clouds(x * 0.23 + 31, z * 0.23 + 17); return Math.max(k, 0.5 + (patch - 0.63) * 6); };

  // ---- corners and triangles
  const pos: number[] = [], nor: number[] = [], tex: number[] = [], sto: number[] = [], idx: number[] = [];
  const corner = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, l: number, shade: number, warm: number, wear: number) => { const k = 1 / Math.hypot(nx, ny, nz); pos.push(x, y, z); nor.push(nx * k, ny * k, nz * k); tex.push(u, v); sto.push(l, shade, warm, wear); return pos.length / 3 - 1; };
  const COV = 25, covW = Math.ceil((x1 - x0) * COV), covH = Math.ceil((z1 - z0) * COV), covered = new Uint8Array(covW * covH);
  const cover = (p: P2[]) => {
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, z] of p) { a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, z); b1 = Math.max(b1, z); }
    for (let b = Math.max(0, Math.floor((b0 - z0) * COV)); b < Math.min(covH, (b1 - z0) * COV); b++) for (let a = Math.max(0, Math.floor((a0 - x0) * COV)); a < Math.min(covW, (a1 - x0) * COV); a++) {
      const x = x0 + (a + 0.5) / COV, z = z0 + (b + 0.5) / COV; let inside = true;
      for (let i = 0; inside && i < p.length; i++) { const q = p[i]!, r = p[(i + 1) % p.length]!; if ((r[0] - q[0]) * (z - q[1]) - (r[1] - q[1]) * (x - q[0]) < 0) inside = false; }
      if (inside) covered[b * covW + a] = 1;
    }
  };
  /**
   * One stone out of a convex outline: a foot in the earth, a worn arris, a face that lies as it has settled. `top` is how high, `tilt` how much
   * higher one side is than the other. Its picture is cut out of the endless face of stone at a place and an angle of its own.
   */
  const lay = (poly: P2[], want: number, tilt: number, o: { layer?: number; round?: number; arris?: number; dish?: number; shade?: number; warm?: number; scale?: number; plain?: boolean }) => {
    if (area(poly) < 0) poly.reverse();
    const top = Math.min(want, HIGHEST - tilt); // what the effects paint on the floor lies a hair above it
    if (area(poly) < 0.0012) return;
    const { layer = FLAG, round = 0.05, arris = 0.022, dish = 0.006, shade = 0.5, warm = 0.5, scale = 0.5, plain = false } = o, ring: P2[] = [];
    // Corners go first.
    if (round === 0) ring.push(...poly); else for (let i = 0; i < poly.length; i++) {
      const a = poly[(i + poly.length - 1) % poly.length]!, b = poly[i]!, c = poly[(i + 1) % poly.length]!, la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
      if (la < 1e-4 || lc < 1e-4) continue;
      const big = !plain && rng.chance(0.13) ? rng.range(1.5, 3.6) : rng.range(0.6, 1.3), ra = Math.min(la * 0.4, round * big * rng.range(0.7, 1.3)), rc = Math.min(lc * 0.4, round * big * rng.range(0.7, 1.3));
      const p: P2 = [b[0] + (a[0] - b[0]) / la * ra, b[1] + (a[1] - b[1]) / la * ra], q: P2 = [b[0] + (c[0] - b[0]) / lc * rc, b[1] + (c[1] - b[1]) / lc * rc];
      ring.push(p); if (!plain) ring.push([(p[0] + q[0]) / 2 * 0.7 + b[0] * 0.3, (p[1] + q[1]) / 2 * 0.7 + b[1] * 0.3]); ring.push(q);
      // Long sides are not straight, and something has been knocked out of them.
      if (!plain && lc > 0.38) for (let k = 1, n = Math.ceil(lc / 0.34); k < n; k++) { const t = (k + rng.range(-0.25, 0.25)) / n, bite = rng.chance(0.22) ? rng.range(0.02, 0.05) : rng.range(-0.005, 0.010), nx = -(c[1] - b[1]) / lc, nz = (c[0] - b[0]) / lc; ring.push([b[0] + (c[0] - b[0]) * t + nx * bite, b[1] + (c[1] - b[1]) * t + nz * bite]); }
    }
    const n = ring.length, [cx, cz] = middle(ring), way = rng.range(0, 6.283), tx = Math.cos(way) * tilt, tz = Math.sin(way) * tilt, turn = rng.range(0, 6.283), c = Math.cos(turn) * scale, s = Math.sin(turn) * scale, ou = rng.next(), ov = rng.next();
    let size = 0.05; for (const q of ring) size = Math.max(size, Math.hypot(q[0] - cx, q[1] - cz));
    const y = (x: number, z: number) => top + ((x - cx) * tx + (z - cz) * tz) / size, U = (x: number, z: number) => (x * c - z * s) + ou, V = (x: number, z: number) => (x * s + z * c) + ov, base = pos.length / 3, nx0 = -tx / size, nz0 = -tz / size;
    const u0 = Math.floor(Math.min(...ring.map((q) => U(q[0], q[1])))) - 1, v0 = Math.floor(Math.min(...ring.map((q) => V(q[0], q[1])))) - 1, Uo = (x: number, z: number) => U(x, z) - u0, Vo = (x: number, z: number) => V(x, z) - v0;
    for (let i = 0; i < n; i++) {
      const [x, z] = ring[i]!, a = ring[(i + n - 1) % n]!, b = ring[(i + 1) % n]!, tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ox = (b[1] - a[1]) / tl, oz = -(b[0] - a[0]) / tl, dl = Math.hypot(x - cx, z - cz) || 1, inX = x - (x - cx) / dl * Math.min(dl * 0.5, arris * 1.5) * 1, inZ = z - (z - cz) / dl * Math.min(dl * 0.5, arris * 1.5), h = y(x, z);
      corner(x + ox * 0.004, Math.min(BED, h - 0.03), z + oz * 0.004, ox, 0.25, oz, Uo(x + ox * 0.04, z + oz * 0.04), Vo(x + ox * 0.04, z + oz * 0.04), layer, shade, warm, -1);
      // A cobble or a brick is a dozen pixels wide: one shoulder in place of an arris and a rim, and what is round about it is in its normals.
      if (plain) { const sx = (x + inX) / 2, sz = (z + inZ) / 2; corner(sx, h - arris * 0.30, sz, nx0 + ox * 0.62, 0.78, nz0 + oz * 0.62, Uo(sx, sz), Vo(sx, sz), layer, shade, warm, 0.7); continue; }
      corner(x, h - arris * 0.62, z, ox * 0.9, 0.62, oz * 0.9, Uo(x, z), Vo(x, z), layer, shade, warm, 0.35);
      corner(inX, h, inZ, nx0 + ox * 0.16, 1, nz0 + oz * 0.16, Uo(inX, inZ), Vo(inX, inZ), layer, shade, warm, 1);
    }
    const m = corner(cx, y(cx, cz) - dish, cz, nx0, 1, nz0, Uo(cx, cz), Vo(cx, cz), layer, shade, warm, 0);
    if (plain) { for (let i = 0; i < n; i++) { const a = base + i * 2, b = base + ((i + 1) % n) * 2; idx.push(a, a + 1, b + 1, a, b + 1, b, a + 1, m, b + 1); } return; }
    for (let i = 0; i < n; i++) { const a = base + i * 3, b = base + ((i + 1) % n) * 3; idx.push(a, a + 1, b + 1, a, b + 1, b, a + 1, a + 2, b + 2, a + 1, b + 2, b + 1, a + 2, m, b + 2); }
  };

  // ---- flags, in courses along the hall
  const wander = (u: number, v: number): P2 => [(noise(u * 0.9, v * 0.9) - 0.5) * 0.17, (noise(u * 0.9 + 40, v * 0.9 + 40) - 0.5) * 0.17], put = (u: number, v: number): P2 => { const [a, b] = wander(u, v); return alongX ? [u + a, v + b] : [v + b, u + a]; };
  const U0 = (alongX ? x0 : z0) - 0.6, U1 = (alongX ? x1 : z1) + 0.6, V0 = (alongX ? z0 : x0) - 0.4, V1 = (alongX ? z1 : x1) + 0.4;
  const flagstone = (poly: P2[]) => {
    const [cx, cz] = middle(poly); if (!at(cx, cz)) return;
    const near = toEdge(cx, cz), size = area(poly);
    // Robbed, rotted or carried off.
    if (size < 0.5 && rng.chance(near < 1.2 ? 0.075 : 0.022)) return;
    cover(poly);
    const sunk = rng.chance(near < 1.6 ? 0.22 : 0.10) ? rng.range(0.014, 0.034) : 0, settled = -0.006 - noise(cx * 0.45, cz * 0.45) * 0.016;
    const shade = clamp(0.5 + (rng.next() - 0.5) * 0.95, 0, 1), warm = rng.next(), top = settled - rng.range(0, 0.010) - sunk, tilt = rng.chance(0.2) ? rng.range(0.008, 0.018) : rng.range(0.001, 0.007);
    if (size > 0.28 && rng.chance(0.17)) {
      // Broken where it lies. Every part has gone its own way since.
      let parts: P2[][] = [poly];
      for (let k = rng.int(1, 4); k > 0; k--) { const a = rng.range(0, 3.14159), g = rng.range(0.004, 0.011), next: P2[][] = [], big = parts.reduce((m, p) => (Math.abs(area(p)) > Math.abs(area(m)) ? p : m)), [mx, mz] = middle(big), q: P2 = [mx + rng.range(-0.14, 0.14), mz + rng.range(-0.14, 0.14)]; for (const p of parts) { if (p !== big) { next.push(p); continue; } const l = cut(p, q[0], q[1], Math.cos(a), Math.sin(a), g), r = cut(p, q[0], q[1], -Math.cos(a), -Math.sin(a), g); if (l.length > 2) next.push(l); if (r.length > 2) next.push(r); } parts = next; }
      for (const p of parts) { if (Math.abs(area(p)) < 0.035 && rng.chance(0.45)) continue; lay(p, top - rng.range(0, 0.016), rng.range(0.002, 0.014), { round: 0.022, arris: 0.013, dish: 0.002, shade: clamp(shade + rng.range(-0.06, 0.06), 0, 1), warm }); }
    } else lay(poly, top, tilt, { dish: rng.range(0.003, 0.012), arris: rng.range(0.018, 0.034), shade, warm });
  };
  for (let v = V0; v < V1;) {
    const deep = DEEP[rng.int(0, DEEP.length)]!;
    for (let u = U0 - rng.range(0, 0.8); u < U1;) {
      const long = rng.chance(0.08) ? rng.range(1.7, 2.1) : rng.range(0.62, 1.45), g = rng.range(0.010, 0.022), a = put(u + g, v + g), b = put(u + long - g, v + g), c = put(u + long - g, v + deep - g), e = put(u + g, v + deep - g);
      let poly: P2[] = alongX ? [a, b, c, e] : [e, c, b, a]; u += long;
      const [cx, cz] = middle(poly);
      if (cobbled(cx, cz) > 0.5 + rng.range(-0.05, 0.05)) continue;
      // The channel was cut through what lay there.
      const cu = alongX ? cx : cz, cv = alongX ? cz : cx, line = lane(cu), clear = HALF + KERB + 0.025;
      if (cu > from - 0.4 && cu < to + 0.4 && Math.abs(cv - line) < deep / 2 + clear) {
        const [dx, dz] = alongX ? [1, 0] : [0, -1], p = (s: number): P2 => (alongX ? [cu, line + s] : [line + s, cu]), lo = p(-clear), hi = p(clear);
        const one = cut(poly, hi[0], hi[1], dx, dz), two = cut(poly, lo[0], lo[1], -dx, -dz);
        if (one.length > 2 && Math.abs(area(one)) > 0.03) flagstone(one); if (two.length > 2 && Math.abs(area(two)) > 0.03) flagstone(two);
        continue;
      }
      // A course of two narrow ones now and then.
      if (deep > 0.9 && rng.chance(0.24)) { const h = 0.5 * (1 + rng.range(-0.15, 0.15)), m0: P2 = [a[0] + (e[0] - a[0]) * h, a[1] + (e[1] - a[1]) * h], m1: P2 = [b[0] + (c[0] - b[0]) * h, b[1] + (c[1] - b[1]) * h], tx = m1[0] - m0[0], tz = m1[1] - m0[1], l = Math.hypot(tx, tz); flagstone(cut(poly, m0[0], m0[1], tx / l, tz / l, 0.012)); poly = cut(poly, m0[0], m0[1], -tx / l, -tz / l, 0.012); }
      flagstone(poly);
    }
    v += deep;
  }

  // ---- the channel: a course of bricks on edge at either side, and the trough between them
  for (let u = from; u < to;) {
    const step = rng.range(0.068, 0.078);
    for (const s of [-1, 1]) {
      if (rng.chance(0.045)) continue;
      const v0 = lane(u) + s * HALF, v1 = v0 + s * KERB, q = (a: number, b: number): P2 => (alongX ? [a, b] : [b, a]), poly: P2[] = [q(u + 0.004, v0), q(u + step - 0.004, v0), q(u + step - 0.004, v1), q(u + 0.004, v1)];
      const [cx, cz] = middle(poly); if (!at(cx, cz)) continue;
      cover(poly); lay(poly, -0.004 - rng.range(0, 0.010) - (rng.chance(0.08) ? 0.015 : 0), rng.range(0, 0.004), { round: 0.010, arris: 0.009, dish: 0, shade: rng.next(), warm: 1.6 + rng.next() * 0.4, plain: true });
    }
    u += step;
  }

  // ---- cobbles wherever nothing else lies
  const free = (x: number, z: number, r: number) => { for (let k = 0; k < 7; k++) { const a = k * 1.0472, q = k === 6 ? 0 : r, X = Math.floor((x + Math.cos(a) * q - x0) * COV), Z = Math.floor((z + Math.sin(a) * q - z0) * COV); if (X >= 0 && Z >= 0 && X < covW && Z < covH && covered[Z * covW + X]) return false; } return true; };
  // They were set in rows that sag, each stone as wide as the row and as long as it happened to be.
  const ROW = 0.146;
  for (let j = 0, z = z0; z < z1; j++, z += ROW) for (let x = x0 - rng.range(0, 0.2); x < x1;) {
    const long = rng.range(0.125, 0.235), mx = x + long / 2, sag = (q: number) => z + ROW / 2 + (noise(q * 0.55, z * 0.35) - 0.5) * 0.62 + (noise(q * 1.7 + 9, z * 1.3) - 0.5) * 0.07, Z = sag(mx); x += long;
    const r = ROW * 0.5, hx = long / 2 - rng.range(0.005, 0.010), hz = r - rng.range(0.003, 0.009);
    if (!at(mx, Z) || inLane(mx, Z) < HALF + KERB + r || !free(mx, Z, r * 0.72)) continue;
    const kept = cobbled(mx, Z); if (kept < 0.40 && rng.chance(0.55)) continue; if (rng.chance(0.045)) continue;
    let under = false; for (const v of vats) if (Math.hypot(mx - v[0], Z - v[1]) < 0.62) under = true; if (under) continue;
    const lean = Math.atan2(sag(mx + 0.1) - sag(mx - 0.1), 0.2) + rng.range(-0.07, 0.07), c = Math.cos(lean), t = Math.sin(lean), poly: P2[] = [];
    for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const a = px * hx + rng.range(-0.006, 0.006), q = pz * hz + rng.range(-0.006, 0.006); poly.push([mx + a * c - q * t, Z + a * t + q * c]); }
    lay(poly, -0.003 - noise(mx * 0.8, Z * 0.8) * 0.020 - rng.range(0, 0.012), rng.range(0, 0.009), { round: 0.036, arris: 0.018, dish: -0.004, shade: rng.next() * 0.9, warm: rng.next(), scale: 0.62, plain: true });
  }

  // ---- drops of wax, on the ways they were carried, and thick ones where they were set down
  const drop = (x: number, z: number, r: number) => {
    if (!at(x, z)) return; const n = 7, base = pos.length / 3, y = -0.004, a0 = rng.range(0, 6), l = rng.range(1, 1.5), t = rng.range(0, 6), u = rng.next(), v = rng.next(), sh = rng.next(), u0 = Math.floor(u + (x - r * 2) * 0.5), v0 = Math.floor(v + (z - r * 2) * 0.5);
    // One of two or three pixels is a cone with a round face; only those that somebody could look at have a shoulder.
    const rings = r > 0.034 ? 2 : 1;
    for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.2832, q = (k ? r * 0.62 : r) * (1 + 0.14 * Math.sin(a * 3 + t)), px = Math.cos(a) * q * l, pz = Math.sin(a) * q / l, X = x + px * Math.cos(t) - pz * Math.sin(t), Z = z + px * Math.sin(t) + pz * Math.cos(t); corner(X, k ? y + r * 0.10 : y - (rings > 1 ? 0.014 : 0.004), Z, k ? (X - x) * 4 : (X - x) / r, k ? 1 : 0.35, k ? (Z - z) * 4 : (Z - z) / r, u + X * 0.5 - u0, v + Z * 0.5 - v0, POUR, sh, 0.5, k); }
    const m = corner(x, y + r * 0.11, z, 0, 1, 0, u + x * 0.5 - u0, v + z * 0.5 - v0, POUR, sh, 0.5, 1);
    for (let i = 0; i < n; i++) { const a = base + i, b = base + (i + 1) % n; if (rings > 1) idx.push(a, a + n, b + n, a, b + n, b, a + n, m, b + n); else idx.push(a, m, b); }
  };
  for (const v of vats) for (let k = 0; k < 9; k++) {
    // Somebody walked off with a full bucket.
    let x = v[0], z = v[1], a = rng.range(0, 6.283); for (let i = 0; i < 46; i++) { a += rng.range(-0.18, 0.18); const s = rng.range(0.08, 0.42); x += Math.cos(a) * s; z += Math.sin(a) * s; if (Math.hypot(x - v[0], z - v[1]) < 1.3) continue; const n = rng.chance(0.2) ? 4 : 1; for (let q = 0; q < n; q++) drop(x + rng.range(-0.12, 0.12) * n * 0.6, z + rng.range(-0.12, 0.12) * n * 0.6, rng.range(0.012, 0.030) * (rng.chance(0.12) ? 1.9 : 1)); }
  }

  // ---- the earth under it
  const ex = Math.floor(x0 * 0.5), ez = Math.floor(z0 * 0.5), step = 0.5, gw = Math.round((x1 - x0) / step), gh = Math.round((z1 - z0) / step), id = new Int32Array((gw + 1) * (gh + 1)).fill(-1);
  const ground = (i: number, j: number) => { const k = j * (gw + 1) + i; if (id[k]! < 0) { const x = x0 + i * step, z = z0 + j * step; id[k] = corner(x, BED + (noise(x * 1.3, z * 1.3) - 0.5) * 0.022, z, (noise(x * 1.3 + 0.2, z * 1.3) - noise(x * 1.3 - 0.2, z * 1.3)) * -0.3, 1, 0, x * 0.5 + 0.13 - ex, z * 0.5 + 0.31 - ez, GRIT, 0.5, 0.5, 0); } return id[k]!; };
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) if (at(x0 + (i + 0.5) * step, z0 + (j + 0.5) * step)) { const a = ground(i, j), b = ground(i + 1, j), c = ground(i + 1, j + 1), e = ground(i, j + 1); idx.push(a, e, c, a, c, b); }

  // ---- how high wax and water stand
  const sw = Math.ceil((x1 - x0) * PER), sh = Math.ceil((z1 - z0) * PER), wax = new Float32Array(sw * sh).fill(LEVEL.low), sheet = new Uint8Array(sw * sh * 4), dark = new Float32Array(sw * sh).fill(1), soot = new Float32Array(sw * sh);
  const over = (cx: number, cz: number, r: number, how: (x: number, z: number, i: number) => void) => { for (let b = Math.max(0, Math.floor((cz - r - z0) * PER)); b < Math.min(sh, (cz + r - z0) * PER); b++) for (let a = Math.max(0, Math.floor((cx - r - x0) * PER)); a < Math.min(sw, (cx + r - x0) * PER); a++) how(x0 + (a + 0.5) / PER, z0 + (b + 0.5) / PER, b * sw + a); };
  /** Two pools that touch run into one. */
  const join = (i: number, l: number) => { const a = wax[i]!, k = 0.016, m = Math.max(k - Math.abs(a - l), 0) / k; wax[i] = Math.max(a, l) + m * m * k * 0.25; };
  /** A pool's level by how far one is from its middle, 1 being its edge: rounded on top, a lip, and after it only the joints are full. */
  const body = (q: number, high: number) => (q < 1 ? high * Math.sqrt(1 - q * q) * 1 - 0.014 * q * q * q * q : -0.014 - (q - 1) * 0.055);
  const pool = (cx: number, cz: number, r: number, high: number, ragged: number) => over(cx, cz, r * 2.6, (x, z, i) => { const dx = x - cx, dz = z - cz, w = (clouds(x * 1.1, z * 1.1) - 0.5) * ragged + (noise(x * 3.7, z * 3.7) - 0.5) * ragged * 0.35; join(i, body(Math.sqrt(dx * dx + dz * dz) / (r * (1 + w)), high)); });
  /** A run of wax along a line that finds its own way, thinner as it goes, with a bead at the end. */
  const run = (x: number, z: number, a: number, long: number, wide: number, high: number, bend = 0.35) => {
    for (let s = 0; s < long; s += 0.16) { const t = s / long, tip = Math.exp(-(((t - 0.94) / 0.05) ** 2)), r = wide * (1 - 0.55 * t) * (1 + 0.55 * tip) * (0.75 + noise(x * 1.7, z * 1.7) * 0.5); over(x, z, r * 2.2, (X, Z, i) => { const dx = X - x, dz = Z - z, q = Math.sqrt(dx * dx + dz * dz) / (r * (1 + (noise(X * 4.1, Z * 4.1) - 0.5) * 0.4)); if (q < 2.1) { const l = body(q, high * (1 - 0.45 * t)); if (l > wax[i]!) wax[i] = l; } }); a += (noise(x * 0.6 + 3, z * 0.6) - 0.5) * bend; x += Math.cos(a) * 0.16; z += Math.sin(a) * 0.16; }
  };
  vats.forEach((v, n) => {
    pool(v[0], v[1], 1.75, 0.047, 0.9); pool(v[0] + rng.range(-0.5, 0.5), v[1] + rng.range(-0.5, 0.5), 2.35, 0.022, 1.3);
    const down = alongX ? Math.PI / 2 : 0; // towards the channel and the camera
    run(v[0], v[1], down + 0.15, 3.1, 0.66, 0.036, 0.2);
    for (let k = 0; k < 4; k++) run(v[0], v[1], down + rng.range(-2.3, 2.3) + (k % 2) * Math.PI, rng.range(2.6, 5.4), rng.range(0.30, 0.52), 0.028);
    if (n === 0 || vats.length === 1) for (const s of [-1, 1]) run(v[0], v[1], (alongX ? 0 : Math.PI / 2) + (s < 0 ? Math.PI : 0) + 0.45 * s, rng.range(6, 9), 0.55, 0.030, 0.45);
  });
  for (const c of candles) pool(c[0], c[1], c[2], 0.012, 0.9);
  // The channel is full of it, and has gone over.
  for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) {
    const x = x0 + (a + 0.5) / PER, z = z0 + (b + 0.5) / PER, off = inLane(x, z), u = alongX ? x : z; if (off > 1.4) continue;
    const brim = clouds(u * 0.32 + 5, 3.3), spread = Math.max(0, brim - 0.46) * 4.4 * (0.6 + noise(x * 1.6, z * 1.6) * 0.8), l = off < HALF + 0.02 ? -0.034 + (brim - 0.5) * 0.05 : -0.05;
    join(b * sw + a, spread > 0.12 ? Math.max(l, body(off / (HALF + spread), 0.014)) : l);
  }

  // ---- soot and dirt, and how dark it is beside what stands there
  for (const v of vats) over(v[0], v[1], 4.2, (x, z, i) => { const q = Math.hypot(x - v[0], z - v[1]); soot[i] = Math.max(soot[i]!, clamp(1.25 - q / (2.2 + (clouds(x * 1.3, z * 1.3) - 0.5) * 2.6), 0, 1) * 0.9); });
  const S = d.solids;
  if (S) for (let k = 0; k < S.length; k += 5) { const r = Math.max(S[k + 2]!, S[k + 3]!) * 1.3; if (!at(S[k]!, S[k + 1]!)) continue; over(S[k]!, S[k + 1]!, r + 1.1, (x, z, i) => { const q = solidDistance(S, k, x, z); dark[i] = dark[i]! * (1 - 0.72 * Math.exp(-Math.max(0, q) / 0.24)); soot[i] = Math.max(soot[i]!, 0.6 * Math.exp(-Math.max(0, q) / 0.3)); }); }
  for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) {
    const x = x0 + (a + 0.5) / PER, z = z0 + (b + 0.5) / PER, i = b * sw + a, o = i * 4; if (!at(x, z)) { sheet[o + 3] = 60; continue; }
    const near = toEdge(x, z), wet = clouds(x * 0.34 + 90, z * 0.34 + 12) - (near < 1 ? 0.02 : 0), foot = Math.exp(-near / 0.42);
    let hot = 9; for (const v of vats) hot = Math.min(hot, Math.hypot(x - v[0], z - v[1]));
    // Rain comes through the vault, and lies where the floor has sunk; nowhere near a fire.
    const water = LEVEL.low + 0.070 * smooth(0.545, 0.68, wet + (noise(x * 2.3, z * 2.3) - 0.5) * 0.05) * smooth(2.4, 4.2, hot);
    sheet[o] = byLevel(wax[i]!); sheet[o + 1] = byLevel(water);
    sheet[o + 2] = clamp(Math.max(soot[i]!, foot * 1.05 * (0.55 + clouds(x * 1.2, z * 1.2))) + smooth(0.52, 0.74, clouds(x * 0.5 + 50, z * 0.5)) * 0.5, 0, 1) * 255;
    sheet[o + 3] = clamp(dark[i]! * (1 - 0.74 * foot), 0.06, 1) * 255;
  }
  // What could reach a pixel: its reading is pushed about by up to 7 cm (engine/hallfloor.ts) and mixed out of neighbours, so the highest within three texels.
  const nearW = Math.ceil(sw / 2), nearH = Math.ceil(sh / 2), near = new Uint8Array(nearW * nearH), row = new Uint8Array(sw * sh), R = 4;
  const still = byLevel(LEVEL.low + 0.001);
  for (let i = 0; i < row.length; i++) { const w = sheet[i * 4]!, q = sheet[i * 4 + 1]!; row[i] = Math.min(255, Math.max(w > 0 ? w + Math.ceil(NEAR.wax / LEVEL.span * 255) : 0, q > still ? q + Math.ceil(NEAR.water / LEVEL.span * 255) : 0)); }
  const wide = new Uint8Array(nearW * sh);
  for (let b = 0; b < sh; b++) for (let a = 0; a < nearW; a++) { let m = 0; for (let k = Math.max(0, a * 2 - R); k <= Math.min(sw - 1, a * 2 + 1 + R); k++) m = Math.max(m, row[b * sw + k]!); wide[b * nearW + a] = m; }
  for (let b = 0; b < nearH; b++) for (let a = 0; a < nearW; a++) { let m = 0; for (let k = Math.max(0, b * 2 - R); k <= Math.min(sh - 1, b * 2 + 1 + R); k++) m = Math.max(m, wide[k * nearW + a]!); near[b * nearW + a] = m; }

  const across = Math.ceil((x1 - x0) / TILE), rows = Math.ceil((z1 - z0) / TILE), squares: number[][] = Array.from({ length: across * rows }, () => []);
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i]! * 3; squares[clamp(Math.floor((pos[a + 2]! - z0) / TILE), 0, rows - 1) * across + clamp(Math.floor((pos[a]! - x0) / TILE), 0, across - 1)]!.push(idx[i]!, idx[i + 1]!, idx[i + 2]!); }
  const index = new Uint32Array(idx.length), parts: Paving['parts'] = []; let n = 0;
  squares.forEach((q, i) => { if (!q.length) return; index.set(q, n); parts.push({ from: n, count: q.length, x: x0 + ((i % across) + 0.5) * TILE, z: z0 + (Math.floor(i / across) + 0.5) * TILE }); n += q.length; });
  return { parts, position: new Float32Array(pos), normal: Int8Array.from(nor, (v) => Math.round(v * 127)), uv: Uint16Array.from(tex, (v) => Math.round(v / PACK.uv * 65535)), stone: Uint8Array.from(sto, (v, i) => Math.round((i & 3) === 0 ? v : (i & 3) === 1 ? v * 255 : (i & 3) === 2 ? v * 127.5 : (v + 1) * 127.5)), index, x: x0, z: z0, w: sw / PER, d: sh / PER, sheet, sheetW: sw, sheetH: sh, near, nearW, nearH, instead };
}

/** Every part of it that can go from the worker to the page without being copied. */
export const pavingBuffers = (p: Paving): ArrayBufferLike[] => [p.position, p.normal, p.uv, p.stone, p.index, p.sheet, p.near, p.instead].map((a) => a.buffer);
/** Whether tonight's place has that floor: the common night in the abbey. */
export const isPaved = (d: DungeonData, area: number) => area === 0 && !d.job && !d.notice && d.seed !== 0;
