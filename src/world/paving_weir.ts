import { Rng, clamp, smooth } from '../core/math.ts';
import { JobId } from '../game/data/jobs.ts';
import { solidDistance } from './build.ts';
import { SUNK } from './kit.ts';
import { PACK, noise, tileOf, type Paving, type Square } from './paving.ts';
import { hillAt, jobAtTheRiver } from './paving_jobs.ts';
import type { DungeonData } from './types.ts';

/**
 * The floors of the Weir, sett by sett and board by board, by the abbey's recipe (paving.ts). What is new here is water: where the plan lets it in, the floor does not
 * end at a ruled line but has gone down. Along some of every edge the old coping still stands and one steps off it; along the rest the stones have slid, so the
 * river finds its own shore between them. `Low.at` says how far the floor has sunk at a place; stones, boards, mud, weed and the sheet of water (engine/water.ts) all ask it.
 *
 * For the eye only. The rules' floor, plan and seeds know nothing of it.
 */
/** Layers of the Weir's own textures (tools/art/weirstone.py). */
export const STONE = 12, SILT = 13, WRACK = 14, PLANK = 15, SHELL = 7;
/** Boards beside each other in the picture of timber. */
const BOARDS = 8;
/** A byte of level in metres: 0 is under every stone, those under water as well. */
export const DEPTH = { low: -0.30, span: 0.35 } as const;
const byLevel = (m: number) => clamp((m - DEPTH.low) / DEPTH.span, 0, 1) * 255;
/** How far over its own level weed and water still change what a pixel looks like (engine/weirfloor.ts). Metres. */
const NEAR = { weed: 0.010, water: 0.031 } as const;
/** How deep the mud lies under the stones, and what no stone stands higher than. */
const BED = -0.062, HIGHEST = -0.004;
export const WEIR_FLOORS = ['landing', 'towpath', 'nets', 'lane', 'eels', 'race', 'wheelhouse'] as const;
/** How each is laid. `way`: setts in rows, in arches side by side, in rings round the middle. `flags`: how much of it is great slabs, 0..1. `track`: two lines of flat stones for cart wheels, so far off the middle. `wet`: from where to where of the clouds rain stands. */
interface Style { per: number; way: 'rows' | 'arches' | 'rings'; flags: number; track: number | null; wet: readonly [number, number]; /** how much larger its setts are */ large?: number; /** rings of long stones that have been robbed here and there, and no two as far apart */ robbed?: boolean }
const STYLES: Readonly<Record<string, Style>> = {
  landing: { per: 13, way: 'rows', flags: 0.24, track: null, wet: [0.50, 0.62] }, towpath: { per: 13, way: 'arches', flags: 0, track: 5.4, wet: [0.49, 0.61] }, nets: { per: 13, way: 'rows', flags: 0, track: null, wet: [0.56, 0.70] },
  lane: { per: 13, way: 'rows', flags: 0, track: 0, wet: [0.49, 0.61] }, eels: { per: 13, way: 'rows', flags: 0.92, track: null, wet: [0.50, 0.63] }, race: { per: 13, way: 'rows', flags: 0, track: null, wet: [0.54, 0.68] },
  wheelhouse: { per: 13, way: 'rings', flags: 0, track: null, wet: [0.52, 0.64] },
};
/** The Sea Gate is laid in rings, as the mole of a small harbour is, and never dry; the road home has a cart's track down its middle, where it has a middle. */
const SEA_GATE: Style = { per: 14, way: 'rings', flags: 0, track: null, wet: [0.42, 0.56], robbed: true }, LONG_WAY: Style = { per: 8, way: 'arches', flags: 0.10, track: null, wet: [0.47, 0.60], large: 1.55 };
const styleOf = (d: DungeonData, place: string): Style => (!d.job ? STYLES[place]! : d.road ? LONG_WAY : SEA_GATE);
const SETTS = 1, WOOD = 2, SHINGLE = 3;

