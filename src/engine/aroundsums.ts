/**
 * The sums behind the light of the surroundings (around.ts), without a graphics card: tools/around/bake.mjs packs with them, the game unpacks, and the tests hold both to account.
 *
 * What a rough surface mirrors lies on an octahedron, unfolded into a square with up in its middle, in five sizes, one for each roughness: the levels of one texture, so that the card blends
 * between two of them in the same reading. The square keeps a rim, `EDGE` of its width: half a texel of the smallest level, so that no reading ever leaves the square, whatever its level;
 * behind the rim the octahedron goes on, folded over.
 */
export const WIDE = 96, STEPS = 5, EDGE = 0.5 / (WIDE >> (STEPS - 1));
/** Numbers of a state in all levels, three for each texel, and where each level begins. */
export const TEXELS = Array.from({ length: STEPS }, (_, l) => (WIDE >> l) ** 2).reduce((a, b) => a + b, 0);
/** The roughness each level is made for, and the other way round. */
export const SHARPEST = 0.1;
export const roughOf = (level: number) => SHARPEST + (1 - SHARPEST) * level / (STEPS - 1);

/** The night light as it was before there were surroundings, on a surface that looks this way: what they must add up to. */
export function was(x: number, y: number, z: number): [number, number, number] {
  const up = y * 0.5 + 0.5, k = up * up, side = Math.max(0, Math.min(1, x * 0.86 + y * 0.36 + z * 0.36));
  return [0.07 + 0.08 * k + 0.24 * side, 0.08 + 0.19 * k + 0.40 * side, 0.11 + 0.33 * k + 0.64 * side];
}

/** The direction that a place in the square, 0..1 each way, stands for. */
export function dirOf(u: number, v: number): [number, number, number] {
  let x = (u - 0.5) / (0.5 - EDGE), z = (v - 0.5) / (0.5 - EDGE);
  // Behind the rim it goes on where the fold leads.
  if (Math.abs(x) > 1) { x = Math.sign(x) * 2 - x; z = -z; }
  if (Math.abs(z) > 1) { z = Math.sign(z) * 2 - z; x = -x; }
  const y = 1 - Math.abs(x) - Math.abs(z);
  if (y < 0) { const a = x; x = (1 - Math.abs(z)) * (a < 0 ? -1 : 1); z = (1 - Math.abs(a)) * (z < 0 ? -1 : 1); }
  const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; // shader-ok: the three add up to one
}
/** And back. The shader does the same (around.ts). */
export function placeOf(x: number, y: number, z: number): [number, number] {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z); let a = x / s, b = z / s; // shader-ok: a direction has a length
  if (y < 0) { const q = a; a = (1 - Math.abs(b)) * (q < 0 ? -1 : 1); b = (1 - Math.abs(q)) * (b < 0 ? -1 : 1); }
  return [a * (0.5 - EDGE) + 0.5, b * (0.5 - EDGE) + 0.5];
}

