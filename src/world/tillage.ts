import { clamp, smooth } from '../core/math.ts';
import { JobId } from '../game/data/jobs.ts';
import { noise } from './paving.ts';
import type { DungeonData } from './types.ts';

/**
 * What the ground of the Long Field is like, eight times to the metre, out of its plan and past its hedges: how high it lies, what stands on it, where wheels and
 * hooves have made mud of it, and how thick the straw lies. engine/fieldfloor.ts draws it. For the eye only: the floor of the rules is flat, and nothing here is
 * higher than what effects paint on it.
 */
export interface Tillage { x: number; z: number; w: number; h: number; /** four bytes a texel: height (`LIE`), what grows, mud (under WOOD) or boards (over it), straw */ data: Uint8Array }
export const PER = 8, MARGIN = 26;
/** Over this share of the third byte there are boards; mud goes up to MUD. */
export const WOOD = 0.7, MUD = 0.45;
/** A byte of height in metres. */
export const LIE = { low: -0.135, span: 0.150 } as const;
/** The highest it may lie. */
const TOP = -0.004;
/** Half of what lies between the two wheels of a cart, and how wide a rut is, metres. */
const GAUGE = 0.74;

/** Out of doors on a night of its own, and on the jobs that are done in a field. */
export const isTilled = (d: DungeonData, area: number) => area === 2 && (!!d.corn || !!d.job) && !d.notice && d.seed !== 0;

/** Blurs a sheet of w by h in place, twice along each side with a box of 2r+1: close to a bell. */
function soften(a: Float32Array, w: number, h: number, r: number) {
  const line = new Float32Array(Math.max(w, h));
  for (let turn = 0; turn < 2; turn++) for (const [n, m, one, next] of [[h, w, 1, w], [w, h, w, 1]] as const) for (let j = 0; j < n; j++) {
    let sum = 0; const at = j * next; for (let i = -r; i <= r; i++) sum += a[at + clamp(i, 0, m - 1) * one]!;
    for (let i = 0; i < m; i++) { line[i] = sum / (2 * r + 1); sum += a[at + Math.min(m - 1, i + r + 1) * one]! - a[at + Math.max(0, i - r) * one]!; }
    for (let i = 0; i < m; i++) a[at + i * one] = line[i]!;
  }
}