type P2 = [number, number];
const clouds = (x: number, z: number) => noise(x, z) * 0.55 + noise(x * 2.1 + 7, z * 2.1 + 3) * 0.28 + noise(x * 4.3 + 1, z * 4.3 + 9) * 0.17;
function cut(poly: P2[], px: number, pz: number, dx: number, dz: number, gap = 0): P2[] {
  const side = (q: P2) => (q[0] - px) * -dz + (q[1] - pz) * dx - gap, out: P2[] = [];
  for (let i = 0; i < poly.length; i++) { const a = poly[i]!, b = poly[(i + 1) % poly.length]!, sa = side(a), sb = side(b); if (sa >= 0) out.push(a); if ((sa >= 0) !== (sb >= 0)) { const t = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
  return out;
}
const area = (p: P2[]) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const middle = (p: P2[]): P2 => { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; };

/** Points to a metre at which the sunken floor is worked out. */
const FINE = 5;
/** How far the floor has gone down, everywhere; and how far a place is from the edge of the water, metres, over 0 inside it. */
export class Low {
  private readonly deep: Float32Array; private readonly edge: Float32Array; private readonly w: number; private readonly h: number;
  constructor(d: DungeonData) {
    const { w: W, h: H } = d, wet = d.water ?? new Uint8Array(d.w * d.h), on = d.roomOf, w = (this.w = W * FINE + 1), h = (this.h = H * FINE + 1); this.deep = new Float32Array(w * h); this.edge = new Float32Array(w * h).fill(-2);
    const o = d.seed % 97;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = i / FINE, z = j / FINE, X = Math.min(W - 1, Math.floor(x)), Z = Math.min(H - 1, Math.floor(z)), here = wet[Z * W + X]! > 0; if (!on[Z * W + X] && !(X && on[Z * W + X - 1]) && !(Z && on[(Z - 1) * W + X])) continue;
      let far = 2;
      for (let b = Math.max(0, Z - 2); b <= Math.min(H - 1, Z + 2); b++) for (let a = Math.max(0, X - 2); a <= Math.min(W - 1, X + 2); a++) { const c = b * W + a; if (!on[c] || wet[c]! > 0 === here) continue; const dx = Math.max(a - x, 0, x - a - 1), dz = Math.max(b - z, 0, z - b - 1), q = dx * dx + dz * dz; if (q < far * far) far = Math.sqrt(q); }
      const s = here ? far : -far, k = this.kept(x, z, o), slid = s + (clouds(x * 0.75 + o, z * 0.75) - 0.5) * 1.5 + (noise(x * 3.1, z * 3.1 + o) - 0.5) * 0.35;
      this.edge[j * w + i] = s;
      const fell = smooth(-0.42, 0.80, slid) * smooth(-1.2, -0.45, s), stood = smooth(-0.02, 0.16, s);
      this.deep[j * w + i] = -SUNK * (fell * (1 - k) + stood * k);
    }
  }
  /** Where the coping still stands, 0..1. */
  kept(x: number, z: number, o: number) { return smooth(0.50, 0.57, noise(x * 0.36 + o, z * 0.36 + 21)); }
  private read(t: Float32Array, x: number, z: number) {
    const u = clamp(x * FINE, 0, this.w - 1.001), v = clamp(z * FINE, 0, this.h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * this.w + i;
    return (t[o]! * (1 - a) + t[o + 1]! * a) * (1 - b) + (t[o + this.w]! * (1 - a) + t[o + this.w + 1]! * a) * b;
  }
  at(x: number, z: number) { return this.read(this.deep, x, z); }
  off(x: number, z: number) { return this.read(this.edge, x, z); }
}

/** All of it at once, so that nothing ends at a doorway; then each place gets its own share. */
export function paveWeir(d: DungeonData): Paving[] {
  const { w: W, h: H, pieces: P, pieceNames } = d, rng = new Rng((Math.imul(d.seed, 2654435761) ^ 0x3e17) >>> 0), kind = new Uint8Array(W * H), instead = new Uint8Array(P.count), low = new Low(d), seedAt = d.seed % 97;
  for (let i = 0; i < P.count; i++) {
    const n = pieceNames[P.piece[i]!]!; if (n === 'kerb_stone' || n === 'kerb_timber') { instead[i] = 1; continue; }
    const k = /^cobble_/.test(n) ? SETTS : /^deck_/.test(n) ? WOOD : /^shingle_/.test(n) ? SHINGLE : 0; if (!k) continue; instead[i] = 1;
    const x = Math.round(P.x[i]!), z = Math.round(P.z[i]!); for (let b = -1; b < 1; b++) for (let a = -1; a < 1; a++) kind[(z + b) * W + x + a] = k;
  }
  const placeAt = new Uint8Array(W * H), names = WEIR_FLOORS as readonly string[]; for (let c = 0; c < W * H; c++) if (kind[c]) placeAt[c] = names.indexOf(d.rooms[(d.roomOf[c] || 1) - 1]!.place) + 1;
  const cell = (x: number, z: number) => { const X = Math.floor(x), Z = Math.floor(z); return X >= 0 && Z >= 0 && X < W && Z < H ? Z * W + X : 0; }, at = (x: number, z: number) => kind[cell(x, z)]!, of = (x: number, z: number) => placeAt[cell(x, z)]!;
  /** Metres to where the floor ends, up to 2. */
  const toEdge = (x: number, z: number) => { let best = 4; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const X = Math.floor(x) + a, Z = Math.floor(z) + b; if (X >= 0 && Z >= 0 && X < W && Z < H && kind[Z * W + X]) continue; const dx = Math.max(X - x, 0, x - X - 1), dz = Math.max(Z - z, 0, z - Z - 1), q = dx * dx + dz * dz; if (q < best) best = q; } return Math.sqrt(best); };

  // ---- corners and triangles
  const pos: number[] = [], nor: number[] = [], tex: number[] = [], sto: number[] = [], idx: number[] = [];
  const hill = hillAt(d), corner = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, l: number, shade: number, warm: number, wear: number) => { if (hill) { const h = hill(x, z); y += h; if (ny > 0.5) { nx -= (hill(x + 0.1, z) - hill(x - 0.1, z)) * 5; nz -= (hill(x, z + 0.1) - hill(x, z - 0.1)) * 5; } } const k = 1 / Math.hypot(nx, ny, nz); pos.push(x, y, z); nor.push(nx * k, ny * k, nz * k); tex.push(u, v); sto.push(l, shade, warm, wear); return pos.length / 3 - 1; };
  const COV = 20, cw = W * COV, covered = new Uint8Array(cw * H * COV);
  const cover = (p: P2[]) => {
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, z] of p) { a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, z); b1 = Math.max(b1, z); } const turn = area(p) < 0 ? -1 : 1;
    for (let b = Math.max(0, Math.floor(b0 * COV)); b < b1 * COV; b++) for (let a = Math.max(0, Math.floor(a0 * COV)); a < a1 * COV; a++) { const x = (a + 0.5) / COV, z = (b + 0.5) / COV; let inside = true; for (let i = 0; inside && i < p.length; i++) { const q = p[i]!, r = p[(i + 1) % p.length]!; if (((r[0] - q[0]) * (z - q[1]) - (r[1] - q[1]) * (x - q[0])) * turn < 0) inside = false; } if (inside) covered[b * cw + a] = 1; }
  };
  const free = (x: number, z: number, r: number) => { for (let k = 0; k < 7; k++) { const a = k * 1.0472, q = k === 6 ? 0 : r; if (covered[Math.floor((z + Math.sin(a) * q) * COV) * cw + Math.floor((x + Math.cos(a) * q) * COV)]) return false; } return true; };
  interface How { layer?: number; round?: number; arris?: number; dish?: number; shade?: number; warm?: number; scale?: number; plain?: boolean; face?: (x: number, z: number) => P2 }
  /** One stone: `want` how high its middle lies, (gx, gz) which way it leans. The foot stands in the mud below it. */
  const lay = (poly: P2[], want: number, gx: number, gz: number, o: How = {}) => {
    if (area(poly) < 0) poly.reverse(); if (area(poly) < 0.0016) return;
    const { layer = STONE, round = 0.03, arris = 0.022, dish = 0.004, shade = 0.5, warm = 0.5, scale = 0.5, plain = false, face } = o, ring: P2[] = [];
    if (round === 0) ring.push(...poly); else for (let i = 0; i < poly.length; i++) {
      const a = poly[(i + poly.length - 1) % poly.length]!, b = poly[i]!, c = poly[(i + 1) % poly.length]!, la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]); if (la < 1e-4 || lc < 1e-4) continue;
      // Of a small stone two corners are gone, and the others have only a soft shoulder.
      if (plain && (i + poly.length) % 2) { const t = round * 0.32; ring.push([b[0] + (a[0] - b[0]) / la * t + (c[0] - b[0]) / lc * t, b[1] + (a[1] - b[1]) / la * t + (c[1] - b[1]) / lc * t]); continue; }
      const big = !plain && rng.chance(0.14) ? rng.range(1.6, 3.8) : rng.range(0.7, 1.4), ra = Math.min(la * 0.4, round * big), rc = Math.min(lc * 0.4, round * big * rng.range(0.7, 1.3)); ring.push([b[0] + (a[0] - b[0]) / la * ra, b[1] + (a[1] - b[1]) / la * ra], [b[0] + (c[0] - b[0]) / lc * rc, b[1] + (c[1] - b[1]) / lc * rc]);
      if (!plain && lc > 0.5) for (let k = 1, n = Math.ceil(lc / 0.36); k < n; k++) { const t = (k + rng.range(-0.25, 0.25)) / n, bite = rng.chance(0.24) ? rng.range(0.02, 0.05) : rng.range(-0.006, 0.012); ring.push([b[0] + (c[0] - b[0]) * t - (c[1] - b[1]) / lc * bite, b[1] + (c[1] - b[1]) * t + (c[0] - b[0]) / lc * bite]); }
    }
    const n = ring.length, [cx, cz] = middle(ring); let up = 0; for (const q of ring) up = Math.max(up, (q[0] - cx) * gx + (q[1] - cz) * gz);
    const top = Math.min(want, HIGHEST - up), turn = rng.range(0, 6.283), c = Math.cos(turn) * scale, s = Math.sin(turn) * scale, ou = rng.next(), ov = rng.next();
    const y = (x: number, z: number) => top + (x - cx) * gx + (z - cz) * gz, U = (x: number, z: number) => (face ? face(x, z)[0] : (x - cx) * c - (z - cz) * s + ou), Q = (x: number, z: number) => (face ? face(x, z)[1] : (x - cx) * s + (z - cz) * c + ov), base = pos.length / 3;
    const u0 = Math.floor(Math.min(...ring.map((q) => U(q[0], q[1])))) - 1, v0 = Math.floor(Math.min(...ring.map((q) => Q(q[0], q[1])))) - 1, Uo = (x: number, z: number) => U(x, z) - u0, Vo = (x: number, z: number) => Q(x, z) - v0, foot = low.at(cx, cz) + BED - 0.015;
    for (let i = 0; i < n; i++) {
      const [x, z] = ring[i]!, a = ring[(i + n - 1) % n]!, b = ring[(i + 1) % n]!, tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ox = (b[1] - a[1]) / tl, oz = -(b[0] - a[0]) / tl, dl = Math.hypot(x - cx, z - cz) || 1, inX = x - (x - cx) / dl * Math.min(dl * 0.5, arris * 1.5), inZ = z - (z - cz) / dl * Math.min(dl * 0.5, arris * 1.5), h = y(x, z);
      corner(x + ox * 0.004, Math.min(foot, h - 0.03), z + oz * 0.004, ox, 0.25, oz, Uo(x + ox * 0.04, z + oz * 0.04), Vo(x + ox * 0.04, z + oz * 0.04), layer, shade, warm, -1);
      if (plain) { const sx = (x + inX) / 2, sz = (z + inZ) / 2; corner(sx, h - arris * 0.45, sz, -gx + ox * 0.70, 0.74, -gz + oz * 0.70, Uo(sx, sz), Vo(sx, sz), layer, shade, warm, 0.7); continue; }
      corner(x, h - arris * 0.62, z, ox * 0.9, 0.62, oz * 0.9, Uo(x, z), Vo(x, z), layer, shade, warm, 0.35); corner(inX, h, inZ, -gx + ox * 0.06, 1, -gz + oz * 0.06, Uo(inX, inZ), Vo(inX, inZ), layer, shade, warm, 1);
    }
    const m = corner(cx, top - dish, cz, -gx, 1, -gz, Uo(cx, cz), Vo(cx, cz), layer, shade, warm, 0);
    if (plain) { for (let i = 0; i < n; i++) { const a = base + i * 2, b = base + ((i + 1) % n) * 2; idx.push(a, a + 1, b + 1, a, b + 1, b, a + 1, m, b + 1); } return; }
    for (let i = 0; i < n; i++) { const a = base + i * 3, b = base + ((i + 1) % n) * 3; idx.push(a, a + 1, b + 1, a, b + 1, b, a + 1, a + 2, b + 2, a + 1, b + 2, b + 1, a + 2, m, b + 2); }
  };
  /** Laid where the ground is by now: it goes along with it, and lies the more anyhow the steeper that is. */
  const settle = (poly: P2[], own: number, loose: number, o: How) => {
    const [x, z] = middle(poly), e = 0.22, here = low.at(x, z), gx = (low.at(x + e, z) - low.at(x - e, z)) / (2 * e), gz = (low.at(x, z + e) - low.at(x, z - e)) / (2 * e), steep = Math.min(1, Math.hypot(gx, gz) * 5), a = rng.range(0, 6.283), t = rng.range(0.004, 0.028) * loose + steep * rng.range(0.02, 0.17);
    lay(poly, here - 0.005 + own - steep * rng.range(0, 0.022), gx * 0.9 + Math.cos(a) * t, gz * 0.9 + Math.sin(a) * t, o);
  };
  const broken = (poly: P2[], times: number): P2[][] => { let parts: P2[][] = [area(poly) < 0 ? [...poly].reverse() : poly]; for (let k = times; k > 0; k--) { const a = rng.range(0, 3.14159), g = rng.range(0.004, 0.011), big = parts.reduce((m, p) => (area(p) > area(m) ? p : m)), [mx, mz] = middle(big), q: P2 = [mx + rng.range(-0.2, 0.2), mz + rng.range(-0.2, 0.2)], next = parts.filter((p) => p !== big); for (const s of [1, -1]) { const l = cut(big, q[0], q[1], Math.cos(a) * s, Math.sin(a) * s, g); if (l.length > 2) next.push(l); } parts = next; } return parts; };
  const tone = (x: number, z: number) => clamp(0.46 + (clouds(x * 0.5 + 60, z * 0.5) - 0.5) * 0.9 + (rng.next() - 0.5) * 0.75, 0, 1);

  // ---- what still stands of the edges: long stones along the water, and a few that have gone in
  const wet = d.water ?? new Uint8Array(W * H);
  for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) for (let line = 1; line < (dx ? W : H) - 1; line++) for (let i = 1, from = -1; i < (dx ? H : W); i++) {
    const c = dx ? i * W + line : line * W + i, side = wet[c]! > 0 && kind[c] && !wet[c + dz * W + dx] && kind[c + dz * W + dx];
    if (side) { if (from < 0) from = i; continue; } if (from < 0) continue;
    const e = line + (dx + dz > 0 ? 1 : 0), out = dx + dz, a0 = from, a1 = i; from = -1;
    for (let u = a0 - 0.1; u < a1;) {
      const long = Math.min(rng.range(0.55, 1.15), a1 + 0.1 - u); if (long < 0.25) break; const mu = u + long / 2, deep = rng.range(0.30, 0.38), mid = e + out * (deep / 2 - 0.05), x = dx ? mid : mu, z = dx ? mu : mid; u += long; if (!at(x, z) || at(x, z) === WOOD) continue;
      const k = low.kept(x, z, seedAt), b = dx ? block(x, z, deep, long, 0.009) : block(x, z, long, deep, 0.009);
      if (k > 0.55) { cover(b); lay(b, -0.005 - rng.range(0, 0.008) - (rng.chance(0.15) ? 0.02 : 0), rng.range(-0.02, 0.02), rng.range(-0.02, 0.02), { round: 0.035, arris: 0.030, dish: 0.007, shade: clamp(tone(x, z) + 0.16, 0, 1), warm: rng.next() }); }
      else if (rng.chance(0.42)) { const s = rng.range(-0.55, 0.05), t = rng.range(-0.6, 0.6), X = x - dx * (0.35 + s), Z = z - dz * (0.35 + s), p = b.map(([px, pz]): P2 => { const qx = px - x, qz = pz - z; return [X + qx * Math.cos(t) - qz * Math.sin(t), Z + qx * Math.sin(t) + qz * Math.cos(t)]; }); if (!free(X, Z, 0.16)) continue; cover(p); const g = rng.range(0.08, 0.26); lay(p, low.at(X, Z) + rng.range(-0.01, 0.045), -dx * -g + rng.range(-0.08, 0.08), -dz * -g + rng.range(-0.08, 0.08), { round: 0.05, arris: 0.034, dish: 0.004, shade: tone(X, Z), warm: rng.next() }); }
    }
  }
  function block(cx: number, cz: number, wx: number, wz: number, g = 0): P2[] { return [[cx - wx / 2 + g, cz - wz / 2 + g], [cx + wx / 2 - g, cz - wz / 2 + g], [cx + wx / 2 - g, cz + wz / 2 - g], [cx - wx / 2 + g, cz + wz / 2 - g]]; }

  names.forEach((place, no) => {
    const look = styleOf(d, place), rooms = d.rooms.filter((r) => r.place === place); if (!rooms.length) return;
    const hall = rooms.reduce((a, r) => (r.w * r.d > a.w * a.d ? r : a)), alongX = hall.w >= hall.d, mine = (x: number, z: number, k: number) => at(x, z) === k && of(x, z) === no + 1, hx = hall.x + hall.w / 2, hz = hall.z + hall.d / 2, flip = (u: number, v: number): P2 => (alongX ? [u, v] : [v, u]);
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const r of rooms) { const [p, q] = flip(r.x, r.z), [s, t] = flip(r.x + r.w, r.z + r.d); a0 = Math.min(a0, p); a1 = Math.max(a1, s); b0 = Math.min(b0, q); b1 = Math.max(b1, t); }
    const flagged = (x: number, z: number) => look.flags > 0 && clouds(x * 0.21 + 31 + no * 7, z * 0.21 + 17) + (toEdge(x, z) < 1.1 ? 0.05 : 0) < 0.30 + look.flags * 0.62;

    // ---- boards, along the hall: rows of what widths there were, each row in lengths
    for (let v = b0; v < b1 - 0.04;) {
      const wide = Math.min(rng.range(0.185, 0.30), b1 - v), cv = v + wide / 2, h = wide / 2 - rng.range(0.004, 0.008); v += wide; if (wide < 0.07) continue;
      const onU = (u: number) => { const [x, z] = flip(u, cv); return mine(x, z, WOOD); };
      for (let u = a0; u < a1;) {
        if (!onU(u + 0.05)) { u += 0.25; continue; }
        let end = u; while (end < a1 && onU(end + 0.05)) end += 0.25; const start = u; u = end; let p = start + 0.004, first = true;
        while (p < end - 0.06) {
          let q = Math.min(end - 0.004, p + (first ? rng.range(0.8, 4.2) : rng.range(2.2, 4.6))); first = false; if (end - q < 0.5) q = end - 0.004;
          const [mx, mz] = flip((p + q) / 2, cv), rot = clouds(mx * 0.24 + 7, mz * 0.24 + 2), shade = clamp(tone(mx, mz) + rng.range(-0.18, 0.18), 0, 1), strip = rng.int(0, BOARDS), o = rng.range(0, 2), turned = rng.chance(0.5) ? -1 : 1, warm = rng.next();
          const pieces: [number, number, boolean, boolean][] = [];
          if (rng.chance(rot > 0.60 ? 0.24 : 0.025)) { /* gone */ if (rng.chance(0.55)) { const c = p + (q - p) * rng.range(0.2, 0.8); if (rng.chance(0.5)) pieces.push([p, c, false, true]); else pieces.push([c, q, true, false]); } } else {
            // Where the floor went down the board went with it, or broke at the edge.
            let s = p, wasLow = false, torn = false; for (let k = p; k <= q; k += 0.2) { const [x, z] = flip(k, cv), l = low.at(x, z), sunk = l < -0.085; if (k > p && sunk !== wasLow) { pieces.push([s, k - rng.range(0.01, 0.12), torn, true]); s = k + rng.range(0.0, 0.10); torn = true; } wasLow = sunk; } pieces.push([s, q, torn, false]);
          }
          p = q + rng.range(0.006, 0.016);
          for (const [s, t, tornA, tornB] of pieces) {
            if (t - s < 0.12) continue; const cu = (s + t) / 2, [x, z] = flip(cu, cv), end2 = (e: number, tear: boolean, k: number): P2[] => (tear ? [[e + rng.range(-0.06, 0.06), cv + k * h], [e + rng.range(-0.13, 0.13), cv + k * h * 0.2], [e + rng.range(-0.06, 0.06), cv - k * h]] : [[e, cv + k * h], [e, cv - k * h]]), poly = [...end2(s, tornA, 1), ...end2(t, tornB, -1)].map(([a, b]) => flip(a, b));
            const here = low.at(x, z), [xa, za] = flip(s + 0.1, cv), [xb, zb] = flip(t - 0.1, cv), g = (low.at(xb, zb) - low.at(xa, za)) / Math.max(0.3, t - s - 0.2) * 0.8, roll = rng.range(-0.02, 0.02) + (here < -0.03 ? rng.range(-0.10, 0.10) : 0), pitch = g + rng.range(-0.004, 0.004), [gx, gz] = flip(pitch, roll);
            cover(block(x, z, ...(flip(t - s, wide))));
            const lie = alongX ? 1 : -1; void lie;
            lay(poly, here - 0.006 - rng.range(0, 0.009) - (tornA || tornB ? rng.range(0, 0.02) : 0), gx, gz, { layer: PLANK, round: 0, arris: 0.009, dish: 0.001, shade, warm, face: (X, Z) => { const a = alongX ? X : Z, b = ((alongX ? Z : X) - cv) / wide; return [(a + o) / 2, (strip + 0.04 + clamp(b * turned + 0.5, 0, 1) * 0.92) / BOARDS]; } });
          }
        }
      }
    }

    // ---- two lines of flat stones that carts went on
    if (look.track !== null) for (const off of [-0.62, 0.62]) for (let u = a0; u < a1;) {
      const long = rng.range(0.55, 1.3), g = 0.008, cv = (b0 === (alongX ? hall.z : hall.x) || true ? (alongX ? hz : hx) : 0) + look.track + off, wob = (noise(u * 0.4, no * 3 + off) - 0.5) * 0.14, wide = rng.range(0.36, 0.44), cu = u + long / 2, [x, z] = flip(cu, cv + wob); u += long; if (!mine(x, z, SETTS) || !free(x, z, 0.14) || rng.chance(0.05)) continue;
      const p = (alongX ? block(x, z, long, wide, g) : block(x, z, wide, long, g)); cover(p); for (const q of rng.chance(0.22) ? broken(p, 1) : [p]) settle(q, -rng.range(0, 0.007), 0.35, { round: 0.03, arris: 0.022, dish: 0.009, shade: clamp(tone(x, z) + 0.2, 0, 1), warm: 0.3 + rng.next() * 0.5 });
    }
    // ---- great slabs, in courses that wander
    if (look.flags > 0) for (let v = b0 - 0.4; v < b1 + 0.3;) {
      const deep = [0.62, 0.78, 0.94, 1.12][rng.int(0, 4)]!;
      for (let u = a0 - rng.range(0, 0.9); u < a1;) {
        const long = rng.chance(0.1) ? rng.range(1.7, 2.2) : rng.range(0.7, 1.55), g = rng.range(0.010, 0.020), put = (a: number, b: number): P2 => flip(a + (noise(a * 0.9, b * 0.9) - 0.5) * 0.18, b + (noise(a * 0.9 + 40, b * 0.9 + 40) - 0.5) * 0.18), poly = [put(u + g, v + g), put(u + long - g, v + g), put(u + long - g, v + deep - g), put(u + g, v + deep - g)], [x, z] = middle(poly); u += long;
        if (!mine(x, z, SETTS) || !flagged(x, z) || !free(x, z, Math.min(long, deep) * 0.42) || rng.chance(0.035)) continue;
        cover(poly); const shade = tone(x, z), warm = rng.next(), how: How = { round: 0.05, arris: rng.range(0.018, 0.032), dish: rng.range(0.004, 0.014), shade, warm };
        const slope = Math.abs(low.at(x + 0.4, z) - low.at(x - 0.4, z)) + Math.abs(low.at(x, z + 0.4) - low.at(x, z - 0.4));
        if (rng.chance(0.20 + slope * 3)) for (const q of broken(poly, rng.int(1, 4))) settle(q, -rng.range(0, 0.016), 0.8, { ...how, round: 0.022, arris: 0.013, dish: 0.002 }); else settle(poly, -rng.range(0, 0.010) - (rng.chance(0.12) ? 0.018 : 0), 0.3, how);
      }
      v += deep;
    }
    // ---- rings round the last floor: setts, and every fourth ring long stones
    if (look.way === 'rings') for (let r = 0.75, n = 0; r < 15; n++) {
      const great = look.robbed ? [3, 5, 11, 15, 22, 24, 33, 40].includes(n) : n % 5 === 4, deep = great ? 0.46 : 0.235 * rng.range(0.9, 1.1), size = great ? 1.1 : 0.31, many = Math.max(6, Math.round(6.2832 * (r + deep / 2) / size)), from = rng.range(0, 6.283); let a = from;
      for (let i = 0; i < many; i++) {
        const b = from + (i + 1 + (i < many - 1 ? rng.range(-0.18, 0.18) : 0)) / many * 6.2832, g = 0.009 / Math.max(r, 0.4), p: P2[] = [], arc = Math.max(1, Math.round((b - a) * r / 0.5)); for (let k = 0; k <= arc; k++) { const t = a + g + (b - a - g * 2) * k / arc; p.push([hx + Math.cos(t) * (r + 0.009), hz + Math.sin(t) * (r + 0.009)]); } for (let k = arc; k >= 0; k--) { const t = a + g + (b - a - g * 2) * k / arc; p.push([hx + Math.cos(t) * (r + deep - 0.009), hz + Math.sin(t) * (r + deep - 0.009)]); } a = b;
        const [x, z] = middle(p), l = low.at(x, z); if (!mine(x, z, SETTS) || !free(x, z, deep * 0.36) || rng.chance(l < -0.1 ? 0.14 : 0.02)) continue; if (look.robbed && clouds(x * 0.24 + 11, z * 0.24 + 5) > (great ? 0.52 : 0.60)) continue; cover(p);
        settle(p, -noise(x * 0.8, z * 0.8) * 0.014 - rng.range(0, 0.010), great ? 0.4 : 1, great ? { round: 0.03, arris: 0.024, dish: 0.008, shade: clamp(tone(x, z) + 0.14, 0, 1), warm: rng.next() } : { round: 0.045, arris: 0.024, dish: -0.005, shade: tone(x, z), warm: rng.next(), scale: 0.62, plain: true });
      }
      r += deep;
    }
    // ---- setts wherever nothing else lies: rows that sag, or arches side by side as they are laid where carts turn
    const big = look.large ?? 1, ROW = 0.225 * big, ARCH = 2.7, sagAt = (q: number, v: number) => (look.way === 'arches' ? 0.52 * (1 - (2 * (((q / ARCH) % 1 + 1) % 1) - 1) ** 2) : 0) + (noise(q * 0.45 + no * 9, v * 0.30) - 0.5) * 0.62 + (noise(q * 1.6 + 9, v * 1.2) - 0.5) * 0.08;
    for (let v = b0 - 1; v < b1 + 0.6; v += ROW) for (let u = a0 - rng.range(0, 0.3); u < a1;) {
      const long = rng.range(0.20, 0.38) * big, mu = u + long / 2, mv = v + ROW / 2 + sagAt(mu, v); u += long; const [x, z] = flip(mu, mv), k = of(x, z) === no + 1 ? at(x, z) : 0; if (k !== SETTS && k !== SHINGLE) continue;
      const slope = (sagAt(mu + 0.08, v) - sagAt(mu - 0.08, v)) / 0.16, lean = Math.atan(slope), near = Math.cos(lean), l = low.at(x, z); if (!free(x, z, ROW * 0.34 * near)) continue;
      if (rng.chance(k === SHINGLE ? 0.35 : l < -0.1 ? 0.15 : l < -0.02 ? 0.20 : clouds(x * 0.33 + 5, z * 0.33 + 71) > 0.66 ? 0.32 : 0.022)) continue;
      const ha = long / 2 / near - rng.range(0.006, 0.011), hb = ROW / 2 * near - rng.range(0.005, 0.011), t = lean + rng.range(-0.06, 0.06) + (l < -0.02 ? rng.range(-0.12, 0.12) : 0), c = Math.cos(t), s = Math.sin(t), poly: P2[] = [];
      for (const [pa, pb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const a = pa * ha * rng.range(0.94, 1.0), b = pb * hb * rng.range(0.92, 1.0); poly.push(flip(mu + a * c - b * s, mv + a * s + b * c)); }
      settle(poly, -noise(x * 0.9, z * 0.9) * 0.018 - rng.range(0, 0.012), 1.3, { round: 0.052, arris: 0.026, dish: -0.006, shade: tone(x, z), warm: rng.next(), scale: 0.62, plain: true });
    }
  });

  // ---- shells, thrown out by whoever ate what was in them
  for (let n = 0; n < W * H / 26; n++) {
    const x = rng.range(1, W - 1), z = rng.range(1, H - 1); if (!at(x, z)) continue; const e = low.off(x, z); if (e < -1.4 && !rng.chance(0.25)) continue;
    for (let i = rng.int(3, 16); i > 0; i--) { const q = Math.sqrt(rng.next()) * 0.42, a = rng.range(0, 6.283), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q * 0.6; if (!at(px, pz)) continue; const r = rng.range(0.016, 0.034), y = low.at(px, pz) - 0.006, base = pos.length / 3, t = rng.range(0, 6.28), u = rng.next() + 1, v = rng.next() * 0.4 + 1, dark = rng.chance(0.55) ? 0.12 : 0.75; for (let c = 0; c < 6; c++) { const w = c * 1.0472, X = Math.cos(w) * r, Z = Math.sin(w) * r * 0.55 + (c < 4 && c > 0 ? r * 0.12 : 0), ax = X * Math.cos(t) - Z * Math.sin(t), az = X * Math.sin(t) + Z * Math.cos(t); corner(px + ax, y, pz + az, ax * 20, 1, az * 20, u + ax, v + az, SHELL, dark, 0.4, 1); } const m = corner(px, y + r * 0.42, pz, 0, 1, 0, u, v, SHELL, dark, 0.4, 1); for (let c = 0; c < 6; c++) idx.push(base + c, m, base + (c + 1) % 6); }
  }

  // ---- the mud under it, which goes down with it
  const step = 0.5, gw = W / step, gh = H / step, id = new Int32Array((gw + 1) * (gh + 1)).fill(-1), solid = (i: number, j: number) => at((i + 0.5) * step, (j + 0.5) * step) > 0;
  const deep = (x: number, z: number) => low.at(x, z) + BED + (noise(x * 1.3, z * 1.3) - 0.5) * 0.026 + (at(x, z) === SHINGLE ? 0.03 : 0);
  const ground = (i: number, j: number) => { const k = j * (gw + 1) + i; if (id[k]! < 0) { const x = i * step, z = j * step; id[k] = corner(x, deep(x, z), z, -(deep(x + 0.2, z) - deep(x - 0.2, z)) / 0.4, 1, -(deep(x, z + 0.2) - deep(x, z - 0.2)) / 0.4, x * 0.5 + 0.13, z * 0.5 + 0.31, SILT, 0.5, 0.5, 0); } return id[k]!; };
  // Half a metre of it goes in under the walls: otherwise the river shows along their feet.
  const under = (i: number, j: number) => solid(i, j) || (i > 0 && solid(i - 1, j)) || (i < gw - 1 && solid(i + 1, j)) || (j > 0 && solid(i, j - 1)) || (j < gh - 1 && solid(i, j + 1));
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) if (under(i, j)) { const a = ground(i, j), b = ground(i + 1, j), c = ground(i + 1, j + 1), e = ground(i, j + 1); idx.push(a, e, c, a, c, b); }

  // ---- each place its own share: triangles by where they lie, and the sheet
  const out: Paving[] = [], S = d.solids;
  names.forEach((place, no) => {
    const look = styleOf(d, place), PER = look.per; let x0 = W, z0 = H, x1 = 0, z1 = 0; for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (placeAt[z * W + x] === no + 1) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1); } if (x0 >= x1) return; x0--; z0--; x1++; z1++;
    const sw = Math.ceil((x1 - x0) * PER / 2) * 2, sh = Math.ceil((z1 - z0) * PER / 2) * 2, sheet = new Uint8Array(sw * sh * 4), dark = new Float32Array(sw * sh).fill(1), soot = new Float32Array(sw * sh);
    if (S) for (let k = 0; k < S.length; k += 5) { const r = Math.max(S[k + 2]!, S[k + 3]!) * 1.3 + 1.1, cx = S[k]!, cz = S[k + 1]!; if (cx < x0 - r || cx > x1 + r || cz < z0 - r || cz > z1 + r) continue; for (let b = Math.max(0, Math.floor((cz - r - z0) * PER)); b < Math.min(sh, (cz + r - z0) * PER); b++) for (let a = Math.max(0, Math.floor((cx - r - x0) * PER)); a < Math.min(sw, (cx + r - x0) * PER); a++) { const q = solidDistance(S, k, x0 + (a + 0.5) / PER, z0 + (b + 0.5) / PER), i = b * sw + a; dark[i] = dark[i]! * (1 - 0.72 * Math.exp(-Math.max(0, q) / 0.24)); soot[i] = Math.max(soot[i]!, 0.6 * Math.exp(-Math.max(0, q) / 0.3)); } }
    for (let b = 0; b < sh; b++) for (let a = 0; a < sw; a++) {
      const x = x0 + (a + 0.5) / PER, z = z0 + (b + 0.5) / PER, i = b * sw + a, o = i * 4, k = at(x, z), l = low.at(x, z), e = low.off(x, z); if (!k) { sheet[o + 3] = 60; continue; }
      const near = toEdge(x, z), foot = Math.exp(-near / 0.42), mat = clouds(x * 0.62 + 12, z * 0.62 + 44) + (noise(x * 3.3, z * 3.3) - 0.5) * 0.14;
      // Weed: in the joints nearly everywhere, over the stones where the water stands or has stood, thickest along its edge.
      const line = Math.exp(-(((e + 0.18 + (noise(x * 1.1 + 4, z * 1.1) - 0.5) * 1.1) / 0.30) ** 2)), over = e > -1.9 ? smooth(0.60 - line * 0.20 - (e > 0.3 ? 0.10 : 0), 0.78 - line * 0.16 - (e > 0.3 ? 0.08 : 0), mat) : 0, corner_ = smooth(0.55, 0.0, near) * smooth(0.50, 0.70, mat + 0.06);
      const weed = l - 0.066 + 0.066 * Math.max(over, corner_ * 0.9) + (k === WOOD ? -0.012 : 0);
      // What rain has left, where the floor has sunk a little.
      const lies = clouds(x * 0.31 + 90, z * 0.31 + 12) + (noise(x * 2.3, z * 2.3) - 0.5) * 0.05 + (e > -1 && e < 0.2 ? 0.05 : 0), water = l - 0.075 + 0.070 * smooth(look.wet[0], look.wet[1], lies) * (k === WOOD ? 0.92 : 1);
      sheet[o] = byLevel(weed); sheet[o + 1] = byLevel(water); sheet[o + 2] = clamp(Math.max(soot[i]!, foot * 0.95 * (0.5 + clouds(x * 1.2, z * 1.2))) + smooth(0.54, 0.76, clouds(x * 0.5 + 50, z * 0.5)) * 0.42, 0, 1) * 255; sheet[o + 3] = clamp(dark[i]! * (1 - 0.70 * foot), 0.06, 1) * 255;
    }
    const nearW = Math.ceil(sw / 2), nearH = Math.ceil(sh / 2), near = new Uint8Array(nearW * nearH), row = new Uint8Array(sw * sh), R = 4; for (let i = 0; i < row.length; i++) row[i] = Math.min(255, Math.max(sheet[i * 4]! + Math.ceil(NEAR.weed / DEPTH.span * 255), sheet[i * 4 + 1]! + Math.ceil(NEAR.water / DEPTH.span * 255)));
    const wide = new Uint8Array(nearW * sh); for (let b = 0; b < sh; b++) for (let a = 0; a < nearW; a++) { let m = 0; for (let k = Math.max(0, a * 2 - R); k <= Math.min(sw - 1, a * 2 + 1 + R); k++) m = Math.max(m, row[b * sw + k]!); wide[b * nearW + a] = m; } for (let b = 0; b < nearH; b++) for (let a = 0; a < nearW; a++) { let m = 0; for (let k = Math.max(0, b * 2 - R); k <= Math.min(sh - 1, b * 2 + 1 + R); k++) m = Math.max(m, wide[k * nearW + a]!); near[b * nearW + a] = m; }
    out.push({ parts: [], x: x0, z: z0, w: sw / PER, d: sh / PER, sheet, sheetW: sw, sheetH: sh, near, nearW, nearH, instead: instead.slice(), place, per: PER, tile: tileOf(d) }); // its own copy: each goes to the page by itself
  });
  const TILE = tileOf(d), across = Math.ceil(W / TILE), rows = Math.ceil(H / TILE), squares = new Map<number, number[]>();
  for (let i = 0; i < idx.length; i += 3) {
    let x = 0, z = 0; for (let k = 0; k < 3; k++) { x += pos[idx[i + k]! * 3]! / 3; z += pos[idx[i + k]! * 3 + 2]! / 3; } let whose = of(x, z); if (!whose) for (const [a, b] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.3, 0.3], [-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3]] as const) if ((whose = of(x + a, z + b))) break; if (!whose) continue;
    const key = whose * 10000 + clamp(Math.floor(z / TILE), 0, rows - 1) * across + clamp(Math.floor(x / TILE), 0, across - 1); let q = squares.get(key); if (!q) squares.set(key, (q = [])); q.push(idx[i]!, idx[i + 1]!, idx[i + 2]!);
  }
  const slot = new Int32Array(pos.length / 3).fill(-1);
  for (const [key, q] of squares) {
    const p = out.find((o) => o.place === names[Math.floor(key / 10000) - 1]); if (!p) continue; const i = key % 10000, cx = ((i % across) + 0.5) * TILE, cz = (Math.floor(i / across) + 0.5) * TILE, had: number[] = [], index = new Uint16Array(q.length); q.forEach((c, k) => { if (slot[c]! < 0) { slot[c] = had.length; had.push(c); } index[k] = slot[c]!; });
    const n = had.length, position = new Int16Array(n * 3), normal = new Int8Array(n * 3), uv = new Uint16Array(n * 2), stone = new Uint8Array(n * 4); if (n > 65535) throw new Error('too many corners in a square of floor');
    // Each square counts its pictures from its own corner, so that sixteen bits are enough.
    let mu = 0, mv = 0; void mu; void mv; for (const c of had) { mu = Math.min(mu, tex[c * 2]!); mv = Math.min(mv, tex[c * 2 + 1]!); }
    had.forEach((c, k) => {
      slot[c] = -1; const a = c * 3, b = k * 3, e = c * 4, f = k * 4, far = sto[e] === SILT || sto[e] === PLANK;
      position[b] = Math.round((pos[a]! - cx) / PACK.reach * 32767); position[b + 1] = Math.round(pos[a + 1]! / PACK.reach * 32767); position[b + 2] = Math.round((pos[a + 2]! - cz) / PACK.reach * 32767); for (let j = 0; j < 3; j++) normal[b + j] = Math.round(nor[a + j]! * 127);
      uv[k * 2] = Math.round((tex[c * 2]! - (far && sto[e] === SILT ? Math.floor(cx * 0.5) - 4 : 0)) / PACK.uv * 65535); uv[k * 2 + 1] = Math.round((tex[c * 2 + 1]! - (far && sto[e] === SILT ? Math.floor(cz * 0.5) - 4 : 0)) / PACK.uv * 65535);
      stone[f] = sto[e]!; stone[f + 1] = Math.round(clamp(sto[e + 1]!, 0, 1) * 255); stone[f + 2] = Math.round(sto[e + 2]! * 127.5); stone[f + 3] = Math.round((sto[e + 3]! + 1) * 127.5);
    });
    const s: Square = { x: cx, z: cz, position, normal, uv, stone, index }; p.parts.push(s);
  }
  return out;
}
/** Whether tonight's place has such floors: the common night at the river. */
export const weirPaved = (d: DungeonData, area: number) => area === 1 && !d.notice && d.seed !== 0 && (d.job ? jobAtTheRiver(d) : !!d.water);
/** Whether it has gone down to the water by itself: the tide at the Sea Gate comes over a floor that has not. */
export const weirSunk = (d: DungeonData, area: number) => weirPaved(d, area) && !!d.water && d.job?.id !== JobId.Gate;
