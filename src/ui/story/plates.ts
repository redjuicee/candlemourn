/** The pictures of the story, each a handful of sheets one behind the other (pen.ts), with the flames that burn in it. The words are in game/words/opening.ts and supper.ts. */
import { box, clamp, curve, FIRE, HIGH, INK, oval, put, shape, Sheet, smooth, WIDE, type Dark, type Light, type P, type Shape } from './pen.ts';

/** A flame that moves: where its wick is, how tall, on which sheet. */
export interface Flame { readonly x: number; readonly y: number; readonly s: number; readonly on: number; /** How wide it glows. */ readonly glow?: number }
export interface Plate { readonly sheets: Sheet[]; readonly flames: Flame[] }

/** Something seen from a place: metres to the right, down and away. */
const seen = (vx: number, vy: number, f: number) => (X: number, Y: number, Z: number): P => [vx + (X / Z) * f, vy + (Y / Z) * f];
const c1 = (p: P): P => [p[0], p[1], 1];
const quad = (a: P, b: P, c: P, d: P) => shape([c1(a), c1(b), c1(c), c1(d)]);
const ALL = () => box(0, 0, WIDE, HIGH);
/** The sheets of one picture, all in the same light. */
function sheets(k: number, night: number, lights: readonly Light[], ...depth: number[]) { return depth.map((d, i) => { const s = new Sheet(d, k, 3 + i * 8); s.lights = lights; s.night = night; return s; }); }
const wall = (s: Sheet, b: Shape, o: { d?: Dark; angle?: number; cross?: number; wash?: number } = {}) => { const d = o.d ?? s.dark; s.bare(b).wash(b, d, o.wash ?? 0.66, 0).hatch(b, { d, angle: o.angle ?? 0 }); if (o.cross !== undefined) s.hatch(b, { angle: o.cross, d: (x, y) => clamp((d(x, y) - 0.52) * 1.7), gap: 7 }); };

