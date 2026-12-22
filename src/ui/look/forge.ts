/**
 * The smithy. Paints iron, brass, wax and slate from shapes: every picture is a height field, lit by a
 * cold window above and a candle below. The pieces themselves are in pieces.ts, and smithy.ts has them
 * painted by a worker, so that neither loading nor a new window size waits for them.
 *
 *   relief(w, h, k, shape)  // w and h in design pixels, k device pixels for each. No DOM is needed.
 */
import { clamp, saturate, smooth } from '../../core/math.ts';

export const Metal = { Iron: 0, Brass: 1, Wax: 2, Slate: 3 } as const;
/** out: [height in design pixels, Metal, cover 0..1]. Called once a pixel, so it must not allocate. */
export type Shape = (x: number, y: number, out: Float32Array) => void;

// ------------------------------------------------------------------ noise and distances (inside is positive)
const hash = (x: number, y: number) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** Smooth noise, -1 to 1. With `wrap` it repeats after that many cells. */
export function noise(x: number, y: number, wrap = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  let a = ix, b = ix + 1, c = iy, d = iy + 1;
  if (wrap) { a = ((a % wrap) + wrap) % wrap; b = ((b % wrap) + wrap) % wrap; c = ((c % wrap) + wrap) % wrap; d = ((d % wrap) + wrap) % wrap; }
  return ((hash(a, c) * (1 - u) + hash(b, c) * u) * (1 - v) + (hash(a, d) * (1 - u) + hash(b, d) * u) * v) * 2 - 1;
}
export const box = (x: number, y: number, hw: number, hh: number, r = 0) => {
  const qx = Math.abs(x) - hw + r, qy = Math.abs(y) - hh + r;
  return r - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
};
/** A box with its corners cut off at 45 degrees. */
export const cutBox = (x: number, y: number, hw: number, hh: number, cut: number) => Math.min(hw - Math.abs(x), hh - Math.abs(y), (hw + hh - cut - Math.abs(x) - Math.abs(y)) * Math.SQRT1_2);
export const disc = (x: number, y: number, r: number) => r - Math.hypot(x, y);
/** A church window: straight sides, pointed head. Foot at y = h, point at y = 0. */
export function lancet(x: number, y: number, hw: number, h: number, spring: number) {
  // Both sides of the head are arcs whose middle lies on the springing line, on the far side.
  const r = (hw * hw + spring * spring) / (2 * hw), side = hw - Math.abs(x), head = r - Math.hypot(Math.abs(x) + (r - hw), y - spring);
  return Math.min(y < spring ? head : side, h - y);
}
/** Half round bar running along distance `c` with half width `hw`. */
export const bar = (d: number, c: number, hw: number, tall = hw) => { const t = (d - c) / hw; return Math.abs(t) >= 1 ? 0 : Math.sqrt(1 - t * t) * tall; };
export const blob = (x: number, y: number, r: number, tall = r) => { const t = (x * x + y * y) / (r * r); return t >= 1 ? 0 : Math.sqrt(1 - t) * tall; };

/** A canvas on this thread or on a worker's. */
export type Sheet = HTMLCanvasElement | OffscreenCanvas;
export function sheet(w: number, h: number): Sheet {
  const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(W, H);
  const c = document.createElement('canvas'); c.width = W; c.height = H; return c;
}
export const pen = (c: Sheet) => c.getContext('2d') as CanvasRenderingContext2D;

// ------------------------------------------------------------------ light
const BASE = [[0.155, 0.15, 0.15], [0.42, 0.315, 0.155], [0.56, 0.485, 0.35], [0.105, 0.12, 0.14]] as const;
const GLOSS = [0.62, 0.95, 0.35, 0.1], SHARP = [18, 26, 10, 6];
export interface Light { /** 0 to 1: how much candle comes from below. */ warm?: number; /** Beaten marks in the iron, in design pixels. */ beaten?: number; seed?: number }

