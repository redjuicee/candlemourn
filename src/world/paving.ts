import { Rng, clamp, smooth } from '../core/math.ts';
import { MORE_ABBEY } from '../game/words/names.ts';
import { dishOf } from './dish.ts';
import { solidDistance } from './build.ts';
import { write } from './handwriting.ts';
import { paveWeir, weirPaved } from './paving_weir.ts';
import { paveSchool } from './paving_school.ts';
import { hillAt, jobFloors, jobPaved, type JobFloor } from './paving_jobs.ts';
import type { DungeonData } from './types.ts';

/**
 * A square of it and its middle. A corner has 20 bytes: x, y, z from that middle in 32767ths of PACK.reach / nx, ny, nz as signed bytes / u, v in 65535ths of PACK.uv /
 * layer (as it is), shade, half its warmth, wear from -1 to 1: bytes.
 */
export interface Square { x: number; z: number; position: Int16Array; normal: Int8Array; uv: Uint16Array; stone: Uint8Array; index: Uint16Array }
/**
 * The floors of the abbey, stone by stone. The Pouring Hall came first, and the other halls are laid by the same hands (STYLES). Every
 * stone is its own: worn flags in uneven courses, some split, sunk, tilted or gone; cobbles where the vats stand and wherever somebody mended
 * the flags with what there was; a brick channel down the hall; trodden earth under all of it. And a sheet that says, twenty times to the
 * metre, how high wax and water stand there: they fill what is low first, so the stones themselves decide where a pool ends.
 *
 * For the eye only: made while loading, from the plan and its seed, by its own dice. Nobody walks on it; the floor of the rules is flat.
 */
export interface Paving {
  /** The triangles in squares of TILE metres, so that only those in the picture are drawn. */
  parts: Square[];
  /** Metres: where the sheet begins and how large it is. */
  x: number; z: number; w: number; d: number;
  /** Four bytes a texel: how high wax stands, how high water stands (`level`), soot and dirt, and how open the place is (255 is wide open). */
  sheet: Uint8Array; sheetW: number; sheetH: number;
  /** One byte for two by two of those: the highest that wax or water could come from anywhere within reach of the place (`level`). Whatever lies higher is bare stone, and nobody has to ask. */
  near: Uint8Array; nearW: number; nearH: number;
  /** 1 for every floor piece of the plan this takes the place of. */
  instead: Uint8Array;
  /** Whose hall it is, and how many texels of the sheet go to a metre. */
  place: string; per: number;
  /** Side of its squares, where that is not TILE. */ tile?: number;
}
/** Layers of the abbey's own textures (tools/art/layout.py). */
export const FLAG = 8, GRIT = 9, POUR = 10, FURNACE = 11, BONE = 7, TIMBER = 16, CARVED = 17;
/** How many times the picture may repeat over one stone, for its corners' sixteen bits. */
export const PACK = { uv: 32, /** how far from its middle a square may reach, metres */ reach: 8 } as const;
/** Side of a square that is drawn or not, metres. */
export const TILE = 9;
/** The jobs' grounds, which have more small things lying about, are cut into fewer. */
export const tileOf = (d: DungeonData) => (d.job || d.notice ? 9.8 : TILE);
/**
 * What makes the halls differ. `per`: texels of the sheet to a metre. `patch`: how much of the floor somebody mended with cobbles (the smaller the more). `wet`: from
 * where to where of the clouds rain has gathered. `crack`: how often a flag has broken. `gone`: how often one is missing.
 */
interface Style { per: number; patch: number; wet: readonly [number, number]; crack: number; gone: number }
const STYLES: Readonly<Record<string, Style>> = {
  pouring: { per: 20, patch: 0.63, wet: [0.545, 0.68], crack: 0.17, gone: 1 },
  /** Out of doors half the year: broken, sunk, green along its walls. */
  stair: { per: 13, patch: 0.70, wet: [0.52, 0.66], crack: 0.20, gone: 1.5 },
  /** The court of the well: setts in rings round it, and water standing on all of it. */
  well: { per: 14, patch: 0.68, wet: [0.485, 0.60], crack: 0.17, gone: 1.2 },
  /** Graves under the nave, and between them the names, by hand. */
  names: { per: 20, patch: 0.80, wet: [0.60, 0.74], crack: 0.10, gone: 0.5 },
  /** The ringers stood on boards. */
  belfry: { per: 14, patch: 0.72, wet: [0.57, 0.70], crack: 0.2, gone: 1 },
  /** Tiles, light and dark, laid cornerwise. */
  ninth: { per: 13, patch: 0.95, wet: [0.56, 0.70], crack: 0.26, gone: 0.6 },
  /** A round floor for the great candle, one ring in another, and its wax. */
  keeping: { per: 14, patch: 0.90, wet: [2, 3], crack: 0.12, gone: 0.3 },
};
export const PLACES = Object.keys(STYLES);
/** How high the strips of boards lie in the picture of timber (tools/art/masonry.py, TIMBER), in its metres. */
const PLANKS = [[0.006, 0.214], [0.226, 0.414], [0.426, 0.654], [0.666, 0.834]] as const, BEAM = [0.845, 0.955] as const;
/** The three gravestones in the picture of what is carved: where they begin and how large each is. */
const SLAB = { y: 1.112, wide: 2 / 3, u: 0.012, w: 0.643, h: 0.876 } as const;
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

