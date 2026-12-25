/** The one picture that everything green round the Late House is cut out of (world/yard.ts, LEAF): 256 by 256, drawn while the night loads. r how light, g towards yellow, b how much of the card's own colour it has (a flower: all, a leaf: some), a how far inside its outline, 128 is the edge. */
export const LEAVES = 256; const CELL = LEAVES / 2, SOFT = 5;

export function drawLeaves(): Uint8Array {
  const px = new Uint8Array(LEAVES * LEAVES * 4); let seed = 11; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < px.length; i += 4) { px[i] = 90; px[i + 1] = 90; }
  /** Lays one shape over what is there; the shade of what lies under its rim goes down. `d` in pixels, inside is more. */
  const lay = (cell: number, x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number) => number, shade: (x: number, y: number, d: number) => number, hue: number, own: number) => {
    const ox = (cell & 1) * CELL, oy = (cell >> 1) * CELL;
    for (let y = Math.max(1, Math.floor(y0)); y <= Math.min(CELL - 2, y1); y++) for (let x = Math.max(1, Math.floor(x0)); x <= Math.min(CELL - 2, x1); x++) {
      const d = f(x, y); if (d < -SOFT) continue; const i = ((oy + y) * LEAVES + ox + x) * 4, a = Math.max(0, Math.min(255, 128 + d / SOFT * 127));
      if (d > -0.4) { px[i] = Math.max(0, Math.min(255, shade(x, y, d) * 255)); px[i + 1] = hue * 255; px[i + 2] = own * 255; } else px[i] = px[i]! * (1 - 0.45 * (1 + d / SOFT));
      if (a > px[i + 3]!) px[i + 3] = a;
    }
  };
  const stick = (cell: number, ax: number, ay: number, bx: number, by: number, r: number, light = 0.24) => { const ux = bx - ax, uy = by - ay, l2 = ux * ux + uy * uy || 1; lay(cell, Math.min(ax, bx) - 6, Math.min(ay, by) - 6, Math.max(ax, bx) + 6, Math.max(ay, by) + 6, (x, y) => { const t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / l2)); return r * (1 - t * 0.4) - Math.hypot(x - ax - ux * t, y - ay - uy * t); }, () => light, 0.6, 0); };
  /** A leaf from its stalk: which way, how long, how wide; ribs and one half darker than the other. */
  const leaf = (cell: number, cx: number, cy: number, a: number, L: number, wide: number, light: number, hue: number, wavy = 0) => {
    const c = Math.cos(a), s = Math.sin(a), W = L * wide, curl = (rnd() - 0.5) * 0.4, R = L + SOFT;
    lay(cell, cx - R, cy - R, cx + R, cy + R, (x, y) => {
      const u = ((x - cx) * c + (y - cy) * s) / L, v = Math.abs(-(x - cx) * s + (y - cy) * c - curl * L * u * u); if (u < 0 || u > 1) return u < 0 ? Math.max(u * L, -SOFT) - v * 0.4 : (1 - u) * L - v * 0.4;
      return (W * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.66))), 0.8) * (1 + wavy * Math.sin(u * 26 + v)) - v) * 0.85;
    }, (x, y, d) => { const u = ((x - cx) * c + (y - cy) * s) / L, v = -(x - cx) * s + (y - cy) * c - curl * L * u * u, side = Math.abs(((Math.abs(v) / W + u * 5.5) % 1) - 0.5); return light * (v > 0 ? 1.14 : 0.84) + Math.exp(-v * v / 0.9) * 0.24 + (side < 0.09 ? 0.08 : 0) - Math.max(0, 1.3 - d) * 0.06; }, hue, 0);
  };
  // 0: small leaves on a twig that forks.
  { const at: [number, number, number, number][] = []; let x = CELL * 0.5, y = CELL * 0.98; for (let j = 0; j < 5; j++) { const X = x + (rnd() - 0.5) * 16, Y = y - 18 - rnd() * 4; stick(0, x, y, X, Y, 1.4); at.push([X, Y, -Math.PI / 2 + (rnd() - 0.5), 18 + rnd() * 6]); if (j > 0) for (const s of [-1, 1]) { const a = -Math.PI / 2 + s * (0.8 + rnd() * 0.5), l = (30 + rnd() * 14) * (1 - j * 0.10), bx = X + Math.cos(a) * l, by = Y + Math.sin(a) * l; stick(0, X, Y, bx, by, 1.1); for (let i = 1; i <= 4; i++) { const t = i / 4; at.push([X + (bx - X) * t, Y + (by - Y) * t, i === 4 ? a : a + (i % 2 ? 1 : -1) * (0.8 + rnd() * 0.5), 15 + rnd() * 8]); } } x = X; y = Y; }
    at.sort(() => rnd() - 0.5); for (const [ax, ay, a, l] of at) leaf(0, ax, ay, a, l, 0.36 + rnd() * 0.10, 0.34 + rnd() * 0.34, rnd() * 0.8); }
  // 1: a tuft of grass.
  for (let i = 0; i < 17; i++) { const k = i / 16, from = CELL * (0.32 + 0.36 * rnd()), lean = (rnd() - 0.5) * 1.5 + (from / CELL - 0.5) * 2.2, tall = CELL * (0.45 + 0.50 * rnd()) * (1 - Math.abs(lean) * 0.22), light = 0.26 + 0.42 * k, dry = rnd() < 0.25 ? 0.9 : rnd() * 0.5, W = 4.2 + rnd() * 1.8;
    lay(1, 0, 0, CELL, CELL, (x, y) => { const t = (CELL - 2 - y) / tall; if (t < 0) return -9; const mid = from + lean * tall * 0.52 * t * t; return t > 1 ? -9 : (W * (1 - t * t) - Math.abs(x - mid)) * 0.9; }, (_x, y) => light * (0.55 + 0.55 * (CELL - y) / tall), dry, 0); }
  // 2: a broad leaf by itself, with a crumpled edge.
  leaf(2, CELL * 0.5, CELL * 0.99, -Math.PI / 2, CELL * 0.95, 0.42, 0.44, 0.25, 0.10);
  for (let i = 0; i < 9; i++) { const u = 0.16 + i * 0.085, y = CELL * (0.99 - u * 0.95), l = CELL * 0.38 * Math.sin(Math.PI * Math.pow(u, 0.66)); for (const s of [-1, 1]) { const ax = CELL * 0.5, bx = ax + s * l, by = y - l * 0.62; lay(2, Math.min(ax, bx), by, Math.max(ax, bx), y, (x, Y) => { const t = Math.abs(x - ax) / l, q = y + (by - y) * t; return 0.9 - Math.abs(Y - q); }, () => 0.66, 0.4, 0); } }
  // 3: open flowers, three large and some small, on their stalks.
  for (const [cx, cy, R, n] of [[0.36, 0.30, 0.17, 6], [0.68, 0.42, 0.15, 7], [0.44, 0.62, 0.13, 6], [0.76, 0.16, 0.08, 5], [0.20, 0.50, 0.08, 5], [0.62, 0.72, 0.07, 5]] as const) { const X = cx * CELL, Y = cy * CELL, r = R * CELL; stick(3, X, Y, CELL * 0.5 + (cx - 0.5) * 24, CELL * 0.98, 1.2); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + cx * 9, px_ = X + Math.cos(a) * r * 0.52, py = Y + Math.sin(a) * r * 0.52, light = 0.42 + 0.22 * ((i * 0.618) % 1); lay(3, px_ - r, py - r, px_ + r, py + r, (x, y) => r * 0.52 - Math.hypot(x - px_, y - py), (x, y, d) => light + 0.26 * Math.hypot(x - X, y - Y) / r - Math.max(0, 1.5 - d) * 0.07, 0.2, 1); } lay(3, X - r, Y - r, X + r, Y + r, (x, y) => r * 0.24 - Math.hypot(x - X, y - Y), () => 0.55, 1, 0.1); }
  return px;
}
