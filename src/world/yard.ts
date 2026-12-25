import { Rng, clamp, lerp, smooth } from '../core/math.ts';
import { noise } from './paving.ts';

/**
 * What lies round the Late House: a wet yard of setts between the house and its wall, the way from the door to the gate, a well, the woodpile, the washing that nobody
 * took in, Maud's beds, grass, a hedge and one old apple tree. Nobody ever gets there; it is for whoever looks out over the low walls. It is always the same yard and
 * is made here, corner by corner, while the night loads, so it costs no file.
 *
 * All of its light is laid down with it (`Lit`): the moon with the shadows of house, tree and well in it, and the light of the windows as it falls over the ground, bars
 * and all. So the picture only has to multiply (engine/yard.ts), asks no light of the grid and draws no shadow.
 *
 * Metres from the house's far corner, as in home.ts.
 */
export interface YardMesh { /** in 32767ths of REACH, four to a corner */ position: Int16Array; normal: Int8Array; /** in 32767ths of TURNS */ uv: Int16Array; /** colour, and the layer of the shared textures (tools/art/layout.py) */ tint: Uint8Array; /** moon, windows (128 is one), how open, KIND * 50 */ light: Uint8Array; index: Uint16Array | Uint32Array }
/** How far from the house's corner a corner of the yard may be, metres, and how many times a picture may repeat, for sixteen bits. */
export const REACH = 26, TURNS = 32;
export interface Yard { solid: YardMesh; leaves: YardMesh; /** four bytes a texel: moon, windows, water, green */ sheet: Uint8Array; x: number; z: number; w: number; h: number; per: number }
/** `garden` 0 before anybody has paid for it, then how high it stands, 1 to 3. */
export interface YardState { white: boolean; garden: number }
export const KIND = { thing: 0, ground: 1, burns: 2, cloth: 3, water: 4, /** no rain gets to it: it does not shine */ dry: 5 } as const;
/** Cells of the leaves' picture (engine/yard.ts draws it): small leaves on a twig, grass, broad leaves, flowers. */
export const LEAF = { spray: 0, grass: 1, broad: 2, bloom: 3 } as const;
const SLAB = 0, TRIM = 2, ROUGH = 3, IRON = 5, WOOD = 6, CLOTH = 7;
export const YARD = { x0: -10, z0: -10, x1: 23.5, z1: 21.5, per: 11 } as const;
const HOUSE = { w: 12, d: 10, high: 3.1 } as const, WALL = 0.52;
type V3 = readonly [number, number, number];
type RGB = readonly [number, number, number];
const norm = (x: number, y: number, z: number): [number, number, number] => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const clouds = (x: number, z: number) => noise(x, z) * 0.55 + noise(x * 2.1 + 7, z * 2.1 + 3) * 0.28 + noise(x * 4.3 + 1, z * 4.3 + 9) * 0.17;
/** How far outside the house a place is. */
const off = (x: number, z: number) => Math.hypot(Math.max(-x, 0, x - HOUSE.w), Math.max(-z, 0, z - HOUSE.d));

// ---- where things are
export const GARDEN = { x0: 12.86, x1: 14.84, z0: 1.86, z1: 5.34 } as const;
const WELL = { x: 17.0, z: 8.3 }, GATE = { x: 19.3, z: 0.4 }, TREE = { x: 16.2, z: 14.9 }, BUTT = { x: 13.05, z: 10.98 }, PILE = { x0: 2.6, x1: 6.2, z: 10.98 }, BLOCK = { x: 7.7, z: 12.3 }, LINE_ = { a: [4.0, 14.6], b: [10.6, 13.7] } as const;
/** Windows: the middle of each, which way it looks, and how much light is behind it. The two near walls have theirs too, though the picture has taken the walls away. */
const WINDOWS: readonly { x: number; z: number; nx: number; nz: number; much: number }[] = [
  { x: 7, z: -WALL, nx: 0, nz: -1, much: 1 }, { x: -WALL, z: 5, nx: -1, nz: 0, much: 0.75 }, { x: -WALL, z: 9, nx: -1, nz: 0, much: 0.9 },
  { x: 12 + WALL, z: 4.1, nx: 1, nz: 0, much: 1.25 }, { x: 12 + WALL, z: 7.9, nx: 1, nz: 0, much: 1.15 }, { x: 3.4, z: 10 + WALL, nx: 0, nz: 1, much: 0.8 }, { x: 9.2, z: 10 + WALL, nx: 0, nz: 1, much: 1.1 },
];
const SILL = 1.17, HEAD = 2.36, HALF = 0.56;
/** Small lights of the yard itself: beside the door, and on the gatepost. x y z, how much. */
const LANTERNS: readonly (readonly [number, number, number, number])[] = [[12.62, 1.95, -0.95, 2.4], [GATE.x - 0.1, 1.72, GATE.z + 1.32, 2.6]];
/** Towards the moon: from the left, a little from behind. The same in engine/yard.ts. */
export const MOON_AT = norm(-0.66, 1, -0.22);

/** What stands in the way of light: an upright round thing, or a box. */
interface Stands { x: number; z: number; r: number; d: number; c: number; s: number; y0: number; y1: number; lets: number }

/** The setts: how paved a place is, 0..1. */
function pavedAt(x: number, z: number): number {
  const wob = (clouds(x * 0.35 + 3, z * 0.35 + 8) - 0.5) * 2.4;
  const east = smooth(18.3, 17.0, x + wob) * smooth(12.0, 12.4, x) * smooth(13.2, 12.0, z + wob) * smooth(-3.6, -2.6, z + wob * 0.5), south = smooth(13.4, 12.3, z + wob) * smooth(9.9, 10.4, z) * smooth(-0.4, 1.2, x + wob);
  const door = smooth(1.7, 0.9, Math.abs(z + 1.5 + wob * 0.15)) * smooth(8.2, 9.6, x) * smooth(19.6, 18.9, x), gate = smooth(1.7, 0.9, Math.abs(z - GATE.z + wob * 0.15)) * smooth(12.5, 14, x) * smooth(22, 20, x);
  return clamp(Math.max(east, south, door, gate), 0, 1);
}
const inBeds = (x: number, z: number, by = 0) => x > GARDEN.x0 - by && x < GARDEN.x1 + by && z > GARDEN.z0 - by && z < GARDEN.z1 + by;
/** Where water stands, 0..1. */
function puddleAt(x: number, z: number): number {
  const k = clouds(x * 0.55 + 21, z * 0.55 + 5), fixed = Math.max(1 - Math.hypot((x - 15.9) / 1.35, (z - 6.2) / 0.85), 1 - Math.hypot((x - 9.4) / 1.5, (z - 11.9) / 0.62), 1 - Math.hypot((x - 17.4) / 1.3, (z - 1.6) / 0.7), 1 - Math.hypot((x - 7.0) / 1.2, (z + 3.9) / 0.8), 0);
  return clamp(Math.max(smooth(0.63, 0.70, k), smooth(0.10, 0.34, fixed + (noise(x * 2.3, z * 2.3) - 0.5) * 0.5)) * smooth(0.35, 0.8, pavedAt(x, z) + 0.2 * (z < 0 ? 1 : 0)) * (inBeds(x, z, 0.25) ? 0 : 1) * smooth(0.5, 0.9, off(x, z)), 0, 1);
}
/** How high the ground lies. */
function liesAt(x: number, z: number): number {
  const p = pavedAt(x, z), far = off(x, z);
  return lerp(-0.03 + (clouds(x * 0.4, z * 0.4) - 0.5) * 0.26 + smooth(5, 9, far) * 0.22, -0.115 + (clouds(x * 0.5 + 9, z * 0.5) - 0.5) * 0.05, p) - puddleAt(x, z) * 0.03;
}
/** The three of them are asked some hundred thousand times: worked out once, six to a metre, and blended. */
const FINE = 6, ACROSS = Math.round((YARD.x1 - YARD.x0) * FINE) + 2, DOWN = Math.round((YARD.z1 - YARD.z0) * FINE) + 2;
function known(f: (x: number, z: number) => number) {
  let all: Float32Array | null = null;
  return (x: number, z: number): number => {
    if (!all) { all = new Float32Array(ACROSS * DOWN); for (let b = 0; b < DOWN; b++) for (let a = 0; a < ACROSS; a++) all[b * ACROSS + a] = f(YARD.x0 + a / FINE, YARD.z0 + b / FINE); }
    const u = clamp((x - YARD.x0) * FINE, 0, ACROSS - 1.001), v = clamp((z - YARD.z0) * FINE, 0, DOWN - 1.001), a = u | 0, b = v | 0, p = u - a, q = v - b, o = b * ACROSS + a;
    return (all[o]! * (1 - p) + all[o + 1]! * p) * (1 - q) + (all[o + ACROSS]! * (1 - p) + all[o + ACROSS + 1]! * p) * q;
  };
}
const paved = known(pavedAt), puddle = known(puddleAt), grassy = known((x, z) => clouds(x * 0.6, z * 0.6)), mossy = known((x, z) => clouds(x * 1.3 + 50, z * 1.3)), torn = known((x, z) => lerp(0.42, 1, smooth(0.36, 0.60, clouds(x * 0.22 + 31, z * 0.22 + 14))));
export const groundAt = known(liesAt);

