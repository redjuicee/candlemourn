import type { BufferGeometry } from 'three/webgpu';

/**
 * The second coat of each of the six: the same body with its cloth another colour, changed in the vertices themselves, once,
 * when it is put on. Drawing it costs nothing. tools/art/portraits.py reads the numbers below for the pictures.
 *
 * A swap is [from r g b, to r g b, how near the colour has to be, how much brighter than `from` it may be]. Folds, dirt and
 * worn edges are only `from` times something, and stay: they are carried over.
 */
export const SWAPS: readonly (readonly (readonly number[])[])[] = [
  [[0.17, 0.0085, 0.011, 0.014, 0.034, 0.12, 0.05, 3]],
  [[0.02, 0.152, 0.14, 0.135, 0.040, 0.013, 0.05, 3]],
  [[0.032, 0.098, 0.014, 0.040, 0.054, 0.076, 0.05, 3]],
  [[0.026, 0.022, 0.023, 0.018, 0.036, 0.015, 0.02, 3.2]],
  [[0.017, 0.02, 0.032, 0.058, 0.060, 0.064, 0.03, 4]],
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

/** The colours a body came with, kept from the first change on. */
const came = new WeakMap<BufferGeometry, Float32Array>();
/** Puts the second coat of `cls` on a body, or its own again. */
export function redress(geometry: BufferGeometry, cls: number, second: boolean) {
  const c = geometry.getAttribute('color'), n = c.count;
  let was = came.get(geometry);
  if (!was) { was = new Float32Array(n * 3); for (let i = 0; i < n; i++) { was[i * 3] = c.getX(i); was[i * 3 + 1] = c.getY(i); was[i * 3 + 2] = c.getZ(i); } came.set(geometry, was); }
  const now = new Float32Array(3);
  for (let i = 0; i < n; i++) {
    const r = was[i * 3]!, g = was[i * 3 + 1]!, b = was[i * 3 + 2]!;
    if (second) { swapped(cls, r, g, b, now); c.setXYZ(i, now[0]!, now[1]!, now[2]!); } else c.setXYZ(i, r, g, b);
  }
  c.needsUpdate = true;
}
