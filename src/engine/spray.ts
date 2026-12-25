/** Leaves of the Long Field and the Round: thorn, hedge, holly and poppies, as sprays cut out of one small picture that is drawn here while a night loads. The cards themselves are in the kit (tools/art/sprays.py), marked by a layer that no sheet has. */
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType } from 'three/webgpu';
import { float, max, mix, saturate, smoothstep, texture, vec3 } from 'three/tsl';

type N = any; // three's node types cannot be followed by hand; checked by eye and by the shader test
/** The layer a card carries in uv1.x. */
export const SPRAY = 16;
/** What has such cards. */
export const LEAFY = /^(hawthorn|thorn_bush|hedge_|bank_low|poppies|holly)/;
const CELL = 256, SIDE = CELL * 2, SOFT = 7;

/** r how light, g from a deep green to a yellow one, b how red, a how far inside its outline (128 is the edge). Three sprays of thorn and, last, a poppy from above. */
export function drawSprays(): Uint8Array {
  const px = new Uint8Array(SIDE * SIDE * 4); let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < px.length; i += 4) { px[i] = 96; px[i + 1] = 90; }
  /** Lays one shape over what is there. d: how far inside, in pixels; the shade of what lies under its rim goes down. */
  const lay = (ox: number, oy: number, x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number) => number, shade: (x: number, y: number, d: number) => number, hue: number, red: number) => {
    for (let y = Math.max(1, Math.floor(y0)); y <= Math.min(CELL - 2, y1); y++) for (let x = Math.max(1, Math.floor(x0)); x <= Math.min(CELL - 2, x1); x++) {
      const d = f(x, y); if (d < -SOFT) continue; const i = ((oy + y) * SIDE + ox + x) * 4, a = Math.max(0, Math.min(255, 128 + d / SOFT * 127));
      if (d > -0.5) { px[i] = Math.max(0, Math.min(255, shade(x, y, d) * 255)); px[i + 1] = hue * 255; px[i + 2] = red * 255; } else px[i] = px[i]! * (1 - 0.40 * (1 + d / SOFT));
      if (a > px[i + 3]!) px[i + 3] = a;
    }
  };
  const stick = (ox: number, oy: number, ax: number, ay: number, bx: number, by: number, r: number) => { const ux = bx - ax, uy = by - ay, l2 = ux * ux + uy * uy; lay(ox, oy, Math.min(ax, bx) - 9, Math.min(ay, by) - 9, Math.max(ax, bx) + 9, Math.max(ay, by) + 9, (x, y) => { const t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / l2)); return r * (1 - t * 0.4) - Math.hypot(x - ax - ux * t, y - ay - uy * t); }, () => 0.20, 0.75, 0.25); };
  const leaf = (ox: number, oy: number, cx: number, cy: number, a: number, L: number) => {
    const c = Math.cos(a), s = Math.sin(a), W = L * (0.34 + rnd() * 0.10), light = 0.34 + rnd() * 0.30, hue = Math.min(1, rnd() * 0.75 + (rnd() < 0.12 ? 0.3 : 0)), curl = (rnd() - 0.5) * 0.35, R = L + SOFT;
    lay(ox, oy, cx - R, cy - R, cx + R, cy + R, (x, y) => {
      const u = ((x - cx) * c + (y - cy) * s) / L, v0 = (-(x - cx) * s + (y - cy) * c) - curl * L * u * u, v = Math.abs(v0); if (u < 0 || u > 1) return u < 0 ? Math.max(u * L, -SOFT) - v * 0.4 : (1 - u) * L - v * 0.4;
      // Cut into lobes, as thorn is.
      const w = W * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.75) * (0.80 + 0.26 * Math.cos(u * 17 - 1.2)); return (w - v) * 0.85;
    }, (x, y, d) => { const u = ((x - cx) * c + (y - cy) * s) / L, v = (-(x - cx) * s + (y - cy) * c) - curl * L * u * u, rib = Math.exp(-v * v / 1.6), side = Math.exp(-((Math.abs(v) - ((u * 5) % 1) * W * 0.9) ** 2) / 1.2); return light * (v > 0 ? 1.12 : 0.82) + rib * 0.22 + side * 0.07 - Math.max(0, 1.6 - d) * 0.05; }, hue, 0);
  };
  for (let k = 0; k < 3; k++) {
    const ox = (k % 2) * CELL, oy = (k >> 1) * CELL, twigs: [number, number, number, number][] = []; let x = CELL * 0.5, y = CELL * 0.97;
    for (let j = 0; j < 5; j++) { const X = x + (rnd() - 0.5) * 34, Y = y - 36 - rnd() * 6; twigs.push([x, y, X, Y]); if (j > 0) for (const s of [-1, 1]) { const l = (46 + rnd() * 34) * (1 - j * 0.09), a = -Math.PI / 2 + s * (0.75 + rnd() * 0.45); twigs.push([X, Y, X + Math.cos(a) * l * 1.15, Y + Math.sin(a) * l]); } x = X; y = Y; }
    for (const t of twigs) stick(ox, oy, t[0], t[1], t[2], t[3], 1.9);
    const at: [number, number, number, number][] = [];
    for (const [ax, ay, bx, by] of twigs) { const a = Math.atan2(by - ay, bx - ax), l = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(l / 13)); for (let i = 1; i <= n; i++) { const t = i / n, s = i % 2 ? 1 : -1; at.push([ax + (bx - ax) * t, ay + (by - ay) * t, i === n ? a + (rnd() - 0.5) * 0.5 : a + s * (0.7 + rnd() * 0.6), 30 + rnd() * 16]); } }
    at.sort(() => rnd() - 0.5); for (const [ax, ay, a, L] of at) { const X = ax + Math.cos(a) * L, Y = ay + Math.sin(a) * L; if (X > 9 && X < CELL - 9 && Y > 9 && Y < CELL - 9) leaf(ox, oy, ax, ay, a, L); }
    // Haws, two and three together.
    for (let j = 0; j < (k === 1 ? 1 : 3); j++) { const cx = CELL * (0.28 + rnd() * 0.44), cy = CELL * (0.2 + rnd() * 0.5); for (let i = 0; i < 3; i++) { const X = cx + (rnd() - 0.5) * 20, Y = cy + (rnd() - 0.5) * 18, r = 5.6 + rnd() * 1.6; lay(ox, oy, X - 15, Y - 15, X + 15, Y + 15, (q, w) => r - Math.hypot(q - X, w - Y), (q, w, d) => 0.20 + d * 0.045 + (Math.hypot(q - X + 2, w - Y + 2) < 1.7 ? 0.45 : 0), 0.4, 1); } }
  }
  const ox = CELL, oy = CELL, mid = CELL / 2;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.3 + (i % 2) * 0.12, cx = mid + Math.cos(a) * 46, cy = mid + Math.sin(a) * 46, R = i < 2 ? 68 : 62; lay(ox, oy, 1, 1, CELL - 2, CELL - 2, (x, y) => { const q = Math.atan2(y - cy, x - cx); return R + 5 * Math.sin(q * 5 + i) + 3 * Math.sin(q * 13 + i * 2) - Math.hypot(x - cx, y - cy); }, (x, y, d) => { const r = Math.hypot(x - mid, y - mid), q = Math.atan2(y - mid, x - mid); return 0.26 + 0.24 * Math.min(1, r / 90) + 0.07 * Math.sin(q * 34 + Math.sin(r * 0.09) * 2) + 0.05 * Math.sin(r * 0.16 + q * 5) - Math.max(0, 5 - d) * 0.012; }, 0.2, 1); }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.3, cx = mid + Math.cos(a) * 24, cy = mid + Math.sin(a) * 24; lay(ox, oy, cx - 32, cy - 32, cx + 32, cy + 32, (x, y) => 17 - Math.hypot(x - cx, y - cy), () => 0.035, 0.2, 0.4); }
  for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 17 + (i % 3) * 6, X = mid + Math.cos(a) * r, Y = mid + Math.sin(a) * r; lay(ox, oy, X - 9, Y - 9, X + 9, Y + 9, (x, y) => 2.6 - Math.hypot(x - X, y - Y), () => 0.06, 0.5, 0.1); }
  lay(ox, oy, mid - 24, mid - 24, mid + 24, mid + 24, (x, y) => 13 - Math.hypot(x - mid, y - mid), (x, y) => 0.26 + 0.12 * Math.cos(Math.atan2(y - mid, x - mid) * 9), 0.75, 0);
  return px;
}

