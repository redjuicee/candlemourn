/**
 * The smithy. Paints iron, brass, wax and slate from shapes: every picture is a height field, lit by a
 * cold window above and a candle below. Nothing here runs while the game is being played.
 *
 *   await forgeLook();      // once, behind the loading bar: fills the CSS variables that frame.css uses
 *   relief(w, h, k, shape)  // a picture of your own; w and h in design pixels, k device pixels for each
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

// ------------------------------------------------------------------ light
const BASE = [[0.155, 0.15, 0.15], [0.42, 0.315, 0.155], [0.56, 0.485, 0.35], [0.105, 0.12, 0.14]] as const;
const GLOSS = [0.62, 0.95, 0.35, 0.1], SHARP = [18, 26, 10, 6];
export interface Light { /** 0 to 1: how much candle comes from below. */ warm?: number; /** Beaten marks in the iron, in design pixels. */ beaten?: number; seed?: number }

export function relief(w: number, h: number, k: number, shape: Shape, light: Light = {}): HTMLCanvasElement {
  if (k >= 1.7) return hammer(w, h, k, shape, light);
  // Struck larger and drawn down, so that edges come out clean on an ordinary screen.
  const big = hammer(w, h, k * 1.6, shape, light), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, c.width, c.height); return c;
}
function hammer(w: number, h: number, k: number, shape: Shape, { warm = 0.5, beaten = 0.55, seed = 0 }: Light): HTMLCanvasElement {
  const c = document.createElement('canvas'), W = (c.width = Math.max(1, Math.round(w * k))), H = (c.height = Math.max(1, Math.round(h * k)));
  const g = c.getContext('2d')!, img = g.createImageData(W, H), d = img.data, n = W * H;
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
const url = (c: HTMLCanvasElement) => new Promise<string>((ok) => c.toBlob((b) => ok(b ? `url("${URL.createObjectURL(b)}")` : 'none'), 'image/png'));
/** Puts a painted picture into a CSS variable. */
export async function setPicture(name: string, c: HTMLCanvasElement) { document.documentElement.style.setProperty(name, await url(c)); }

// ------------------------------------------------------------------ the shared pieces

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

/** Iron round a page: a heavy outer bar, a thin inner one, straps at the corners held by rivets. 160 square, cut at 48. */
const pageFrame: Shape = (x, y, o) => {
  const cx = x - 80, cy = y - 80, d = cutBox(cx, cy, 79, 79, 9), ax = 80 - Math.abs(cx), ay = 80 - Math.abs(cy);
  if (d < -0.5) return;
  const corner = Math.max(ax, ay) < 40 ? 1 : 0;
  let t = Math.max(bar(d, 6, 5.6, 4.4), bar(d, 15, 1.7, 1.5));
  // Corners: a forged leaf folded round the bar, held by one big nail.
  if (corner) {
    const far = Math.max(ax, ay), near = Math.min(ax, ay), leaf = 13 * Math.pow(Math.max(0, 1 - far / 40), 0.62) + 3; 
    if (near < leaf && far < 39) t = Math.max(t, 3.6 + Math.min(1.4, (leaf - near) * 0.7) + bar(near, leaf * 0.5, 1.6, 0.9));
    t = Math.max(t, 5 + blob(ax - 11.5, ay - 11.5, 5.4, 4) - (Math.hypot(ax - 11.5, ay - 11.5) < 5.4 ? 0 : 9));
  }
  o[0] = t; o[1] = Metal.Iron; o[2] = d < 0 ? 0 : t > 0.05 || d < 12 ? Math.min(1, d + 0.5) : 0;
};
/** One square for one thing, 80 square, cut at 20. kind: 0 plain iron, 1 kept: brass with a stud on each side, 2 cherished: brass drowned in wax. */
const cell = (kind: number): Shape => (x, y, o) => {
  const cx = x - 40, cy = y - 40, d = cutBox(cx, cy, 39.5, 39.5, kind ? 10 : 5); if (d < -0.5) return;
  const edge = kind ? 6.2 : 5; let t = bar(d, edge / 2, edge / 2, kind ? 3 : 2.4), m: number = kind ? Metal.Brass : Metal.Iron;
  if (kind) { const s = Math.min(Math.hypot(Math.abs(cx) - 36, cy), Math.hypot(cx, Math.abs(cy) - 36)); if (s < 5) t = Math.max(t, Math.sqrt(1 - (s / 5) ** 2) * 4.6); const q = Math.hypot(Math.abs(cx) - 31, Math.abs(cy) - 31); if (q < 5.4) t = Math.max(t, Math.sqrt(1 - (q / 5.4) ** 2) * 4.2); }
  if (kind === 2) { const run = drips(x, y - 1, 80, 26, 7); if (run > 0) { t = run + 2.6; m = Metal.Wax; } }
  o[0] = t; o[1] = m; o[2] = t > 0.05 ? Math.min(1, d + 0.5) : 0;
};
/** A button, 120 by 48, cut at 18. wax: a poured tablet; otherwise an iron plate. */
const plate = (wax: boolean): Shape => (x, y, o) => {
  const cx = x - 60, cy = y - 24, d = wax ? box(cx, cy, 59, 23, 9) + 0.9 * noise(x * 0.13, y * 0.13) : cutBox(cx, cy, 59, 23, 8); if (d < -0.5) return;
  const t = wax ? 4.2 * smooth(0, 8, d) - 1.1 * smooth(6, 10, d) : Math.max(bar(d, 3, 3, 2.8), 0.7 * smooth(6, 8, d));
  o[0] = t; o[1] = wax ? Metal.Wax : Metal.Iron; o[2] = Math.min(1, d + 0.5);
};
const keycap: Shape = (x, y, o) => { const d = box(x - 24, y - 24, 23, 23, 7); if (d < -0.5) return; o[0] = 4 * smooth(0, 7, d) - 0.8 * smooth(9, 16, d); o[1] = Metal.Iron; o[2] = Math.min(1, d + 0.5); };
/** A wax seal with a sunk middle, 64 square. */
const seal: Shape = (x, y, o) => { const dx = x - 32, dy = y - 32, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy) - 2.2 * noise(a * 1.6, 4) - 1.4 * Math.sin(a * 3 + 1), d = 28 - r; if (d < -0.5) return; o[0] = 4 + 3.4 * smooth(0, 5, d) - 3 * smooth(6.5, 9, d) + bar(d, 11.5, 1, 0.8); o[1] = Metal.Wax; o[2] = Math.min(1, d + 0.5); };
/** Pennies, as they were left: a heap seen from above. 84 by 60. */
const HEAP = [[24, 44, 13], [58, 45, 13], [41, 46, 14], [31, 34, 13], [53, 33, 13], [42, 23, 13.5]] as const;
const heap: Shape = (x, y, o) => { for (let i = 0; i < HEAP.length; i++) { const [cx, cy, r] = HEAP[i]!, dx = x - cx, dy = (y - cy) * 1.45, q = r - Math.hypot(dx, dy), side = r - Math.hypot(dx, (y - cy - 4) * 1.45); if (q > 0) { o[0] = 4 + i * 1.2 + bar(q, 1.8, 1.8, 2) - 1.2 * smooth(2.5, 4, q) + 1.6 * smooth(5.4, 7, q); o[1] = Metal.Brass; o[2] = 1; } else if (side > 0) { o[0] = 2 + side * 0.4; o[1] = Metal.Brass; o[2] = 1; } } };
/** Dark blue-grey stone, 256 square, repeats. */
function slab() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d')!, img = g.createImageData(n, n), d = img.data;
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
    const s = noise(x / 32, y / 32, 8) * 0.34 + noise(x / 8, y / 16, 32) * 0.16 + noise(x / 2, y / 2, 128) * 0.16;
    const l = 0.082 + s * 0.03; d[i] = l * 235; d[i + 1] = l * 246; d[i + 2] = l * 272; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0); return c;
}