export function relief(w: number, h: number, k: number, shape: Shape, light: Light = {}): Sheet {
  if (k >= 1.7) return hammer(w, h, k, shape, light);
  // Struck larger and drawn down, so that edges come out clean on an ordinary screen.
  const big = hammer(w, h, k * 1.6, shape, light), c = sheet(w * k, h * k), g = pen(c); g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, c.width, c.height); return c;
}
function hammer(w: number, h: number, k: number, shape: Shape, { warm = 0.5, beaten = 0.55, seed = 0 }: Light): Sheet {
  const c = sheet(w * k, h * k), W = c.width, H = c.height, g = pen(c), img = g.createImageData(W, H), d = img.data, n = W * H;
  const tall = new Float32Array(n), mat = new Uint8Array(n), cover = new Float32Array(n), o = new Float32Array(3);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const X = (x + 0.5) / k, Y = (y + 0.5) / k;
    o[0] = o[1] = o[2] = 0; shape(X, Y, o);
    const m = (mat[i] = o[1]!); cover[i] = saturate(o[2]!);
    if (cover[i] === 0) continue;
    const rough = m === Metal.Wax ? 0.12 * noise(X * 0.12 + seed, Y * 0.06) : m === Metal.Slate ? 0.5 * noise(X * 0.05 + seed, Y * 0.16) + 0.25 * noise(X * 0.4, Y * 0.7 + seed)
      : beaten * (noise(X * 0.15 + seed, Y * 0.15) * 1.1 + noise(X * 0.4, Y * 0.4 + seed) * 0.35) + 0.07 * noise(X * 1.7, Y * 1.7);
    tall[i] = o[0]! + rough;
  }
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const a = cover[i]!; if (a === 0) continue;
    const l = tall[x > 0 ? i - 1 : i]!, r = tall[x < W - 1 ? i + 1 : i]!, u = tall[y > 0 ? i - W : i]!, b = tall[y < H - 1 ? i + W : i]!, m = mat[i]!;
    const gx = clamp((r - l) * 0.5 * k, -3, 3), gy = clamp((b - u) * 0.5 * k, -3, 3), inv = 1 / Math.sqrt(gx * gx + gy * gy + 1), nx = -gx * inv, ny = -gy * inv, nz = inv;
    // How proud of its surroundings this spot is: worn bright on ridges, black in the hollows.
    const s = Math.max(1, Math.round(2.4 * k)), far = (tall[Math.max(0, i - s)]! + tall[Math.min(n - 1, i + s)]! + tall[Math.max(0, i - s * W)]! + tall[Math.min(n - 1, i + s * W)]!) / 4;
    const proud = clamp((tall[i]! - far) * 0.5, -1, 1), hollow = 1 + Math.min(0, proud) * 0.75;
    const cold = Math.max(0, nx * -0.42 + ny * -0.72 + nz * 0.55), fire = Math.max(0, nx * 0.12 + ny * 0.8 + nz * 0.42) * warm;
    const hx = -0.24, hy = -0.41, hz = 0.88, sh = Math.pow(Math.max(0, nx * hx + ny * hy + nz * hz), SHARP[m]!) * GLOSS[m]!, fh = Math.pow(Math.max(0, nx * 0.07 + ny * 0.47 + nz * 0.88), SHARP[m]!) * GLOSS[m]! * warm;
    const base = BASE[m]!, wear = Math.max(0, proud) * (m === Metal.Iron ? 0.24 : 0.12), amb = m === Metal.Wax ? 0.38 : 0.3, grain = 0.95 + 0.1 * hash(x, y);
    for (let j = 0; j < 3; j++) {
      const lc = j === 0 ? 0.8 : j === 1 ? 0.93 : 1.12, lf = j === 0 ? 1.12 : j === 1 ? 0.7 : 0.36, alb = base[j]! + wear * (j === 2 ? 0.85 : 1);
      const spec = m === Metal.Brass ? base[j]! * 1.7 : 0.62;
      const v = alb * hollow * grain * (amb + cold * 1.15 * lc + fire * 1.5 * lf) + (sh * lc * 0.42 + fh * lf * 0.4) * spec * hollow;
      d[i * 4 + j] = saturate(v) * 255;
    }
    d[i * 4 + 3] = a * 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
/** Wax that ran over an edge: thick where it pooled, bare iron between, drips of every length. x in design pixels; answers height, 0 for none. Repeats after `period`. */
export function drips(x: number, y: number, period: number, long: number, seed = 0) {
  if (y < 0 || y > long + 22) return 0;
  const pools = Math.max(2, Math.round(period / 70)), pool = (X: number) => smooth(-0.35, 0.35, noise(X / period * pools + seed * 1.7, 5.5 + seed, pools));
  const cells = Math.round(period / 15), size = period / cells, at = Math.floor(x / size), here = pool(x); let top = 0;
  const lip = here * (8 + 2.6 * noise(x / size * 0.7 + seed, 3 + seed, 0));
  if (lip > 1 && y < lip) top = Math.sqrt(Math.max(0, 1 - ((y - lip * 0.3) / (lip * 0.7)) ** 2)) * Math.min(3.4, lip * 0.6);
  for (let j = at - 2; j <= at + 2; j++) {
    const c = ((j % cells) + cells) % cells, a = hash(c, 11 + seed); if (a < 0.3) continue; const b = hash(c, 29 + seed), cx = (j + 0.2 + 0.6 * b) * size, dx = x - cx; if (dx > 13 || dx < -13) continue; const p = pool(cx); if (p < 0.3) continue;
    const len = (7 + long * a ** 4) * p, wide = (3 + 3.2 * b) * (0.55 + 0.45 * p), dy = y - len;
    const slim = wide * (0.6 + 0.5 * smooth(len * 0.6, len, y) + 0.9 * smooth(12, 0, y));
    const t = dy > 0 ? Math.hypot(dx / slim, dy / (wide * 1.35)) : Math.abs(dx) / slim;
    if (t < 1) top = Math.max(top, Math.sqrt(1 - t * t) * wide * (0.7 + 0.4 * smooth(len * 0.6, len, y)));
  }
  return top;
}