class Maker {
  readonly pos: number[] = []; readonly nor: number[] = []; readonly st: number[] = []; readonly tint: number[] = []; readonly light: number[] = []; readonly idx: number[] = [];
  /** What the next corners are of. */
  layer = WOOD; rgb: RGB = [1, 1, 1]; kind: number = KIND.thing; open = 1;
  readonly lit: (x: number, y: number, z: number, n: V3) => readonly [number, number];
  constructor(lit: Maker['lit']) { this.lit = lit; }
  of(layer: number, rgb: RGB, kind: number = KIND.thing, open = 1) { this.layer = layer; this.rgb = rgb; this.kind = kind; this.open = open; return this; }
  corner(x: number, y: number, z: number, n: V3, u: number, v: number, open = this.open, shade = 1): number {
    const [m, w] = this.lit(x, y, z, n), k = (q: number) => Math.round(Math.sqrt(clamp(q * shade, 0, 1)) * 255);
    this.pos.push(x, y, z); this.nor.push(Math.round(n[0] * 127), Math.round(n[1] * 127), Math.round(n[2] * 127), 0); this.st.push(u, v);
    this.tint.push(k(this.rgb[0]), k(this.rgb[1]), k(this.rgb[2]), this.layer); this.light.push(Math.round(clamp(m, 0, 1) * 255), Math.round(clamp(w, 0, 1.99) * 128), Math.round(clamp(open, 0, 1) * 255), this.kind * 50); return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c); }
  /** Two triangles, turned to where `n` looks. */
  quad(a: number, b: number, c: number, d: number) { this.idx.push(a, b, c, a, c, d); }
  face(p: readonly V3[], n: V3, uv: readonly (readonly [number, number])[], open = this.open, shade = 1) {
    const k = p.map((q, i) => this.corner(q[0], q[1], q[2], n, uv[i]![0], uv[i]![1], open, shade));
    const [a, b, c] = p as [V3, V3, V3], x = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), y = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), z = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (let i = 1; i + 1 < k.length; i++) if (x * n[0] + y * n[1] + z * n[2] >= 0) this.tri(k[0]!, k[i]!, k[i + 1]!); else this.tri(k[0]!, k[i + 1]!, k[i]!);
  }
  /** A block with its edges taken off. `yaw` about y, then `lean` about its own x, `roll` about its own z; the grain runs along its longest side. */
  box(cx: number, cy: number, cz: number, w: number, h: number, d: number, o: { yaw?: number; lean?: number; roll?: number; bevel?: number; seed?: number; low?: number } = {}) {
    const { yaw = 0, lean = 0, roll = 0, bevel = 0.012, seed = 0, low = 1 } = o, cy_ = Math.cos(yaw), sy = Math.sin(yaw), cl = Math.cos(lean), sl = Math.sin(lean), cr = Math.cos(roll), sr = Math.sin(roll);
    const turn = (x: number, y: number, z: number): [number, number, number] => { const X = x * cr - y * sr, Y = x * sr + y * cr, y2 = Y * cl - z * sl, z2 = Y * sl + z * cl; return [X * cy_ + z2 * sy, y2, -X * sy + z2 * cy_]; };
    const H = [w / 2, h / 2, d / 2] as const, b = Math.min(bevel, H[0] * 0.8, H[1] * 0.8, H[2] * 0.8), long = w >= h && w >= d ? 0 : h >= d ? 1 : 2, id = new Int32Array(24);
    for (let ax = 0; ax < 3; ax++) for (let s = 0; s < 2; s++) for (let q = 0; q < 4; q++) {
      const g = [q & 1 ? 1 : -1, q & 2 ? 1 : -1], p = [0, 0, 0], n = [0, 0, 0], e = (ax + 1) % 3, f = (ax + 2) % 3; p[ax] = (s ? 1 : -1) * H[ax]!; p[e] = g[0]! * (H[e]! - b); p[f] = g[1]! * (H[f]! - b); n[ax] = s ? 1 : -1;
      const [x, y, z] = turn(p[0]!, p[1]!, p[2]!), N = turn(n[0]!, n[1]!, n[2]!), across = ax === long ? e : e === long ? f : e, along = ax === long ? f : long;
      id[ax * 8 + s * 4 + q] = this.corner(cx + x, cy + y, cz + z, N, p[along]! * 0.5 + seed * 0.37, p[across]! * 0.5 + seed * 0.61, this.open * lerp(low, 1, smooth(-H[1], H[1], y)));
    }
    const at = (ax: number, x: number, y: number, z: number) => { const g = [x, y, z], e = (ax + 1) % 3, f = (ax + 2) % 3; return id[ax * 8 + (g[ax]! > 0 ? 4 : 0) + (g[e]! > 0 ? 1 : 0) + (g[f]! > 0 ? 2 : 0)]!; };
    for (let ax = 0; ax < 3; ax++) for (let s = 0; s < 2; s++) { const o_ = ax * 8 + s * 4; if (s) this.idx.push(id[o_]!, id[o_ + 1]!, id[o_ + 3]!, id[o_]!, id[o_ + 3]!, id[o_ + 2]!); else this.idx.push(id[o_]!, id[o_ + 3]!, id[o_ + 1]!, id[o_]!, id[o_ + 2]!, id[o_ + 3]!); }
    // The twelve edges and eight corners; both sides are drawn, so nobody asks which way they run.
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) for (const t of [-1, 1]) { const e = (ax + 1) % 3, f = (ax + 2) % 3, p = (k: number, along: number) => { const g = [0, 0, 0]; g[ax] = along; g[e] = s; g[f] = t; return at(k, g[0]!, g[1]!, g[2]!); }; this.quad(p(e, -1), p(e, 1), p(f, 1), p(f, -1)); }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) this.tri(at(0, x, y, z), at(1, x, y, z), at(2, x, y, z));
  }
  /** Round, along a path of points; its ends are closed when `ends`. */
  tube(path: readonly V3[], radius: number | readonly number[], sides = 6, seed = 0, ends = false) {
    let was: number[] = []; const R = (i: number) => (typeof radius === 'number' ? radius : radius[i]!), n = path.length;
    for (let i = 0, run = 0; i < n; i++) {
      const p = path[i]!, a = path[Math.max(0, i - 1)]!, b = path[Math.min(n - 1, i + 1)]!, t = norm(b[0] - a[0], b[1] - a[1], b[2] - a[2]), up: V3 = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s = norm(t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]), q: V3 = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]];
      if (i) run += Math.hypot(p[0] - path[i - 1]![0], p[1] - path[i - 1]![1], p[2] - path[i - 1]![2]);
      const ring: number[] = []; for (let k = 0; k <= sides; k++) { const w = k / sides * Math.PI * 2, c = Math.cos(w), z = Math.sin(w), m = norm(s[0] * c + q[0] * z, s[1] * c + q[1] * z, s[2] * c + q[2] * z); ring.push(this.corner(p[0] + m[0] * R(i), p[1] + m[1] * R(i), p[2] + m[2] * R(i), m, run * 0.5 + seed * 0.37, k / sides * R(0) * 3 + seed * 0.61)); }
      if (i) for (let k = 0; k < sides; k++) this.quad(was[k]!, was[k + 1]!, ring[k + 1]!, ring[k]!); was = ring;
      if (ends && (i === n - 1 || i === 0 && t[1] < 0.5 && Math.abs(t[2]) < 0.9)) { const m: V3 = i ? t : [-t[0], -t[1], -t[2]], rgb = this.rgb; this.rgb = [Math.min(1, rgb[0] * 3.1), Math.min(1, rgb[1] * 2.7), Math.min(1, rgb[2] * 2.2)]; const c = this.corner(p[0] + m[0] * 0.004, p[1] + m[1] * 0.004, p[2] + m[2] * 0.004, m, seed, seed); const e: number[] = []; for (let k = 0; k <= sides; k++) { const w = k / sides * Math.PI * 2; e.push(this.corner(p[0] + (s[0] * Math.cos(w) + q[0] * Math.sin(w)) * R(i), p[1] + (s[1] * Math.cos(w) + q[1] * Math.sin(w)) * R(i), p[2] + (s[2] * Math.cos(w) + q[2] * Math.sin(w)) * R(i), m, seed + Math.cos(w) * 0.04, seed + Math.sin(w) * 0.04, this.open, 0.72)); } for (let k = 0; k < sides; k++) this.tri(c, e[k]!, e[k + 1]!); this.rgb = rgb; }
    }
  }
  /** Turned on a lathe: radius, height, from below; `smoothly` where neighbours share their normals. */
  lathe(x: number, z: number, profile: readonly (readonly [number, number])[], sides: number, seed = 0, wobble = 0) {
    for (let i = 0; i + 1 < profile.length; i++) {
      const [r0, y0] = profile[i]!, [r1, y1] = profile[i + 1]!, ny = r0 - r1, nr = y1 - y0, was: number[] = [];
      for (let k = 0; k <= sides; k++) { const w = k / sides * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), q = 1 + wobble * Math.sin(w * 3 + seed * 5 + i), n = norm(c * nr, ny, s * nr), u = k / sides * Math.max(1, Math.round(r0 * 3)) * 0.5 + seed * 0.37; was.push(this.corner(x + c * r0 * q, y0, z + s * r0 * q, n, u, -y0 * 0.5 + seed), this.corner(x + c * r1 * q, y1, z + s * r1 * q, n, u, -y1 * 0.5 + seed - Math.abs(r1 - r0) * 0.5)); }
      for (let k = 0; k < sides; k++) this.quad(was[k * 2]!, was[k * 2 + 1]!, was[k * 2 + 3]!, was[k * 2 + 2]!);
    }
  }
  /** One stone with a rounded shoulder, seen from outside only. `o` its middle, `a` and `b` half its two sides, `n` where it looks, `out` how far it stands out. */
  stone(o: V3, a: V3, b: V3, n: V3, out: number, rng: Rng, corners = 6, edge = 0.24, uvAt = 0.5) {
    const outer: number[] = [], inner: number[] = [], u0 = rng.next() * 3, v0 = rng.next() * 3, la = Math.hypot(...a), lb = Math.hypot(...b), skew = rng.range(-0.3, 0.3), ga = rng.range(-1, 1) * out * 0.22, gb = rng.range(-1, 1) * out * 0.22;
    for (let k = 0; k < corners; k++) {
      const w = corners === 8 ? ((k >> 1) * 0.5 + (k & 1 ? 0.325 : 0.175)) * Math.PI + skew * 0.10 : (k + 0.5) / corners * Math.PI * 2 + skew * 0.3, c = Math.cos(w), s = Math.sin(w), q = Math.min(1.24, 1 / Math.max(Math.abs(c), Math.abs(s))) * rng.range(0.90, 1.0), r = q, x = c * r, y = s * r, i = 1 - edge * rng.range(0.8, 1.2);
      const put = (x_: number, y_: number, h: number, N: V3, open: number) => this.corner(o[0] + a[0] * x_ + b[0] * y_ + n[0] * h, o[1] + a[1] * x_ + b[1] * y_ + n[1] * h, o[2] + a[2] * x_ + b[2] * y_ + n[2] * h, N, u0 + x_ * la * uvAt, v0 + y_ * lb * uvAt, this.open * open);
      const N = norm(a[0] / la * x * 0.85 + b[0] / lb * y * 0.85 + n[0], a[1] / la * x * 0.85 + b[1] / lb * y * 0.85 + n[1], a[2] / la * x * 0.85 + b[2] / lb * y * 0.85 + n[2]), I = norm(a[0] / la * x * 0.13 + b[0] / lb * y * 0.13 + n[0] + ga / la * 0.7 * -a[0] / la, a[1] / la * x * 0.13 + b[1] / lb * y * 0.13 + n[1], a[2] / la * x * 0.13 + b[2] / lb * y * 0.13 + n[2] + gb / lb * 0.7 * -b[2] / lb);
      outer.push(put(x, y, 0, N, 0.22)); inner.push(put(x * i, y * i, out + ga * x + gb * y, I, 1));
    }
    for (let k = 0; k < corners; k++) { const j = (k + 1) % corners; this.quad(outer[k]!, outer[j]!, inner[j]!, inner[k]!); if (k > 1) this.tri(inner[0]!, inner[k - 1]!, inner[k]!); }
  }
  /** A card with leaves on it: the middle of its foot, the way it goes sideways and up, the cell of the picture. */
  card(o: V3, side: V3, up: V3, n: V3, cell: number, sway = 1, open = this.open) {
    const e = 0.004, u0 = (cell & 1) * 0.5 + e, v0 = (cell >> 1) * 0.5 + e, S = 0.5 - e * 2, at = this.pos.length / 3;
    for (const [a, b] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]] as const) this.corner(o[0] + side[0] * a + up[0] * b, o[1] + side[1] * a + up[1] * b, o[2] + side[2] * a + up[2] * b, n, u0 + (a + 0.5) * S, v0 + (1 - b) * S, open * (cell === LEAF.grass ? 0.45 + 0.55 * b : 1));
    for (let i = 0; i < 4; i++) this.nor[(at + i) * 4 + 3] = Math.round((i > 1 ? 1 : 0.15) * sway * 127); this.quad(at, at + 1, at + 2, at + 3);
  }
  /** Puts all of another behind its own. */
  take(o: Maker) { const base = this.pos.length / 3, add = (to: number[], from: number[], by = 0) => { for (let i = 0; i < from.length; i++) to.push(from[i]! + by); }; add(this.pos, o.pos); add(this.nor, o.nor); add(this.st, o.st); add(this.tint, o.tint); add(this.light, o.light); add(this.idx, o.idx, base); }
  done(): YardMesh {
    const n = this.pos.length / 3, position = new Int16Array(n * 4), uv = new Int16Array(n * 2); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) position[i * 4 + k] = Math.round(clamp(this.pos[i * 3 + k]! / REACH, -1, 1) * 32767); uv[i * 2] = Math.round(this.st[i * 2]! / TURNS * 32767); uv[i * 2 + 1] = Math.round(this.st[i * 2 + 1]! / TURNS * 32767); }
    return { position, normal: new Int8Array(this.nor), uv, tint: new Uint8Array(this.tint), light: new Uint8Array(this.light), index: n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx) };
  }
}