/** Six pictures of `n` by `n`, +x -x +y -y +z -z as tools/around/take.mjs takes them: the direction of each pixel and how much of the whole round it is. */
export function faceDirs(n: number): { dirs: Float64Array; solid: Float64Array } {
  const F = [[[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[-1, 0, 0], [0, 0, -1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [-1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [0, 1, 0]]] as const;
  const dirs = new Float64Array(6 * n * n * 3), solid = new Float64Array(6 * n * n); let i = 0, sum = 0;
  for (const [d, r, t] of F) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const u = ((x + 0.5) / n) * 2 - 1, v = 1 - ((y + 0.5) / n) * 2, l = Math.sqrt(1 + u * u + v * v);
    for (let k = 0; k < 3; k++) dirs[i * 3 + k] = (d[k]! + r[k]! * u + t[k]! * v) / l;
    sum += solid[i] = 4 / (n * n) / (l * l * l);
  }
  for (let k = 0; k < i; k++) solid[k] = solid[k]! * 4 * Math.PI / sum; // shader-ok: some 12.5
  return { dirs, solid };
}

/** Colour `j` of such six pictures in a direction, blended over the four pixels round it, within one picture. */
export function seenAt(L: ArrayLike<number>, n: number, d: readonly number[], j: number): number {
  const [x, y, z] = d as [number, number, number], ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), m = Math.max(ax, ay, az), f = m === ax ? (x > 0 ? 0 : 1) : m === ay ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5;
  const u = f === 0 ? z : f === 1 ? -z : f === 4 ? -x : x, v = f === 2 ? z : f === 3 ? -z : y, at = (k: number) => Math.max(0, Math.min(n - 1.001, (k * 0.5 + 0.5) * n - 0.5)); // shader-ok: no shader
  const U = at(u / m), V = at(-v / m), a = U | 0, b = V | 0, p = U - a, q = V - b, px = (c: number, r: number) => L[((f * n + b + r) * n + a + c) * 3 + j]!;
  return (px(0, 0) * (1 - p) + px(1, 0) * p) * (1 - q) + (px(0, 1) * (1 - p) + px(1, 1) * p) * q;
}

/**
 * What falls on a surface from all sides, by which way it looks: nine numbers for each colour (Ramamoorthi and Hanrahan 2001), here already folded with the cosine and laid out as
 * the shader wants them: four for (n, 1), four for (xy, yz, zz, zx), one for xx - yy. `light` is in units in which light that is 1 all round gives 1.
 */
export const HARMONICS = 27;
export function harmonics(dirs: ArrayLike<number>, solid: ArrayLike<number>, light: ArrayLike<number>): Float32Array {
  const c = new Float64Array(27), out = new Float32Array(HARMONICS), n = solid.length;
  for (let i = 0; i < n; i++) {
    const x = dirs[i * 3]!, y = dirs[i * 3 + 1]!, z = dirs[i * 3 + 2]!, w = solid[i]!, Y = [0.282095, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)];
    for (let k = 0; k < 9; k++) for (let j = 0; j < 3; j++) c[k * 3 + j]! += Y[k]! * light[i * 3 + j]! * w;
  }
  // Cosine lobe over pi: 1, 2/3, 1/4 of each band. The second band is rung down a little, or a bright gap in the dark makes its far side less than black.
  const A0 = 0.282095, A1 = (0.488603 * 2) / 3, A2 = 0.25 * 0.92;
  for (let j = 0; j < 3; j++) {
    const k = (i: number) => c[i * 3 + j]!, q = 0.315392 * A2 * k(6);
    out.set([A1 * k(3), A1 * k(1), A1 * k(2), A0 * k(0) - q], j * 4);
    out.set([1.092548 * A2 * k(4), 1.092548 * A2 * k(5), 3 * q, 1.092548 * A2 * k(7)], 12 + j * 4);
    out[24 + j] = 0.546274 * A2 * k(8);
  }
  return out;
}
export function irradiance(sh: ArrayLike<number>, x: number, y: number, z: number): [number, number, number] {
  const e = (j: number) => Math.max(0, sh[j * 4]! * x + sh[j * 4 + 1]! * y + sh[j * 4 + 2]! * z + sh[j * 4 + 3]! + sh[12 + j * 4]! * x * y + sh[13 + j * 4]! * y * z + sh[14 + j * 4]! * z * z + sh[15 + j * 4]! * z * x + sh[24 + j]! * (x * x - y * y));
  return [e(0), e(1), e(2)];
}

/**
 * How much of the light round it a surface of this roughness gives back, seen at this angle: x times what it gives back looking straight at it, plus y. A fit of our own to the sum over GGX
 * with Smith's shadowing (which is otherwise a table, and a reading): `y`, the edge, as one power, and `x + y` as a polynomial. test/engine/around.test.ts holds it against the sum itself,
 * and holds the whole of it to giving back no more than it gets.
 */
export const EDGE_OF = [0.116, -6.17, -8.889, 9.929, -2.431, -6.186] as const, SUM_OF = [-0.112, 0.529, -0.664, -0.721, 0.473, -0.266] as const;
export function shares(rough: number, facing: number): [number, number] {
  const [a, b, c, d, e, f] = EDGE_OF, [p, q, r, s, t, u] = SUM_OF, sum = Math.max(0.2, Math.min(1, 1 + rough * (p + facing * q + rough * (r + facing * s + rough * (t + facing * u)))));
  const y = Math.min(sum, 2 ** (a + facing * (b + facing * c + rough * d) + rough * (e + rough * f))); return [sum - y, y];
}