/** `soil`: trodden, green, pale for every metre of the plan (engine/ground.ts). */
export function till(d: DungeonData, soil: Uint8Array): Tillage {
  const { w: W, h: H, pieces: P, pieceNames } = d, w = (W + MARGIN * 2) * PER, h = (H + MARGIN * 2) * PER, data = new Uint8Array(w * h * 4), seed = (d.seed % 977) * 1.37;
  const cell = (x: number, z: number) => clamp(z, 0, H - 1) * W + clamp(x, 0, W - 1);
  // Boards, by the metre, and the Late House, which is no part of this.
  const boards = new Uint8Array(W * H), yard = new Uint8Array(W * H), home = d.home ? d.home.room + 1 : -1;
  const lawn = d.job?.id === JobId.Orchard; // the plan has boards there for the steps to sound on, and nobody ever saw them
  for (let i = 0; i < P.count; i++) if ((lawn ? /^track/ : /^(thresh|track)/).test(pieceNames[P.piece[i]!]!)) for (let b = -1; b < 1; b++) for (let a = -1; a < 1; a++) (pieceNames[P.piece[i]!]!.startsWith('track') ? yard : boards)[cell(Math.round(P.x[i]!) + a, Math.round(P.z[i]!) + b)] = 1;
  // The middle of every way, laid down as a line: each step of it as much as it is long.
  const way = new Float32Array(w * h), on = (x: number, z: number) => x >= 0 && z >= 0 && x < W && z < H && soil[(z * W + x) * 3]! >= 254;
  const drop = (x: number, z: number, k: number) => { const X = Math.round((x + MARGIN) * PER), Z = Math.round((z + MARGIN) * PER), o = Z * w + X; if (o >= 0 && o < way.length) way[o] = Math.max(way[o]!, k); };
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (on(x, z)) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]] as const) {
    if (!on(x + a, z + b) || (a && b && (on(x + a, z) || on(x, z + b)))) continue;
    const n = PER * (a && b ? 1.414 : 1), wob = (t: number) => (noise((x + t) * 0.21 + seed, z * 0.21 + b * t * 0.21) - 0.5) * 1.1;
    for (let k = 0; k < n; k++) { const t = k / n; drop(x + 0.5 + a * t + wob(a * t), z + 0.5 + b * t - wob(a * t), 1); }
  }
  soften(way, w, h, 5); // about 0.62 m
  let peak = 0; { const all: number[] = []; for (let i = 0; i < way.length; i += 97) if (way[i]! > 1e-4) all.push(way[i]!); all.sort((a, b) => a - b); peak = all[Math.floor(all.length * 0.88)] ?? 1; }
  const wide = 0.62, side = Math.exp(-((GAUGE / wide) ** 2) / 2), slope = side * GAUGE / (wide * wide) * 0.13; // how much is left of it where a wheel goes, and how fast it changes there
  for (let tz = 0; tz < h; tz++) for (let tx = 0; tx < w; tx++) {
    const x = (tx + 0.5) / PER - MARGIN, z = (tz + 0.5) / PER - MARGIN, o = (tz * w + tx) * 4;
    // The metres round it, blended.
    const gx = clamp(x - 0.5, 0, W - 1.001), gz = clamp(z - 0.5, 0, H - 1.001), X = gx | 0, Z = gz | 0, a = gx - X, b = gz - Z, i = Z * W + X, q0 = (1 - a) * (1 - b), q1 = a * (1 - b), q2 = (1 - a) * b, q3 = a * b;
    const trod = (soil[i * 3]! * q0 + soil[i * 3 + 3]! * q1 + soil[(i + W) * 3]! * q2 + soil[(i + W) * 3 + 3]! * q3) / 255, green = (soil[i * 3 + 1]! * q0 + soil[i * 3 + 4]! * q1 + soil[(i + W) * 3 + 1]! * q2 + soil[(i + W) * 3 + 4]! * q3) / 255;
    const inside = x >= 0 && z >= 0 && x < W && z < H, wood = inside ? boards[i]! * q0 + boards[Math.min(i + 1, W * H - 1)]! * q1 + boards[Math.min(i + W, W * H - 1)]! * q2 + boards[Math.min(i + W + 1, W * H - 1)]! * q3 : 0;
    if (inside && d.roomOf[Math.floor(z) * W + Math.floor(x)] === home) { data[o] = 0; continue; }
    const n1 = noise(x * 0.33 + seed, z * 0.33) - 0.5, n2 = noise(x * 1.15 + 9, z * 1.15 + seed) - 0.5, n3 = noise(x * 3.1 + seed, z * 3.1 + 5) - 0.5, n4 = noise(x * 5.3, z * 5.3 + seed) - 0.5;
    const line = way[tz * w + tx]! / peak, stretch = smooth(0.30, 0.52, noise(x * 0.16 + 31 + seed, z * 0.16 + 7)), rut = Math.exp(-(((line - side) / slope) ** 2)) * stretch * (1 - wood) * (line > side ? 0.85 : 1), lip = Math.exp(-(((line - side * 0.40) / (slope * 0.75)) ** 2)) * stretch * (1 - wood);
    const rough = 1 - trod * 0.72;
    let y = -0.034 + n1 * 0.050 + (n2 * 0.040 + n3 * 0.034 + n4 * 0.018) * rough + green * 0.020 - trod * 0.016 - rut * 0.066 + lip * 0.024;
    // Against the ceiling it goes soft and not flat.
    y = y > -0.020 ? TOP - 0.016 * Math.exp(-(y + 0.020) / 0.016) : y;
    if (wood > 0.001) {
      y = lerpTo(y, TOP, smooth(0.2, 0.6, wood));
    }
    const mud = clamp(Math.max(rut * (d.job ? 0.38 + (d.road ? 0.40 : 0.72) * smooth(0.44, 0.62, noise(x * 0.55 + seed, z * 0.55 + 77)) : 1.05), // a job's roads are short: water stands here and there in their ruts
      smooth(0.62, 0.95, line) * smooth(0.46, 0.66, noise(x * 0.5 + 3, z * 0.5 + seed)) * 0.9, smooth(0.63, 0.76, noise(x * 0.22 + 13 + seed, z * 0.22 + 41)) * (0.35 + 0.5 * trod)), 0, 1);
    // Straw lies in long heaps the way the rows go, where the mower dropped it, and is kicked aside where people walk.
    const row = noise(x * 0.10 + seed, z * 0.62 + 3), heap = smooth(0.42, 0.74, row + n2 * 0.30 + n3 * 0.16), straw = clamp((0.20 + heap * 0.85) * (1 - trod * 0.80) * (1 - green * 0.85) * (1 - rut * 0.9) * (1 - wood) + wood * (0.16 + heap * 0.55 + (1 - smooth(0.62, 0.97, wood + n2 * 0.5 + n3 * 0.35)) * 0.9), 0, 1), farm = inside ? yard[i]! * q0 + yard[Math.min(i + 1, W * H - 1)]! * q1 + yard[Math.min(i + W, W * H - 1)]! * q2 + yard[Math.min(i + W + 1, W * H - 1)]! * q3 : 0;
    data[o] = clamp((y - LIE.low) / LIE.span, 0, 1) * 255; data[o + 1] = clamp((1 - wood * 4) * (1 - rut) * (1 - smooth(0.55, 0.95, trod) * 0.93) * (1 - farm * (1 - green) * 0.86), 0, 1) * 255; data[o + 2] = Math.max(mud * MUD * (1 - wood), wood) * 255; data[o + 3] = straw * 255;
  }
  return { x: -MARGIN, z: -MARGIN, w: W + MARGIN * 2, h: H + MARGIN * 2, data };
}
const lerpTo = (a: number, b: number, k: number) => a + (b - a) * k;