const OAK: RGB = [0.105, 0.072, 0.046], GREY: RGB = [0.115, 0.106, 0.092], RUST: RGB = [0.075, 0.046, 0.032], LINEN: RGB = [0.52, 0.49, 0.43];
const vary = (c: RGB, rng: Rng, by = 0.2): RGB => { const k = 1 + rng.range(-by, by), h = rng.range(-by, by) * 0.3; return [clamp(c[0] * k * (1 + h), 0, 1), c[1] * k, clamp(c[2] * k * (1 - h), 0, 1)]; };

export function makeYard({ white, garden }: YardState): Yard {
  const rng = new Rng(0x51de), stands: Stands[] = [], rubs: (readonly [number, number, number, number])[] = [];
  const round = (x: number, z: number, r: number, y0: number, y1: number, lets = 0) => { stands.push({ x, z, r, d: 0, c: 1, s: 0, y0, y1, lets }); };
  const block = (x: number, z: number, w: number, d: number, y0: number, y1: number, yaw = 0, lets = 0) => { stands.push({ x, z, r: w / 2, d: d / 2, c: Math.cos(yaw), s: Math.sin(yaw), y0, y1, lets }); };
  // ---- first who throws a shadow
  round(WELL.x, WELL.z, 0.82, -0.2, 0.78); block(WELL.x, WELL.z, 1.9, 1.5, 1.95, 2.6, 0.35); round(BUTT.x, BUTT.z, 0.40, -0.2, 0.86); block((PILE.x0 + PILE.x1) / 2, PILE.z + 0.05, PILE.x1 - PILE.x0, 0.6, -0.2, 0.95); round(BLOCK.x, BLOCK.z, 0.30, -0.2, 0.45);
  round(TREE.x, TREE.z, 0.24, -0.1, 2.2); if (!white) { round(TREE.x - 0.3, TREE.z, 1.7, 2.2, 3.7, 0.42); round(TREE.x + 0.9, TREE.z + 0.6, 1.2, 2.0, 3.2, 0.5); round(TREE.x - 1.1, TREE.z - 0.9, 1.1, 2.1, 3.3, 0.5); }
  block(GARDEN.x0 - 0.09, 3.6, 0.06, 3.4, -0.1, 0.4, 0, 0.6);
  const line = { dx: LINE_.b[0] - LINE_.a[0], dz: LINE_.b[1] - LINE_.a[1] }, lineYaw = Math.atan2(-line.dz, line.dx), onLine = (t: number): V3 => [LINE_.a[0] + line.dx * t, 2.02 - Math.sin(t * Math.PI) * 0.28, LINE_.a[1] + line.dz * t];
  /** The washing: from where to where along the line, how far down, what it is, what colour. */
  const WASH: readonly (readonly [number, number, number, RGB])[] = [[0.10, 0.36, 1.16, LINEN], [0.41, 0.53, 0.74, [0.30, 0.055, 0.045]], [0.585, 0.655, 0.52, [0.44, 0.40, 0.32]], [0.70, 0.90, 1.02, [0.46, 0.44, 0.40]]];
  for (const [a, b, long] of WASH) { const p = onLine((a + b) / 2); block(p[0], p[2], (b - a) * Math.hypot(line.dx, line.dz), 0.05, p[1] - long, p[1], lineYaw, 0.30); }
  for (const p of [LINE_.a, LINE_.b]) round(p[0], p[1], 0.06, -0.1, 2.1);
  for (const s of [-1, 1]) block(GATE.x, GATE.z + s * 1.3, 0.42, 0.42, -0.1, 1.45);

  const Q = new Float64Array(stands.length * 9), far_ = stands.map((q) => (q.d === 0 ? q.r : Math.hypot(q.r, q.d))); stands.forEach((q, i) => Q.set([q.x, q.z, q.r, q.d, q.c, q.s, q.y0, q.y1, q.lets], i * 9));
  const through = (ax: number, ay: number, az: number, bx: number, by: number, bz: number): number => {
    let left = 1; const dx = bx - ax, dy = by - ay, dz = bz - az, x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz), y0 = Math.min(ay, by);
    for (let i = 0, o = 0; o < Q.length; i++, o += 9) {
      const qx = Q[o]!, qz = Q[o + 1]!, far = far_[i]!; if (qx + far < x0 || qx - far > x1 || qz + far < z0 || qz - far > z1 || y0 > Q[o + 7]!) continue;
      const ox = ax - qx, oz = az - qz, cross = ox * dz - oz * dx; if (cross * cross > far * far * (dx * dx + dz * dz)) continue;
      const r = Q[o + 2]!, d = Q[o + 3]!; let t0 = 0.004, t1 = 0.996;
      if (d === 0) { const A = dx * dx + dz * dz, B = ox * dx + oz * dz, D = B * B - A * (ox * ox + oz * oz - r * r); if (D <= 0 || A < 1e-9) continue; const w = Math.sqrt(D); t0 = Math.max(t0, (-B - w) / A); t1 = Math.min(t1, (-B + w) / A); }
      else {
        const c = Q[o + 4]!, s = Q[o + 5]!, X = ox * c - oz * s, Z = ox * s + oz * c; let U = dx * c - dz * s, W = dx * s + dz * c; if (Math.abs(U) < 1e-6) U = 1e-6; if (Math.abs(W) < 1e-6) W = 1e-6;
        t0 = Math.max(t0, Math.min((-r - X) / U, (r - X) / U), Math.min((-d - Z) / W, (d - Z) / W)); t1 = Math.min(t1, Math.max((-r - X) / U, (r - X) / U), Math.max((-d - Z) / W, (d - Z) / W));
      }
      if (Math.abs(dy) > 1e-6) { const a = (Q[o + 6]! - ay) / dy, b = (Q[o + 7]! - ay) / dy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } else if (ay < Q[o + 6]! || ay > Q[o + 7]!) continue;
      if (t1 > t0) { left *= Q[o + 8]!; if (left < 0.02) return 0; }
    }
    return left;
  };
  /** What of the moon gets to a place. */
  const moonAt = (x: number, y: number, z: number): number => {
    const L = MOON_AT, up = 7; let k = through(x, y, z, x + L[0] / L[1] * up, y + up, z + L[2] / L[1] * up); if (k <= 0) return 0;
    // The house, with its walls and its roof, soft at the edge of the shadow because the moon is not a point and the roof is thatch.
    for (let h = 0.15, all = 1; h < 5; h += 0.45) { const a = x + L[0] / L[1] * (h - y), b = z + L[2] / L[1] * (h - y), top = HOUSE.high + 1.4 - h; if (top < 0) break; const deep = Math.min(a + 0.4, 12.4 - a, b + 0.4, 10.4 - b); if (deep > 0) { all = Math.min(all, 1 - smooth(0, 0.3, deep) * smooth(0, 0.6, top)); k *= all; } }
    return (k * 0.9 + 0.1) * torn(x, z);
  };
  const nearHouse = (x: number, z: number) => smooth(10, 3.6, off(x, z)) * 0.78 + 0.22;
  /** What of the windows gets to a place that looks towards `n`; on the ground the panes lie there with their bars. */
  const warmAt = (x: number, y: number, z: number, n: V3 | null): number => {
    // What comes over the low walls, and back from the wet stones: most of it close by.
    const far = off(x, z); let sum = 0.20 * Math.exp(-Math.max(0, far - WALL) / 1.9) * (n ? 0.55 + 0.45 * Math.abs(n[1]) + 0.2 * Math.max(0, n[0] + n[2]) : 1);
    for (const w of WINDOWS) {
      const out = (x - w.x) * w.nx + (z - w.z) * w.nz, side = (x - w.x) * w.nz - (z - w.z) * w.nx; if (out < 0.02 || out > 12) continue;
      // The window as a square that shines by itself.
      const dy = 1.76 - y, r2 = out * out + side * side + dy * dy, r = Math.sqrt(r2), to: V3 = [(w.x - x) / r, dy / r, (w.z - z) / r], face = n ? Math.max(0, (n[0] * to[0] + n[1] * to[1] + n[2] * to[2]) * 0.75 + 0.25) : 1, seen = through(x, y + 0.03, z, w.x + w.nx * 0.05, 1.76, w.z + w.nz * 0.05);
      let here = 1.15 * (out / r) * face * (dy > 0 ? dy / r * 0.6 + 0.4 : 0.4) / (r2 + 0.5) * seen;
      // The lamp in the room behind it: 2.4 m in, a little to the side, high up.
      const back = 2.3, high = 3.5, aside = w.much > 1 ? 0.5 : -0.4, t = back / (back + out), sy = high + (y - high) * t, sx = aside + (side - aside) * t;
      if (sy > SILL - 0.1 && sy < HEAD + 0.1 && Math.abs(sx) < HALF + 0.1) {
        const blur = 0.004 + out * 0.0032, edge = (d: number) => smooth(-blur, blur, d), bar = (p: number, step: number, wide: number) => edge(Math.abs(((p / step + 0.5) % 1 + 1) % 1 - 0.5) * step - wide), pane = edge(sy - SILL) * edge(HEAD - sy) * edge(HALF - Math.abs(sx)) * bar(sx + step3 / 2, step3, 0.017) * bar(sy - SILL, (HEAD - SILL) / 4, 0.014) * edge(Math.abs(sx) - 0.030);
        const lx = w.x - w.nx * back + w.nz * aside, lz = w.z - w.nz * back - w.nx * aside; if (pane > 0.01) here += pane * 3.0 / (1 + out * out * 0.055) * smooth(9, 5, out) * (n ? Math.max(0.15, n[1] * 0.5 + (n[0] * (lx - x) + n[2] * (lz - z)) / Math.hypot(lx - x, lz - z, 2) * 0.6) : 1) * through(x, y + 0.02, z, lerp(lx, x, 1 - (back + 0.1) / (back + out)), sy, lerp(lz, z, 1 - (back + 0.1) / (back + out)));
      }
      sum += here * w.much;
    }
    for (const [a, b, c, much] of LANTERNS) { const dx = a - x, dy = b - y, dz = c - z, r2 = dx * dx + dy * dy + dz * dz; if (r2 > 30) continue; const r = Math.sqrt(r2) || 1, face = n ? Math.max(0, (n[0] * dx + n[1] * dy + n[2] * dz) / r * 0.8 + 0.2) : Math.max(0.1, dy / r); sum += much * face * 1.25 / (r2 + 0.35) * smooth(5.4, 3, r) * (inHouse(x, z) ? 0 : 1); }
    return sum;
  };
  const solid = new Maker((x, y, z, n) => [moonAt(x + n[0] * 0.04, y + n[1] * 0.04, z + n[2] * 0.04) * nearHouse(x, z), warmAt(x + n[0] * 0.03, y + n[1] * 0.03, z + n[2] * 0.03, n)]), grown = new Maker((x, y, z) => [moonAt(x, y + 0.05, z) * nearHouse(x, z), warmAt(x, y + 0.05, z, null) * 0.85]), flat = new Maker(() => [1, 0]);

  // ---- the ground itself, a net, sunk where stones lie in it
  { const N = 0.5, nx = Math.round((YARD.x1 - YARD.x0) / N), nz = Math.round((YARD.z1 - YARD.z0) / N), id = new Int32Array((nx + 1) * (nz + 1)).fill(-1), up: V3 = [0, 1, 0]; flat.of(ROUGH, [0.044, 0.035, 0.025], KIND.ground);
    const h = (x: number, z: number) => (inHouse(x, z, 0.3) ? -0.4 : groundAt(x, z) - (paved(x, z) > 0.25 ? 0.026 : 0));
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
      const x = YARD.x0 + a * N, z = YARD.z0 + b * N; if (x > 0.3 && z > 0.3 && x + N < 11.7 && z + N < 9.7) continue; const c: number[] = [];
      for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) { const k = (b + j) * (nx + 1) + a + i; if (id[k]! < 0) { const X = x + i * N, Z = z + j * N, e = 0.12, n = norm((h(X - e, Z) - h(X + e, Z)) / (2 * e), 1, (h(X, Z - e) - h(X, Z + e)) / (2 * e)); id[k] = flat.corner(X, h(X, Z), Z, n[1] > 0.6 ? n : up, X * 0.5, Z * 0.5); } c.push(id[k]!); }
      flat.quad(c[0]!, c[3]!, c[2]!, c[1]!);
    } }
  // ---- setts in rows across the way, out of three quarries; some gone, and then grass
  const sett = (x: number, z: number, w: number, d: number, yaw: number, big = false) => {
    const p = paved(x, z); if (inBeds(x, z, 0.16) || inHouse(x, z, WALL + 0.02) || Math.hypot(x - WELL.x, z - WELL.z) < 0.86 || rng.next() > smooth(0.20, 0.62, p) * 1.01 - (big ? 0 : 0.02)) return;
    const c = Math.cos(yaw), s = Math.sin(yaw), age = clouds(x * 0.8 + 2, z * 0.8 + 6), pick = rng.next(), tone: RGB = pick < 0.56 ? [0.116, 0.112, 0.105] : pick < 0.80 ? [0.084, 0.088, 0.096] : [0.142, 0.112, 0.082];
    flat.of(big ? SLAB : TRIM, vary(tone, rng, 0.34 + age * 0.12), KIND.ground, 1); const y = groundAt(x, z) - 0.030 - rng.range(0, 0.008), t = groundAt(x + 0.1, z) - groundAt(x - 0.1, z), q = groundAt(x, z + 0.1) - groundAt(x, z - 0.1);
    flat.stone([x, y, z], [c * w / 2, t * 2, -s * w / 2], [s * d / 2, q * 2, c * d / 2], [0, 1, 0], big ? 0.034 : rng.range(0.026, 0.044), rng, x < 17.2 ? 8 : 6, big ? 0.09 : 0.17, big ? 0.5 : 1.35);
  };
  for (let z = -4.2; z < 14.2;) { const d = rng.range(0.185, 0.25); for (let x = 12.45; x < 19.4;) { const w = rng.range(0.20, 0.38); if (!(z > -0.75 + 0 && z < 1.55 && x > 13.4) && z > -2.6) sett(x + w / 2, z + d / 2, w - 0.002, d - 0.002, rng.range(-0.05, 0.05)); x += w; } z += d; }
  for (let x = -0.6; x < 12.44;) { const d = rng.range(0.185, 0.25); for (let z = 10.5; z < 13.9;) { const w = rng.range(0.20, 0.38); sett(x + d / 2, z + w / 2, d - 0.002, w - 0.002, rng.range(-0.05, 0.05)); z += w; } x += d; }
  // The way: flags, worn hollow, from the door to the gate.
  for (const [z0, z1, x0, x1] of [[-2.55, -0.62, 8.6, 13.4], [-0.72, 1.52, 13.4, 21.6]] as const) for (let z = z0; z < z1 - 0.1;) { const d = Math.min(rng.range(0.42, 0.62), z1 - z); for (let x = x0; x < x1;) { const w = rng.range(0.5, 0.95); sett(x + w / 2, z + d / 2, w - 0.022, d - 0.022, rng.range(-0.02, 0.02), true); x += w; } z += d; }

  // ---- the foot of the house, in field stones, with a course of cut ones under the wall plate
  const skin = (from: V3, along: V3, n: V3, long: number) => {
    for (let y = -0.16; y < 0.78;) { const h = Math.min(rng.range(0.15, 0.27), 0.82 - y); for (let u = -0.05; u < long;) { const w = Math.min(rng.range(0.22, 0.52), long + 0.1 - u); solid.of(rng.chance(0.5) ? ROUGH : TRIM, vary([0.130, 0.120, 0.104], rng, 0.28), KIND.thing, 0.55 + 0.45 * smooth(-0.1, 0.5, y)); solid.stone([from[0] + along[0] * (u + w / 2), y + h / 2, from[2] + along[2] * (u + w / 2)], [along[0] * w * 0.5, 0, along[2] * w * 0.5], [0, h * 0.5, 0], n, rng.range(0.035, 0.065), rng, 7, 0.20); u += w; } y += h; }
    solid.of(WOOD, [0.02, 0.016, 0.012], KIND.thing, 0.3); const a = from, b: V3 = [from[0] + along[0] * long, 0, from[2] + along[2] * long]; solid.face([[a[0], -0.2, a[2]], [b[0], -0.2, b[2]], [b[0], 0.84, b[2]], [a[0], 0.84, a[2]]], n, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  };
  skin([12 + WALL - 0.012, 0, -0.5], [0, 0, 1], [1, 0, 0], 11.0); skin([-0.5, 0, 10 + WALL - 0.012], [1, 0, 0], [0, 0, 1], 13.0);

  // The corner that both walls lean on.
  solid.of(WOOD, [0.020, 0.015, 0.011]); solid.box(12.27, 0.36, 10.27, 0.60, 1.10, 0.60, { bevel: 0.03, seed: 2, low: 0.4 }); solid.of(TRIM, [0.13, 0.12, 0.105]); solid.box(12.27, 0.0, 10.27, 0.74, 0.34, 0.74, { bevel: 0.05, seed: 3, low: 0.5 });

  // ---- a dry stone wall round it all, capped on edge
  const wall = (ax: number, az: number, bx: number, bz: number, high: number) => {
    const L = Math.hypot(bx - ax, bz - az), t: V3 = [(bx - ax) / L, 0, (bz - az) / L], n: V3 = t[0] > 0.5 ? [0, 0, 1] : [1, 0, 0], face = (away: V3, by: number) => { for (let y = -0.12; y < high - 0.02;) { const h = rng.range(0.14, 0.24); for (let u = 0; u < L;) { const w = rng.range(0.24, 0.52), x = ax + t[0] * (u + w / 2), z = az + t[2] * (u + w / 2), g = groundAt(x, z); solid.of(ROUGH, vary([0.100, 0.097, 0.090], rng, 0.3), KIND.thing, 0.45 + 0.55 * smooth(0, 0.5, y)); solid.stone([x + away[0] * by, g + y + h / 2, z + away[2] * by], [t[0] * w / 2, 0, t[2] * w / 2], [0, h / 2, 0], away, rng.range(0.03, 0.06), rng, 5, 0.22); u += w; } y += h; } };
    // Only the side that can be seen, and the top.
    face(n, 0.20);
    for (let u = 0; u < L;) { const w = rng.range(0.13, 0.24), x = ax + t[0] * (u + w / 2), z = az + t[2] * (u + w / 2), g = groundAt(x, z); if (rng.chance(0.05)) { u += w; continue; } solid.of(ROUGH, vary([0.112, 0.110, 0.102], rng, 0.3), KIND.thing, 1); solid.stone([x, g + high - 0.06, z], [t[0] * w / 2, 0, t[2] * w / 2], [n[0] * 0.23, 0, n[2] * 0.23], [0, 1, 0], rng.range(0.14, 0.24), rng, 5, 0.16); u += w; }
  };
  wall(GATE.x, -7.6, GATE.x, GATE.z - 1.55, 0.62); wall(GATE.x, GATE.z + 1.55, GATE.x, 17.2, 0.62); wall(-6.8, 17.4, GATE.x, 17.4, 0.58); wall(-6.6, -6.9, GATE.x, -6.9, 0.62); wall(-6.8, -6.9, -6.8, 17.2, 0.62);
  // The gate between two posts, not quite shut, and the lantern that is lit for whoever is still out.
  for (const s of [-1, 1]) { solid.of(TRIM, [0.13, 0.124, 0.112]); solid.box(GATE.x, 0.55, GATE.z + s * 1.3, 0.40, 1.45, 0.40, { bevel: 0.03, seed: s, low: 0.45 }); solid.box(GATE.x, 1.34, GATE.z + s * 1.3, 0.52, 0.12, 0.52, { bevel: 0.03, seed: s + 3 }); }
  { const turn = 0.42, c = Math.cos(turn), s = Math.sin(turn), at = (u: number, y: number): V3 => [GATE.x + s * u, y, GATE.z - 1.06 + c * u];
    for (const y of [0.18, 0.52, 0.86]) { solid.of(WOOD, vary(GREY, rng)); const p = at(1.05, y); solid.box(p[0], p[1], p[2], 0.035, 0.10, 2.1, { yaw: turn, seed: y * 7 }); }
    for (const u of [0.05, 0.55, 1.05, 1.55, 2.05]) { solid.of(WOOD, vary(GREY, rng)); const p = at(u, 0.52); solid.box(p[0] + 0.03, p[1], p[2], 0.03, 0.96, 0.09, { yaw: turn, seed: u * 5 }); }
    const p = at(1.05, 0.52); solid.of(WOOD, GREY); solid.box(p[0] - 0.03, p[1], p[2], 0.03, 0.09, 2.15, { yaw: turn, lean: 0.32, seed: 8 }); }
  for (const [x, y, z] of LANTERNS) { solid.of(IRON, [0.05, 0.05, 0.052]); solid.lathe(x, z, [[0.02, y + 0.20], [0.10, y + 0.13], [0.105, y + 0.115], [0.0, y + 0.11]], 6); solid.lathe(x, z, [[0.0, y - 0.16], [0.085, y - 0.15], [0.085, y - 0.125], [0.0, y - 0.12]], 6); for (let k = 0; k < 4; k++) { const w = k * Math.PI / 2 + 0.4; solid.tube([[x + Math.cos(w) * 0.072, y - 0.14, z + Math.sin(w) * 0.072], [x + Math.cos(w) * 0.085, y + 0.12, z + Math.sin(w) * 0.085]], 0.007, 3); } solid.of(CLOTH, [1, 0.62, 0.22], KIND.burns); solid.lathe(x, z, [[0.035, y - 0.12], [0.055, y - 0.03], [0.03, y + 0.05], [0.0, y + 0.09]], 6); }
  { const [x, y, z] = LANTERNS[0]!; solid.of(IRON, [0.05, 0.05, 0.052]); solid.tube([[x - 0.12, y + 0.42, z + 0.42], [x - 0.02, y + 0.46, z + 0.1], [x, y + 0.36, z], [x, y + 0.2, z]], 0.014, 5); solid.of(WOOD, GREY); solid.box(x - 0.12, 0.9, z + 0.42, 0.11, 2.4, 0.11, { seed: 4 }); }

  // ---- the well: a ring of stones, two posts, a windlass, a roof of shingles
  { const { x, z } = WELL, R = 0.72, yaw = 0.35, c = Math.cos(yaw), s = Math.sin(yaw), P = (u: number, y: number, w: number): V3 => [x + u * c + w * s, y, z - u * s + w * c];
    for (let j = 0, y = -0.16; j < 4; j++) { const h = [0.24, 0.22, 0.22, 0.20][j]!, n = 11 + (j & 1); for (let k = 0; k < n; k++) { const w = (k + (j & 1) * 0.5) / n * Math.PI * 2, a = Math.cos(w), b = Math.sin(w), l = Math.PI * R / n; solid.of(TRIM, vary([0.128, 0.122, 0.112], rng, 0.24), KIND.thing, 0.5 + j * 0.16); solid.stone([x + a * R, y + h / 2, z + b * R], [-b * l * 1.02, 0, a * l * 1.02], [0, h / 2, 0], [a, 0, b], 0.05, rng, 6, 0.18); } y += h; }
    for (let k = 0; k < 10; k++) { const w = k / 10 * Math.PI * 2 + 0.1; solid.of(TRIM, vary([0.150, 0.142, 0.128], rng, 0.2)); solid.box(x + Math.cos(w) * 0.64, 0.755, z + Math.sin(w) * 0.64, 0.30, 0.10, 0.40, { yaw: -w, bevel: 0.03, seed: k }); }
    solid.of(ROUGH, [0.03, 0.03, 0.03], KIND.thing, 0.25); solid.lathe(x, z, [[0.5, 0.78], [0.48, 0.1]], 12); solid.of(IRON, [0.012, 0.016, 0.022], KIND.water); solid.lathe(x, z, [[0.49, 0.16], [0.0, 0.161]], 12);
    for (const e of [-1, 1]) { solid.of(WOOD, vary(OAK, rng)); const p = P(e * 0.82, 0.95, 0); solid.box(p[0], p[1], p[2], 0.12, 2.3, 0.12, { yaw, seed: e }); const q = P(e * 0.60, 1.86, 0); solid.box(q[0], q[1], q[2], 0.55, 0.07, 0.07, { yaw, roll: e * -0.85, seed: e + 2 }); }
    solid.of(WOOD, OAK); solid.tube([P(-0.80, 1.28, 0), P(0.98, 1.28, 0)], 0.065, 8, 3); solid.of(IRON, RUST); solid.tube([P(0.98, 1.28, 0), P(1.02, 1.28, 0), P(1.02, 1.06, 0.12), P(1.18, 1.06, 0.12)], 0.013, 5);
    solid.of(CLOTH, [0.19, 0.15, 0.09]); for (let k = 0; k < 7; k++) { const u = -0.16 + k * 0.05; solid.lathe(0, 0, [], 3); const ring: V3[] = []; for (let i = 0; i <= 8; i++) { const w = i / 8 * Math.PI * 2; ring.push(P(u + i * 0.006, 1.28 + Math.cos(w) * 0.080, Math.sin(w) * 0.080)); } solid.tube(ring, 0.017, 4, k); } solid.tube([P(-0.02, 1.21, 0.08), P(0.0, 0.93, 0.09)], 0.013, 4);
    const [bx, , bz] = P(0.0, 0, 0.09); solid.of(WOOD, OAK); solid.lathe(bx, bz, [[0.095, 0.66], [0.125, 0.90], [0.112, 0.90], [0.10, 0.74], [0, 0.74]], 10, 2); solid.of(IRON, RUST); solid.lathe(bx, bz, [[0.112, 0.72], [0.117, 0.75]], 10); solid.lathe(bx, bz, [[0.123, 0.84], [0.128, 0.87]], 10);
    // Shingles, four rows a side, no two alike, one slipped.
    for (const e of [-1, 1]) for (let j = 0; j < 4; j++) for (let k = 0; k < 9; k++) { const u = -0.98 + k * 0.245 + (j & 1) * 0.10, d = 0.14 + j * 0.205, y = 2.62 - d * 0.62 + 0.012 * (3 - j); if (e > 0 && j === 2 && k === 6) continue; solid.of(WOOD, vary([0.118, 0.110, 0.098], rng, 0.36), KIND.thing, 0.9); const p = P(u, y + rng.range(-0.006, 0.006), e * d); solid.box(p[0], p[1], p[2], 0.225, 0.022, 0.27, { yaw: yaw + rng.range(-0.02, 0.02), lean: e * 0.555 + rng.range(-0.02, 0.02), bevel: 0.006, seed: j * 9 + k }); }
    solid.of(WOOD, OAK); const r = P(0, 2.63, 0); solid.box(r[0], r[1], r[2], 2.15, 0.06, 0.13, { yaw, bevel: 0.02 }); }

  // ---- by the south wall: logs with their pale ends out, the block, the axe that was left in it, what fell
  { const { x0, x1, z } = PILE; for (const x of [x0 - 0.06, x1 + 0.06]) { solid.of(WOOD, GREY); solid.box(x, 0.42, z + 0.05, 0.08, 1.2, 0.08, { seed: x }); }
    // Bark is grey and drinks the light; what the axe opened is pale. The uppermost lie as they were thrown: some split, some gone already, none quite straight.
    for (let j = 0, y = -0.02; y < 0.86; j++) { const R = 0.075, last = y + R * 1.72 >= 0.86;
      for (let x = x0 + 0.05 + (j & 1) * 0.075; x < x1 - 0.02;) {
        const r = rng.range(0.052, 0.088) * (last ? 1.12 : 1), sunk = clouds(x * 0.9, j) * 0.02, open = 0.55 + 0.45 * smooth(0, 0.7, y); if (last && rng.chance(0.26)) { x += r * rng.range(1.4, 2.4); continue; }
        const deep = rng.range(-0.04, 0.05), t = last ? rng.range(-0.055, 0.055) : rng.range(-0.02, 0.02), h = y + R - sunk, split = rng.chance(last ? 0.42 : 0.2), a: V3 = [x + r, h, z - 0.22], b: V3 = [x + r + t, h + (last ? 0 : t), z + 0.24 + deep];
        if (split) { solid.of(WOOD, vary([0.150, 0.118, 0.080], rng, 0.22), KIND.dry, open); solid.tube([a, b], r * 1.04, 4, rng.next() * 9, true); } else { solid.of(ROUGH, vary([0.060, 0.052, 0.042], rng, 0.34), KIND.dry, open); solid.tube([a, b], r, last ? 8 : 6, rng.next() * 9, true); }
        x += r * 2 + 0.004;
      } y += R * 1.72; }
    const { x: bx, z: bz } = BLOCK; solid.of(WOOD, [0.085, 0.062, 0.042]); solid.tube([[bx, -0.12, bz], [bx, 0.42, bz]], [0.30, 0.265], 11, 5, true); solid.of(WOOD, [0.17, 0.115, 0.06]); solid.tube([[bx - 0.02, 0.56, bz + 0.02], [bx + 0.26, 0.74, bz + 0.34], [bx + 0.42, 0.80, bz + 0.52]], [0.018, 0.016, 0.020], 6); solid.of(IRON, [0.16, 0.17, 0.18]); solid.box(bx - 0.04, 0.50, bz, 0.055, 0.24, 0.13, { yaw: 0.6, lean: 0.35, bevel: 0.02 });
    for (let k = 0; k < 11; k++) { const w = k * 2.4, r = 0.5 + rng.next() * 0.75, x = bx + Math.cos(w) * r, q = bz + Math.sin(w) * r * 0.8; if (k < 4) { solid.of(WOOD, [0.07, 0.052, 0.038]); const a = rng.range(0, 3); solid.tube([[x - Math.cos(a) * 0.19, groundAt(x, q) + 0.05, q - Math.sin(a) * 0.19], [x + Math.cos(a) * 0.19, groundAt(x, q) + 0.055, q + Math.sin(a) * 0.19]], rng.range(0.045, 0.07), 7, k, true); } else { solid.of(WOOD, [0.26, 0.18, 0.10]); solid.box(x, groundAt(x, q) + 0.012, q, 0.09, 0.012, 0.035, { yaw: w, bevel: 0.004 }); } } }
  // The butt under the eaves, full to the brim, and a trough beside it.
  { const { x, z } = BUTT; for (let k = 0; k < 14; k++) { const w = k / 14 * Math.PI * 2, v = (k + 1) / 14 * Math.PI * 2; solid.of(WOOD, vary([0.10, 0.074, 0.050], rng, 0.25)); const rows = [[0.31, -0.14], [0.375, 0.2], [0.385, 0.42], [0.36, 0.7], [0.335, 0.84]] as const; for (let j = 0; j + 1 < rows.length; j++) { const [r0, y0] = rows[j]!, [r1, y1] = rows[j + 1]!, m = (w + v) / 2, n = norm(Math.cos(m), (r0 - r1) / (y1 - y0), Math.sin(m)); solid.face([[x + Math.cos(w + 0.015) * r0, y0, z + Math.sin(w + 0.015) * r0], [x + Math.cos(v - 0.015) * r0, y0, z + Math.sin(v - 0.015) * r0], [x + Math.cos(v - 0.015) * r1, y1, z + Math.sin(v - 0.015) * r1], [x + Math.cos(w + 0.015) * r1, y1, z + Math.sin(w + 0.015) * r1]], n, [[y0 / 2, k * 0.31], [y0 / 2, k * 0.31 + 0.07], [y1 / 2, k * 0.31 + 0.07], [y1 / 2, k * 0.31]], 0.6 + 0.1 * j); } }
    solid.of(IRON, RUST); for (const [r, y] of [[0.352, 0.02], [0.392, 0.30], [0.376, 0.60], [0.352, 0.79]] as const) solid.lathe(x, z, [[r, y], [r + 0.004, y + 0.045]], 14); solid.of(WOOD, OAK); solid.lathe(x, z, [[0.335, 0.84], [0.305, 0.842], [0.30, 0.76]], 14); solid.of(IRON, [0.010, 0.014, 0.020], KIND.water); solid.lathe(x, z, [[0.305, 0.775], [0, 0.776]], 14); }

  // ---- the washing: linen that hangs from pegs, with the light of the house through it
  { for (const p of [LINE_.a, LINE_.b]) { solid.of(WOOD, GREY); solid.box(p[0], 0.95, p[1], 0.085, 2.3, 0.085, { seed: p[0], roll: p === LINE_.a ? 0.03 : -0.04 }); } { const pts: V3[] = []; for (let i = 0; i <= 16; i++) pts.push(onLine(i / 16)); solid.of(CLOTH, [0.16, 0.13, 0.09]); solid.tube(pts, 0.007, 3); }
    { const p = onLine(0.55); solid.of(WOOD, GREY); solid.tube([[p[0] + 0.05, -0.05, p[2] + 0.62], [p[0], p[1] + 0.05, p[2]]], [0.022, 0.016], 5); }
    const nx = -line.dz, nz = line.dx, l = Math.hypot(nx, nz), N: V3 = [nx / l, 0, nz / l];
    WASH.forEach(([a, b, long, rgb], w) => { const U = Math.max(6, Math.round((b - a) * 44)), W = 7, id: number[] = [], pegs = w === 0 ? 4 : w === 3 ? 3 : 2; solid.of(CLOTH, rgb, KIND.cloth);
      const at = (i: number, j: number): V3 => { const u = i / U, v = j / W, p = onLine(lerp(a, b, u)), sag = Math.abs(Math.sin(u * Math.PI * pegs)) * 0.055 * (1 - v * 0.7), fold = Math.sin(u * Math.PI * (4.5 + w) + w * 2 + v * 0.8) * 0.055 * (0.35 + v) + Math.sin(u * 23 + w) * 0.012 * v, blow = v * v * 0.10, narrow = w === 1 ? (v < 0.3 ? 1 : 0.70 + 0.1 * v) : 1, m = onLine(lerp(a, b, 0.5)); return [lerp(m[0], p[0], narrow) + N[0] * (fold + blow), p[1] - sag - v * long * (1 + 0.03 * Math.sin(u * 9 + w)), lerp(m[2], p[2], narrow) + N[2] * (fold + blow)]; };
      for (let j = 0; j <= W; j++) for (let i = 0; i <= U; i++) { const p = at(i, j), q = at(Math.min(U, i + 1), j), r = at(Math.max(0, i - 1), j), d = at(i, Math.min(W, j + 1)), e = at(i, Math.max(0, j - 1)), A = [q[0] - r[0], q[1] - r[1], q[2] - r[2]], B = [d[0] - e[0], d[1] - e[1], d[2] - e[2]], n = norm(-(A[1]! * B[2]! - A[2]! * B[1]!), -(A[2]! * B[0]! - A[0]! * B[2]!), -(A[0]! * B[1]! - A[1]! * B[0]!)); id.push(solid.corner(p[0], p[1], p[2], n, i / U * 0.45 + 0.02, 0.52 + j / W * 0.4, 0.75 + 0.25 * Math.sin(i / U * Math.PI * (9 + w * 2) + w * 2), j === W || (j === 1 && w === 0) ? 0.8 : 1)); }
      for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { const k = j * (U + 1) + i; solid.quad(id[k]!, id[k + U + 1]!, id[k + U + 2]!, id[k + 1]!); }
      for (let i = 0; i <= pegs; i++) { const p = onLine(lerp(a, b, i / pegs)); solid.of(WOOD, [0.24, 0.18, 0.11]); solid.box(p[0], p[1] - 0.01, p[2], 0.018, 0.085, 0.022, { bevel: 0.004 }); } });
    // The basket it came out in.
    solid.of(CLOTH, [0.20, 0.13, 0.065]); const bx = 11.2, bz = 14.3, g = groundAt(bx, bz); solid.lathe(bx, bz, [[0.24, g], [0.31, g + 0.10], [0.325, g + 0.20], [0.345, g + 0.23], [0.30, g + 0.235], [0.28, g + 0.12], [0, g + 0.11]], 14, 0, 0.02);  }

  // ---- the beds: boards, dug earth in ridges, and what grows; or, before anybody has paid, what was a bed once
  const { x0: gx0, x1: gx1, z0: gz0, z1: gz1 } = GARDEN, mid = (gz0 + gz1) / 2, leaf = (o: V3, size: number, n: V3, cell: number, rgb: RGB, sway = 1, open = 1) => { grown.of(0, rgb, KIND.thing, open); const w = Math.PI / 4 + rng.range(-0.7, 0.7), lean = rng.range(0.25, 0.8), c = Math.cos(w), s = Math.sin(w); grown.card(o, [c * size, rng.range(-0.25, 0.25) * size, -s * size], [-s * Math.sin(lean) * size, Math.cos(lean) * size, -c * Math.sin(lean) * size], n, cell, sway, open); };
  const GREEN: RGB = [0.085, 0.140, 0.050], BLUE: RGB = [0.110, 0.185, 0.125], TIRED: RGB = [0.120, 0.120, 0.045];
  for (const [a, b] of [[gz0, mid - 0.13], [mid + 0.13, gz1]] as const) {
    const h = garden ? 0.20 : 0.09, y = -0.10;
    for (const x of [gx0, gx1]) { solid.of(WOOD, vary([0.098, 0.082, 0.062], rng, 0.2)); solid.box(x, y + h / 2 + (garden ? 0 : rng.range(-0.03, 0.01)), (a + b) / 2, 0.045, h, b - a + 0.05, { seed: x + a, roll: garden ? 0 : rng.range(-0.2, 0.2), low: 0.5 }); } for (const z of [a, b]) { solid.of(WOOD, vary([0.098, 0.082, 0.062], rng, 0.2)); solid.box((gx0 + gx1) / 2, y + h / 2, z, gx1 - gx0, h, 0.045, { seed: z, low: 0.5 }); }
    for (const x of [gx0, gx1]) for (const z of [a, b]) { solid.of(WOOD, OAK); solid.box(x, y + h * 0.55, z, 0.075, h + 0.12, 0.075, { seed: x * z }); }
    const nx = 22, nz = 14, id: number[] = [], H = (x: number, z: number) => y + (garden ? 0.105 + 0.045 * Math.sin((x - gx0) / (gx1 - gx0) * Math.PI * 8 - Math.PI / 2) : 0.03) + (clouds(x * 5, z * 5) - 0.5) * 0.09; solid.of(ROUGH, garden ? [0.060, 0.040, 0.026] : [0.066, 0.052, 0.036]);
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = lerp(gx0 + 0.03, gx1 - 0.03, i / nx), z = lerp(a + 0.03, b - 0.03, j / nz), e = 0.03; id.push(solid.corner(x, H(x, z), z, norm((H(x - e, z) - H(x + e, z)) / (2 * e), 1, (H(x, z - e) - H(x, z + e)) / (2 * e)), x * 0.8, z * 0.8, smooth(-0.07, 0.10, H(x, z) - y - 0.03) * 0.75 + 0.25)); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; solid.quad(id[k]!, id[k + nx + 1]!, id[k + nx + 2]!, id[k + 1]!); }
  }
  /** A head of cabbage, kale or whatever else is left standing in a night: leaves round a middle, the outer ones lying down. */
  const head = (x: number, z: number, y: number, r: number, rgb: RGB, n = 9) => { for (let i = 0; i < n; i++) { const w = i * 2.4 + rng.range(-0.2, 0.2), k = i / (n - 1), lie = lerp(1.18, 0.25, k), s = r * lerp(1.25, 0.85, k), c = Math.cos(w), q = Math.sin(w), out: V3 = [c * Math.sin(lie), Math.cos(lie), q * Math.sin(lie)]; grown.of(0, vary(rgb, rng, 0.18), KIND.thing, lerp(0.55, 1, k)); grown.card([x + c * r * 0.10, y + k * r * 0.22, z + q * r * 0.10], [-q * s * 1.05, 0, c * s * 1.05], [out[0] * s, out[1] * s, out[2] * s], norm(-c * Math.cos(lie) * 0.4 + c * 0.2, 1, -q * Math.cos(lie) * 0.4 + q * 0.2), LEAF.broad, 0.35); } rubs.push([x, z, r * 1.1, 0.6]); };
  if (garden) {
    const bean = (gz0 + mid) / 2, green = (gz1 + mid) / 2, rows = [0.125, 0.375, 0.625, 0.875].map((k) => lerp(gx0, gx1, k)), y = 0.05;
    for (const x of rows) for (let i = 0; i < 5; i++) { const z = green + (i - 2) * 0.30 + rng.range(-0.03, 0.03); if (garden === 1) for (let k = 0; k < 3; k++) leaf([x + rng.range(-0.02, 0.02), y, z], 0.085, [0, 1, 0], LEAF.broad, GREEN, 0.4); else head(x, z, y, x === rows[1] || x === rows[2] ? rng.range(0.15, 0.185) : rng.range(0.12, 0.15), x === rows[1] ? BLUE : x === rows[2] ? [0.150, 0.095, 0.125] : GREEN, garden === 2 ? 8 : 10); }
    if (garden === 1) for (const x of rows) for (let i = 0; i < 6; i++) leaf([x, y, bean + (i - 2.5) * 0.25], 0.10, [0, 1, 0], LEAF.spray, GREEN, 0.4);
    else {
      // Canes tied two and two along a rail, and beans up them.
      const top = 1.28; for (const x0 of [rows[0]! + 0.12, rows[2]! + 0.12]) { solid.of(WOOD, [0.20, 0.155, 0.095]); solid.tube([[x0 + 0.24, top, gz0 + 0.02], [x0 + 0.26, top + 0.015, mid - 0.16]], 0.012, 5); for (let i = 0; i < 6; i++) { const z = lerp(gz0 + 0.12, mid - 0.24, i / 5); for (const s of [-1, 1]) { solid.of(WOOD, vary([0.19, 0.145, 0.088], rng, 0.2)); const a: V3 = [x0 + 0.25 + s * 0.25, 0, z], b: V3 = [x0 + 0.25 - s * 0.03, top + 0.10, z + rng.range(-0.03, 0.03)]; solid.tube([a, b], [0.011, 0.008], 4, i); const n = garden === 2 ? 7 : 10; for (let k = 0; k < n; k++) { const t = 0.05 + k / n * 0.93, w = k * 2.1 + i; leaf([lerp(a[0], b[0], t) + Math.cos(w) * 0.05, lerp(0, b[1], t) - 0.09, lerp(a[2], b[2], t) + Math.sin(w) * 0.05], rng.range(0.17, 0.25), norm(s * 0.6, 0.8, 0.25), LEAF.spray, vary(k > n - 3 ? [0.135, 0.180, 0.055] : GREEN, rng, 0.2), 0.8, 0.5 + 0.5 * t); if (garden === 3 && k % 3 === 1) leaf([lerp(a[0], b[0], t) + s * 0.05, lerp(0, b[1], t) - 0.02, z + 0.04], 0.10, [0, 1, 0.3], LEAF.bloom, [0.36, 0.040, 0.030], 0.8); } } round(x0 + 0.25, z, 0.10, 0.1, 1.2, 0.7); } }
    }
    if (garden === 3) for (let i = 0; i < 46; i++) { const side = i % 2, z = lerp(gz0 - 0.1, gz1 + 0.12, (i * 0.618) % 1), x = side ? gx1 + rng.range(0.08, 0.34) : lerp(gx0, gx1, (i * 0.37) % 1), zz = side ? z : gz1 + rng.range(0.06, 0.30), c = ([[0.20, 0.13, 0.32], [0.34, 0.31, 0.25], [0.34, 0.20, 0.045], [0.30, 0.055, 0.085]] as const)[Math.floor(i / 5) % 4]!, g = groundAt(x, zz); leaf([x, g, zz], rng.range(0.24, 0.34), [0.2, 1, 0.2], LEAF.spray, GREEN, 0.8, 0.7); leaf([x, g + 0.10, zz], rng.range(0.15, 0.23), [0.2, 1, 0.2], LEAF.bloom, c, 1); }
  } else for (let i = 0; i < 40; i++) { const x = lerp(gx0 - 0.05, gx1 + 0.1, rng.next()), z = lerp(gz0, gz1, rng.next()); leaf([x, -0.08, z], rng.range(0.16, 0.32), [0, 1, 0], i % 4 ? LEAF.grass : LEAF.broad, i % 3 ? TIRED : GREEN, 0.8); }
  // A low fence of split sticks between the beds and the wall of the house.
  for (let i = 0; i < 12; i++) { const z = lerp(gz0, gz1, i / 11); solid.of(WOOD, vary([0.16, 0.13, 0.092], rng, 0.25)); solid.tube([[gx0 - 0.09, -0.1, z], [gx0 - 0.09 + rng.range(-0.02, 0.02), 0.44 + rng.range(-0.04, 0.05), z + rng.range(-0.02, 0.02)]], [0.018, 0.011], 5, i); } for (const y of [0.13, 0.30]) { const pts: V3[] = []; for (let i = 0; i <= 23; i++) pts.push([gx0 - 0.09 + 0.022 * Math.cos(i * Math.PI / 2 + y * 9), y + 0.012 * Math.sin(i * 1.7), lerp(gz0 - 0.05, gz1 + 0.05, i / 23)]); solid.of(WOOD, [0.13, 0.102, 0.07]); solid.tube(pts, 0.010, 4); }

  // ---- ivy on the stones, more of it at the corners, and one rose
  for (let i = 0; i < 260; i++) { const east = i % 5 < 3, u = rng.next(), long = east ? 11 : 12.9, at = east ? u * long - 0.4 : u * long - 0.4, thick = Math.max(Math.exp(-((at - (east ? 10.0 : 12.0)) ** 2) / 3.2), 0.85 * Math.exp(-((at - (east ? 0.4 : 0.6)) ** 2) / 1.4), 0.6 * smooth(0.60, 0.70, clouds(at * 0.7 + (east ? 0 : 40), 3))); if (rng.next() > thick) continue; const y = -0.12 + 0.98 * rng.next() ** 0.8 * (0.35 + 0.65 * thick), lift = rng.range(0.055, 0.12), n: V3 = east ? [0.85, 0.5, 0.15] : [0.15, 0.5, 0.85], s = rng.range(0.17, 0.30), tip = rng.range(-1.1, 1.1); grown.of(0, vary([0.052, 0.088, 0.042], rng, 0.28), KIND.thing, 0.55 + 0.45 * smooth(0, 0.6, y)); const c = Math.cos(tip) * s, q = Math.sin(tip) * s, o: V3 = east ? [12 + WALL + lift, y, at] : [at, y, 10 + WALL + lift]; grown.card(o, east ? [0.05 * s, q, -c] : [c, q, 0.05 * s], east ? [0.35 * s, c * 0.95, q * 0.9] : [-q * 0.9, c * 0.95, 0.35 * s], n, LEAF.spray, 0.3); }
  { const x = 12 + WALL + 0.10, z = 8.75; solid.of(WOOD, [0.09, 0.066, 0.045]); solid.tube([[x + 0.05, -0.1, z], [x + 0.02, 0.4, z - 0.15], [x, 0.86, z - 0.45], [x - 0.12, 0.98, z - 0.9]], [0.022, 0.018, 0.013, 0.008], 5); for (let i = 0; i < 22; i++) { const t = i / 22, y = 0.15 + t * 0.85, q = z - t * t * 0.95 + rng.range(-0.22, 0.22); leaf([x + rng.range(-0.05, 0.12), y - 0.05, q], rng.range(0.17, 0.25), [0.7, 0.7, 0.2], LEAF.spray, GREEN, 0.6); if (i % 3 === 0) leaf([x + 0.09, y, q], 0.17, [0.7, 0.7, 0.2], LEAF.bloom, i % 2 ? [0.55, 0.20, 0.20] : [0.58, 0.34, 0.30], 0.6); } }

  // ---- the hedge behind the wall, and the apple tree
  const bush = (x: number, z: number, r: number, h: number, rgb: RGB, n: number) => {
    const g = groundAt(x, z); solid.of(ROUGH, [0.012, 0.017, 0.010], KIND.thing, 0.5); solid.lathe(x, z, [[r * 0.90, g], [r * 0.80, g + h * 0.62], [0, g + h * 0.86]], 6, x, 0.10);
    for (let i = 0; i < n; i++) { const up = (i * 0.618) % 1, w = i * 2.4 + x * 3, k = Math.sqrt(1 - up * up * 0.92), nn = norm(Math.cos(w) * k, 0.35 + up, Math.sin(w) * k), s = rng.range(0.34, 0.52) * r * 1.25; if (nn[0] + nn[2] + nn[1] * 1.3 < 0.05) continue; grown.of(0, vary(rgb, rng, 0.26), KIND.thing, 0.35 + 0.65 * up); const a = Math.PI / 4 + rng.range(-0.9, 0.9), t = rng.range(0.4, 1.0); grown.card([x + nn[0] * r * 0.92, g + h * (0.08 + up * 0.84) - s * 0.35, z + nn[2] * r * 0.92], [Math.cos(a) * s, rng.range(-0.3, 0.3) * s, -Math.sin(a) * s], [-Math.sin(a) * Math.sin(t) * s, Math.cos(t) * s, -Math.cos(a) * Math.sin(t) * s], nn, LEAF.spray, 0.5); }
  };
  const HEDGE: RGB = [0.048, 0.072, 0.034];
  for (let z = -7; z < 18; z += 0.95) if (Math.abs(z - GATE.z) > 1.9) bush(GATE.x + 1.15 + rng.range(-0.15, 0.15), z, rng.range(0.70, 0.95), rng.range(1.15, 1.6), HEDGE, 15);
  for (let x = -7; x < 20; x += 1.0) bush(x, 18.55 + rng.range(-0.15, 0.15), rng.range(0.70, 0.95), rng.range(1.1, 1.5), HEDGE, 13);
  for (let x = -7; x < 19; x += 1.0) bush(x, -7.95 + rng.range(-0.15, 0.15), rng.range(0.70, 0.95), rng.range(1.2, 1.7), HEDGE, 11);
  for (let z = -7; z < 17; z += 1.0) bush(-7.9 + rng.range(-0.15, 0.15), z, rng.range(0.70, 0.95), rng.range(1.2, 1.7), HEDGE, 11);
  { const { x, z } = TREE, bark: RGB = [0.082, 0.072, 0.058], g = groundAt(x, z); solid.of(WOOD, bark); solid.tube([[x + 0.05, g - 0.1, z], [x, g + 0.35, z], [x - 0.08, 1.0, z + 0.05], [x + 0.06, 1.6, z - 0.04]], [0.30, 0.21, 0.17, 0.15], 9, 2);
    for (let k = 0; k < 9; k++) { const w = k * 2.4 + 0.4, up = 0.55 + (k % 3) * 0.32, l = rng.range(1.2, 1.9), a: V3 = [x + 0.05, 1.45 + (k % 3) * 0.12, z - 0.03], b: V3 = [a[0] + Math.cos(w) * l * 0.5, a[1] + up * 0.62, a[2] + Math.sin(w) * l * 0.5], c: V3 = [a[0] + Math.cos(w + 0.25) * l, a[1] + up * 1.1, a[2] + Math.sin(w + 0.25) * l]; solid.of(WOOD, bark); solid.tube([a, b, c], [0.085, 0.05, 0.018], 6, k); for (const s of [-0.7, 0.6]) solid.tube([b, [b[0] + Math.cos(w + s) * l * 0.42, b[1] + 0.35, b[2] + Math.sin(w + s) * l * 0.42]], [0.035, 0.010], 4, k);
      if (!white) for (let i = 0; i < 26; i++) { const t = rng.range(0.35, 1.12), r = 0.62 * (1.2 - Math.abs(t - 0.7)), q = rng.range(0, 6.28), h = rng.range(-0.5, 0.6), n = norm(Math.cos(w) * 0.5 + Math.cos(q) * 0.4, 0.8 + h, Math.sin(w) * 0.5 + Math.sin(q) * 0.4); leaf([lerp(a[0], c[0], t) + Math.cos(q) * r * rng.next(), lerp(a[1], c[1], t) + h * r + 0.05, lerp(a[2], c[2], t) + Math.sin(q) * r * rng.next()], rng.range(0.42, 0.62), n, LEAF.spray, vary([0.072, 0.095, 0.036], rng, 0.3), 1, 0.45 + 0.55 * clamp(h + 0.5, 0, 1)); } }
    // Apples nobody has picked up.
    if (!white) for (let i = 0; i < 16; i++) { const w = i * 2.4, r = 0.6 + rng.next() * 1.5, a = x + Math.cos(w) * r, b = z + Math.sin(w) * r, y = groundAt(a, b); solid.of(CLOTH, i % 3 ? [0.34, 0.085, 0.040] : [0.34, 0.25, 0.06]); solid.lathe(a, b, [[0.012, y], [0.038, y + 0.018], [0.040, y + 0.045], [0.014, y + 0.066], [0, y + 0.058]], 7, i); } }

  // ---- grass, where nobody goes
  for (let i = 0; i < 9000; i++) { const x = lerp(YARD.x0 + 3.4, 19.0, (i * 0.7548776662) % 1), z = lerp(YARD.z0 + 3.4, 17.2, (i * 0.5698402910) % 1), p = paved(x, z), o = off(x, z); if (o < WALL + 0.06 || inBeds(x, z, 0.03) || Math.hypot(x - WELL.x, z - WELL.z) < 0.8) continue; const edge = smooth(WALL + 0.55, WALL + 0.12, o), want = Math.max((1 - smooth(0.10, 0.55, p)) * (0.35 + 0.65 * smooth(0.38, 0.60, grassy(x, z))) * (0.25 + 0.75 * nearHouse(x, z)), edge * 0.8, 0.05 * p); if (rng.next() > want * (white ? 0.4 : 1) || puddle(x, z) > 0.3) continue;
    const small = p > 0.4 && edge < 0.5, h = small ? rng.range(0.06, 0.11) : rng.range(0.18, 0.38), w = Math.PI / 4 + rng.range(-0.6, 0.6), t = rng.range(0.15, 0.55), wide = h * rng.range(1.3, 2.0), dry = clouds(x * 0.4 + 60, z * 0.4); grown.of(0, vary(dry > 0.56 ? [0.150, 0.150, 0.072] : [0.105, 0.160, 0.062], rng, 0.25), KIND.thing, 1); grown.card([x, groundAt(x, z) - 0.02, z], [Math.cos(w) * wide, 0, -Math.sin(w) * wide], [-Math.sin(w) * Math.sin(t) * h, Math.cos(t) * h, -Math.cos(w) * Math.sin(t) * h], [0, 1, 0], LEAF.grass, 1); if (!small && i % 23 === 0) leaf([x, groundAt(x, z), z], rng.range(0.16, 0.24), [0, 1, 0], i % 2 ? LEAF.broad : LEAF.bloom, i % 2 ? GREEN : [0.26, 0.25, 0.21], 0.7); }

  // ---- the sheet: moon, windows, water, green
  const { x0, z0, x1, z1, per } = YARD, w = Math.round((x1 - x0) * per), h = Math.round((z1 - z0) * per), sheet = new Uint8Array(w * h * 4), raw = new Float32Array(w * h * 2);
  rubs.push([TREE.x, TREE.z, 0.55, 0.6], [WELL.x, WELL.z, 1.05, 0.75], [BUTT.x, BUTT.z, 0.55, 0.75], [BLOCK.x, BLOCK.z, 0.42, 0.7]);
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
    const x = x0 + (a + 0.5) / per, z = z0 + (b + 0.5) / per, o = (b * w + a), far = off(x, z); if (far < WALL - 0.1) continue; const y = groundAt(x, z), p = paved(x, z), water = puddle(x, z);
    // Dark where something stands on it.
    let open = 1 - 0.65 * Math.exp(-Math.max(0, far - WALL) / 0.16); for (const [q, r, s, much] of rubs) { const d = Math.hypot(x - q, z - r); if (d < s * 1.6) open *= 1 - much * smooth(s * 1.5, s * 0.6, d); } if (inBeds(x, z, 0.4)) open *= 1 - 0.6 * smooth(0.22, 0.02, Math.max(GARDEN.x0 - x, x - GARDEN.x1, GARDEN.z0 - z, z - GARDEN.z1, 0));
    if (z > PILE.z && z < PILE.z + 0.75 && x > PILE.x0 - 0.2 && x < PILE.x1 + 0.2) open *= 0.35 + 0.65 * smooth(PILE.z + 0.28, PILE.z + 0.7, z); if (Math.abs(x - GATE.x) < 0.7 && Math.abs(z - GATE.z) > 1.2) open *= 0.5 + 0.5 * smooth(0.25, 0.7, Math.abs(x - GATE.x));
    raw[o * 2] = moonAt(x, y + 0.02, z) * nearHouse(x, z) * open; raw[o * 2 + 1] = warmAt(x, y + 0.02, z, null) * open;
    sheet[o * 4 + 2] = water * 255; sheet[o * 4 + 3] = clamp((1 - smooth(0.12, 0.60, p)) * (0.45 + 0.55 * smooth(0.36, 0.58, grassy(x, z))) + 0.45 * p * smooth(0.52, 0.66, mossy(x, z)) + 0.5 * smooth(WALL + 0.5, WALL + 0.1, far), 0, 1) * 255;
  }
  // The moon's shadows have a soft edge; the bars of the windows have theirs already.
  for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { let sum = 0, n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const A = a + i, B = b + j; if (A < 0 || B < 0 || A >= w || B >= h) continue; const k = i && j ? 1 : i || j ? 2 : 4; sum += raw[(B * w + A) * 2]! * k; n += k; } sheet[(b * w + a) * 4] = clamp(sum / n, 0, 1) * 255; sheet[(b * w + a) * 4 + 1] = clamp(raw[(b * w + a) * 2 + 1]!, 0, 1.99) * 128; }

  // The stones of the ground go behind the things in one mesh: what stands hides some of what lies.
  solid.take(flat);
  return { solid: solid.done(), leaves: grown.done(), sheet, x: x0, z: z0, w, h, per };
}
const step3 = HALF * 2 / 4;
const inHouse = (x: number, z: number, by = 0) => x > -by && z > -by && x < HOUSE.w + by && z < HOUSE.d + by;
