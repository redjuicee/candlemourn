import { Color, DataTexture, LinearFilter, RGBAFormat, UnsignedByteType, Vector2, type Vector3 } from 'three/webgpu';
import { clamp, smooth } from '../core/math.ts';
import { SUNK } from '../world/kit.ts';
import { Low } from '../world/paving_weir.ts';
import type { DungeonData, SkyHole } from '../world/types.ts';
import { grainOf } from './dawn.ts';
import { sin, vec2 } from './tsl.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/**
 * The Weir's own light and water (docs/LIGHT.md, "At the river"). There is no vault, but there are clouds, willows and the mill's roof before the moon: what
 * comes past them falls in lanes, and over water there is always mist for it to be seen in. In the morning the sun lies along the river under the clouds, long and rose gold.
 */
const dice = (a: number, b: number) => { let h = Math.imul(a ^ 0x5bd1e995, 0x27d4eb2d) ^ Math.imul(b + 0x165667b1, 0x85ebca6b); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h ^= h >>> 13; return (h >>> 0) / 4294967296; };

/** The river's morning: colours of the sun as it rises and when it is up, and what the night becomes. Factors as in dawn.ts. */
export const MORNING = {
  sun: new Color(1, 0.66, 0.36).multiplyScalar(15), red: new Color(1, 0.42, 0.26).multiplyScalar(10),
  before: { tint: new Color(1.02, 1.04, 1.30), night: 1.25, fog: new Color(1.7, 1.25, 1.45) }, day: { tint: new Color(1.10, 1.0, 1.22), night: 1.42, fog: new Color(2.6, 1.45, 1.20) },
} as const;
/** The air over it: `air` is mist that only shows in a beam, `low` what the haze on the ground is worth in one, `top` how high it stands. `mirrored`: how much of what stands about is seen in the water. */
export const AIR = { moon: { air: 0.017, low: 0.42, top: 7.5 }, sun: { air: 0.0052, low: 0.20, top: 9 }, mirrored: 0.85, ao: 1.45, contrast: 0.22 } as const;

/** Lanes of light: `n` beside each other, along the light, each of its own width. */
function lanes(out: SkyHole[], x: number, z: number, grain: Vector2, n: number, wide: readonly [number, number], gap: number, long: number, strength: number, rnd: (k: number) => number) {
  const along = Math.atan2(grain.x, grain.y); let off = 0; const w = Array.from({ length: n }, (_, i) => wide[0] + (wide[1] - wide[0]) * rnd(i + 3)), all = w.reduce((s, q) => s + q, 0) + gap * (n - 1); off = -all / 2;
  for (let i = 0; i < n; i++) { const c = off + w[i]! / 2, slip = (rnd(i + 11) - 0.5) * long * 0.45; off += w[i]! + gap * (0.6 + rnd(i + 17) * 0.8); out.push({ x: x + grain.x * slip - grain.y * c, z: z + grain.y * slip + grain.x * c, w: w[i]!, d: long * (0.65 + rnd(i + 23) * 0.6), rot: along + (rnd(i + 29) - 0.5) * 0.08, shape: rnd(i + 31) < 0.35 ? 5 : 0, strength }); }
}
/** Where the moon comes through. The plan's broad soft pools stay, fainter, for what they show; the lanes are what one sees. */
export function riverMoon(holes: readonly SkyHole[], moon: Vector3, d: DungeonData): SkyHole[] {
  const grain = grainOf(moon, new Vector2()), out: SkyHole[] = holes.map((h) => ({ ...h, strength: h.strength * (Math.max(h.w, h.d) > 12 ? 0.45 : 0.27) }));
  for (const r of d.rooms) {
    if (r.place === 'house') continue; const keep = r.place === 'wheelhouse', step = r.w * r.d < 200 ? 8.5 : 9.5, rnd = (k: number) => dice(r.id * 71 + k * 17 + 5, d.seed); let k = 0;
    for (let x = r.x + 2.5; x < r.x + r.w; x += step) for (let z = r.z + 2.5 + (k % 2) * 3; z < r.z + r.d; z += step, k += 40) {
      const px = x + (rnd(k) - 0.5) * 3, pz = z + (rnd(k + 1) - 0.5) * 3; if (rnd(k + 2) < 0.24 || (keep && Math.hypot(px - r.x - r.w / 2, pz - r.z - r.d / 2) < 7)) continue;
      lanes(out, px, pz, grain, 2 + (rnd(k + 5) < 0.6 ? 1 : 0), [0.35, 1.05], 0.75, 5.2, 0.46 + rnd(k + 6) * 0.30, (q) => rnd(k + 7 + q));
    }
  }
  // And out on the river, where nobody goes and everybody looks.
  outside(d, 11, (x, z, rnd) => { out.push({ x, z, w: 7 + rnd(1) * 5, d: 9 + rnd(2) * 6, rot: Math.atan2(grain.x, grain.y), shape: 4, strength: 0.34 + rnd(3) * 0.3 }); if (rnd(4) < 0.5) lanes(out, x, z, grain, 2, [0.6, 1.5], 0.9, 6.5, 0.55, (q) => rnd(q + 40)); });
  return out;
}
/** Where the first sun does: long lanes between what stands along the bank, broad over the river. */
export function riverMorning(d: DungeonData, sun: Vector3): SkyHole[] {
  if (d.seed === 0 || d.job || d.notice) return [];
  const out: SkyHole[] = [], grain = grainOf(sun, new Vector2());
  for (const r of d.rooms) {
    if (r.place === 'house') continue; const keep = r.place === 'wheelhouse', rnd = (k: number) => dice(r.id * 57 + k * 13 + 1, d.seed); let k = 0;
    for (let x = r.x + 2; x < r.x + r.w + 2; x += 8.6) for (let z = r.z + 1.5 + (k % 80 ? 3 : 0); z < r.z + r.d + 1; z += 6.4, k += 40) { if (rnd(k) < (keep ? 0.34 : 0.18)) continue; lanes(out, x + (rnd(k + 1) - 0.5) * 2, z + (rnd(k + 2) - 0.5) * 1.6, grain, 2 + (rnd(k + 3) < 0.5 ? 1 : 0), [0.45, 1.5], 0.8, 7.4, (0.78 + rnd(k + 4) * 0.36) * (keep ? 0.8 : 1), (q) => rnd(k + 5 + q)); }
  }
  outside(d, 10, (x, z, rnd) => lanes(out, x, z, grain, 3, [0.9, 2.6], 1.0, 10, 0.75 + rnd(3) * 0.3, (q) => rnd(q + 40)));
  return out;
}
function outside(d: DungeonData, step: number, put: (x: number, z: number, rnd: (k: number) => number) => void) {
  for (let z = -4, k = 0; z < d.h + 6; z += step) for (let x = -4; x < d.w + 6; x += step, k += 60) { const rnd = (q: number) => dice(k + q, d.seed ^ 0x51), px = x + (rnd(20) - 0.5) * step, pz = z + (rnd(21) - 0.5) * step, X = Math.floor(px), Z = Math.floor(pz); if (rnd(22) < 0.25 || (X >= 0 && Z >= 0 && X < d.w && Z < d.h && d.roomOf[Z * d.w + X])) continue; put(px, pz, rnd); }
}

