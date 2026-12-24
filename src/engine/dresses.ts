import type { BufferGeometry } from 'three/webgpu';
import { Slot } from '../game/ids.ts';
import type { Rig } from './rig.ts';
import { PARTS, colourOf, lovedLook, partOf } from './worn.ts';

/**
 * The second coat of each of the six: the same body with its cloth another colour, changed in the vertices themselves, once,
 * when it is put on, and so is what is worn over it (engine/worn.ts). Drawing it costs nothing. tools/art/portraits.py reads the numbers below for the pictures.
 *
 * A swap is [from r g b, to r g b, how near the colour has to be, how much brighter than `from` it may be]. Folds, dirt and
 * worn edges are only `from` times something, and stay: they are carried over.
 */
export const SWAPS: readonly (readonly (readonly number[])[])[] = [
  [[0.17, 0.0085, 0.011, 0.014, 0.034, 0.12, 0.05, 3]],
  [[0.02, 0.152, 0.14, 0.135, 0.040, 0.013, 0.05, 3]],
  [[0.032, 0.098, 0.014, 0.040, 0.054, 0.076, 0.05, 3]],
  [[0.026, 0.022, 0.023, 0.018, 0.036, 0.015, 0.02, 3.2]],
  [[0.014, 0.019, 0.038, 0.058, 0.060, 0.064, 0.03, 4]],
  [[0.0195, 0.02, 0.0275, 0.033, 0.0032, 0.026, 0.008, 3.3], [0.098, 0.0075, 0.07, 0.045, 0.046, 0.059, 0.05, 3]],
];

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** One colour in the second coat of `cls`, written into `out`. */
export function swapped(cls: number, r: number, g: number, b: number, out: number[] | Float32Array) {
  const long = Math.sqrt(r * r + g * g + b * b);
  let best = 0; out[0] = r; out[1] = g; out[2] = b;
  if (long < 1e-6) return;
  for (const s of SWAPS[cls] ?? []) {
    const own = Math.sqrt(s[0]! * s[0]! + s[1]! * s[1]! + s[2]! * s[2]!), dot = r * s[0]! + g * s[1]! + b * s[2]!, k = dot / (own * own);
    const w = smooth(1 - s[6]!, 1 - s[6]! * 0.4, dot / (own * long)) * (1 - smooth(s[7]!, s[7]! * 1.25, k));
    if (w <= best) continue;
    best = w; out[0] = r + (s[3]! * k - r) * w; out[1] = g + (s[4]! * k - g) * w; out[2] = b + (s[5]! * k - b) * w;
  }
}

type Body = Pick<Rig, 'geometry' | 'socket' | 'metres'>;
/** The colours a body came with and what glowed on it, kept from the first change on, and which part of what is worn each point belongs to. */
interface Came { colour: Float32Array; glow: Float32Array; part: Int8Array; share: Float32Array; /** How bright each point is against the rest of its part: folds and dirt. */ fold: Float32Array }
const came = new WeakMap<BufferGeometry, Came>();
/** How much of a beloved thing's edge glows, as a wick would. */
const THREAD = 0.085;
function asItCame({ geometry, socket, metres = [1, 0, 0, 0] }: Body, cls: number): Came {
  const bones = [...socket.keys()], [k, x, y, z] = metres;
  const c = geometry.getAttribute('color'), s = geometry.getAttribute('surface'), p = geometry.getAttribute('position'), sk = geometry.getAttribute('skin'), n = c.count;
  const it: Came = { colour: new Float32Array(n * 3), glow: new Float32Array(n), part: new Int8Array(n), share: new Float32Array(n), fold: new Float32Array(n) }, one = new Float32Array(1), sum = new Float64Array(PARTS.length), many = new Float64Array(PARTS.length);
  for (let i = 0; i < n; i++) {
    const r = c.getX(i), g = c.getY(i), b = c.getZ(i), at = partOf(cls, bones[sk.getZ(i) >= sk.getW(i) ? sk.getX(i) : sk.getY(i)] ?? '', p.getX(i) * k + x, p.getY(i) * k + y, p.getZ(i) * k + z, r, g, b, s.getZ(i), one);
    it.colour[i * 3] = r; it.colour[i * 3 + 1] = g; it.colour[i * 3 + 2] = b; it.glow[i] = s.getZ(i); it.part[i] = at; it.share[i] = at < 0 ? 0 : one[0]!; it.fold[i] = Math.sqrt(r * r + g * g + b * b);
    if (at >= 0) { sum[at] = sum[at]! + it.fold[i]!; many[at] = many[at]! + 1; }
  }
  // Against its own part, and not too far from it: a pale trim must not come out white, nor a dark lining black.
  for (let i = 0; i < n; i++) { const at = it.part[i]!; if (at >= 0) it.fold[i] = Math.min(1.45, Math.max(0.5, it.fold[i]! / Math.max(1e-4, sum[at]! / many[at]!))); }
  came.set(geometry, it);
  return it;
}
/** Dresses a body: its own coat or the second one of `cls`, and over it what is worn: `looks` by PARTS (engine/worn.ts), 0 for as it came. */
export function redress(body: Body, cls: number, second: boolean, looks: ArrayLike<number>) {
  const { geometry } = body, was = came.get(geometry) ?? asItCame(body, cls), c = geometry.getAttribute('color'), s = geometry.getAttribute('surface'), n = c.count, now = new Float32Array(3), dye = PARTS.map((slot, at) => (looks[at]! > 0 ? colourOf(slot, looks[at]!) : null));
  for (let i = 0; i < n; i++) {
    let r = was.colour[i * 3]!, g = was.colour[i * 3 + 1]!, b = was.colour[i * 3 + 2]!, glow = was.glow[i]!;
    if (second) { swapped(cls, r, g, b, now); r = now[0]!; g = now[1]!; b = now[2]!; }
    const at = was.part[i]!, d = at >= 0 ? dye[at] : null;
    if (d) { const w = was.share[i]! * 0.94, f = was.fold[i]!; r += (d[0] * f - r) * w; g += (d[1] * f - g) * w; b += (d[2] * f - b) * w; if (lovedLook(looks[at]!) && PARTS[at] !== Slot.Lantern) glow = Math.max(glow, THREAD * w * Math.max(0, f - 0.7)); }
    c.setXYZ(i, r, g, b); s.setZ(i, glow);
  }
  c.needsUpdate = true; s.needsUpdate = true;
}

