/**
 * Pen, ink and wash, for the pictures of the story (plates.ts). Nothing is loaded: every line is a path made here, of its own thickness,
 * and all the shade in a picture comes out of one question, how dark it is at a point, which knows where the lights stand. So paper is
 * left bare round a flame, as somebody with a brush would leave it.
 *
 * A picture is a few sheets, one behind the other, each on a canvas of its own (Sheet), so that they can be moved a little apart.
 */
export type P = readonly [x: number, y: number, corner?: number];
export interface Light { readonly x: number; readonly y: number; /** How far it carries. */ readonly r: number; readonly k?: number }
export type Dark = (x: number, y: number) => number;
/** A closed or open line, already dense, with the box round it. */
export interface Shape { readonly pts: readonly P[]; readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number; readonly path: Path2D }

export const WIDE = 1600, HIGH = 800;
export const INK = '#1a120b', PAPER = '#dccba2', FIRE = '#d9691c';
/** The wash, colder than the lines. */
const WASH = [34, 29, 27] as const;

export function dice(seed: number) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
/** Slow noise along a line, -1 to 1. */
const sway = (t: number, k: number) => Math.sin(t * 1.7 + k) * 0.5 + Math.sin(t * 3.9 + k * 2.3) * 0.3 + Math.sin(t * 8.3 + k * 5.1) * 0.2;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Points to a dense line: round through all of them, but for those marked as corners. */
export function curve(pts: readonly P[], closed = false, step = 7): P[] {
  const out: P[] = [], n = pts.length, at = (i: number): P => (closed ? pts[(i + n) % n]! : pts[clamp(i, 0, n - 1)]!);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const b = at(i), c = at(i + 1), a = b[2] ? b : at(i - 1), d = c[2] ? c : at(i + 2), many = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    if (b[2] && c[2]) { for (let j = 0; j < many; j++) out.push([b[0] + ((c[0] - b[0]) * j) / many, b[1] + ((c[1] - b[1]) * j) / many]); continue; }
    for (let j = 0; j < many; j++) { const t = j / many, q = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); out.push([q(0), q(1)]); }
  }
  if (!closed) out.push(at(n - 1));
  return out;
}
export function shape(pts: readonly P[], closed = true, step = 7): Shape {
  const c = curve(pts, closed, step), path = new Path2D(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  c.forEach(([x, y], i) => { if (i) path.lineTo(x, y); else path.moveTo(x, y); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
  if (closed) path.closePath();
  return { pts: c, x0, y0, x1, y1, path };
}
export const box = (x: number, y: number, w: number, h: number) => shape([[x, y, 1], [x + w, y, 1], [x + w, y + h, 1], [x, y + h, 1]]);
export const oval = (x: number, y: number, rx: number, ry: number, n = 14) => shape(Array.from({ length: n }, (_, i): P => [x + Math.cos((i / n) * 6.2832) * rx, y + Math.sin((i / n) * 6.2832) * ry]), true, 4);
/** Points of one thing drawn at another place and size; `flip` turns it round. */
export const put = (pts: readonly P[], x: number, y: number, k = 1, flip = false): P[] => pts.map((p) => [x + p[0] * k * (flip ? -1 : 1), y + p[1] * k, p[2]]);

type Board = OffscreenCanvas | HTMLCanvasElement;
/** There is no document in a worker, and no other canvas in an old browser. Drawn by the processor: a hundred thousand small shapes in a row are no work for a graphics card that has a game to draw. */
function board(w: number, h: number): readonly [Board, CanvasRenderingContext2D] { const c: Board = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }); return [c, c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D]; }

export class Sheet {
  readonly canvas: Board; readonly c: CanvasRenderingContext2D; readonly rnd: () => number; private n = 0;
  /** The lights that fall on this sheet, and how dark it is where none does. */
  lights: readonly Light[] = []; night = 0.8;
  /** How far apart the lines of shade are. */
  gap = 6.2;
  /** How far it moves: 0 the wall at the back, 1 what stands closest. */
  readonly depth: number;
  constructor(depth: number, scale: number, seed = 7) {
    this.depth = depth; this.rnd = dice(seed);
    [this.canvas, this.c] = board(Math.round(WIDE * scale), Math.round(HIGH * scale)); this.c.scale(scale, scale); this.c.lineJoin = this.c.lineCap = 'round';
  }
  /** How much light there is at a point. */
  lit(x: number, y: number): number { let v = 0; for (const l of this.lights) { const dx = x - l.x, dy = y - l.y, d = (dx * dx + dy * dy) / (l.r * l.r); if (d < 9) v += (l.k ?? 1) / (1 + 2.2 * d + 1.6 * d * d); } return v; }
  /** How dark it is there, 0 to 1. */
  readonly dark: Dark = (x, y) => clamp(this.night - this.lit(x, y) * 1.05);

  /** Bare paper, so that nothing behind shows through. */
  bare(s: Shape, colour = PAPER) { this.c.fillStyle = colour; this.c.fill(s.path); return this; }
  flat(s: Shape, colour: string, k = 1) { this.c.globalAlpha = k; this.c.fillStyle = colour; this.c.fill(s.path); this.c.globalAlpha = 1; return this; }
  /** Brushed on thin, darker towards its edge as it dries. */
  wash(s: Shape, d: Dark = this.dark, most = 0.9, edge = 0.16) {
    const q = 5, w = Math.max(1, Math.ceil((s.x1 - s.x0) / q) + 1), hh = Math.max(1, Math.ceil((s.y1 - s.y0) / q) + 1), [small, g] = board(w, hh), img = g.createImageData(w, hh);
    for (let y = 0, i = 0; y < hh; y++) for (let x = 0; x < w; x++, i += 4) {
      const X = s.x0 + x * q, Y = s.y0 + y * q, blot = 1 + 0.1 * Math.sin(X * 0.013 + Math.sin(Y * 0.021) * 2.1) * Math.sin(Y * 0.017 + 1.3) + 0.05 * Math.sin(X * 0.06 + Y * 0.043);
      img.data[i] = WASH[0]; img.data[i + 1] = WASH[1]; img.data[i + 2] = WASH[2]; img.data[i + 3] = 255 * clamp(d(X, Y) * blot) * most;
    }
    g.putImageData(img, 0, 0);
    const { c } = this; c.save(); c.clip(s.path); c.imageSmoothingQuality = 'high'; c.drawImage(small, s.x0 - q / 2, s.y0 - q / 2, w * q, hh * q);
    if (edge > 0) { c.globalAlpha = edge; c.strokeStyle = INK; for (const lw of [9, 4]) { c.lineWidth = lw; c.stroke(s.path); } }
    c.restore(); return this;
  }
  /** One line of the pen: thin where it begins and ends, and never the same thickness for long. */
  line(pts: readonly P[], w = 2.4, o: { closed?: boolean; colour?: string; alpha?: number; raw?: boolean; even?: boolean } = {}) {
    const l = o.raw ? pts : curve(pts, o.closed), n = l.length; if (n < 2) return this;
    const k = this.n++ * 1.37 + this.rnd() * 9, path = new Path2D(), left: P[] = [], right: P[] = [];
    let s = 0;
    for (let i = 0; i < n; i++) {
      const a = l[Math.max(0, i - 1)]!, b = l[Math.min(n - 1, i + 1)]!, [x, y] = l[i]!, dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1; s += i ? Math.hypot(x - l[i - 1]![0], y - l[i - 1]![1]) : 0;
      const end = o.closed || o.even ? 1 : Math.min(1, 0.25 + (Math.min(i, n - 1 - i) / Math.max(1, n)) * 6), t = (w / 2) * end * (0.78 + 0.34 * sway(s * 0.018, k)), off = 0.55 * sway(s * 0.03, k + 4);
      left.push([x + (-dy / q) * (t + off), y + (dx / q) * (t + off)]); right.push([x + (dy / q) * (t - off), y + (-dx / q) * (t - off)]);
    }
    left.forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])));
    if (o.closed) { path.closePath(); right.reverse().forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1]))); } else for (let i = n - 1; i >= 0; i--) path.lineTo(right[i]![0], right[i]![1]);
    path.closePath();
    this.c.globalAlpha = o.alpha ?? 1; this.c.fillStyle = o.colour ?? INK; this.c.fill(path); this.c.globalAlpha = 1; return this;
  }
  /** Scratched out of the dark with a knife. */
  nick(pts: readonly P[], w = 1.8, alpha = 0.5) { return this.line(pts, w, { colour: '#ead9ad', alpha }); }
  /** A run of light along the side of a shape that is turned to a light, scratched in. */
  rim(s: Shape, x: number, y: number, w = 3, alpha = 0.8, reach = 500) {
    const n = s.pts.length; let run: P[] = [];
    const done = () => { if (run.length > 3) this.line(run, w, { raw: true, colour: '#f3dfae', alpha }); run = []; };
    // The side the outline goes round: outwards is to the left or to the right of the way along it.
    let area = 0; for (let i = 0; i < n; i++) { const a = s.pts[i]!, b = s.pts[(i + 1) % n]!; area += a[0] * b[1] - b[0] * a[1]; }
    const turn = area > 0 ? 1 : -1;
    for (let i = 0; i <= n; i++) { const a = s.pts[(i + n - 1) % n]!, q = s.pts[i % n]!, b = s.pts[(i + 1) % n]!, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (dy / l) * turn, ny = (-dx / l) * turn, tx = x - q[0], ty = y - q[1], d = Math.hypot(tx, ty) || 1; if ((nx * tx + ny * ty) / d > 0.35 && d < reach) run.push([q[0] - nx * (w * 0.5 + 1.6), q[1] - ny * (w * 0.5 + 1.6)]); else done(); }
    done(); return this;
  }
  outline(s: Shape, w = 2.6, o: { colour?: string; alpha?: number } = {}) { return this.line(s.pts, w, { closed: true, raw: true, ...o }); }
  /** Lines of shade across a shape, as thick as it is dark. `angle` in degrees; `bend` bows them. */
  hatch(s: Shape, o: { d?: Dark; angle?: number; gap?: number; bend?: number; from?: number; most?: number; colour?: string } = {}) {
    const d = o.d ?? this.dark, gap = o.gap ?? this.gap, a = ((o.angle ?? 0) * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), mx = (s.x0 + s.x1) / 2, my = (s.y0 + s.y1) / 2, hw = (s.x1 - s.x0) / 2, hh = (s.y1 - s.y0) / 2;
    const L = Math.abs(hw * ca) + Math.abs(hh * sa) + 8, H = Math.abs(hw * sa) + Math.abs(hh * ca) + gap + Math.abs(o.bend ?? 0), from = o.from ?? 0.1, most = o.most ?? 0.8, path = new Path2D(), step = 7;
    for (let v = -H; v <= H; v += gap) {
      const k = this.rnd() * 90, v0 = v + (this.rnd() - 0.5) * gap * 0.25; let run: number[] = [];
      const close = () => { if (run.length >= 9) { for (let i = 0; i < run.length; i += 3) { const p = run[i + 2]!; if (i) path.lineTo(run[i]! + sa * p, run[i + 1]! - ca * p); else path.moveTo(run[i]! + sa * p, run[i + 1]! - ca * p); } for (let i = run.length - 3; i >= 0; i -= 3) { const p = run[i + 2]!; path.lineTo(run[i]! - sa * p, run[i + 1]! + ca * p); } path.closePath(); } run = []; };
      for (let u = -L; u <= L; u += step) {
        const b = (o.bend ?? 0) * (1 - (u / L) * (u / L)), w = v0 + b + 0.7 * sway(u * 0.012, k), x = mx + u * ca - w * sa, y = my + u * sa + w * ca, D = d(x, y);
        if (x < s.x0 - 9 || x > s.x1 + 9 || y < s.y0 - 9 || y > s.y1 + 9 || D < from) { close(); continue; }
        run.push(x, y, Math.max(0.2, ((D - from) / (1 - from)) * gap * 0.5 * most * (0.9 + 0.16 * sway(u * 0.05, k))));
      }
      close();
    }
    const { c } = this; c.save(); c.clip(s.path); c.fillStyle = o.colour ?? INK; c.fill(path); c.restore(); return this;
  }
  /** The usual way: bare paper, a wash, one or two ways of shade, and the line round it. */
  solid(s: Shape, o: { d?: Dark; angle?: number; cross?: number; w?: number; wash?: number; bend?: number; gap?: number; tint?: string; tintK?: number } = {}) {
    this.bare(s); if (o.tint) this.flat(s, o.tint, o.tintK ?? 0.3);
    const d = o.d ?? this.dark; this.wash(s, d, o.wash ?? 0.72);
    this.hatch(s, { d, angle: o.angle ?? 0, bend: o.bend ?? 0, gap: o.gap ?? this.gap });
    if (o.cross !== undefined) this.hatch(s, { d: (x, y) => clamp((d(x, y) - 0.5) * 1.9), angle: o.cross, gap: o.gap ?? this.gap });
    if (o.w !== 0) this.outline(s, o.w ?? 2.6); return this;
  }
  /** What has a light to one side of it: the same darkness, and more on the side turned away. `round` 0 to 1. */
  round(s: Shape, k = 0.5, base = this.dark): Dark {
    const mx = (s.x0 + s.x1) / 2, my = (s.y0 + s.y1) / 2, w = (s.x1 - s.x0) / 2; let lx = 0, v = 0; for (const l of this.lights) { const dx = l.x - mx, dy = l.y - my, q = (l.k ?? 1) / (1 + (dx * dx + dy * dy) / (l.r * l.r)); lx += (dx / (Math.abs(dx) + 60)) * q; v += q; }
    const side = v > 0 ? clamp((lx / v) * 1.4, -1, 1) : 0;
    return (x, y) => { const u = (x - mx) / w; return clamp(base(x, y) + k * (0.5 * u * u - u * side * 0.75 - 0.08)); };
  }
  /** Specks out of the ink and the wash, where the paper is rough. Last of all. */
  grain(k = 0.09) {
    const n = 220, [t, g] = board(n, n), img = g.createImageData(n, n);
    for (let i = 0; i < img.data.length; i += 4) { const r = this.rnd(); img.data[i] = 226; img.data[i + 1] = 212; img.data[i + 2] = 176; img.data[i + 3] = r > 0.72 ? 255 * k * ((r - 0.72) / 0.28) * 2 : 0; }
    g.putImageData(img, 0, 0); const { c } = this; c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = c.createPattern(t, 'repeat')!; c.fillRect(0, 0, WIDE, HIGH); c.restore(); return this;
  }
}