// ------------------------------------------------------------------------------------------------ small things
const FLAME: readonly P[] = [[0, -1, 1], [0.2, -0.62], [0.27, -0.28], [0.15, -0.04], [0, 0], [-0.16, -0.05], [-0.25, -0.3], [-0.14, -0.62]];
/** A light on the paper: the only colour there is. */
function warm(s: Sheet, x: number, y: number, r: number, k = 0.4) { const { c } = s, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(232,140,48,${k})`); g.addColorStop(0.35, `rgba(232,140,48,${k * 0.42})`); g.addColorStop(1, 'rgba(232,140,48,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
/** A small flame that stands still. */
function spark(s: Sheet, x: number, y: number, h: number, k = 0.42) { warm(s, x, y - h * 0.4, h * 2.4, k); s.flat(shape(put(FLAME, x, y, h), true, 3), FIRE); s.flat(shape(put(FLAME, x, y - h * 0.04, h * 0.55), true, 3), '#ffe29a'); }
/** A candle: a little crooked, with what has run down it. */
function candle(s: Sheet, x: number, y: number, w: number, h: number, o: { lit?: boolean; out?: boolean } = {}) {
  const r = s.rnd, a = w / 2, b = shape([[x - a, y, 1], [x - a * 0.96, y - h * 0.5], [x - a * 0.98, y - h + a * 0.3], [x - a * 0.4, y - h - a * 0.1], [x + a * 0.5, y - h + a * 0.12], [x + a, y - h + a * 0.4], [x + a * 0.94, y - h * 0.45], [x + a, y, 1]], true, 4);
  const dim = (q: number): Dark => (X, Y) => clamp(s.dark(X, Y) * q);
  s.bare(b, '#eadcb6').wash(b, s.round(b, 0.45, dim(0.55)), 0.7, 0.1); if (w > 7) s.hatch(b, { d: s.round(b, 0.55, dim(0.36)), angle: 0, bend: a * 0.25, gap: Math.max(3, Math.min(5.5, w / 6)), most: 0.6 }); s.outline(b, Math.min(2.6, 0.9 + w * 0.05));
  for (let i = 0, n = w > 14 ? 3 : 1; i < n; i++) { const X = x - a * 0.7 + r() * w * 0.7, l = h * (0.12 + r() * 0.35); s.line([[X, y - h + a * 0.3], [X + 1, y - h + l * 0.6], [X - 0.5, y - h + l]], w > 14 ? 1.7 : 0.9); }
  s.line([[x, y - h + a * 0.1], [x + w * 0.02, y - h - Math.max(4, w * 0.22)]], Math.max(1.2, w * 0.06), { even: true });
  if (o.lit) spark(s, x, y - h - Math.max(3, w * 0.16), Math.max(7, w * 0.9)); if (o.out) smoke(s, x, y - h - w * 0.3, h * 0.9 + 26, 0.55);
}
/** The thread that goes up from one that has just been put out. */
function smoke(s: Sheet, x: number, y: number, h: number, alpha = 0.6) { const k = s.rnd() * 6, pts = Array.from({ length: 9 }, (_, i): P => { const t = i / 8; return [x + Math.sin(t * 7 + k) * h * 0.07 * t + Math.sin(t * 2.4 + k) * h * 0.06 * t, y - t * h]; }); s.nick(pts, Math.max(1.2, h * 0.012), alpha * 0.7).nick(put(pts, h * 0.012, 0), 1, alpha * 0.5); }

// ------------------------------------------------------------------------------------------------ people
/** Somebody sitting with their hands in their lap, facing right, one high. */
const SITS: readonly P[] = [[-0.005, -1.0], [0.08, -0.975], [0.112, -0.915], [0.112, -0.888, 1], [0.14, -0.86, 1], [0.118, -0.842], [0.112, -0.8], [0.082, -0.775, 1], [0.12, -0.66], [0.17, -0.52], [0.25, -0.455], [0.33, -0.43], [0.42, -0.4], [0.455, -0.33], [0.44, -0.16], [0.47, -0.01, 1], [0.2, 0.012], [-0.16, 0, 1], [-0.17, -0.2], [-0.215, -0.42], [-0.21, -0.62], [-0.15, -0.77], [-0.112, -0.88], [-0.075, -0.965]];
function sitter(s: Sheet, x: number, y: number, h: number, light: P, flip = false) {
  const at = (p: readonly P[]) => put(p, x, y, h, flip), b = shape(at(SITS), true, 5), k = h / 360, nick = (p: readonly P[], w = 2, a = 0.5) => s.nick(at(p), w * Math.max(0.6, k), a);
  s.solid(b, { d: s.round(b, 0.75, (X, Y) => clamp(s.dark(X, Y) + 0.2)), angle: flip ? -58 : 58, cross: flip ? 24 : -24, gap: 5.4, w: 3 });
  // A face in a hood, the shawl and its fringe, and the folds of the skirt.
  const face = shape(at([[0.035, -0.955], [0.095, -0.93], [0.11, -0.888, 1], [0.136, -0.86, 1], [0.112, -0.842], [0.108, -0.803], [0.07, -0.79], [0.038, -0.85]]), true, 3); s.bare(face, '#e8d6aa').wash(face, () => 0.12, 0.7, 0.2).outline(face, 1.6 * Math.max(0.7, k)); s.line(at([[0.085, -0.888], [0.108, -0.884]]), 2 * k); s.line(at([[0.092, -0.826], [0.114, -0.828]]), 1.6 * k);
  nick([[-0.12, -0.8], [-0.02, -0.735], [0.09, -0.74]], 2.2); nick([[0.08, -0.7], [0.03, -0.56], [0.04, -0.4], [0.16, -0.345], [0.33, -0.36]], 2.6, 0.6); nick([[-0.2, -0.56], [-0.1, -0.42], [0.04, -0.33]], 2.4, 0.6); nick([[-0.17, -0.66], [-0.07, -0.55], [0.03, -0.5]], 1.6, 0.35);
  for (let i = 0; i < 10; i++) { const t = i / 9, X = -0.2 + t * 0.25, Y = -0.4 + t * 0.075; nick([[X, Y], [X + 0.004, Y + 0.045]], 1.4, 0.5); }
  for (const [a, q, e] of [[0.36, -0.36, 0.38], [0.27, -0.33, 0.25], [0.14, -0.3, 0.1], [0, -0.26, -0.05], [-0.1, -0.24, -0.12]] as const) nick([[a, q], [(a + e) / 2 + 0.02, q / 2], [e, -0.02]], 1.8, 0.4);
  s.rim(b, light[0], light[1], 4 * Math.max(0.5, k), 0.9);
  const hand = shape(at([[0.3, -0.45], [0.35, -0.462], [0.4, -0.44], [0.41, -0.418], [0.36, -0.404], [0.31, -0.405]]), true, 3); s.bare(hand, '#ecdcb2').outline(hand, 1.6); s.line(at([[0.35, -0.438], [0.4, -0.428]]), 1.1);
}
/**
 * Somebody standing, one high: from behind in a hood and a cape, or (`face`) one of those in the wax, hands on the breast. `dark` is how dark
 * they stand against what is behind them, where the lights should not decide it; `lean` to one side, `bow` lets the head down.
 */
function stander(s: Sheet, x: number, y: number, h: number, o: { lean?: number; bow?: number; wide?: number; light?: P; flip?: boolean; face?: boolean; dark?: number; more?: number; head?: 'hood' | 'bun' | 'hat' } = {}) {
  const w = o.wide ?? 1, L = o.lean ?? 0, B = o.bow ?? 0, k = h / 360, m = Math.max(0.42, k), step = Math.max(2.2, h * 0.012), gap = Math.max(3.2, Math.min(5.6, h * 0.02));
  const at = (p: readonly P[]) => put(p.map(([X, Y, c]): P => [X * w + L * -Y * 0.16 + (Y < -0.8 ? B * 0.035 : 0), Y + (Y < -0.8 ? B * 0.03 : 0), c]), x, y, h, o.flip), base: Dark = o.dark !== undefined ? () => o.dark! : (X, Y) => clamp(s.dark(X, Y) + (o.more ?? 0.16));
  const part = (p: readonly P[], angle: number, more = 0, cross = false) => { const q = shape(at(p), true, step); s.solid(q, { d: s.round(q, 0.6, (X, Y) => clamp(base(X, Y) + more)), angle, gap, w: 1 + 1.7 * m, ...(cross && h > 110 ? { cross: angle - 62 } : {}) }); if (o.light) s.rim(q, o.light[0], o.light[1], 0.8 + 2.4 * m, 0.85, 900); return q; };
  const nick = (p: readonly P[], q = 1.6, al = 0.42) => s.nick(at(p), q * m, al);
  // The gown, wider on the ground, and its folds.
  part([[-0.085, -0.8], [0.085, -0.8], [0.125, -0.6], [0.13, -0.42], [0.155, -0.2], [0.195, -0.015, 1], [0.14, 0.008], [0.09, -0.004], [0.04, 0.012], [-0.03, 0.002], [-0.08, 0.012], [-0.14, 0], [-0.19, -0.02, 1], [-0.15, -0.22], [-0.128, -0.44], [-0.125, -0.6]], 82, 0.04, true);
  if (h > 60) for (const [a, e] of [[-0.09, -0.13], [-0.045, -0.055], [0.01, 0.015], [0.055, 0.085], [0.1, 0.15]] as const) nick([[a, -0.5], [(a + e) / 2 + 0.008, -0.26], [e, -0.03]]);
  if (o.face) {
    // Arms laid across, the way it is done.
    part([[-0.075, -0.79], [0.075, -0.79], [0.138, -0.74], [0.155, -0.62], [0.148, -0.5], [0.05, -0.47], [-0.05, -0.47], [-0.148, -0.5], [-0.155, -0.62], [-0.138, -0.74]], 74, -0.05);
    if (h > 60) { nick([[-0.14, -0.51], [-0.02, -0.555], [0.06, -0.62]], 2.4, 0.7); nick([[0.14, -0.51], [0.03, -0.55], [-0.06, -0.62]], 2.4, 0.7); s.line(at([[-0.13, -0.545], [-0.03, -0.585], [0.03, -0.64]]), 1.7 * m); s.line(at([[0.13, -0.545], [0.04, -0.585]]), 1.7 * m); const q = shape(at([[0.02, -0.63], [0.06, -0.665], [0.085, -0.65], [0.06, -0.61]]), true, 2.4); s.bare(q, '#e2cf9f').outline(q, 1.2 * m); }
    const f = shape(at([[0, -0.995], [0.042, -0.975], [0.056, -0.92], [0.046, -0.865], [0.02, -0.825], [0, -0.818], [-0.02, -0.825], [-0.046, -0.865], [-0.056, -0.92], [-0.042, -0.975]]), true, 2.4); s.bare(f, '#e2cf9f').wash(f, s.round(f, 0.7, (X, Y) => clamp(base(X, Y) * 0.6)), 0.7, 0.2).hatch(f, { d: s.round(f, 0.7, (X, Y) => clamp(base(X, Y) * 0.55)), angle: 74, gap }).outline(f, 1.6 * m);
    if (h > 80) { for (const q of [-1, 1]) { s.line(at([[q * 0.036, -0.913], [q * 0.022, -0.905], [q * 0.01, -0.911]]), 2.1 * m); s.line(at([[q * 0.04, -0.932], [q * 0.014, -0.934]]), 1.3 * m); } s.line(at([[0.004, -0.925], [0.01, -0.886], [-0.004, -0.882]]), 1.4 * m); s.line(at([[-0.014, -0.857], [0, -0.86], [0.014, -0.857]]), 1.6 * m); for (const q of [-0.045, 0.03, 0.05]) nick([[q, -0.97], [q * 1.05, -0.86]], 1.5, 0.5); }
    return;
  }
  // The cape, to the elbow, and the hood over it with its point.
  part([[-0.05, -0.86], [0.05, -0.86], [0.12, -0.8], [0.165, -0.68], [0.185, -0.5, 1], [0.13, -0.475], [0.07, -0.49], [0, -0.465], [-0.07, -0.49], [-0.13, -0.475], [-0.185, -0.5, 1], [-0.165, -0.68], [-0.12, -0.8]], 70, 0.02, true);
  if (h > 60) for (const [a, e] of [[-0.07, -0.13], [-0.03, -0.05], [0.03, 0.055], [0.075, 0.135]] as const) nick([[a, -0.8], [(a + e) / 2 + 0.008, -0.66], [e, -0.5]]);
  if (o.head === 'bun' || o.head === 'hat') {
    part([[0, -0.985], [0.044, -0.965], [0.058, -0.91], [0.044, -0.855], [0.026, -0.81], [-0.026, -0.81], [-0.044, -0.855], [-0.058, -0.91], [-0.044, -0.965]], 50, 0.02);
    if (o.head === 'bun') { part([[0, -1.03], [0.034, -1.012], [0.036, -0.972], [0, -0.95], [-0.036, -0.972], [-0.034, -1.012]], 20, 0.02); nick([[-0.034, -0.86], [0, -0.9], [0.002, -0.945]], 1.4, 0.5); nick([[0.034, -0.86], [0.014, -0.9], [0.008, -0.945]], 1.4, 0.5); part([[-0.05, -0.835], [0, -0.85], [0.05, -0.835], [0.052, -0.8], [0, -0.785], [-0.052, -0.8]], 0, -0.35); }
    else { part([[-0.13, -0.945], [-0.06, -0.955], [0.06, -0.955], [0.13, -0.945], [0.08, -0.925], [0, -0.918], [-0.08, -0.925]], 0, 0.1); part([[-0.058, -0.945, 1], [-0.05, -1.03], [0, -1.045], [0.05, -1.03], [0.058, -0.945, 1]], 0, 0.1); }
    return;
  }
  part([[0.012, -1.015], [0.05, -0.975], [0.076, -0.91], [0.074, -0.85], [0.05, -0.815], [0, -0.805], [-0.05, -0.815], [-0.074, -0.85], [-0.076, -0.91], [-0.048, -0.975]], 58, 0.06); if (h > 60) { nick([[0.012, -1], [0.02, -0.93], [0.01, -0.84]], 1.6, 0.5); nick([[0.045, -0.96], [0.055, -0.89], [0.04, -0.83]], 1.2, 0.35); nick([[-0.04, -0.96], [-0.048, -0.89], [-0.035, -0.83]], 1.2, 0.35); }
}
/** An arm in a sleeve, from the shoulder to the hand that holds something up. */
function arm(s: Sheet, from: P, elbow: P, to: P, w: number, dark: number, light?: P) {
  const c = curve([from, elbow, to], false, 6), n = c.length, l: P[] = [], r: P[] = []; c.forEach((p, i) => { const a = c[Math.max(0, i - 1)]!, b = c[Math.min(n - 1, i + 1)]!, dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1, t = (w / 2) * (1 - 0.42 * (i / n)); l.push([p[0] - (dy / q) * t, p[1] + (dx / q) * t]); r.push([p[0] + (dy / q) * t, p[1] - (dx / q) * t]); });
  const b = shape([...l.filter((_, i) => i % 3 === 0), ...r.reverse().filter((_, i) => i % 3 === 0)], true, 5); s.solid(b, { d: () => dark, angle: 40, gap: 5, w: Math.max(1.4, w * 0.1) }); if (light) s.rim(b, light[0], light[1], Math.max(1.2, w * 0.13), 0.85, 900);
  const h = oval(to[0], to[1], w * 0.24, w * 0.24, 8); s.bare(h, '#ecdcb2').wash(h, () => dark * 0.45, 0.7, 0.1).outline(h, Math.max(1.1, w * 0.07));
}
/** A lantern hanging from a hand or a hook; its flame is told to the page. */
function lantern(s: Sheet, x: number, y: number, h: number, on: number, flames: Flame[] | null, glow = h * 5) {
  s.line([[x - h * 0.2, y + h * 0.3], [x, y], [x + h * 0.2, y + h * 0.3]], Math.max(1.4, h * 0.045)); const body = shape([[x - h * 0.24, y + h * 0.34, 1], [x + h * 0.24, y + h * 0.34, 1], [x + h * 0.3, y + h, 1], [x - h * 0.3, y + h, 1]]);
  s.flat(body, flames ? '#ffdf96' : '#cdbb90'); s.outline(body, Math.max(1.4, h * 0.05)); s.flat(shape([[x - h * 0.3, y + h * 0.36, 1], [x, y + h * 0.14], [x + h * 0.3, y + h * 0.36, 1]]), INK); s.flat(box(x - h * 0.34, y + h * 0.96, h * 0.68, h * 0.12), INK); s.line([[x - h * 0.1, y + h * 0.36], [x - h * 0.13, y + h * 0.97]], Math.max(1, h * 0.03), { even: true }); s.line([[x + h * 0.1, y + h * 0.36], [x + h * 0.13, y + h * 0.97]], Math.max(1, h * 0.03), { even: true });
  if (flames) flames.push({ x, y: y + h * 0.92, s: h * 0.46, on, glow });
}

// ------------------------------------------------------------------------------------------------ the country
/** The line of a hill from left to right, closed below. */
const hill = (pts: readonly P[], low = HIGH + 20) => shape([[pts[0]![0], low, 1], c1(pts[0]!), ...pts.slice(1, -1), c1(pts[pts.length - 1]!), [pts[pts.length - 1]![0], low, 1]]);
function tree(s: Sheet, x: number, y: number, h: number, seed: number, bare = true) {
  const grow = (X: number, Y: number, a: number, l: number, w: number, n: number) => { const x2 = X + Math.cos(a) * l, y2 = Y + Math.sin(a) * l, b = (s.rnd() - 0.5) * l * 0.22; s.line([[X, Y], [(X + x2) / 2 - Math.sin(a) * b, (Y + y2) / 2 + Math.cos(a) * b], [x2, y2]], w, { even: n > 1 }); if (n <= 0) return; const many = n > 3 ? 2 : 2 + Math.round(s.rnd()); for (let i = 0; i < many; i++) grow(x2, y2, a + (i - (many - 1) / 2) * (0.55 + s.rnd() * 0.35) + (s.rnd() - 0.5) * 0.3, l * (0.66 + s.rnd() * 0.18), w * 0.62, n - 1); };
  grow(x, y, -1.57 + (seed - 0.5) * 0.24, h * 0.27, h * 0.06, bare ? 6 : 4);
}
/** A window with somebody in, or nobody. */
const pane = (s: Sheet, x: number, y: number, w: number, h: number, lit = true, glow = 3) => { const b = box(x, y, w, h); if (lit) { warm(s, x + w / 2, y + h / 2, Math.max(w, h) * glow, 0.5); s.flat(b, '#f2b04e'); } else s.flat(b, INK, 0.85); s.outline(b, Math.max(1, w * 0.07)); if (w > 9) { s.line([[x + w / 2, y], [x + w / 2, y + h]], Math.max(1, w * 0.06), { even: true }); s.line([[x, y + h * 0.45], [x + w, y + h * 0.45]], Math.max(1, w * 0.06), { even: true }); } };
/** A cottage, gable to the front. */
function cottage(s: Sheet, x: number, y: number, w: number, d: number, lit: boolean, glow = 3) {
  const h = w * 0.72, r = w * 0.7, front = shape([[x, y, 1], [x, y - h, 1], [x + w / 2, y - h - r, 1], [x + w, y - h, 1], [x + w, y, 1]]), side = box(x + w, y - h, d, h), roof = shape([[x + w / 2, y - h - r, 1], [x + w / 2 + d, y - h - r, 1], [x + w + d + 3, y - h + 3, 1], [x + w + 1, y - h + 3, 1]]), q = Math.max(1.2, w * 0.045), gap = Math.max(3, w * 0.09);
  s.line([[x + w * 0.8 + d * 0.6, y - h - r * 0.7], [x + w * 0.8 + d * 0.6, y - h - r * 1.5]], w * 0.2, { even: true });
  s.solid(side, { w: q, gap, angle: 0 }).solid(front, { w: q, gap, angle: 90, d: (X, Y) => clamp(s.dark(X, Y) - 0.1) }).solid(roof, { w: q, gap, angle: 62, d: (X, Y) => clamp(s.dark(X, Y) + 0.2) });
  pane(s, x + w * 0.36, y - h * 0.72, w * 0.28, h * 0.36, lit, glow); pane(s, x + w + d * 0.3, y - h * 0.66, w * 0.24, h * 0.32, lit, glow); pane(s, x + w + d * 0.66, y - h * 0.66, w * 0.24, h * 0.32, false);
}
/** The abbey on its hill: a nave, a tower with nothing in it, buttresses. `u` is a tenth of its height. */
function abbey(s: Sheet, x: number, y: number, u: number, window: boolean) {
  const q = Math.max(1.4, u * 0.13), gap = Math.max(3.2, u * 0.32), solid = (p: readonly P[], angle: number, more = 0.1) => s.solid(shape(put(p, x, y, u)), { w: q, gap, angle, d: (X, Y) => clamp(s.dark(X, Y) + more) });
  solid([[2, 0, 1], [2, -4, 1], [9, -4, 1], [9, 0, 1]], 0); solid([[1.4, -3.8, 1], [2.8, -6.6, 1], [8.6, -6.6, 1], [9.6, -3.8, 1]], 64, 0.24); solid([[-1.6, 1, 1], [-1.6, -8, 1], [2, -8, 1], [2, 1, 1]], 90, 0.02); solid([[-1.9, -7.9, 1], [0.2, -11.6, 1], [2.3, -7.9, 1]], 68, 0.26);
  for (const X of [3.1, 4.7, 6.3, 7.9]) { const b = shape(put([[X, -0.9, 1], [X, -2.4], [X + 0.35, -3.1, 1], [X + 0.7, -2.4], [X + 0.7, -0.9, 1]], x, y, u), true, 3); s.flat(b, INK, 0.9); }
  s.flat(shape(put([[-0.5, -5.4, 1], [-0.5, -6.6], [0.2, -7.4, 1], [0.9, -6.6], [0.9, -5.4, 1]], x, y, u), true, 3), INK, 0.92); s.line(put([[0.2, -11.5], [0.2, -12.7]], x, y, u), q, { even: true }); s.line(put([[-0.25, -12.3], [0.65, -12.3]], x, y, u), q, { even: true });
  if (window) { const b = shape(put([[-0.3, -1.4, 1], [-0.3, -2.9], [0.2, -3.7, 1], [0.7, -2.9], [0.7, -1.4, 1]], x, y, u), true, 3); warm(s, x + 0.2 * u, y - 2.5 * u, u * 5, 0.55); s.flat(b, '#f2b04e'); s.outline(b, q * 0.8); }
}
const stars = (s: Sheet, n: number, y1: number) => { for (let i = 0; i < n; i++) { const x = 20 + s.rnd() * (WIDE - 40), y = 20 + s.rnd() * y1; const q = 2.4 + s.rnd() * 4.6; s.nick([[x - q, y], [x, y], [x + q, y]], 2.6, 0.95).nick([[x, y - q], [x, y], [x, y + q]], 2.6, 0.95); } };

// ------------------------------------------------------------------------------------------------ 1: the custom
function hall(k: number, night: number, lights: readonly Light[], far: number, close: (n: number) => boolean) {
  const v = seen(930, 420, 520), [back, mid, near, frame] = sheets(k, night, lights, 0, 0.35, 0.75, 1) as [Sheet, Sheet, Sheet, Sheet];
  const arch = (Z: number, w = 4, top = -7.2, spring = -3.2): P[] => [c1(v(-w, 1.6, Z)), v(-w, spring, Z), v(-w * 0.93, spring + (top - spring) * 0.33, Z), v(-w * 0.72, spring + (top - spring) * 0.62, Z), v(-w * 0.4, spring + (top - spring) * 0.85, Z), c1(v(0, top, Z)), v(w * 0.4, spring + (top - spring) * 0.85, Z), v(w * 0.72, spring + (top - spring) * 0.62, Z), v(w * 0.93, spring + (top - spring) * 0.33, Z), v(w, spring, Z), c1(v(w, 1.6, Z))];
  wall(back, ALL(), { cross: 62 });
  // The far end: a door, shut.
  const end = shape([c1(v(-1.1, 1.6, 21)), v(-1.1, -1, 21), c1(v(0, -2.6, 21)), v(1.1, -1, 21), c1(v(1.1, 1.6, 21))], true, 3); back.flat(end, INK, 0.75).outline(end, 2);
  for (const Z of [19, 14, 10.4, 7.6, 5.4, 3.8]) { back.line(arch(Z), 5 - Z * 0.16); back.line(put(arch(Z, 3.72, -6.8), 0, 0), 2.6 - Z * 0.08, { alpha: 0.8 }); back.nick(put(arch(Z, 3.88, -7.02), 0, 0), 2.4 - Z * 0.06, 0.42); }
  for (const X of [-4, 4]) back.line([v(X, 1.6, 3), v(X, 1.6, 22)], 2.4, { alpha: 0.8 });
  for (const X of [-3, -2, -1, 0, 1, 2, 3]) back.nick([v(X, 1.6, 3.4), v(X, 1.6, 21)], 1.3, 0.24); for (const Z of [4, 4.8, 5.8, 7, 8.6, 11, 14, 19]) back.nick([v(-4, 1.6, Z), v(4, 1.6, Z)], 1.3, 0.24);
  let n = 0;
  const shelves = (s: Sheet, side: number, from: number, to: number, every: number) => {
    for (const Y of [0.9, -0.25, -1.4, -2.55]) {
      s.line([v(side * 3.9, Y, to), v(side * 3.9, Y, from)], 3.6, { even: true }); s.line([v(side * 3.9, Y + 0.1, to), v(side * 3.9, Y + 0.1, from)], 1.6); s.nick([v(side * 3.86, Y + 0.05, to), v(side * 3.86, Y + 0.05, from)], 1.5, 0.5);
      for (let Z = to; Z > from; Z -= every) { const z = Z + (s.rnd() - 0.5) * every * 0.4, [x, y] = v(side * 3.62, Y - 0.02, z), q = 520 / z, h = q * (0.2 + s.rnd() * 0.5), lit = close(n++); if (lit || s.rnd() < far) candle(s, x, y, Math.max(3, q * 0.15), lit ? h : h * 0.5, { lit, out: !lit && z < 6 && s.rnd() < 0.4 }); }
    }
  };
  shelves(back, -1, 5.4, 18, 0.95); shelves(back, 1, 5.4, 18, 0.95); shelves(mid, 1, 3.1, 5.3, 0.36); shelves(mid, -1, 3.3, 5.3, 0.36);
  return { v, back, mid, near, frame };
}
/** The door one looks in by: what is outside it is nearly black. */
function doorway(s: Sheet, pts: readonly P[]) { const b = shape([[-10, -10, 1], [WIDE + 10, -10, 1], [WIDE + 10, 820, 1], ...pts, [-10, 820, 1]]); s.night = 1; s.bare(b).wash(b, () => 0.95, 0.95, 0).hatch(b, { d: () => 0.62, angle: 78, gap: 7 }); const e = shape([...pts], false); s.line(e.pts, 7, { raw: true, even: true }); s.nick(put(e.pts, 0, 0), 2.6, 0.4); }
export function custom(k: number): Plate {
  const lights: Light[] = [{ x: 640, y: 330, r: 230, k: 1.3 }, { x: 330, y: 330, r: 230, k: 0.3 }, { x: 1400, y: 330, r: 270, k: 0.5 }, { x: 1080, y: 390, r: 150, k: 0.4 }, { x: 800, y: 390, r: 150, k: 0.35 }];
  const { back, mid, near, frame } = hall(k, 0.8, lights, 1, () => true), flames: Flame[] = [];
  const floor = shape([[-20, 742, 1], [300, 726], [700, 722], [1200, 734], [1620, 752, 1], [1620, 820, 1], [-20, 820, 1]]); near.solid(floor, { angle: 0, cross: 20, w: 2.4, d: (x, y) => clamp(near.dark(x, y - 130)) });
  near.line([[640, 742], [640, 474]], 10, { even: true }); near.nick([[643, 736], [643, 480]], 2, 0.6); near.line([[590, 748], [624, 728], [640, 700], [656, 728], [692, 748]], 7); near.solid(oval(640, 472, 48, 9), { w: 2.6 });
  candle(near, 640, 472, 42, 78); flames.push({ x: 640, y: 386, s: 62, on: 2, glow: 330 });
  near.line([[318, 746], [326, 610]], 9, { even: true }); near.line([[424, 746], [416, 612]], 9, { even: true }); near.line([[296, 616], [430, 610]], 10, { even: true });
  sitter(near, 366, 746, 384, [640, 340]);
  near.line([[438, 612], [570, 450]], 6, { even: true }); near.nick([[444, 602], [566, 452]], 1.6, 0.6); near.solid(shape([[566, 446, 1], [574, 446, 1], [594, 492, 1], [570, 498], [546, 492, 1]], true, 4), { w: 2.6, angle: 80, gap: 4.6 });
  doorway(frame, [[1540, 820, 1], [1532, 470], [1494, 250], [1364, 96], [1170, 26], [930, 6, 1], [640, 24], [330, 88], [150, 220], [84, 430], [70, 820, 1]]);
  return { sheets: [back, mid, near, frame], flames };
}
// ------------------------------------------------------------------------------------------------ 2: what he did
export function fed(k: number): Plate {
  const lights: Light[] = [{ x: 1010, y: 230, r: 300, k: 1.5 }], { back, mid, near, frame } = hall(k, 0.92, lights, 0.9, (n) => n % 41 === 7), flames: Flame[] = [];
  const floor = shape([[-20, 716, 1], [300, 706], [900, 700], [1300, 706], [1620, 716, 1], [1620, 820, 1], [-20, 820, 1]]); near.solid(floor, { angle: 0, cross: 18, w: 2.6, d: (x, y) => clamp(near.dark(x, y - 260)) });
  // Three steps, and what stands on them: as thick as a tree, and all of it other people's.
  for (const [y, w, h] of [[742, 250, 34], [708, 205, 34], [676, 160, 32]] as const) near.solid(box(1010 - w, y - h, w * 2, h), { angle: 0, w: 2.8, d: (X, Y) => clamp(near.dark(X, Y - 230)) });
  const c: P[] = [[902, 646, 1], [896, 600], [912, 560], [906, 500], [924, 440], [920, 372], [934, 316], [946, 292], [968, 284], [992, 300], [1020, 300], [1052, 284], [1076, 296], [1090, 322], [1100, 380], [1098, 440], [1114, 500], [1110, 562], [1126, 604], [1120, 646, 1]];
  const big = shape(c, true, 5); near.bare(big, '#eadcb6').wash(big, near.round(big, 0.5, (X, Y) => clamp(near.dark(X, Y) * 0.6 + 0.04)), 0.7, 0.2).hatch(big, { d: near.round(big, 0.7, (X, Y) => clamp(near.dark(X, Y) * 0.45)), angle: 0, bend: 16, gap: 6 }).outline(big, 3.4);
  for (let i = 0; i < 26; i++) { const x = 918 + near.rnd() * 184, y = 300 + near.rnd() * 210, l = 40 + near.rnd() * 130, w = 5 + near.rnd() * 8, d = shape([[x - w * 0.4, y], [x + w * 0.4, y], [x + w * 0.5, y + l * 0.7], [x + w * 0.62, y + l], [x, y + l + w * 0.7], [x - w * 0.62, y + l], [x - w * 0.5, y + l * 0.7]], true, 4); near.bare(d, '#efe2bd').wash(d, near.round(d, 0.4, () => 0.05), 0.6, 0.12).line(d.pts.slice(Math.floor(d.pts.length * 0.12)), 1.6, { raw: true }); }
  near.line([[1010, 302], [1012, 270]], 6, { even: true }); flames.push({ x: 1012, y: 280, s: 150, on: 2, glow: 520 });
  // He holds the next one up to it. His shadow is most of the wall.
  const him: P[] = [[620, 292], [652, 300], [668, 326], [664, 352, 1], [676, 366, 1], [664, 374], [660, 400], [640, 418, 1], [672, 430], [720, 424], [786, 380], [830, 330], [846, 338], [852, 356], [812, 420], [764, 474], [716, 500], [700, 540], [712, 640], [730, 744, 1], [620, 752], [500, 746, 1], [520, 640], [530, 520], [536, 450], [560, 410], [584, 392, 1], [574, 350], [588, 308]], b = shape(him, true, 5);
  const shade = shape(put([...him.slice(0, 12), [848, 326], [850, 268], [866, 268], [868, 330], ...him.slice(13)], -727, -315, 1.72).map(([x, y, q]): P => [x, 752 + (y - 978) * 0.826, q])); mid.hatch(shade, { d: () => 0.8, angle: 28, gap: 7 }).flat(shade, INK, 0.42);
  near.solid(b, { d: near.round(b, 0.8, (X, Y) => clamp(near.dark(X, Y) + 0.24)), angle: 66, cross: -20, gap: 5.4, w: 3.2 });
  const face = shape([[640, 312], [656, 318], [664, 334], [662, 352, 1], [675, 366, 1], [662, 374], [658, 398], [642, 408], [634, 380], [633, 340]], true, 4); near.bare(face, '#e8d6aa').wash(face, (X) => clamp((650 - X) / 60), 0.6, 0.2).outline(face, 2); near.line([[644, 350], [660, 352]], 2.6); near.line([[642, 342], [662, 343]], 2); near.line([[646, 386], [662, 384]], 2); for (let i = 0; i < 7; i++) near.line([[634 + i * 4, 392], [636 + i * 4, 414 - Math.abs(i - 3)]], 1.5);
  for (const f of [[[600, 430], [590, 560], [570, 730]], [[640, 440], [640, 580], [632, 736]], [[676, 480], [672, 600], [690, 732]], [[560, 470], [552, 600], [530, 730]], [[690, 452], [748, 430], [806, 374]], [[700, 486], [742, 468], [790, 424]]] as P[][]) near.nick(f, 2.2, 0.45);
  near.line([[534, 560], [600, 574], [704, 556]], 5); near.nick([[536, 556], [600, 569], [702, 551]], 1.6, 0.6); near.line([[648, 570], [654, 660]], 4); near.rim(b, 1010, 250, 4.5, 0.95, 700);
  const hand = shape([[830, 330], [844, 318], [862, 322], [866, 340], [852, 354], [838, 350]], true, 4); near.bare(hand, '#ecdcb2').outline(hand, 2); candle(near, 856, 326, 13, 54, { lit: true });
  // What he has already had is under his arm: a tray of ends.
  doorway(frame, [[1560, 820, 1], [1552, 470], [1510, 250], [1380, 96], [1180, 26], [930, 6, 1], [640, 24], [320, 88], [130, 220], [64, 430], [50, 820, 1]]);
  return { sheets: [back, mid, near, frame], flames };
}
// ------------------------------------------------------------------------------------------------ 3: the notice
export function notice(k: number, words: readonly string[]): Plate {
  const lights: Light[] = [{ x: 470, y: 470, r: 210, k: 0.8 }, { x: 1190, y: 580, r: 150, k: 0.9 }, { x: 1160, y: 80, r: 420, k: 0.3 }], [sky, far, mid, near] = sheets(k, 0.76, lights, 0, 0.25, 0.5, 1) as [Sheet, Sheet, Sheet, Sheet], flames: Flame[] = [];
  wall(sky, ALL(), { cross: 24, d: (x, y) => clamp(sky.dark(x, y) - smooth(200, 520, y) * 0.34) }); stars(sky, 34, 260);
  const h1 = hill([[-20, 420], [200, 380], [460, 400], [700, 366], [900, 300], [1090, 262], [1260, 290], [1430, 360], [1620, 392]]); far.night = 0.62; far.solid(h1, { angle: 14, cross: -40, w: 2.4 }); abbey(far, 1060, 272, 13, true);
  // The valley, and nobody's light on.
  const h2 = hill([[-20, 520], [220, 476], [520, 500], [820, 470], [1100, 452], [1360, 480], [1620, 470]]); mid.night = 0.66; mid.solid(h2, { angle: -8, cross: 42, w: 2.6 });
  for (const [x, y, w] of [[610, 520, 34], [700, 506, 30], [780, 528, 38], [890, 510, 30], [960, 538, 36], [1290, 520, 34], [1370, 506, 30], [1450, 536, 38], [1230, 500, 26], [1540, 512, 30]] as const) cottage(mid, x, y, w, w * 1.3, false);
  const road = shape([[930, 720], [1010, 640], [1150, 600], [1200, 570], [1130, 536], [1070, 516], [1100, 494], [1150, 478], [1146, 466, 1], [1166, 466, 1], [1172, 482], [1130, 500], [1104, 514], [1160, 530], [1250, 566], [1230, 612], [1120, 660], [1090, 720]]); mid.bare(road, '#d9c89c').wash(road, (x, y) => clamp(mid.dark(x, y) * 0.62), 0.7, 0.2).outline(road, 1.6, { alpha: 0.6 });
  // Whoever carries it over the hill, going away: a hat, a bag, and the light held out in front.
  stander(mid, 1138, 640, 128, { lean: 0.2, dark: 0.86, light: [1186, 580] }); mid.flat(shape([[1124, 520], [1146, 512], [1172, 520], [1186, 528], [1146, 534], [1110, 528]], true, 3), INK); mid.flat(shape([[1134, 520, 1], [1138, 502], [1158, 502], [1162, 520, 1]], true, 3), INK); const bag = shape([[1104, 584], [1128, 580], [1132, 606], [1108, 610]]); mid.solid(bag, { w: 1.8, d: () => 0.6, gap: 4 }); mid.line([[1110, 584], [1136, 552], [1158, 540]], 2.4, { even: true }); arm(mid, [1156, 562], [1176, 570], [1188, 562], 13, 0.8, [1190, 590]); lantern(mid, 1189, 562, 32, 2, flames, 190);
  // A gate at the top of the road, and what is nailed to it.
  const ground = hill([[-20, 690], [260, 668], [560, 690], [860, 720], [1200, 730], [1620, 700]]); near.night = 0.86; near.solid(ground, { angle: 6, cross: -34, w: 3 });
  for (let i = 0; i < 90; i++) { const x = near.rnd() * WIDE, y = 690 + near.rnd() * 60, l = 14 + near.rnd() * 30; near.line([[x, y], [x + (near.rnd() - 0.4) * 10, y - l * 0.6], [x + (near.rnd() - 0.3) * 22, y - l]], 2); }
  const plank = (p: readonly P[], a: number) => near.solid(shape(p, true, 5), { angle: a, w: 3.4, gap: 5.6, d: (x, y) => clamp(near.dark(x, y) - 0.12) });
  plank([[250, 730, 1], [256, 160, 1], [292, 140, 1], [310, 162, 1], [306, 730, 1]], 88); plank([[306, 250, 1], [860, 300, 1], [858, 340, 1], [306, 296, 1]], 5); plank([[306, 590, 1], [862, 604, 1], [862, 642, 1], [306, 634, 1]], 2); plank([[318, 600, 1], [822, 330, 1], [848, 340, 1], [350, 612, 1]], -28); plank([[846, 720, 1], [848, 270, 1], [868, 256, 1], [890, 272, 1], [890, 722, 1]], 90);
  const sheet = shape([[338, 206, 1], [626, 190, 1], [638, 556, 1], [622, 592], [594, 566], [352, 576, 1]]); near.c.save(); near.c.translate(9, 12); near.flat(sheet, INK, 0.5); near.c.restore(); near.bare(sheet, '#ecdfba').wash(sheet, (x, y) => 0.05 + smooth(420, 600, y) * 0.1 + smooth(560, 620, x) * 0.12, 0.7, 0.2).outline(sheet, 2.4); near.line([[594, 566], [606, 560], [622, 592]], 2);
  for (const [x, y] of [[352, 222], [614, 206]] as const) near.flat(oval(x, y, 6, 6), INK);
  const { c } = near; c.save(); c.translate(484, 0); c.rotate(-0.045); c.fillStyle = INK; c.textAlign = 'center';
  words.forEach((w, i) => { c.font = `italic ${i === 0 ? 700 : 400} ${[33, 30, 46, 46, 30, 24][i] ?? 24}px "Palatino Linotype", Palatino, "URW Palladio L", P052, Georgia, serif`; c.fillText(w, i === 4 ? -74 : 0, [270, 318, 372, 420, 464, 540][i] ?? 540, 240); }); c.restore();
  // The rest has been rubbed out, by somebody who meant it.
  for (let i = 0; i < 7; i++) near.line([[448, 440 + i * 3.4], [500, 434 + i * 4 + near.rnd() * 5], [574 + near.rnd() * 14, 430 + i * 4]], 9, { alpha: 0.16 });
  near.line([[420, 502], [480, 496], [540, 500]], 1.8);
  tree(near, 1500, 716, 560, 0.2); tree(near, 60, 700, 420, 0.9);
  return { sheets: [sky, far, mid, near], flames };
}
// ------------------------------------------------------------------------------------------------ 4: the house at the end of the road
export function house(k: number): Plate {
  const lights: Light[] = [{ x: 990, y: 500, r: 240, k: 1.1 }, { x: 760, y: 560, r: 150, k: 0.6 }, { x: 330, y: 130, r: 240, k: 0.35 }], [sky, far, mid, near] = sheets(k, 0.84, lights, 0, 0.25, 0.5, 1) as [Sheet, Sheet, Sheet, Sheet], flames: Flame[] = [];
  wall(sky, ALL(), { cross: 58, angle: -4 }); stars(sky, 60, 330);
  const h1 = hill([[-20, 470], [260, 420], [560, 452], [900, 400], [1240, 430], [1620, 380]]); far.night = 0.74; far.solid(h1, { angle: 10, cross: -36, w: 2.4 }); for (const [x, y, h] of [[180, 436, 90], [250, 428, 70], [1400, 414, 100]] as const) tree(far, x, y, h, 0.5);
  const ground = hill([[-20, 640], [360, 612], [760, 622], [1200, 612], [1620, 640]]); mid.solid(ground, { angle: 2, cross: 34, w: 2.6 });
  // Low, wide, and older than the road. The roof has settled.
  const front = shape([[700, 624, 1], [700, 430, 1], [1330, 430, 1], [1330, 624, 1]]), roof = shape([[664, 440, 1], [736, 286, 1], [900, 296], [1100, 300], [1290, 282, 1], [1366, 438, 1], [1020, 446]]), end = shape([[1330, 624, 1], [1330, 430, 1], [1470, 466, 1], [1470, 620, 1]]), roof2 = shape([[1290, 282, 1], [1366, 438, 1], [1500, 478, 1], [1430, 340, 1]]);
  mid.solid(end, { angle: 90, w: 3, d: (x, y) => clamp(mid.dark(x, y) + 0.1) }); mid.solid(front, { angle: 0, w: 3.4, d: (x, y) => clamp(mid.dark(x, y) - 0.12) });
  for (const [x, w] of [[770, 46], [1240, 46]] as const) { mid.solid(shape([[x, 320, 1], [x + 4, 206, 1], [x + w - 4, 206, 1], [x + w, 320, 1]]), { angle: 0, w: 3 }); mid.line([[x - 4, 206], [x + w + 4, 206]], 8, { even: true }); }
  smoke(mid, 793, 200, 190, 0.9); smoke(mid, 800, 200, 170, 0.6); mid.solid(roof2, { angle: 66, w: 3 }); mid.solid(roof, { angle: 80, w: 3.6, gap: 6.6, d: (x, y) => clamp(mid.dark(x, y) + 0.12 - 0.2 * Math.max(0, Math.sin(y * 0.33))) });
  for (let y = 310; y < 436; y += 19) mid.nick([[728 - (y - 290) * 0.44, y], [1010, y + 7], [1296 + (y - 290) * 0.44, y]], 1.5, 0.34);
  // Its front: beams, a door that is not shut, and the window with the chair in it.
  for (const x of [712, 868, 1130, 1316]) mid.line([[x, 436], [x + 1, 620]], 9, { even: true }); mid.line([[700, 520], [868, 520]], 7, { even: true }); mid.line([[1130, 524], [1330, 524]], 7, { even: true });
  pane(mid, 744, 458, 40, 46, false); pane(mid, 806, 458, 40, 46, false); pane(mid, 1170, 458, 50, 48, true, 2.2); pane(mid, 1250, 458, 50, 48, false);
  const win = box(900, 462, 150, 112); warm(mid, 975, 518, 330, 0.55); mid.flat(win, '#f4b653'); mid.flat(shape([[900, 574, 1], [900, 540], [975, 520], [1050, 540], [1050, 574, 1]]), '#ffd98a', 0.8);
  // Somebody, in the light, with a hand to the curtain.
  const who = shape(put(SITS.slice(0, 11).concat([[0.2, -0.3, 1], [-0.2, -0.3, 1]] as P[], SITS.slice(20)), 960, 640, 150)); mid.c.save(); mid.c.clip(win.path); mid.flat(who, INK, 0.92); mid.flat(oval(948, 500, 10, 9), INK, 0.92); mid.line([[980, 556], [1004, 536], [1012, 510]], 9, { even: true, alpha: 0.92 }); mid.c.restore();
  for (const x of [950, 1000]) mid.line([[x, 462], [x, 574]], 4, { even: true }); mid.line([[900, 512], [1050, 512]], 4, { even: true }); mid.outline(win, 7); mid.line([[890, 580], [1060, 580]], 8, { even: true });
  const door = shape([[1072, 622, 1], [1072, 480, 1], [1120, 480, 1], [1120, 622, 1]]); mid.flat(door, '#f4b653'); mid.solid(shape([[1072, 622, 1], [1072, 480, 1], [1104, 488, 1], [1104, 634, 1]]), { angle: 90, w: 3, gap: 5 }); mid.outline(door, 4);
  const spill = shape([[1106, 624, 1], [1120, 622, 1], [1230, 800, 1], [1120, 800, 1]]); mid.flat(spill, '#e9a24a', 0.3); const spill2 = shape([[904, 628, 1], [1046, 628, 1], [1090, 760, 1], [830, 760, 1]]); mid.flat(spill2, '#e9a24a', 0.22);
  const way0 = shape([[1074, 626, 1], [1118, 626, 1], [1090, 660], [960, 690], [860, 720], [820, 770, 1], [640, 780, 1], [700, 716], [860, 672], [1010, 650]]); mid.bare(way0, '#d9c89c').wash(way0, (x, y) => clamp(mid.dark(x, y) * 0.66), 0.7, 0.2);
  // The sign, and a lantern on it for whoever is late.
  mid.line([[640, 628], [640, 420]], 9, { even: true }); mid.line([[644, 428], [580, 428]], 7, { even: true }); mid.solid(box(556, 444, 62, 48), { angle: 0, w: 3 }); mid.line([[568, 444], [568, 430]], 2); mid.line([[606, 444], [606, 430]], 2); mid.nick([[568, 462], [588, 458], [606, 463]], 2, 0.8); mid.nick([[570, 476], [588, 473], [604, 477]], 2, 0.8);
  flames.push({ x: 975, y: 566, s: 3, on: 2, glow: 300 });
  // The end of the road, and you on it. It is a long way from where one stands.
  const close = hill([[-20, 742], [260, 716], [600, 742], [1000, 772], [1620, 742]]); near.solid(close, { angle: -4, cross: 38, w: 3 }); const way = shape([[250, 820, 1], [420, 770], [600, 744], [700, 752, 1], [640, 768], [590, 820, 1]]); near.bare(way, '#d3c193').wash(way, (x, y) => clamp(near.dark(x, y) * 0.7), 0.7, 0.2);
  stander(near, 430, 784, 268, { lean: 0.12, light: [900, 540], dark: 0.88 }); arm(near, [470, 594], [506, 634], [516, 630], 28, 0.86, [560, 650]); lantern(near, 517, 634, 60, 3, flames, 250);
  tree(near, 90, 760, 700, 0.75); for (let i = 0; i < 70; i++) { const x = near.rnd() * WIDE, y = 756 + near.rnd() * 40, l = 14 + near.rnd() * 26; near.line([[x, y], [x + (near.rnd() - 0.4) * 10, y - l * 0.6], [x + (near.rnd() - 0.3) * 22, y - l]], 2); }
  return { sheets: [sky, far, mid, near], flames };
}
// ------------------------------------------------------------------------------------------------ 5: the stair
export function stair(k: number): Plate {
  const lights: Light[] = [{ x: 900, y: 620, r: 300, k: 1.05 }, { x: 800, y: 440, r: 90, k: 0.8 }], [back, mid, near] = sheets(k, 0.95, lights, 0, 0.4, 1) as [Sheet, Sheet, Sheet], flames: Flame[] = [];
  wall(back, ALL(), { angle: 0, cross: 70 });
  // Looking down it. Each step is lower than the last one, so that only the edge of it shows; there are eight, and a gap.
  const vy = 216, f = 310, Zi = (i: number) => 1 + i * 0.52, Y = (i: number) => 1.6 + i * 0.3, at = (X: number, y: number, z: number): P => [800 + (X * f) / z, vy + (y * f) / z];
  const pointed = (w: number, low: number, spring: number, top: number, z: number): P[] => [c1(at(-w, low, z)), at(-w, spring, z), at(-w * 0.93, spring + (top - spring) * 0.33, z), at(-w * 0.72, spring + (top - spring) * 0.62, z), at(-w * 0.4, spring + (top - spring) * 0.85, z), c1(at(0, top, z)), at(w * 0.4, spring + (top - spring) * 0.85, z), at(w * 0.72, spring + (top - spring) * 0.62, z), at(w * 0.93, spring + (top - spring) * 0.33, z), at(w, spring, z), c1(at(w, low, z))];
  const end = shape(pointed(1.5, Y(8), Y(8) - 2.2, Y(8) - 3.9, Zi(8.6)), true, 4), [ex, ey] = at(0, Y(8) - 0.55, Zi(8.6)); back.flat(end, INK, 0.94); warm(back, ex, ey - 14, 150, 0.6); spark(back, ex, ey, 34, 0.7); back.outline(end, 3); back.nick(pointed(1.62, Y(8), Y(8) - 2.2, Y(8) - 4.05, Zi(8.6)), 2, 0.6);
  for (const i of [7.4, 5.9, 4.5, 3.2, 2]) { const z = Zi(i), y = Y(i); back.line(pointed(2.5, y, y - 2.4, y - 4.6, z), 7 / Math.sqrt(z)); back.nick(pointed(2.4, y, y - 2.4, y - 4.46, z), 2.6 / Math.sqrt(z), 0.5); }
  for (let i = 8; i >= 0; i--) {
    const z = Zi(i), z2 = Zi(i + 1), t = quad(at(-1.9, Y(i), z), at(1.9, Y(i), z), at(1.9, Y(i), z2), at(-1.9, Y(i), z2));
    if (i === 7) { back.flat(t, INK, 0.96); continue; }
    const far = at(0, Y(i), z2)[1], own = at(0, Y(i), z)[1]; back.solid(t, { angle: 0, w: 3, gap: Math.max(3, 7.4 / Math.sqrt(z)), d: (x, y) => clamp(back.dark(x, y) - 0.24 + 0.5 * smooth(far + (own - far) * 0.35, own, y)) }); back.nick([at(-1.88, Y(i), z2), at(1.88, Y(i), z2)], 3.4 / Math.sqrt(z), 0.85);
  }
  // On either side the niches, and in every one of them somebody who has stood there for eleven years.
  [5.6, 4.2, 2.9, 1.7, 0.66].forEach((i, j) => { for (const side of [-1, 1]) {
    const s = j < 3 ? back : mid, z = Zi(i), y = Y(i) - 0.16, [x, base] = at(side * 2.62, y, z), h = (1.5 * f) / z, w = h * 0.29, cut = (g: number): P[] => [[x - w * g, base, 1], [x - w * g, base - h * 0.78], [x - w * g * 0.9, base - h * 1.0 * g], [x - w * g * 0.5, base - h * 1.17 * g], [x, base - h * 1.28 * g, 1], [x + w * g * 0.5, base - h * 1.17 * g], [x + w * g * 0.9, base - h * 1.0 * g], [x + w * g, base - h * 0.78], [x + w * g, base, 1]];
    const n = shape(cut(1), true, 4); s.flat(n, INK, 0.93).outline(n, 6 / Math.sqrt(z)); s.nick(cut(1.12), 2.8 / Math.sqrt(z), 0.55); s.nick([[x - w * 1.25, base + 3], [x + w * 1.25, base + 3]], 4 / Math.sqrt(z), 0.7); s.line([[x - w * 1.25, base + 9 / z], [x + w * 1.25, base + 9 / z]], 5 / Math.sqrt(z), { even: true });
    s.night = 0.6; stander(s, x, base, h * 0.96, { bow: 0.9, flip: side > 0, face: true, more: -0.12, light: [800, 640], lean: (s.rnd() - 0.5) * 0.12 }); s.night = 0.95;
    for (let q = 0; q < 5; q++) { const X = x - w * 0.8 + s.rnd() * w * 1.6; s.nick([[X, base + 2], [X + 1, base + (14 + s.rnd() * 34) / z]], 5 / Math.sqrt(z), 0.75); }
    s.line([[x + side * -h * 0.034, base - h * 0.93], [x + side * -h * 0.034, base - h * 0.97]], 2.4 / Math.sqrt(z), { even: true }); if ((j * 2 + (side > 0 ? 1 : 0)) % 3 !== 1) { spark(s, x - side * h * 0.034, base - h * 0.965, 26 / Math.sqrt(z) / 1.4, 0.45); }
  } });
  // You, at the top of it.
  const sill = shape([[-20, 752, 1], [400, 738], [1200, 738], [1620, 752, 1], [1620, 820, 1], [-20, 820, 1]]); near.solid(sill, { angle: 0, cross: 24, w: 3.4 });
  stander(near, 800, 806, 372, { light: [940, 600], dark: 0.9 }); arm(near, [856, 526], [912, 590], [934, 566], 38, 0.88, [960, 640]); lantern(near, 936, 570, 78, 2, flames, 380);
  doorway(near, [[1590, 820, 1], [1584, 420], [1530, 190], [1330, 60], [1060, 14], [800, 2, 1], [540, 14], [270, 60], [70, 190], [16, 420], [10, 820, 1]]);
  return { sheets: [back, mid, near], flames };
}
// ------------------------------------------------------------------------------------------------ after the third candle
export function three(k: number): Plate {
  const lights: Light[] = [{ x: 1220, y: 610, r: 230, k: 0.95 }, { x: 800, y: 330, r: 420, k: 0.34 }], [sky, far, mid, near] = sheets(k, 0.8, lights, 0, 0.22, 0.4, 1) as [Sheet, Sheet, Sheet, Sheet], flames: Flame[] = [];
  wall(sky, ALL(), { cross: 32, d: (x, y) => clamp(sky.dark(x, y) - smooth(120, 460, y) * 0.3) }); stars(sky, 40, 260);
  const h1 = hill([[-20, 430], [260, 372], [420, 320], [600, 350], [900, 408], [1200, 372], [1620, 420]]); far.night = 0.66; far.solid(h1, { angle: 12, cross: -38, w: 2.2 }); abbey(far, 380, 330, 11, false); for (const [x, y, h] of [[1290, 384, 60], [1330, 388, 74], [620, 356, 50]] as const) tree(far, x, y, h, 0.5);
  const h2 = hill([[-20, 500], [300, 470], [640, 484], [900, 462], [1240, 476], [1620, 452]]); mid.night = 0.7; mid.solid(h2, { angle: -7, cross: 40, w: 2.2 });
  // Everybody has remembered at once, and somebody puts the kettle on.
  const town: readonly (readonly [number, number, number])[] = [[250, 500, 30], [330, 520, 36], [430, 498, 28], [500, 530, 38], [600, 504, 28], [664, 536, 40], [770, 500, 30], [850, 526, 38], [960, 498, 30], [1040, 524, 36], [1130, 500, 28], [1330, 512, 34], [380, 560, 44], [560, 572, 48], [760, 566, 46], [940, 576, 48]];
  for (const [x, y, w] of town) { cottage(mid, x, y, w, w * 1.3, true, 1.7); if (mid.rnd() < 0.7) smoke(mid, x + w * 1.6, y - w * 1.8, 60 + mid.rnd() * 60, 0.7); }
  // One looks out of a window at them. What was put out stands on the sill.
  near.night = 0.95; const hole: P[] = [[236, 640, 1], [236, 210], [300, 116], [470, 62], [800, 44, 1], [1130, 62], [1300, 116], [1364, 210], [1364, 640, 1]];
  const frame = shape([[-10, -10, 1], [WIDE + 10, -10, 1], [WIDE + 10, 820, 1], ...[...hole].reverse(), [236, 640, 1], [-10, 640, 1]]); near.solid(frame, { angle: 0, w: 1, gap: 7, d: (x, y) => clamp(near.dark(x, y) + 0.03) }); const low = box(-10, 640, WIDE + 20, 180); near.solid(low, { angle: 0, cross: 28, w: 1, d: (x, y) => clamp(near.dark(x, y - 40) - 0.04) });
  const e = curve(hole); near.line(e, 11, { raw: true, even: true }); near.nick(put(hole, -14, -10, 1.018), 3, 0.5); near.line([[800, 46], [800, 640]], 15, { even: true }); near.nick([[794, 60], [794, 634]], 2.4, 0.55); near.line([[238, 330], [1362, 330]], 11, { even: true }); near.nick([[246, 327], [1354, 327]], 2, 0.5);
  const sill = shape([[150, 640, 1], [1450, 640, 1], [1500, 692, 1], [100, 692, 1]]); near.solid(sill, { angle: 0, w: 3.6, d: (x, y) => clamp(near.dark(x, y - 60) - 0.18) }); near.solid(shape([[100, 692, 1], [1500, 692, 1], [1496, 722, 1], [104, 722, 1]]), { angle: 0, w: 3.6 });
  // The abbot's, stout; the miller's, in a saucer; the farmer's, stuck to a plate with its own wax.
  near.solid(oval(470, 664, 74, 13), { w: 3 }); candle(near, 470, 660, 74, 92); candle(near, 650, 662, 40, 60); near.solid(oval(650, 666, 60, 11), { w: 2.8 }); candle(near, 650, 662, 40, 60); near.solid(oval(860, 668, 82, 14), { w: 3 }); near.line([...oval(860, 667, 58, 9).pts], 1.6, { raw: true }); candle(near, 860, 664, 52, 44);
  smoke(near, 470, 552, 380, 1); smoke(near, 650, 590, 330, 1); smoke(near, 860, 608, 350, 1);
  lantern(near, 1220, 506, 158, 3, flames, 430);
  return { sheets: [sky, far, mid, near], flames };
}
// ------------------------------------------------------------------------------------------------ the lamp at the landing
export function lamp(k: number): Plate {
  const lights: Light[] = [{ x: 1180, y: 380, r: 190, k: 1.05 }, { x: 480, y: 120, r: 300, k: 0.42 }], [sky, far, mid, near] = sheets(k, 0.82, lights, 0, 0.22, 0.5, 1) as [Sheet, Sheet, Sheet, Sheet], flames: Flame[] = [];
  wall(sky, ALL(), { cross: 26, d: (x, y) => clamp(sky.dark(x, y) - smooth(140, 430, y) * 0.22) }); stars(sky, 50, 300);
  const h1 = hill([[-20, 400], [260, 372], [600, 390], [900, 340], [1160, 318], [1400, 330], [1620, 360]]); far.night = 0.72; far.solid(h1, { angle: 9, cross: -40, w: 2.2 });
  const bank = hill([[-20, 470], [420, 460], [800, 448], [1100, 424], [1400, 430], [1620, 446]]); far.solid(bank, { angle: 3, cross: 38, w: 2.4 });
  cottage(far, 1080, 432, 96, 150, true, 2.6); far.solid(shape([[1080, 432, 1], [1080, 363, 1], [1128, 296, 1], [1176, 363, 1], [1176, 432, 1]]), { angle: 90, w: 4, gap: 8, d: (x, y) => clamp(far.dark(x, y) - 0.1) }); pane(far, 1117, 330, 22, 20, true, 2); cottage(far, 1400, 436, 62, 84, true, 2); cottage(far, 760, 456, 50, 70, true, 2); tree(far, 1340, 434, 190, 0.4); tree(far, 960, 442, 130, 0.7);
  // The door is open, and they are going in, all nine of them; the last one looks round.
  const spill = shape([[1112, 434, 1], [1142, 434, 1], [1140, 470, 1], [950, 480, 1]]); far.flat(spill, '#e9a24a', 0.45); { const d = box(1112, 384, 32, 48); warm(far, 1128, 408, 90, 0.5); far.flat(d, '#ffd98a').outline(d, 3); }
  [0, 1, 2, 3, 4, 5, 6, 7, 8].forEach((i) => { const x = 1106 - i * 21 - (i > 6 ? 8 : 0), y = 442 + i * 3.4, h = 25 + (i * 7) % 11; far.flat(oval(x, y - h * 0.86, h * 0.13, h * 0.14, 8), INK); far.flat(shape(put([[-0.06, -0.76], [0.06, -0.76], [0.17, -0.64], [0.2, -0.34], [0.24, -0.12, 1], [0.1, -0.12, 1], [0.1, 0, 1], [0.03, 0, 1], [0, -0.1, 1], [-0.03, 0, 1], [-0.1, 0, 1], [-0.1, -0.12, 1], [-0.24, -0.12, 1], [-0.2, -0.34], [-0.17, -0.64]], x, y, h), true, 2), INK); });
  // The river, and what the windows do in it.
  const water = shape([[-20, 486, 1], [420, 478], [1000, 474], [1620, 470, 1], [1620, 820, 1], [-20, 820, 1]]); mid.night = 0.7; mid.bare(water, '#d3c8a6').wash(water, (x, y) => clamp(mid.dark(x, y) * 0.75 + 0.1), 0.72, 0).hatch(water, { angle: 0, gap: 9, d: (x, y) => clamp(0.55 + 0.35 * Math.sin(y * 0.09 + Math.sin(x * 0.011) * 1.6) - mid.lit(x, y - 150) * 0.5) });
  for (const [x, y, w] of [[1126, 520, 34], [1118, 552, 46], [1130, 588, 40], [1122, 628, 52], [1186, 506, 20], [1190, 538, 26], [1424, 512, 22], [1428, 546, 28], [786, 516, 18], [790, 548, 24]] as const) mid.line([[x - w, y], [x, y + 2], [x + w, y]], 7, { colour: '#e9a24a', alpha: 0.75 });
  // The boat goes back empty, with the one who poles it, and his dog.
  const hull = shape([[560, 588, 1], [600, 614], [700, 624], [860, 622], [930, 600], [960, 580, 1], [900, 592], [760, 598], [640, 596]]); mid.solid(hull, { angle: 0, w: 3.4, d: () => 0.75 }); mid.nick([[590, 602], [700, 608], [900, 602]], 2, 0.6); mid.line([[540, 632], [700, 640], [980, 628]], 2.4); mid.line([[600, 646], [760, 652], [900, 646]], 2);
  stander(mid, 868, 600, 150, { lean: -0.3, dark: 0.84, head: 'hat', light: [1130, 420] }); mid.line([[820, 420], [798, 720]], 5, { even: true }); arm(mid, [850, 494], [824, 500], [813, 486], 15, 0.8); mid.flat(shape([[666, 594, 1], [668, 566], [680, 552], [676, 536, 1], [690, 542], [704, 546], [704, 556], [692, 562], [698, 594, 1]], true, 3), INK, 0.95); mid.line([[668, 590], [652, 580], [650, 566]], 4);
  // She has turned it down. There was only ever that to do.
  const land = shape([[-20, 706, 1], [240, 692], [560, 700], [700, 716, 1], [700, 742, 1], [690, 820, 1], [-20, 820, 1]]); near.night = 0.92; near.solid(land, { angle: 2, cross: 30, w: 3.4 }); for (const x of [120, 250, 380, 510, 630]) near.line([[x, 702], [x - 24, 806]], 3.4); for (const x of [600, 676]) { near.solid(shape([[x, 660, 1], [x + 24, 656, 1], [x + 24, 820, 1], [x, 820, 1]]), { angle: 88, w: 3 }); }
  near.solid(shape([[438, 712, 1], [440, 190, 1], [462, 190, 1], [464, 712, 1]]), { angle: 88, w: 3.4, d: () => 0.8 }); near.line([[448, 210], [560, 210]], 13, { even: true }); near.line([[452, 288], [520, 214]], 7, { even: true }); near.nick([[466, 206], [556, 206]], 2.2, 0.6); lantern(near, 552, 216, 110, 3, null); smoke(near, 552, 236, 220, 1);
  stander(near, 300, 730, 408, { head: 'bun', dark: 0.88, light: [1130, 430], lean: 0.05 }); arm(near, [352, 432], [416, 420], [444, 372], 34, 0.86, [900, 400]);
  return { sheets: [sky, far, mid, near], flames };
}
// ------------------------------------------------------------------------------------------------ the lamp in the window
/** What lies on top of something: bare paper with a pen round it, lumpy along the upper side. */
function lies(s: Sheet, x0: number, y0: number, x1: number, y1: number, thick: number) {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 26)), up: P[] = []; for (let i = 0; i <= n; i++) { const t = i / n; up.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - thick * (0.55 + s.rnd() * 0.5) * (i === 0 || i === n ? 0.25 : 1)]); }
  const b = shape([[x0 - 3, y0 + 3, 1], ...up, [x1 + 3, y1 + 3, 1]], true, 4); s.flat(b, '#f1e7c8').wash(b, (X, Y) => clamp(s.dark(X, Y) * 0.34 - 0.06), 0.6, 0.1).outline(b, Math.max(1.2, Math.min(2.6, thick * 0.12)));
}
export function windowed(k: number): Plate {
  const lights: Light[] = [{ x: 1010, y: 610, r: 210, k: 1.05 }, { x: 520, y: 190, r: 420, k: 0.4 }], [sky, far, mid, near] = sheets(k, 0.8, lights, 0, 0.22, 0.5, 1) as [Sheet, Sheet, Sheet, Sheet], flames: Flame[] = [];
  wall(sky, ALL(), { cross: 28, d: (x, y) => clamp(sky.dark(x, y) - smooth(160, 460, y) * 0.26) }); stars(sky, 46, 300);
  // The moon, now that there is one to be seen, and the hill with the lane going down it.
  sky.flat(oval(430, 150, 44, 44), '#f3e6bf').outline(oval(430, 150, 44, 44), 1.8, { alpha: 0.6 });
  const h1 = hill([[-20, 430], [240, 372], [520, 344], [840, 380], [1200, 330], [1620, 300]]); far.night = 0.5; far.bare(h1, '#e8dcb8').wash(h1, (x, y) => clamp(far.dark(x, y) * 0.55), 0.7, 0.2).hatch(h1, { angle: 10, d: (x, y) => clamp(far.dark(x, y) * 0.5) }).outline(h1, 2.2);
  for (const [x, y, h] of [[150, 392, 70], [196, 386, 54], [700, 362, 60], [760, 370, 46]] as const) tree(far, x, y, h, 0.5);
  const h2 = hill([[-20, 640], [180, 560], [420, 500], [700, 478], [1000, 500], [1300, 560], [1620, 600]]); mid.night = 0.42; mid.bare(h2, '#efe4c2').wash(h2, (x, y) => clamp(mid.dark(x, y) * 0.5), 0.7, 0.15).hatch(h2, { angle: -6, d: (x, y) => clamp(mid.dark(x, y) * 0.42) }).outline(h2, 2.4);
  // The lane, and then everybody's house on it. They all have their boots off. One of them is still reading.
  mid.line([[690, 520], [600, 536], [470, 546], [446, 600], [340, 690], [318, 742]], 2.6, { alpha: 0.7 });
  mid.night = 0.74;
  for (const [x, y, w, lit] of [[560, 492, 30, 0], [470, 510, 36, 0], [640, 506, 34, 1], [330, 556, 48, 0], [520, 566, 50, 0], [160, 634, 66, 0], [400, 656, 70, 0]] as const) {
    const d = w * 1.35, h = w * 0.72, r = w * 0.7; cottage(mid, x, y, w, d, lit === 1, 2.2);
    const roof = shape([[x + w / 2, y - h - r, 1], [x + w / 2 + d, y - h - r, 1], [x + w + d + 3, y - h + 3, 1], [x + w + 1, y - h + 3, 1]]); mid.flat(roof, '#f1e7c8', 0.82).outline(roof, Math.max(1.2, w * 0.045)); lies(mid, x + w / 2 - 2, y - h - r, x + w / 2 + d, y - h - r, w * 0.13); lies(mid, x - 2, y - h + 2, x + w / 2, y - h - r, w * 0.12); lies(mid, x - w * 0.25, y + 2, x + w + d + w * 0.3, y + 3, w * 0.13);
    smoke(mid, x + w * 0.8 + d * 0.6, y - h - r * 1.5, 70 + w * 1.5, 0.95);
  }
  for (let i = 0; i < 15; i++) { const t = i / 14, x = 1000 - t * 560, y = 700 - Math.sin(t * 2.4) * 70; mid.line([[x, y], [x - 9, y + 3]], 4.4, { alpha: 0.75 }); }
  // The last house, and its window, with nothing in it but the night.
  near.night = 0.86; const front = shape([[1080, -10, 1], [1078, 690, 1], [1620, 706, 1], [1620, -10, 1]]); near.solid(front, { angle: 0, cross: 82, w: 3.4, gap: 6.6 });
  for (let y = 60; y < 680; y += 52) for (let x = 1090 + ((y / 52) % 2 | 0) * 46; x < 1600; x += 92) if (near.rnd() < 0.42) near.nick([[x, y], [x + 40 + near.rnd() * 30, y + 1]], 2, 0.3);
  near.flat(box(1290, 210, 190, 200), INK, 0.95).outline(box(1290, 210, 190, 200), 7); near.nick([[1385, 214], [1385, 406]], 5, 0.85); near.nick([[1294, 306], [1476, 306]], 5, 0.85); near.nick([[1310, 232], [1340, 262]], 2, 0.45); near.nick([[1310, 250], [1326, 266]], 2, 0.35);
  lies(near, 1268, 418, 1502, 418, 26); near.solid(box(1272, 418, 226, 16), { w: 2.8, angle: 0 }); smoke(near, 1350, 392, 150, 0.8); lies(near, 1060, 12, 1620, 12, 30);
  near.solid(shape([[1112, 690, 1], [1112, 350, 1], [1150, 300], [1222, 300], [1246, 350, 1], [1246, 690, 1]]), { angle: 88, cross: 10, w: 3.6 }); near.nick([[1226, 500], [1226, 522]], 4, 0.8);
  // The step, and what he sits on it with.
  const step = shape([[930, 690, 1], [1300, 690, 1], [1318, 742, 1], [912, 742, 1]]); near.solid(step, { angle: 0, w: 3.4, d: (x, y) => clamp(near.dark(x, y) - 0.1) }); lies(near, 1240, 690, 1304, 690, 18);
  const ground = shape([[-20, 790, 1], [240, 752], [560, 744], [900, 738], [1320, 736], [1620, 726, 1], [1620, 820, 1], [-20, 820, 1]]); near.flat(ground, '#f1e7c8').wash(ground, (x, y) => clamp(near.dark(x, y) * 0.4), 0.7, 0.15).outline(ground, 2.8);
  sitter(near, 1120, 694, 330, [1000, 620], true);
  // His cap, with what came down on it, and her letter on his knee.
  const cap = shape([[1060, 390], [1078, 366], [1118, 356], [1152, 368], [1160, 392], [1130, 398], [1076, 400], [1040, 404]], true, 4); near.solid(cap, { w: 2.8, d: () => 0.72, angle: 12 }); lies(near, 1082, 366, 1146, 366, 13);
  const letter = shape([[972, 566, 1], [1024, 544, 1], [1040, 580, 1], [988, 602, 1]]); near.flat(letter, '#fbf3d8').outline(letter, 2); for (const t of [0.24, 0.44, 0.64]) near.line([[980 + t * 14, 566 + t * 34], [1018 + t * 14, 551 + t * 34]], 1.4, { alpha: 0.75 });
  near.line([[1024, 570], [1052, 548]], 3.4, { even: true }); lantern(near, 958, 606, 84, 3, flames, 300);
  return { sheets: [sky, far, mid, near], flames };
}
// ------------------------------------------------------------------------------------------------ supper
interface Look { readonly hair?: 'bun' | 'cap' | 'veil' | 'bald'; readonly wide?: number; readonly tilt?: number; readonly glasses?: boolean }
/** Somebody at the table, from the front, down to the cloth. One is from the cloth to the top of the head. */
function atTable(s: Sheet, x: number, y: number, h: number, o: Look) {
  const w = o.wide ?? 1, T = o.tilt ?? 0, m = h / 230, big = 1.26, at = (p: readonly P[]) => put(p.map(([X, Y, c]): P => { const up = Y < -0.62; return [(up ? X * big : X * w) + T * Math.max(0, -Y - 0.5) * 0.3, up ? -0.62 + (Y + 0.62) * big : Y, c]; }), x, y, h), part = (p: readonly P[], angle: number, more = 0, wd = 2.6) => { const b = shape(at(p), true, 4); s.solid(b, { d: s.round(b, 0.55, (X, Y) => clamp(s.dark(X, Y) + more)), angle, gap: 5.2, w: wd * m }); return b; };
  if (o.hair === 'veil') part([[0, -1.04], [0.14, -0.99], [0.19, -0.84], [0.2, -0.62], [0.27, -0.44], [-0.27, -0.44], [-0.2, -0.62], [-0.19, -0.84], [-0.14, -0.99]], 84, 0.34); if (o.hair === 'bun') part([[0, -1.13], [0.07, -1.1], [0.08, -1.03], [0, -0.98], [-0.08, -1.03], [-0.07, -1.1]], 40, 0.05, 2.2);
  part([[-0.07, -0.66], [0.07, -0.66], [0.2, -0.6], [0.32, -0.5], [0.38, -0.28], [0.4, 0.04, 1], [-0.4, 0.04, 1], [-0.38, -0.28], [-0.32, -0.5], [-0.2, -0.6]], o.hair === 'cap' ? 78 : 66, o.hair === 'veil' ? 0.3 : o.hair === 'bald' ? 0.2 : 0.12);
  const f = shape(at([[0, -0.99], [0.1, -0.955], [0.13, -0.85], [0.115, -0.74], [0.065, -0.66], [0, -0.635], [-0.065, -0.66], [-0.115, -0.74], [-0.13, -0.85], [-0.1, -0.955]]), true, 3); s.bare(f, '#ead8ab').wash(f, s.round(f, 0.4, (X, Y) => clamp(s.dark(X, Y) * 0.42)), 0.7, 0.18).hatch(f, { d: s.round(f, 0.5, (X, Y) => clamp(s.dark(X, Y) * 0.3 - 0.12)), angle: 64, gap: 4.6, most: 0.6 }).outline(f, 2.2 * m);
  const l = (p: readonly P[], q = 1.8) => s.line(at(p), q * m);
  for (const q of [-1, 1]) { l([[q * 0.082, -0.836], [q * 0.054, -0.848], [q * 0.026, -0.834]], 2.6); l([[q * 0.09, -0.884], [q * 0.05, -0.896], [q * 0.022, -0.884]], 2); l([[q * 0.088, -0.8], [q * 0.07, -0.79]], 1.2); l([[q * 0.05, -0.74], [q * 0.062, -0.716]], 1.3); } l([[0.006, -0.86], [0.02, -0.786], [-0.006, -0.778]], 1.9); l([[-0.042, -0.722], [0, -0.712], [0.042, -0.722]], 2.2);
  if (o.glasses) for (const q of [-1, 1]) s.line(oval(at([[q * 0.054, -0.836]])[0]![0], at([[0, -0.836]])[0]![1], h * 0.05, h * 0.045, 10).pts, 1.8 * m, { raw: true, closed: true });
  if (o.hair === 'bun') { part([[-0.135, -0.8], [-0.12, -0.95], [0, -1.03], [0.12, -0.95], [0.135, -0.8], [0.1, -0.9], [0.01, -0.97], [-0.09, -0.9]], 20, -0.1, 2); part([[-0.07, -0.62], [0, -0.52], [0.07, -0.62], [0.3, -0.5], [0.38, -0.2], [0.2, 0.0], [0.02, -0.3], [-0.2, 0.0], [-0.38, -0.2], [-0.3, -0.5]], 40, 0); }
  if (o.hair === 'cap') { part([[-0.15, -0.88], [-0.17, -0.97], [-0.09, -1.07], [0.06, -1.08], [0.16, -0.99], [0.15, -0.88], [0, -0.93]], 0, -0.25, 2.2); l([[-0.15, -0.88], [-0.08, -0.905], [0, -0.915], [0.08, -0.905], [0.15, -0.88]], 2.4); s.nick(at([[-0.13, -0.6], [-0.12, -0.36], [-0.17, -0.1]]), 4, 0.8); s.nick(at([[0.13, -0.6], [0.12, -0.36], [0.16, -0.16]]), 4, 0.8); }
  if (o.hair === 'veil') { l([[-0.12, -0.92], [0, -0.955], [0.12, -0.92]], 2.4); part([[-0.12, -0.74], [-0.06, -0.655], [0, -0.63], [0.06, -0.655], [0.12, -0.74], [0.17, -0.55], [0, -0.44], [-0.17, -0.55]], 0, -0.3, 2); }
  if (o.hair === 'bald') { for (const q of [-1, 1]) part([[q * 0.13, -0.88], [q * 0.17, -0.82], [q * 0.14, -0.76], [q * 0.115, -0.8]], 0, -0.1, 1.8); l([[-0.06, -0.752], [-0.03, -0.768], [0, -0.756], [0.03, -0.768], [0.06, -0.752]], 5); l([[-0.05, -0.6], [0, -0.3], [0.05, -0.6]], 2.4); for (const Y of [-0.24, -0.12]) s.flat(oval(at([[0, Y]])[0]![0], at([[0, Y]])[0]![1], 3 * m, 3 * m, 7), INK); }
}
/** A chair with nobody on it, seen over the table. */
function chair(s: Sheet, x: number, y: number, h: number) { for (const q of [-1, 1]) { const b = shape(put([[q * 0.27 - 0.03, 0.02, 1], [q * 0.29 - 0.03, -0.98], [q * 0.29, -1.03, 1], [q * 0.29 + 0.03, -0.98], [q * 0.27 + 0.03, 0.02, 1]], x, y, h), true, 5); s.solid(b, { angle: 88, w: 2.6, d: (X, Y) => clamp(s.dark(X, Y) + 0.16) }); } for (const Y of [-0.88, -0.62, -0.36]) s.solid(shape(put([[-0.265, Y - 0.05, 1], [0, Y - 0.075], [0.265, Y - 0.05, 1], [0.265, Y + 0.045, 1], [0, Y + 0.02], [-0.265, Y + 0.045, 1]], x, y, h), true, 5), { angle: 0, w: 2.4, d: (X, Y2) => clamp(s.dark(X, Y2) + 0.06) }); }
/** `down`: she has been told to sit, and has. */
export function supper(k: number, _words: readonly string[], down = false): Plate {
  const lights: Light[] = [{ x: 800, y: 500, r: 330, k: 1.05 }, { x: 130, y: 470, r: 190, k: 0.9 }], [back, mid, near] = sheets(k, 0.84, lights, 0, 0.4, 1) as [Sheet, Sheet, Sheet], flames: Flame[] = [];
  wall(back, ALL(), { cross: 64 });
  // The back wall: plates that are all in one piece, herbs, and a window with the night in it.
  for (const x of [330, 760, 1220]) back.line([[x, 0], [x, 560]], 15, { even: true }); for (const y of [36, 92]) { back.solid(shape([[-10, y, 1], [WIDE + 10, y - 6, 1], [WIDE + 10, y + 26, 1], [-10, y + 32, 1]]), { angle: 0, w: 3, d: () => 0.72 }); }
  for (const [x, n] of [[420, 4], [560, 5], [690, 3]] as const) { back.line([[x, 118], [x, 160]], 2.4); for (let i = 0; i < n * 3; i++) { const a = 1.57 + (back.rnd() - 0.5) * 1.1, l = 46 + back.rnd() * 34; back.line([[x, 158], [x + Math.cos(a) * l * 0.5, 158 + Math.sin(a) * l * 0.6], [x + Math.cos(a) * l * 0.8, 158 + Math.sin(a) * l]], 3); } }
  const win = box(400, 236, 220, 170); back.flat(win, INK, 0.9); for (let i = 0; i < 9; i++) { const x = 412 + back.rnd() * 196, y = 248 + back.rnd() * 146; back.nick([[x - 2.5, y], [x + 2.5, y]], 2.4, 0.9); } back.outline(win, 8); back.line([[510, 236], [510, 406]], 6, { even: true }); back.line([[400, 318], [620, 318]], 6, { even: true });
  for (const y of [232, 330]) { back.line([[860, y], [1180, y]], 8, { even: true }); for (let x = 890; x < 1170; x += 62) { const o = oval(x, y - 34, 27, 28); back.solid(o, { w: 2.4, d: (X, Y) => clamp(back.dark(X, Y) * 0.5) }); back.line(oval(x, y - 34, 17, 18).pts, 1.6, { raw: true, closed: true }); } }
  for (const [x, h] of [[1300, 96], [1360, 70], [1430, 110], [1500, 84]] as const) { back.solid(shape([[x - 20, 330, 1], [x - 24, 330 - h * 0.6], [x - 11, 330 - h, 1], [x + 11, 330 - h, 1], [x + 24, 330 - h * 0.6], [x + 20, 330, 1]]), { angle: 0, bend: 5, w: 2.6 }); } back.line([[1260, 332], [1560, 332]], 9, { even: true });
  // The fire.
  const mouth = shape([[-20, 640, 1], [-20, 330, 1], [130, 306], [270, 336, 1], [276, 640, 1]]); back.flat(mouth, INK, 0.94).outline(mouth, 8); warm(back, 120, 560, 280, 0.7); for (const [x, y, w] of [[60, 616, 120], [140, 600, 130], [100, 582, 90]] as const) back.solid(shape([[x - w / 2, y - 14], [x + w / 2, y - 18], [x + w / 2 + 6, y], [x + w / 2, y + 14], [x - w / 2, y + 16], [x - w / 2 - 6, y]]), { angle: 0, w: 2.6, d: () => 0.6 }); for (const [x, s] of [[60, 110], [110, 170], [160, 130], [206, 80]] as const) flames.push({ x, y: 600, s, on: 0, glow: s * 1.6 }); back.solid(shape([[-20, 330, 1], [130, 300], [290, 330, 1], [300, 290, 1], [-20, 286, 1]]), { angle: 0, w: 3.4, d: () => 0.6 });
  // Who has come, and who could have.
  const Y = 610; for (const x of [420, 660, 1090, 1450]) chair(mid, x, Y, 236); atTable(mid, 540, Y, 232, { hair: 'bald', glasses: true, tilt: 0.15 }); atTable(mid, 1206, Y, 236, { hair: 'cap', wide: 1.2, tilt: -0.1 }); atTable(mid, 1330, Y, 226, { hair: 'veil', wide: 0.95 }); if (down) atTable(mid, 940, Y, 240, { hair: 'bun', tilt: -0.2 }); else { atTable(mid, 940, Y - 92, 240, { hair: 'bun', tilt: -0.3 }); const skirt = shape([[850, Y - 90, 1], [1030, Y - 90, 1], [1042, Y + 10, 1], [838, Y + 10, 1]]); mid.solid(skirt, { angle: 86, w: 2.8 }); const bib = shape([[884, Y - 96], [996, Y - 96], [1012, Y + 10, 1], [872, Y + 10, 1]]); mid.bare(bib, '#eadcb6').wash(bib, (x, y) => clamp(mid.dark(x, y) * 0.5)).hatch(bib, { angle: 88, d: (x, y) => clamp(mid.dark(x, y) * 0.5 + 0.12 * Math.sin(x * 0.12)) }).outline(bib, 2.6); }
  // The boy's hat, on her chair.
  const cap = shape([[610, 392], [616, 366], [642, 352], [672, 360], [684, 384], [704, 392], [660, 402]], true, 4); mid.solid(cap, { w: 2.8, angle: 20 });
  // The cloth, and what is on it.
  const top = shape([[300, 604, 1], [1540, 604, 1], [1640, 690, 1], [210, 690, 1]]); mid.bare(top, '#eadcb6').wash(top, (x, y) => clamp(mid.dark(x, y - 60) * 0.55), 0.7, 0.2).hatch(top, { angle: 0, gap: 7, d: (x, y) => clamp(mid.dark(x, y - 50) * 0.55 - 0.05) }).outline(top, 3.2);
  const cloth = shape([[210, 690, 1], [1640, 690, 1], [1640, 820, 1], [200, 820, 1]]); mid.solid(cloth, { angle: 88, w: 3, d: (x, y) => clamp(mid.dark(x, y - 160) * 0.8 + 0.14 * Math.sin(x * 0.045) + 0.04) });
  const plate = (x: number, y: number, r: number) => { const p = oval(x, y, r, r * 0.28); mid.bare(p, '#f0e4c2').wash(p, (X, Y2) => clamp(mid.dark(X, Y2 - 60) * 0.3), 0.6, 0.2).outline(p, 2.4); mid.line(oval(x, y, r * 0.68, r * 0.18).pts, 1.4, { raw: true, closed: true }); };
  for (const [x, y] of [[420, 634], [540, 636], [660, 634], [940, 634], [1090, 634], [1206, 636], [1330, 636], [1450, 634], [640, 676]] as const) plate(x, y, 46); 
  // At the abbot's place a snuffer, a plate over the farmer's, and at the last one a hand bell.
  mid.line([[372, 622], [470, 646]], 5, { even: true }); mid.solid(shape([[468, 636, 1], [474, 650, 1], [500, 664, 1], [504, 638, 1]]), { w: 2.2 }); plate(1090, 624, 46); mid.solid(shape([[1436, 640, 1], [1440, 616], [1452, 604], [1464, 616], [1470, 640, 1]]), { w: 2.4, d: () => 0.4 }); mid.line([[1452, 606], [1452, 578]], 8, { even: true });
  const bread = shape([[1120, 672], [1130, 644], [1172, 630], [1220, 638], [1238, 664], [1216, 682], [1146, 684]], true, 5); mid.solid(bread, { angle: 30, w: 3, d: (x, y) => clamp(mid.dark(x, y - 60) * 0.7 + 0.1) }); for (const q of [0, 1, 2]) mid.line([[1146 + q * 28, 664], [1164 + q * 28, 640]], 3); const pot = shape(put([[470, 676, 1], [452, 640], [470, 612], [560, 612], [578, 640], [560, 676, 1]], 455, 0)); mid.solid(pot, { angle: 0, bend: 7, w: 3.2, d: () => 0.6 }); mid.line([[917, 612], [1023, 612]], 6, { even: true }); smoke(mid, 955, 606, 130, 1); smoke(mid, 989, 606, 110, 0.8);
  for (const x of [600, 880, 1070, 1270, 1390]) { const c = shape([[x - 13, 654, 1], [x - 15, 628, 1], [x + 15, 628, 1], [x + 13, 654, 1]]); mid.bare(c, '#eadcb6').wash(c, mid.round(c, 0.6, () => 0.14)).outline(c, 2.2); mid.line([[x + 14, 634], [x + 26, 640], [x + 13, 648]], 2.4); }
  lantern(mid, 800, 494, 160, 1, flames, 430);
  // You, from behind.
  near.night = 1; stander(near, 640, 1040, 470, { dark: 0.9, light: [800, 560], wide: 1.06 });
  return { sheets: [back, mid, near], flames };
}
// ------------------------------------------------------------------------------------------------ behind the name
/** The valley by night, for the title page, with its five lights by AreaId: 0 dark, 1 lit. Everything stands low and to the sides, for the name is in the middle. */
export function valley(k: number, _words: readonly string[], lit: readonly number[] = [1, 1, 1, 1, 1]): Plate {
  const at: readonly P[] = [[292, 470], [604, 640], [1196, 596], [1470, 668], [1535, 548]], lights: Light[] = [...at.map(([x, y], i) => ({ x, y, r: i === 4 ? 60 : 110, k: lit[i] ? 0.9 : 0 })), { x: 1330, y: 120, r: 260, k: 0.4 }], [sky, far, mid, near] = sheets(k, 0.95, lights, 0, 0.25, 0.5, 1) as [Sheet, Sheet, Sheet, Sheet], flames: Flame[] = [];
  wall(sky, ALL(), { cross: 28, d: (x, y) => clamp(sky.dark(x, y) - smooth(380, 640, y) * 0.16) }); stars(sky, 70, 420); const moon = shape([[1330, 74], [1362, 92], [1374, 122], [1360, 152], [1330, 166], [1348, 146], [1354, 120], [1348, 94]], true, 3); sky.flat(moon, '#e8dbb4', 0.92);
  const h1 = hill([[-20, 610], [140, 540], [300, 492], [470, 548], [760, 632], [1000, 620], [1200, 578], [1400, 590], [1620, 548]]); far.night = 0.92; far.solid(h1, { angle: 12, cross: -36, w: 2.4 }); abbey(far, 286, 506, 12, lit[0]! > 0);
  // The field, with who stands in it.
  for (let i = 0; i < 70; i++) { const x = 1060 + far.rnd() * 320, y = 600 + far.rnd() * 60; far.nick([[x, y + 8], [x + 1, y - 8]], 1.7, 0.4); } const cross = (x: number, y: number, h: number) => { far.line([[x, y], [x, y - h]], h * 0.07, { even: true }); far.line([[x - h * 0.34, y - h * 0.64], [x + h * 0.34, y - h * 0.64]], h * 0.1, { even: true }); far.flat(shape(put([[-0.12, -0.7, 1], [0.12, -0.7, 1], [0.17, -0.26, 1], [-0.17, -0.26, 1]], x, y, h)), INK); far.flat(oval(x, y - h * 0.82, h * 0.09, h * 0.1), INK); far.flat(shape(put([[-0.18, -0.88, 1], [0.18, -0.88, 1], [0.08, -0.92, 1], [0.05, -1.06, 1], [-0.07, -1.05, 1], [-0.09, -0.92, 1]], x, y, h), true, 3), INK); }; cross(1236, 612, 74); if (lit[2]) spark(far, 1196, 606, 17, 0.6); far.flat(box(1191, 604, 10, 14), lit[2] ? '#e2cf9f' : '#8a7d5e'); far.outline(box(1191, 604, 10, 14), 1.6);
  // The lane over there, where it snows: three roofs with snow on them, and the last window.
  for (const [x, y, w, on] of [[1452, 584, 15, 0], [1486, 576, 17, 0], [1524, 566, 20, 1]] as const) { cottage(far, x, y, w, w * 1.3, on === 1 && lit[4]! > 0, 1.6); const t = y - w * 0.72; far.flat(shape([[x - 2, t + 1, 1], [x + w / 2, t - w * 0.72, 1], [x + w / 2 + w * 1.3, t - w * 0.72, 1], [x + w * 2.3 + 2, t + 1, 1], [x + w, t + 1, 1]]), '#e6dcbd', 0.8); }
  const h2 = hill([[-20, 676], [280, 640], [560, 676], [860, 716], [1160, 700], [1420, 676], [1620, 690]]); mid.night = 0.9; mid.solid(h2, { angle: -7, cross: 38, w: 2.6 });
  const river = shape([[640, 690], [700, 700], [800, 724], [980, 740], [1200, 730], [1400, 716], [1620, 722, 1], [1620, 776, 1], [1300, 768], [1000, 784], [800, 764], [690, 726], [600, 704]]); mid.bare(river, '#c9bf9f').wash(river, () => 0.62, 0.8, 0).hatch(river, { angle: 0, gap: 7, d: (x, y) => 0.5 + 0.3 * Math.sin(x * 0.02 + y * 0.1) }); if (lit[3]) for (const [y, w] of [[728, 12], [742, 18], [758, 14]] as const) mid.line([[1470 - w, y], [1470 + w, y]], 4, { colour: '#e9a24a', alpha: 0.8 });
  cottage(mid, 560, 700, 58, 66, lit[1]! > 0, 2.4); mid.line(oval(706, 690, 34, 34, 16).pts, 5, { raw: true, closed: true }); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.2; mid.line([[706, 690], [706 + Math.cos(a) * 36, 690 + Math.sin(a) * 36]], 3, { even: true }); }
  cottage(mid, 1500, 716, 52, 74, false); mid.line([[1470, 722], [1470, 664]], 5, { even: true }); if (lit[3]) spark(mid, 1470, 666, 17, 0.7); else mid.flat(box(1464, 654, 12, 13), INK);
  near.night = 1; const low = hill([[-20, 756], [240, 742], [600, 782], [1000, 790], [1340, 776], [1620, 742]]); near.solid(low, { angle: 3, cross: 40, w: 3 }); tree(near, 34, 768, 330, 0.1);
  return { sheets: [sky, far, mid, near], flames };
}
type Draws = (k: number, words: readonly string[]) => Plate;
export type PlateId = 'custom' | 'fed' | 'notice' | 'house' | 'stair' | 'three' | 'lamp' | 'window' | 'supper' | 'supperDown' | 'valley';
export const PLATES: Readonly<Record<PlateId, Draws>> = { custom, fed, notice, house, stair, three, lamp, window: windowed, supper: (k, w) => supper(k, w), supperDown: (k, w) => supper(k, w, true), valley: (k, w) => valley(k, w, w.length ? w.map((v) => (v === '1' ? 1 : 0)) : undefined) };