/**
 * A painted body (docs/LOOK.md) is dyed in the shader and not in its corners: every corner says which part it is (`_PART`, PARTS and one more), and
 * the texture gives folds, seams and dirt. By ClassId: how bright the wool of its own colour is on average in the picture, and each of PARTS.
 */
export const PAINTED: readonly (readonly number[] | undefined)[] = [
  [0.0185, 0.0156, 0.0215, 0.0227, 0.0203, 0.0779],
  [0.0194, 0.0289, 0.0194, 0.0275, 0.0220, 0.0551],
  [0.0139, 0.0140, 0.0139, 0.0615, 0.0345, 0.0501],
  [0.0119, 0.0654, 0.0119, 0.0720, 0.0234, 0.0534],
];
/**
 * How the shader finds the wool of her own colour in the picture (by ClassId, where it is not the Mourner's): the first three numbers times the colour, over the next three times the
 * colour, from where to where; whether the hat is dyed whatever its colour (a leather cap has none of the cloth's); between which heights the dye of a shroud climbs from the hem; and
 * whether only what is worn as cloth (parts 1 and 2) can be her second coat, where her own colour is one that iron has too.
 */
export const OWN_WOOL: readonly (readonly number[] | undefined)[] = [
  [1, 0, 0, 0, 1, 1, 1.7, 3.4, 0, 0.24, 0.5],
  [0, 0.5, 0.5, 1, 0, 0, 2.2, 3.6, 1, 0.5, 0.64],
  [0, 1, 0, 1, 0, 1, 0.8, 1.2, 0, 0.42, 0.6],
  [0, 0.5, 0.5, 1, 0, 0, 0.62, 0.86, 1, 0.24, 0.48, 1],
];
/** The colours of worn.ts were chosen for bodies three times as pale as the painted ones. */
const DEEP = 0.36;
/**
 * Four numbers each into `out`: the second coat's colour and whether it is on; then for each of PARTS its colour and how much of it shows, a beloved
 * thing's with 1 on top. A colour is what an average brightness of its part becomes.
 */
export function dyeing(cls: number, second: boolean, looks: ArrayLike<number>, out: Float32Array) {
  const bright = PAINTED[cls], swap = SWAPS[cls]?.[0]; out.fill(0);
  if (!bright || !swap) return;
  for (let i = 0; i < 3; i++) out[i] = swap[3 + i]! * DEEP * 1.15 / bright[0]!; out[3] = second ? 1 : 0;
  for (let at = 0; at < PARTS.length; at++) {
    const look = looks[at]!, o = (at + 1) * 4;
    if (look <= 0) continue;
    const c = colourOf(PARTS[at]!, look), k = (PARTS[at] === Slot.Lantern ? 0.7 : DEEP) / bright[at + 1]!;
    for (let i = 0; i < 3; i++) out[o + i] = c[i]! * k; out[o + 3] = 0.94 + (lovedLook(look) && PARTS[at] !== Slot.Lantern ? 1 : 0);
  }
}