// ---- the file: a byte for how many states, then each: the nine numbers a colour, and level by level its darkest and brightest (as powers of two) and three planes of bytes.

/** One state as bytes. */
export function packed(sh: Float32Array, steps: ArrayLike<number>[]): Uint8Array {
  const out = new Uint8Array(HARMONICS * 4 + STEPS * 8 + TEXELS * 3), view = new DataView(out.buffer); let at = 0;
  for (const v of sh) { view.setFloat32(at, v, true); at += 4; }
  for (const px of steps) {
    const n = px.length / 3, all = Array.from({ length: n }, (_, i) => Math.log2(Math.max(px[i * 3]! + px[i * 3 + 1]! + px[i * 3 + 2]!, 1e-5))), lo = Math.min(...all), hi = Math.max(...all, lo + 1e-3), was = [0, 0, 0];
    view.setFloat32(at, lo, true); view.setFloat32(at + 4, hi, true); at += 8;
    for (let i = 0; i < n; i++) {
      const s = Math.max(px[i * 3]! + px[i * 3 + 1]! + px[i * 3 + 2]!, 1e-5), b = [Math.round(((all[i]! - lo) / (hi - lo)) * 255), Math.round((px[i * 3]! / s) * 255), Math.round((px[i * 3 + 2]! / s) * 255)];
      for (let k = 0; k < 3; k++) { out[at + k * n + i] = b[k]! - was[k]!; was[k] = b[k]!; }
    }
    at += n * 3;
  }
  return out;
}
export interface Surround { sh: Float32Array; /** All levels, one after the other, three numbers a texel. */ light: Float32Array }
export function unpacked(file: Uint8Array): Surround[] {
  if (file[0] !== 0x43 || file[1] !== 0x4d || file[2] !== 0x41) throw new Error('no light of the surroundings in it');
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength), out: Surround[] = []; let at = 4;
  for (let s = 0; s < file[3]!; s++) {
    const sh = new Float32Array(HARMONICS), light = new Float32Array(TEXELS * 3); let to = 0;
    for (let i = 0; i < HARMONICS; i++, at += 4) sh[i] = view.getFloat32(at, true);
    for (let l = 0; l < STEPS; l++) {
      const n = (WIDE >> l) ** 2, lo = view.getFloat32(at, true), hi = view.getFloat32(at + 4, true); at += 8; let a = 0, b = 0, c = 0;
      for (let i = 0; i < n; i++, to += 3) {
        a = (a + file[at + i]!) & 255; b = (b + file[at + n + i]!) & 255; c = (c + file[at + 2 * n + i]!) & 255; const v = 2 ** (lo + (a / 255) * (hi - lo));
        light[to] = (v * b) / 255; light[to + 2] = (v * c) / 255; light[to + 1] = v * Math.max(0, 1 - (b + c) / 255);
      }
      at += n * 3;
    }
    out.push({ sh, light });
  }
  return out;
}

const F32 = new Float32Array(1), U32 = new Uint32Array(F32.buffer);
/**
 * Two states blended, as the card reads them: nine bits a colour and five for the power of two they share. No object is made. `a` alone where `k` is 0. From texel `from` up to `to`.
 */
export function blend(a: Float32Array, b: Float32Array, k: number, out: Uint32Array, from = 0, to = out.length) {
  for (let i = from, o = from * 3; i < to; i++, o += 3) {
    const r = a[o]! + (b[o]! - a[o]!) * k, g = a[o + 1]! + (b[o + 1]! - a[o + 1]!) * k, c = a[o + 2]! + (b[o + 2]! - a[o + 2]!) * k; F32[0] = Math.max(r, g, c, 1e-6);
    // The power of two over the brightest: 511 of them must hold it.
    const e = Math.max(0, Math.min(31, (U32[0]! >>> 23) - 127 + 16)), m = 2 ** (24 - e);
    out[i] = Math.min(511, r * m + 0.5) | Math.min(511, g * m + 0.5) << 9 | Math.min(511, c * m + 0.5) << 18 | e << 27;
  }
}