let drawn: DataTexture | null = null;
export function sprays(): DataTexture {
  if (drawn) return drawn;
  const t = new DataTexture(drawSprays(), SIDE, SIDE, RGBAFormat, UnsignedByteType); t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.name = 'sprays'; t.needsUpdate = true; return drawn = t;
}

export interface Leaf { /** 1 on a card */ is: N; colour: N; /** false where there is no leaf */ there: N }
/** For whoever draws the kit. `layer` is uv1.x, `tint` a card's own chance number, `st` its place in the picture. */
export function leafOf(layer: N, st: N, tint: N): Leaf {
  const is: N = layer.sub(SPRAY).abs().lessThan(0.5).select(float(1), float(0)), s: N = texture(sprays(), st).toVar();
  const hue: N = saturate(s.g.mul(0.75).add(tint.mul(0.45)).sub(0.10)), green: N = mix(vec3(0.030, 0.062, 0.014), vec3(0.175, 0.165, 0.032), hue), lit: N = max(s.r, 0.02);
  return { is, colour: mix(green, vec3(0.42, 0.020, 0.010), s.b).mul(lit.mul(2.5)).mul(mix(float(0.75), float(1.2), smoothstep(0.2, 0.9, tint))), there: s.a.greaterThan(0.47).or(is.lessThan(0.5)) };
}