/** How water moves where it is looked at from close by: the tilt of its face at a place on the floor plan, two numbers. */
export const ripple = (at: N, t: N): N => vec2(
  sin(at.x.mul(3.1).add(at.y.mul(1.7)).add(t.mul(1.3))).mul(0.5).add(sin(at.y.mul(7.3).sub(at.x.mul(4.9)).sub(t.mul(1.9))).mul(0.32)).add(sin(at.x.mul(15).add(at.y.mul(11)).add(t.mul(2.7))).mul(0.18)),
  sin(at.y.mul(2.7).sub(at.x.mul(1.3)).sub(t.mul(1.1))).mul(0.5).add(sin(at.x.mul(6.1).add(at.y.mul(5.7)).add(t.mul(2.1))).mul(0.32)).add(sin(at.y.mul(17).sub(at.x.mul(9)).sub(t.mul(2.3))).mul(0.18)));

/** Texels to a metre of the shore. */
const PER = 4;
/**
 * What the water has to know of the floor where that has gone down by itself (world/paving_weir.ts): how deep it lies, how far it is to dry stone, whether there is
 * land and how near that is to the river. In the place of `banks` in water.ts, in the same order: near, wide, land here, land near.
 */
export function shores(d: DungeonData): DataTexture {
  const { w, h } = d, low = new Low(d), W = w * PER, H = h * PER, data = new Uint8Array(W * H * 4), land = new Float32Array(w * h);
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { let q = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) q += d.roomOf[clamp(z + b, 0, h - 1) * w + clamp(x + a, 0, w - 1)] ? (a || b ? 1 : 2) : 0; land[z * w + x] = q / 10; }
  const soft = (x: number, z: number) => { const u = clamp(x - 0.5, 0, w - 1.001), v = clamp(z - 0.5, 0, h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * w + i; return (land[o]! * (1 - a) + land[o + 1]! * a) * (1 - b) + (land[o + w]! * (1 - a) + land[o + w + 1]! * a) * b; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = (i + 0.5) / PER, z = (j + 0.5) / PER, o = (j * W + i) * 4;
    data[o] = 255 * (1 - clamp(-low.at(x, z) / SUNK, 0, 1)); data[o + 1] = 255 * smooth(1.6, -0.2, low.off(x, z)); data[o + 2] = d.roomOf[Math.floor(z) * w + Math.floor(x)] ? 255 : 0; data[o + 3] = 255 * soft(x, z);
  }
  const t = new DataTexture(data, W, H, RGBAFormat, UnsignedByteType); t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true; return t;
}
/** Which water stands over a cell, those counted in that have only sunk because their neighbours have: 0 none. */
export function flooded(d: DungeonData): Uint8Array {
  const { w, h } = d, wet = d.water!, out = Uint8Array.from(wet); for (let z = 1; z < h - 1; z++) for (let x = 1; x < w - 1; x++) { const c = z * w + x; if (wet[c] || !d.roomOf[c]) continue; for (const n of [c - 1, c + 1, c - w, c + w, c - w - 1, c - w + 1, c + w - 1, c + w + 1]) if (wet[n]) { out[c] = wet[n]!; break; } } return out;
}