let done: Promise<void> | null = null;
/** Paints everything frame.css needs. About a tenth of a second, in small pieces. Never rejects. */
export function forgeLook(): Promise<void> {
  return (done ??= (async () => {
    const k = Math.min(2, Math.max(1, devicePixelRatio || 1)), rest = () => new Promise<void>((r) => setTimeout(r));
    try {
      const jobs: [string, () => HTMLCanvasElement][] = [
        ['--lk-page', () => relief(160, 160, k, pageFrame)], ['--lk-slab', slab],
        ['--lk-cell0', () => relief(80, 80, k * 1.2, cell(0), { warm: 0.3 })], ['--lk-cell1', () => relief(80, 80, k * 1.2, cell(1), { beaten: 0.2 })], ['--lk-cell2', () => relief(80, 80, k * 1.2, cell(2), { warm: 0.9, beaten: 0.2 })],
        ['--lk-plate', () => relief(120, 48, k, plate(false))], ['--lk-tablet', () => relief(120, 48, k, plate(true), { warm: 0.7 })], ['--hud-seal', () => relief(64, 64, k * 1.2, seal, { warm: 0.6 })], ['--hud-heap', () => relief(84, 60, k * 1.2, heap, { warm: 0.5, beaten: 0.15 })], ['--lk-key', () => relief(48, 48, k, keycap)],
        ['--lk-drips', () => relief(910, 56, Math.min(k, 1.5), (x, y, o) => { const t = drips(x, y, 910, 46, 1); o[0] = t; o[1] = Metal.Wax; o[2] = Math.min(1, t * 1.6); }, { warm: 0.45 })],
      ];
      for (const [name, paint] of jobs) { await setPicture(name, paint()); await rest(); }
    } catch (e) { console.warn('The frames could not be painted', e); }
  })());
}