/** `job`: what is different on a night that is none (paving_jobs.ts); then `place` is whose pattern it follows. */
export function pave(d: DungeonData, place = 'pouring', job?: JobFloor): Paving | null {
  const { w: W, h: H, pieces: P, pieceNames } = d, look = job ?? STYLES[place]!, of = job?.of ?? place, whole = job?.whole === true, large = job?.big ?? 1, PER = look.per, common = place === 'pouring', rng = new Rng((Math.imul(d.seed, 2654435761) ^ 0x51ab ^ (PLACES.indexOf(place) * 7919)) >>> 0), on = new Uint8Array(W * H), instead = new Uint8Array(P.count);
  // Only where the plan laid common slabs: a room off the hall with boards in it keeps them.
  let x0 = W, z0 = H, x1 = 0, z1 = 0;
  for (let i = 0; i < P.count; i++) {
    const n = pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!;
    if ((n !== 'floor_a' && n !== 'floor_b' && n !== 'floor_c') || (P.scale[i] || 1) !== 1 || (Math.abs(P.y[i]!) > 0.015 && !d.road)) continue;
    const room = d.roomOf[Math.floor(z - 0.5) * W + Math.floor(x - 0.5)] || d.roomOf[Math.floor(z) * W + Math.floor(x)]; if (!room || d.rooms[room - 1]!.place !== of) continue;
    instead[i] = 1;
    for (let b = -1; b < 1; b++) for (let a = -1; a < 1; a++) on[(Math.round(z) + b) * W + Math.round(x) + a] = 1;
    x0 = Math.min(x0, x - 1); x1 = Math.max(x1, x + 1); z0 = Math.min(z0, z - 1); z1 = Math.max(z1, z + 1);
  }
  if (x0 >= x1) return null;
  const at = (x: number, z: number) => { const X = Math.floor(x), Z = Math.floor(z); return X >= 0 && Z >= 0 && X < W && Z < H && on[Z * W + X] === 1; };
  /** Metres to where the floor ends, up to 2. */
  const toEdge = (x: number, z: number) => { let best = 2; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const X = Math.floor(x) + a, Z = Math.floor(z) + b; if (X >= 0 && Z >= 0 && X < W && Z < H && on[Z * W + X]) continue; const dx = Math.max(X - x, 0, x - X - 1), dz = Math.max(Z - z, 0, z - Z - 1), q = Math.sqrt(dx * dx + dz * dz); if (q < best) best = q; } return best; };
  const hall = d.rooms.filter((r) => r.place === of).reduce((a, r) => (r.w * r.d > a.w * a.d ? r : a)), alongX = hall.w >= hall.d;
  const vats: P2[] = [], candles: [number, number, number][] = [];
  for (let i = 0; i < P.count; i++) { const n = pieceNames[P.piece[i]!]!, x = P.x[i]!, z = P.z[i]!; if (!at(x, z) && !/^drip/.test(n)) continue; if (n === 'vat') vats.push([x, z]); else if (P.y[i]! < 0.2 && (/^candles|^candelabrum/.test(n) || (/^drip/.test(n) && x > x0 - 1 && x < x1 + 1 && z > z0 - 1 && z < z1 + 1))) candles.push([x + Math.sin(P.rot[i]!) * (/^drip/.test(n) ? 0.35 : 0), z + Math.cos(P.rot[i]!) * (/^drip/.test(n) ? 0.35 : 0), /^drip/.test(n) ? 0.95 : common ? 0.55 : 0.30]); }
  // The channel: along the hall, on the side of the vats' line that the camera looks at, bending as whoever laid it did.
  const mid = alongX ? hall.z + hall.d / 2 : hall.x + hall.w / 2, from = (alongX ? hall.x : hall.z) + 1.6, to = (alongX ? hall.x + hall.w : hall.z + hall.d) - 2.2;
  const lane = (u: number) => mid + 2.45 + Math.sin(u * 0.21 + d.seed) * 0.22, HALF = 0.145, KERB = 0.125;
  const inLane = (x: number, z: number) => { if (!common) return 9; const u = alongX ? x : z, v = alongX ? z : x; return u > from - 0.1 && u < to + 0.1 ? Math.abs(v - lane(u)) : 9; };
  /** Above 0.5 there are cobbles: round the vats, and here and there where flags have been robbed. */
  const cobbled = (x: number, z: number) => { let k = 0; for (const v of vats) k = Math.max(k, 1.28 - (Math.hypot(x - v[0], z - v[1]) + (clouds(x * 0.8, z * 0.8) - 0.5) * 2.6) / 3.0); const patch = clouds(x * 0.23 + 31, z * 0.23 + 17); return Math.max(k, 0.5 + (patch - look.patch) * 6); };

  // ---- corners and triangles
  const pos: number[] = [], nor: number[] = [], tex: number[] = [], sto: number[] = [], idx: number[] = [];
  const hill = hillAt(d), corner = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, l: number, shade: number, warm: number, wear: number) => { if (hill) { const h = hill(x, z); y += h; if (ny > 0.5) { nx -= (hill(x + 0.1, z) - hill(x - 0.1, z)) * 5; nz -= (hill(x, z + 0.1) - hill(x, z - 0.1)) * 5; } } const k = 1 / Math.hypot(nx, ny, nz); pos.push(x, y, z); nor.push(nx * k, ny * k, nz * k); tex.push(u, v); sto.push(l, shade, warm, wear); return pos.length / 3 - 1; };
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
  const lay = (poly: P2[], want: number, tilt: number, o: { layer?: number; round?: number; arris?: number; dish?: number; shade?: number; warm?: number; scale?: number; plain?: boolean; /** where a point has its picture, for what has a front and a back */ face?: (x: number, z: number) => P2 }) => {
    if (area(poly) < 0) poly.reverse();
    const top = Math.min(want, HIGHEST - tilt); // what the effects paint on the floor lies a hair above it
    if (area(poly) < 0.0012) return;
    const { layer = FLAG, round = 0.05, arris = 0.022, dish = 0.006, shade = 0.5, warm = 0.5, scale = 0.5, plain = false, face } = o, ring: P2[] = [], lean = common ? 0.16 : 0.05; // where a stone has fewer corners its rim leans less, or one sees them when the moon glints on it
    // Corners go first.
    if (round === 0) ring.push(...poly); else for (let i = 0; i < poly.length; i++) {
      const a = poly[(i + poly.length - 1) % poly.length]!, b = poly[i]!, c = poly[(i + 1) % poly.length]!, la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
      if (la < 1e-4 || lc < 1e-4) continue;
      const big = !plain && rng.chance(0.13) ? rng.range(1.5, 3.6) : rng.range(0.6, 1.3), ra = Math.min(la * 0.4, round * big * rng.range(0.7, 1.3)), rc = Math.min(lc * 0.4, round * big * rng.range(0.7, 1.3));
      const p: P2 = [b[0] + (a[0] - b[0]) / la * ra, b[1] + (a[1] - b[1]) / la * ra], q: P2 = [b[0] + (c[0] - b[0]) / lc * rc, b[1] + (c[1] - b[1]) / lc * rc];
      ring.push(p); if (!plain && common) ring.push([(p[0] + q[0]) / 2 * 0.7 + b[0] * 0.3, (p[1] + q[1]) / 2 * 0.7 + b[1] * 0.3]); ring.push(q);
      // Long sides are not straight, and something has been knocked out of them.
      if (!plain && lc > (common ? 0.38 : 0.55)) for (let k = 1, n = Math.ceil(lc / 0.34); k < n; k++) { const t = (k + rng.range(-0.25, 0.25)) / n, bite = rng.chance(0.22) ? rng.range(0.02, 0.05) : rng.range(-0.005, 0.010), nx = -(c[1] - b[1]) / lc, nz = (c[0] - b[0]) / lc; ring.push([b[0] + (c[0] - b[0]) * t + nx * bite, b[1] + (c[1] - b[1]) * t + nz * bite]); }
    }
    const n = ring.length, [cx, cz] = middle(ring), way = rng.range(0, 6.283), tx = Math.cos(way) * tilt, tz = Math.sin(way) * tilt, turn = rng.range(0, 6.283), c = Math.cos(turn) * scale, s = Math.sin(turn) * scale, ou = rng.next(), ov = rng.next();
    let size = 0.05; for (const q of ring) size = Math.max(size, Math.hypot(q[0] - cx, q[1] - cz));
    const y = (x: number, z: number) => top + ((x - cx) * tx + (z - cz) * tz) / size, U = (x: number, z: number) => (face ? face(x, z)[0] : (x * c - z * s) + ou), V = (x: number, z: number) => (face ? face(x, z)[1] : (x * s + z * c) + ov), base = pos.length / 3, nx0 = -tx / size, nz0 = -tz / size;
    const u0 = Math.floor(Math.min(...ring.map((q) => U(q[0], q[1])))) - 1, v0 = Math.floor(Math.min(...ring.map((q) => V(q[0], q[1])))) - 1, Uo = (x: number, z: number) => U(x, z) - u0, Vo = (x: number, z: number) => V(x, z) - v0;
    for (let i = 0; i < n; i++) {
      const [x, z] = ring[i]!, a = ring[(i + n - 1) % n]!, b = ring[(i + 1) % n]!, tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ox = (b[1] - a[1]) / tl, oz = -(b[0] - a[0]) / tl, dl = Math.hypot(x - cx, z - cz) || 1, inX = x - (x - cx) / dl * Math.min(dl * 0.5, arris * 1.5) * 1, inZ = z - (z - cz) / dl * Math.min(dl * 0.5, arris * 1.5), h = y(x, z);
      corner(x + ox * 0.004, Math.min(BED, h - 0.03), z + oz * 0.004, ox, 0.25, oz, Uo(x + ox * 0.04, z + oz * 0.04), Vo(x + ox * 0.04, z + oz * 0.04), layer, shade, warm, -1);
      // A cobble or a brick is a dozen pixels wide: one shoulder in place of an arris and a rim, and what is round about it is in its normals.
      if (plain) { const sx = (x + inX) / 2, sz = (z + inZ) / 2; corner(sx, h - arris * 0.30, sz, nx0 + ox * 0.62, 0.78, nz0 + oz * 0.62, Uo(sx, sz), Vo(sx, sz), layer, shade, warm, 0.7); continue; }
      corner(x, h - arris * 0.62, z, ox * 0.9, 0.62, oz * 0.9, Uo(x, z), Vo(x, z), layer, shade, warm, 0.35);
      corner(inX, h, inZ, nx0 + ox * lean, 1, nz0 + oz * lean, Uo(inX, inZ), Vo(inX, inZ), layer, shade, warm, 1);
    }
    const m = corner(cx, y(cx, cz) - dish, cz, nx0, 1, nz0, Uo(cx, cz), Vo(cx, cz), layer, shade, warm, 0);
    if (plain) { for (let i = 0; i < n; i++) { const a = base + i * 2, b = base + ((i + 1) % n) * 2; idx.push(a, a + 1, b + 1, a, b + 1, b, a + 1, m, b + 1); } return; }
    for (let i = 0; i < n; i++) { const a = base + i * 3, b = base + ((i + 1) % n) * 3; idx.push(a, a + 1, b + 1, a, b + 1, b, a + 1, a + 2, b + 2, a + 1, b + 2, b + 1, a + 2, m, b + 2); }
  };

  // ---- what a hall has in place of flags: they are laid round it
  /** Rectangles, x0 z0 x1 z1, and a circle, x z r, that flags stop at. */
  const kept: number[][] = [], holes: number[][] = []; let disc: [number, number, number] | null = null;
  /** What of a flag lies outside all of them. */
  const round = (whole: P2[]): P2[][] => {
    let parts: P2[][] = [area(whole) < 0 ? [...whole].reverse() : whole];
    if (disc) { const [mx, mz] = middle(whole), dx = mx - disc[0], dz = mz - disc[1], q = Math.hypot(dx, dz) || 1; if (q < disc[2] - 0.05) return []; if (q < disc[2] + 1.6) parts = parts.map((p) => cut(p, disc![0] + dx / q * disc![2], disc![1] + dz / q * disc![2], dz / q, -dx / q)).filter((p) => p.length > 2); }
    for (const [a, b, c, e] of kept as [number, number, number, number][]) {
      const next: P2[][] = [];
      for (const p of parts) {
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[1]); z1 = Math.max(z1, q[1]); }
        if (x1 <= a || x0 >= c || z1 <= b || z0 >= e) { next.push(p); continue; }
        let rest = p; for (const [px, pz, dx, dz] of [[a, b, 0, 1], [c, e, 0, -1], [a, b, -1, 0], [c, e, 1, 0]] as const) { const out = cut(rest, px, pz, dx, dz); if (out.length > 2) next.push(out); rest = cut(rest, px, pz, -dx, -dz); if (rest.length < 3) break; }
      }
      parts = next;
    }
    return parts;
  };
  const block = (cx: number, cz: number, wx: number, wz: number, g = 0): P2[] => [[cx - wx / 2 + g, cz - wz / 2 + g], [cx + wx / 2 - g, cz - wz / 2 + g], [cx + wx / 2 - g, cz + wz / 2 - g], [cx - wx / 2 + g, cz + wz / 2 - g]];
  const within = (poly: P2[], r: { x: number; z: number; w: number; d: number }, m: number) => { let p = area(poly) < 0 ? [...poly].reverse() : poly; for (const [px, pz, dx, dz] of [[r.x + m, 0, 0, -1], [r.x + r.w - m, 0, 0, 1], [0, r.z + m, 1, 0], [0, r.z + r.d - m, -1, 0]] as const) { p = cut(p, px, pz, dx, dz); if (p.length < 3) return []; } return p; };
  /** Stones round a middle, ring after ring. `size`: how long one is, `deep` how wide a ring. */
  const rings = (cx: number, cz: number, r0: number, r1: number, deep: number, size: number, tone: (n: number) => number) => {
    for (let r = r0, n = 0; r < r1 - 0.05; n++) {
      const wide = Math.min(deep * rng.range(0.86, 1.14), r1 - r), many = Math.max(5, Math.round(6.2832 * (r + wide / 2) / size)), from = rng.range(0, 6.283); let a = from;
      for (let i = 0; i < many; i++) {
        const b = i === many - 1 ? from + 6.2832 : from + (i + 1 + rng.range(-0.16, 0.16)) / many * 6.2832, g = 0.009 / Math.max(r, 0.4), p: P2[] = [], arc = Math.max(1, Math.round((b - a) * r / 0.5));
        for (let k = 0; k <= arc; k++) { const t = a + g + (b - a - g * 2) * k / arc; p.push([cx + Math.cos(t) * (r + 0.009), cz + Math.sin(t) * (r + 0.009)]); }
        for (let k = arc; k >= 0; k--) { const t = a + g + (b - a - g * 2) * k / arc; p.push([cx + Math.cos(t) * (r + wide - 0.009), cz + Math.sin(t) * (r + wide - 0.009)]); }
        a = b; const [mx, mz] = middle(p); if (!at(mx, mz) || rng.chance(0.012 * look.gone)) continue;
        const cutted = within(p, hall, -0.1); if (cutted.length < 3) continue; cover(cutted);
        const top = -0.007 - noise(mx * 0.45, mz * 0.45) * 0.014 - rng.range(0, 0.008) - (rng.chance(0.06) ? 0.016 : 0), shade = clamp(tone(n) + (rng.next() - 0.5) * 0.5, 0, 1), warm = rng.next();
        if (size > 0.5 && rng.chance(look.crack)) for (const q of broken(cutted, rng.int(1, 3))) lay(q, top - rng.range(0, 0.012), rng.range(0.002, 0.010), { round: 0.02, arris: 0.013, dish: 0.002, shade: clamp(shade + rng.range(-0.06, 0.06), 0, 1), warm });
        else lay(cutted, top, rng.range(0.001, 0.008), size > 0.5 ? { round: 0.028, arris: rng.range(0.016, 0.028), dish: rng.range(0.003, 0.010), shade, warm } : { round: 0.03, arris: 0.016, dish: -0.002, shade, warm, plain: true });
      }
      r += wide;
    }
  };
  const hx = hall.x + hall.w / 2, hz = hall.z + hall.d / 2;
  if (place === 'well') { const i = pieceNames.indexOf('floor_grate'), w = P.piece.indexOf(i), x = w < 0 ? hx : P.x[w]!, z = w < 0 ? hz : P.z[w]!; disc = [x, z, 6.4]; rings(x, z, 1.35, 3.6, 0.21, 0.24, (n) => (n % 4 === 3 ? 0.1 : 0.55)); rings(x, z, 3.6, 4.1, 0.5, 0.95, () => 0.8); rings(x, z, 4.1, 5.9, 0.23, 0.27, (n) => (n % 4 === 2 ? 0.9 : 0.35)); rings(x, z, 5.9, 6.4, 0.5, 1.05, () => 0.85); }
  else if (place === 'keeping') { disc = [hx, hz, 10.6]; const ring = [0.9, 0.3, 0.62, 0.05, 0.62, 0.4, 0.75, 0.1, 0.62, 0.45, 0.8]; rings(hx, hz, 0.9, 5.0, 1.0, 1.25, (n) => ring[n]!); rings(hx, hz, 5.0, 5.44, 0.22, 0.25, () => 0.0); rings(hx, hz, 5.44, 10.2, 1.05, 1.4, (n) => ring[n + 4]!); rings(hx, hz, 10.2, 10.6, 0.4, 0.5, () => 0.0); const p: P2[] = []; for (let k = 0; k < 14; k++) p.push([hx + Math.cos(k / 14 * 6.2832) * 0.88, hz + Math.sin(k / 14 * 6.2832) * 0.88]); cover(p); lay(p, -0.008, 0.003, { round: 0.02, arris: 0.03, dish: 0.012, shade: 0.7, warm: 0.6 }); }
  else if (place === 'ninth') {
    // One corner to the next 0.62 m, a border of flags round them.
    const m = 0.66, T = 0.62; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (let z = hall.z; z < hall.z + hall.d; z++) for (let x = hall.x; x < hall.x + hall.w; x++) if (at(x + 0.5, z + 0.5)) { a0 = Math.min(a0, x); a1 = Math.max(a1, x + 1); b0 = Math.min(b0, z); b1 = Math.max(b1, z + 1); }
    const box = { x: a0 + m, z: b0 + m, w: a1 - a0 - m * 2, d: b1 - b0 - m * 2 };
    // A kerb of long stones round them, up to the first step.
    for (const [along, cz0] of [[true, b0], [true, b1 - m], [false, a0], [false, a1 - m]] as const) for (let u = along ? a0 : b0 + m, to = along ? a1 : b1 - m; u < to - 0.05;) {
      let long = rng.range(0.85, 1.6); if (to - u - long < 0.5) long = to - u; const cu = u + long / 2, cx = along ? cu : cz0 + m / 2, cz = along ? cz0 + m / 2 : cu, p = along ? block(cx, cz, long, m, 0.008) : block(cx, cz, m, long, 0.008); u += long;
      if (at(cx, cz)) { cover(p); lay(p, -0.007 - noise(cx * 0.45, cz * 0.45) * 0.012 - rng.range(0, 0.010), rng.range(0.001, 0.009), { round: 0.035, arris: rng.range(0.016, 0.030), dish: rng.range(0.003, 0.010), shade: clamp(0.5 + rng.range(-0.35, 0.35), 0, 1), warm: rng.next() }); }
    } kept.push([a0, b0, a1, b1]);
    for (let j = 0; j <= Math.ceil(box.d / T) * 2; j++) for (let i = 0; i <= Math.ceil(box.w / T); i++) {
      const cx = box.x + (i + (j % 2) * 0.5) * T, cz = box.z + j * 0.5 * T, h = T / 2 - 0.006, p = within([[cx - h, cz], [cx, cz - h], [cx + h, cz], [cx, cz + h]], box, 0.004); if (p.length < 3 || Math.abs(area(p)) < 0.01 || !at(cx, cz)) continue;
      const bare = clouds(cx * 0.31 + 3, cz * 0.31 + 8); if (!whole && rng.chance(bare > 0.60 ? 0.62 : 0.02)) continue;
      cover(p); const dark = j % 2 === 0, top = -0.007 - noise(cx * 0.5, cz * 0.5) * 0.020 - rng.range(0, 0.006) - (rng.chance(0.10) ? 0.014 : 0), o = { round: 0, arris: 0.010, dish: 0.002, shade: clamp((dark ? 0.08 : 0.66) + rng.range(-0.14, 0.14), 0, 1), warm: dark ? rng.next() * 0.35 : 0.35 + rng.next() * 0.6, scale: 0.6 };
      if (rng.chance(look.crack)) for (const q of broken(p, rng.int(1, 3))) lay(q, top - rng.range(0, 0.010), rng.range(0, 0.008), o); else lay(p, top, rng.range(0, 0.004), o);
    }
  } else if (place === 'belfry') {
    // Bays of boards between beams that lie across them.
    const m = 2.3, bx0 = hall.x + m, bx1 = hall.x + hall.w - m, bz0 = hall.z + m, bz1 = hall.z + hall.d - m, BAY = 3.1, bays = Math.round((bx1 - bx0) / BAY), bay = (bx1 - bx0) / bays, B = 0.2; kept.push([bx0 - B / 2, bz0, bx1 + B / 2, bz1]);
    const wood = (poly: P2[], cx: number, cz: number, wide: number, strip: readonly [number, number], alongU: boolean, top: number, tilt: number, shade: number) => { const o = rng.range(0, 2), flip = rng.chance(0.5) ? -1 : 1; cover(poly); lay(poly, top, tilt, { layer: TIMBER, round: 0, arris: 0.007, dish: 0.001, shade, warm: 0.05 + rng.next() * rng.next() * 0.8, face: (x, z) => { const a = alongU ? x : z, b = (alongU ? z - cz : x - cx) / wide; return [(a + o) / 2, (strip[0] + clamp(b * flip + 0.5, 0, 1) * (strip[1] - strip[0])) / 2]; } }); };
    for (let k = 0; k <= bays; k++) for (let z = bz0; z < bz1 - 0.1;) { const long = Math.min(rng.range(3, 5), bz1 - z), cx = bx0 + k * bay, cz = z + long / 2; z += long; if (at(cx, cz)) wood(block(cx, cz, B, long, 0.004), cx, cz, B, BEAM, false, -0.007 - rng.range(0, 0.004), rng.range(0, 0.004), 0.5 + rng.range(-0.15, 0.15)); }
    for (let k = 0; k < bays; k++) for (let z = bz0; z < bz1 - 0.05;) {
      const n = rng.int(0, 4), wide = Math.min([0.23, 0.205, 0.26, 0.19][n]! * rng.range(0.92, 1.12), bz1 - z), cz = z + wide / 2, a = bx0 + k * bay + B / 2, b = a + bay - B; z += wide; if (wide < 0.06) continue;
      const rot = clouds(a * 0.21 + 7, cz * 0.33 + 2), top = -0.009 - rng.range(0, 0.007), shade = clamp(0.50 + rng.range(-0.42, 0.42), 0, 1), ends: [number, number][] = [];
      // One is gone, one has broken through, some were cut and joined.
      if (!whole && rng.chance(rot > 0.6 ? 0.30 : 0.02)) { const all = rng.chance(0.5), q = all ? a : a + (b - a) * rng.range(0.15, 0.8), w = all ? b - a : rng.range(0.25, 0.9); cover(block(q + w / 2, cz, w, wide)); holes.push([q, cz - wide / 2, q + w, cz + wide / 2]); if (all) continue; if (q - a > 0.3) ends.push([a, q]); if (b - q - w > 0.3) ends.push([q + w, b]); } else if (rng.chance(0.25)) { const q = a + (b - a) * rng.range(0.3, 0.7); ends.push([a, q - 0.004], [q + 0.004, b]); } else ends.push([a, b]);
      for (const [p, q] of ends) {
        const cx = (p + q) / 2, h = wide / 2 - 0.005, tear = (e: number, side: number): P2[] => (Math.abs(e - a) < 0.02 || Math.abs(e - b) < 0.02 || ends.length < 2 ? [[e, cz + side * h], [e, cz - side * h]] : [[e + rng.range(-0.05, 0.05), cz + side * h], [e + rng.range(-0.10, 0.10), cz], [e + rng.range(-0.05, 0.05), cz - side * h]]);
        if (at(cx, cz)) wood([...tear(p, 1), ...tear(q, -1)], cx, cz, wide, PLANKS[n]!, true, top - (ends.length > 1 && rng.chance(0.4) ? 0.012 : 0), rng.range(0, 0.007), shade);
      }
    }
  } else if (place === 'names') {
    // Whoever lies here lies in rows, head to the west; the way down the middle goes over them.
    const L = 1.36, wide = 0.96; let last = 0;
    const slab = (cx: number, cz: number) => {
      if (!at(cx, cz) || !at(cx - 0.7, cz) || !at(cx + 0.7, cz) || !at(cx, cz - 0.6) || !at(cx, cz + 0.6)) return; kept.push([cx - L / 2, cz - wide / 2, cx + L / 2, cz + wide / 2]);
      last = (last + rng.int(1, 3)) % 3; const who = last, poly = block(cx, cz, L, wide, 0.010), sunk = rng.chance(0.2) ? rng.range(0.008, 0.022) : 0, top = -0.006 - noise(cx * 0.45, cz * 0.45) * 0.012 - sunk, shade = clamp(0.62 + rng.range(-0.28, 0.3), 0, 1), warm = rng.range(0.25, 0.8);
      const o = { layer: CARVED, shade, warm, face: (x: number, z: number): P2 => [(who * SLAB.wide + SLAB.u + clamp(0.5 - (z - cz) / wide, 0, 1) * SLAB.w) / 2, (SLAB.y + clamp((x - cx) / L + 0.5, 0, 1) * SLAB.h) / 2] };
      cover(poly); if (!whole && rng.chance(0.3)) for (const q of broken(poly, rng.int(1, 3))) lay(q, top - rng.range(0, 0.014), rng.range(0.002, 0.014), { ...o, round: 0.02, arris: 0.013, dish: 0.002 }); else lay(poly, top, rng.range(0.001, 0.008), { ...o, round: 0.03, arris: 0.022, dish: rng.range(0.002, 0.008) });
    };
    for (let x = hall.x + 4.6; x < hall.x + hall.w - 1; x += L + 0.05) { for (const z of [hz - 0.51, hz + 0.51]) if (rng.chance(0.86)) slab(x, z); for (const z of [hall.z + 1.75, hall.z + 2.8, hall.z + hall.d - 2.8, hall.z + hall.d - 1.75]) if (rng.chance(0.5)) slab(x + rng.range(-0.02, 0.02), z); }
    for (const r of d.rooms) if (r.place === of && r !== hall) for (let x = r.x + 1.3; x < r.x + r.w - 0.9; x += L + 0.05) for (let z = r.z + 1.1; z < r.z + r.d - 0.6; z += wide + 0.05) if (rng.chance(0.3)) slab(x, z);
  }

  // ---- flags, in courses along the hall
  const stray: number = 0.17 * large * large, wander = (u: number, v: number): P2 => [(noise(u * 0.9, v * 0.9) - 0.5) * stray, (noise(u * 0.9 + 40, v * 0.9 + 40) - 0.5) * stray], put = (u: number, v: number): P2 => { const [a, b] = wander(u, v); return alongX ? [u + a, v + b] : [v + b, u + a]; };
  const U0 = (alongX ? x0 : z0) - 0.6, U1 = (alongX ? x1 : z1) + 0.6, V0 = (alongX ? z0 : x0) - 0.4, V1 = (alongX ? z1 : x1) + 0.4;
  /** A stone in pieces. */
  function broken(poly: P2[], times: number): P2[][] {
    let parts: P2[][] = [poly];
    for (let k = times; k > 0; k--) { const a = rng.range(0, 3.14159), g = rng.range(0.004, 0.011), next: P2[][] = [], big = parts.reduce((m, p) => (Math.abs(area(p)) > Math.abs(area(m)) ? p : m)), [mx, mz] = middle(big), off = (common ? 0.14 : 0.30) * large, q: P2 = [mx + rng.range(-off, off), mz + rng.range(-off, off)]; for (const p of parts) { if (p !== big) { next.push(p); continue; } const l = cut(p, q[0], q[1], Math.cos(a), Math.sin(a), g), r = cut(p, q[0], q[1], -Math.cos(a), -Math.sin(a), g); if (l.length > 2) next.push(l); if (r.length > 2) next.push(r); } parts = next; }
    return parts;
  }
  const flagstone = (whole: P2[]) => {
    if (common) { flag(whole); return; }
    for (const p of round(whole)) if (Math.abs(area(p)) > 0.03) flag(p);
  };
  const flag = (poly: P2[]) => {
    const [cx, cz] = middle(poly); if (!at(cx, cz)) return;
    const near = toEdge(cx, cz), size = area(poly);
    // Robbed, rotted or carried off.
    if (size < 0.5 && rng.chance((near < 1.2 ? 0.075 : 0.022) * look.gone)) return;
    cover(poly);
    const sunk = !whole && rng.chance(near < 1.6 ? 0.22 : 0.10) ? rng.range(0.014, 0.034) : 0, settled = -0.006 - noise(cx * 0.45, cz * 0.45) * 0.016;
    const shade = clamp(0.5 + (rng.next() - 0.5) * 0.95, 0, 1), warm = rng.next(), top = settled - rng.range(0, 0.010) - sunk, tilt = rng.chance(0.2) ? rng.range(0.008, 0.018) : rng.range(0.001, 0.007);
    if (size > 0.28 && rng.chance(look.crack)) {
      // Broken where it lies. Every part has gone its own way since.
      for (const p of broken(poly, rng.int(1, job?.parts ?? 4))) { if (Math.abs(area(p)) < 0.035 && rng.chance(0.45)) continue; lay(p, top - rng.range(0, 0.016), rng.range(0.002, 0.014), { round: 0.022, arris: 0.013, dish: 0.002, shade: clamp(shade + rng.range(-0.06, 0.06), 0, 1), warm }); }
    } else lay(poly, top, tilt, { dish: rng.range(0.003, 0.012), arris: rng.range(0.018, 0.034), shade, warm });
  };
  for (let v = V0; v < V1;) {
    const deep = DEEP[rng.int(0, DEEP.length)]! * large;
    for (let u = U0 - rng.range(0, 0.8); u < U1;) {
      const long = (rng.chance(0.08) ? rng.range(1.7, 2.1) : rng.range(0.62, 1.45)) * large, g = rng.range(0.010, 0.022), a = put(u + g, v + g), b = put(u + long - g, v + g), c = put(u + long - g, v + deep - g), e = put(u + g, v + deep - g);
      let poly: P2[] = alongX ? [a, b, c, e] : [e, c, b, a]; u += long;
      const [cx, cz] = middle(poly);
      if (cobbled(cx, cz) > 0.5 + rng.range(-0.05, 0.05)) continue;
      // The channel was cut through what lay there.
      const cu = alongX ? cx : cz, cv = alongX ? cz : cx, line = lane(cu), clear = HALF + KERB + 0.025;
      if (common && cu > from - 0.4 && cu < to + 0.4 && Math.abs(cv - line) < deep / 2 + clear) {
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
  if (common) for (let u = from; u < to;) {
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
  const sett = job?.sett ?? 1, ROW = 0.146 * sett;
  if (job?.chips) for (let n = Math.round((x1 - x0) * (z1 - z0) * 15); n > 0; n--) {
    // Spall: what the hammers struck off, any shape and any way round, the larger ones first.
    const x = rng.range(x0, x1), z = rng.range(z0, z1), r = rng.range(0.045, 0.125) * (n % 7 ? 1 : 1.8), k = rng.int(3, 6), a0 = rng.range(0, 6.283), poly: P2[] = []; if (!at(x, z) || !free(x, z, r * 0.8)) continue;
    for (let i = 0; i < k; i++) { const a = a0 + (i + rng.range(-0.28, 0.28)) / k * 6.2832, q = r * rng.range(0.62, 1.12); poly.push([x + Math.cos(a) * q, z + Math.sin(a) * q * 0.8]); }
    cover(poly); lay(poly, -0.012 - rng.range(0, 0.030), rng.range(0.004, 0.022), { round: 0.012, arris: 0.013, dish: 0, shade: clamp(0.35 + rng.next() * 0.65, 0, 1), warm: rng.next(), scale: 0.7, plain: true });
  } else
  for (let j = 0, z = z0; z < z1; j++, z += ROW) for (let x = x0 - rng.range(0, 0.2); x < x1;) {
    const long = rng.range(0.125, 0.235) * sett, mx = x + long / 2, sag = (q: number) => z + ROW / 2 + (noise(q * 0.55, z * 0.35) - 0.5) * 0.62 + (noise(q * 1.7 + 9, z * 1.3) - 0.5) * 0.07, Z = sag(mx); x += long;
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

  if (place === 'belfry' && !whole) for (let k = 0; k < 26; k++) {
    // What birds leave under where they sit: a crowd of small ones, a few large.
    const x = hall.x + rng.range(1, hall.w - 1), z = hall.z + rng.range(1, hall.d - 1), wide = rng.range(0.3, 0.9);
    for (let i = rng.int(6, 22); i > 0; i--) {
      const q = wide * Math.sqrt(rng.next()), a = rng.range(0, 6.283), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, r = rng.range(0.010, 0.026) * (rng.chance(0.15) ? 1.8 : 1), base = pos.length / 3, t = rng.range(0, 6), u = rng.next(), v = rng.next(); if (!at(px, pz)) continue;
      for (let c = 0; c < 6; c++) { const w = t + c * 1.0472, e = r * rng.range(0.55, 1.5); corner(px + Math.cos(w) * e, -0.0045, pz + Math.sin(w) * e, 0, 1, 0, u + Math.cos(w) * e, v + Math.sin(w) * e, BONE, 1, 0.55, 1); }
      const m = corner(px, -0.0015, pz, 0, 1, 0, u, v, BONE, 1, 0.55, 1); for (let c = 0; c < 6; c++) idx.push(base + c, m, base + (c + 1) % 6);
    }
  }

  // ---- the earth under it
  const ex = Math.floor(x0 * 0.5), ez = Math.floor(z0 * 0.5), step = 0.5, gw = Math.round((x1 - x0) / step), gh = Math.round((z1 - z0) / step), id = new Int32Array((gw + 1) * (gh + 1)).fill(-1);
  const ground = (i: number, j: number) => { const k = j * (gw + 1) + i; if (id[k]! < 0) { const x = x0 + i * step, z = z0 + j * step; id[k] = corner(x, BED + (noise(x * 1.3, z * 1.3) - 0.5) * 0.022, z, (noise(x * 1.3 + 0.2, z * 1.3) - noise(x * 1.3 - 0.2, z * 1.3)) * -0.3, 1, 0, x * 0.5 + 0.13 - ex, z * 0.5 + 0.31 - ez, GRIT, 0.5, 0.5, 0); } return id[k]!; };
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) if (at(x0 + (i + 0.5) * step, z0 + (j + 0.5) * step)) { const a = ground(i, j), b = ground(i + 1, j), c = ground(i + 1, j + 1), e = ground(i, j + 1); idx.push(a, e, c, a, c, b); }

  // ---- how high wax and water stand
  const sw = Math.ceil((x1 - x0) * PER / 2) * 2, sh = Math.ceil((z1 - z0) * PER / 2) * 2, wax = new Float32Array(sw * sh).fill(LEVEL.low), sheet = new Uint8Array(sw * sh * 4), dark = new Float32Array(sw * sh).fill(1), soot = new Float32Array(sw * sh);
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
  if (d.notice) { const C = d.notice.candles; for (let i = 0; i < C.length; i += 6) if (C[i + 1] === 0 && at(C[i]!, C[i + 2]!)) pool(C[i]!, C[i + 2]!, 0.10 + C[i + 3]! * 0.16, 0.010, 0.8); }
  // The channel is full of it, and has gone over.
  if (common) for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) {
    const x = x0 + (a + 0.5) / PER, z = z0 + (b + 0.5) / PER, off = inLane(x, z), u = alongX ? x : z; if (off > 1.4) continue;
    const brim = clouds(u * 0.32 + 5, 3.3), spread = Math.max(0, brim - 0.46) * 4.4 * (0.6 + noise(x * 1.6, z * 1.6) * 0.8), l = off < HALF + 0.02 ? -0.034 + (brim - 0.5) * 0.05 : -0.05;
    join(b * sw + a, spread > 0.12 ? Math.max(l, body(off / (HALF + spread), 0.014)) : l);
  }

  // What somebody wrote or drew with a candle, for want of ink. `s` is how far a point lies from the middle of the stroke, metres.
  const line = (x: number, z: number, i: number, s: number, thick: number, worn = 0.05) => { if (thick - s * 0.95 <= wax[i]!) return; const l = thick - s * 0.95 - smooth(0.50, 0.74, clouds(x * 0.62 + 20, z * 0.62 + 4)) * worn; if (l > wax[i]!) wax[i] = l; };
  if (whole) { /* nobody has written on it yet */ } else if (place === 'names') {
    // The wall was full, so they went on in the nave, a name to a line, on either side of the way. It reads from where one looks.
    const room = hall, all = MORE_ABBEY.map((q) => q.name.replace('Brother ', '').toUpperCase()), STEP = 0.78, lamp = d.lamps.find((l) => l.place === place); let k = rng.int(0, all.length);
    if (alongX) for (const side of [1, -1]) for (let x = room.x + 1.9; x < room.x + room.w - 1.4; x += STEP) {
      if (lamp && Math.abs(x - lamp.x) < 6.6 || rng.chance(0.14)) continue;
      k = (k + 1) % all.length; let word = all[k]!; const size = rng.range(0.40, 0.50);
      // Some could only remember the half of it.
      if (rng.chance(0.3) || word.length * size * 0.62 > 3.9) word = word.split(' ')[0]!;
      const start = side > 0 ? hz + 5.55 - rng.range(0, 0.8) : hz - 1.75 - rng.range(0, 0.5);
      write(word, rng.range(0, 99), (px, py, qx, qy) => {
        // Along the line is towards -z, up is towards -x.
        const ax = x - py * size, az = start - px * size, bx = x - qy * size, bz = start - qx * size, dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9;
        const cx = (ax + bx) / 2, cz = (az + bz) / 2; if (!at(cx, cz)) return;
        over(cx, cz, Math.sqrt(l2) / 2 + 0.13, (X, Z, i) => { const t = clamp(((X - ax) * dx + (Z - az) * dz) / l2, 0, 1); line(X, Z, i, Math.hypot(X - ax - dx * t, Z - az - dz * t), 0.013); });
      });
    }
  } else if (place === 'belfry') {
    // The face of a clock, and one hand on it.
    const l = d.lamps.find((q) => q.place === place), cx = l ? l.x : hx, cz = l ? l.z : hz, R = 8.6;
    over(cx, cz, R + 0.5, (x, z, i) => {
      const dx = x - cx, dz = z - cz, q = Math.hypot(dx, dz), a = Math.atan2(dx, -dz), hour = Math.round(a / Math.PI * 6), off = Math.abs(a - hour * Math.PI / 6) * q, long = hour % 3 === 0, shake = (noise(x * 1.9, z * 1.9) - 0.5) * 0.10;
      const ring = Math.min(Math.abs(q - R + shake), Math.abs(q - R + 0.42 + shake * 0.6) + 0.02), s1 = Math.max(off - (long ? 0.05 : 0), 0, (long ? 6.5 : 7.3) - q, q - 8.0), turn = Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) * q, tip = q > 5 ? Math.max(0, (6.5 - q) * 0.30) : 0.03, s2 = Math.max(Math.abs(turn - tip + shake * 0.3), 1.1 - q, q - 6.5);
      line(x, z, i, Math.min(ring, s1, s2) * 0.7, 0.036, 0.055);
    });
  } else if (place === 'keeping') {
    // The dish the great candle stands in (dish.ts): thick at its foot, a rim right round, and tongues that ran out over the stones.
    const dish = dishOf(d);
    if (dish) for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) { const x = x0 + (a + 0.5) / PER, z = z0 + (b + 0.5) / PER, k = dish(x, z) + (noise(x * 3.1, z * 3.1) - 0.5) * 0.22; if (k > 0.1) join(b * sw + a, -0.030 + clamp(k - 0.40, -0.4, 0.9) * 0.075); }
    const n = P.piece.indexOf(pieceNames.indexOf('great_candle'));
    if (n >= 0) for (let k = 0; k < 11; k++) run(P.x[n]!, P.z[n]!, Math.PI / 2 * ((k - 5) / 4.2) , rng.range(4.5, 8.5), rng.range(0.26, 0.5), 0.034, 0.5);
  }

  // ---- soot and dirt, and how dark it is beside what stands there
  for (const v of vats) over(v[0], v[1], 4.2, (x, z, i) => { const q = Math.hypot(x - v[0], z - v[1]); soot[i] = Math.max(soot[i]!, clamp(1.25 - q / (2.2 + (clouds(x * 1.3, z * 1.3) - 0.5) * 2.6), 0, 1) * 0.9); });
  const S = d.solids, boards = place === 'belfry' ? kept[0] : undefined;
  if (S) for (let k = 0; k < S.length; k += 5) { const r = Math.max(S[k + 2]!, S[k + 3]!) * 1.3; if (!at(S[k]!, S[k + 1]!)) continue; over(S[k]!, S[k + 1]!, r + 1.1, (x, z, i) => { const q = solidDistance(S, k, x, z); dark[i] = dark[i]! * (1 - 0.72 * Math.exp(-Math.max(0, q) / 0.24)); soot[i] = Math.max(soot[i]!, 0.6 * Math.exp(-Math.max(0, q) / 0.3)); }); }
  for (const h of holes) over((h[0]! + h[2]!) / 2, (h[1]! + h[3]!) / 2, Math.max(h[2]! - h[0]!, h[3]! - h[1]!) / 2, (x, z, i) => { if (x > h[0]! && x < h[2]! && z > h[1]! && z < h[3]!) { soot[i] = 1; dark[i] = 0.1; } });
  for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) {
    const x = x0 + (a + 0.5) / PER, z = z0 + (b + 0.5) / PER, i = b * sw + a, o = i * 4; if (!at(x, z)) { sheet[o + 3] = 60; continue; }
    const near = toEdge(x, z), wet = clouds(x * 0.34 + 90, z * 0.34 + 12) - (near < 1 ? 0.02 : 0), foot = Math.exp(-near / 0.42);
    let hot = 9; for (const v of vats) hot = Math.min(hot, Math.hypot(x - v[0], z - v[1]));
    // Rain comes through the vault, and lies where the floor has sunk; nowhere near a fire.
    const water = LEVEL.low + 0.070 * smooth(look.wet[0], look.wet[1], wet + (noise(x * 2.3, z * 2.3) - 0.5) * 0.05 - (boards && x > boards[0]! && x < boards[2]! && z > boards[1]! && z < boards[3]! ? 1 : 0)) * smooth(2.4, 4.2, hot);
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

  const tile = place === 'belfry' ? TILE : tileOf(d) /* a board may be five metres long */, across = Math.ceil((x1 - x0) / tile), rows = Math.ceil((z1 - z0) / tile), squares: number[][] = Array.from({ length: across * rows }, () => []);
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i]! * 3, b = idx[i + 1]! * 3, c = idx[i + 2]! * 3, X = job ? (pos[a]! + pos[b]! + pos[c]!) / 3 : pos[a]!, Z = job ? (pos[a + 2]! + pos[b + 2]! + pos[c + 2]!) / 3 : pos[a + 2]!; squares[clamp(Math.floor((Z - z0) / tile), 0, rows - 1) * across + clamp(Math.floor((X - x0) / tile), 0, across - 1)]!.push(idx[i]!, idx[i + 1]!, idx[i + 2]!); }
  const parts: Square[] = [], mine = new Int32Array(pos.length / 3).fill(-1);
  squares.forEach((q, i) => {
    if (!q.length) return; const cx = x0 + ((i % across) + 0.5) * tile, cz = z0 + (Math.floor(i / across) + 0.5) * tile, had: number[] = [], index = new Uint16Array(q.length);
    q.forEach((c, k) => { if (mine[c]! < 0) { mine[c] = had.length; had.push(c); } index[k] = mine[c]!; });
    const n = had.length, position = new Int16Array(n * 3), normal = new Int8Array(n * 3), uv = new Uint16Array(n * 2), stone = new Uint8Array(n * 4); if (n > 65535) throw new Error('too many corners in a square of floor');
    had.forEach((c, k) => {
      mine[c] = -1; const a = c * 3, b = k * 3, e = c * 4, f = k * 4;
      position[b] = Math.round((pos[a]! - cx) / PACK.reach * 32767); position[b + 1] = Math.round(pos[a + 1]! / PACK.reach * 32767); position[b + 2] = Math.round((pos[a + 2]! - cz) / PACK.reach * 32767);
      for (let j = 0; j < 3; j++) normal[b + j] = Math.round(nor[a + j]! * 127);
      uv[k * 2] = Math.round(tex[c * 2]! / PACK.uv * 65535); uv[k * 2 + 1] = Math.round(tex[c * 2 + 1]! / PACK.uv * 65535);
      stone[f] = sto[e]!; stone[f + 1] = Math.round(sto[e + 1]! * 255); stone[f + 2] = Math.round(sto[e + 2]! * 127.5); stone[f + 3] = Math.round((sto[e + 3]! + 1) * 127.5);
    });
    parts.push({ x: cx, z: cz, position, normal, uv, stone, index });
  });
  return { parts, x: x0, z: z0, w: sw / PER, d: sh / PER, sheet, sheetW: sw, sheetH: sh, near, nearW, nearH, instead, place: job?.as ?? place, per: PER, tile };
}
/** Every hall's floor, in the order of PLACES. */
/** Whose floors are laid otherwise, by AreaId. */
const OWN: Readonly<Record<number, (d: DungeonData) => Paving[]>> = {
  3: paveSchool,
};
const forJob = (d: DungeonData): Paving[] | undefined => jobFloors(d)?.map((q) => pave(d, q.like, q)).filter((p): p is Paving => p !== null);
export const paveAll = (d: DungeonData): Paving[] => forJob(d) ?? (weirPaved(d, d.area ?? 0) ? paveWeir(d) : OWN[d.area ?? 0]?.(d)) ?? PLACES.map((p) => pave(d, p)).filter((p): p is Paving => p !== null);

/** Every part of it that can go from the worker to the page without being copied. */
export const pavingBuffers = (p: Paving): ArrayBufferLike[] => [...p.parts.flatMap((q) => [q.position, q.normal, q.uv, q.stone, q.index]), p.sheet, p.near, p.instead].map((a) => a.buffer);
/** Whether tonight's place has such floors: a common night in the abbey, or where OWN says so. */
export const isPaved = (d: DungeonData, area: number) => ((area === 0 || OWN[area] !== undefined) && !d.job && !d.notice && d.seed !== 0) || weirPaved(d, area) || jobPaved(d);
