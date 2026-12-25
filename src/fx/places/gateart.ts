/** What stands at the Sea Gate and is made in code: three great leaves of oak between stone piers, the capstans that lift them, the high stone, and the fish. */
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../../core/math.ts';
import { part, type Stuff } from '../nights/props.ts';

const OAK: Stuff = { c: [0.082, 0.062, 0.042], rough: 0.72, metal: 0 }, WET: Stuff = { c: [0.040, 0.046, 0.030], rough: 0.38, metal: 0 }, IRON: Stuff = { c: [0.090, 0.075, 0.066], rough: 0.48, metal: 0.55 }, BRASS: Stuff = { c: [0.62, 0.40, 0.15], rough: 0.35, metal: 0.6 }, WORN: Stuff = { c: [0.24, 0.175, 0.105], rough: 0.5, metal: 0 };
const all = (list: BufferGeometry[]) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))!;
/** Knocks the corners about, so that nothing is quite square. */
function rough(g: BufferGeometry, rng: Rng, by: number) { const p = g.getAttribute('position'); const seen = new Map<string, [number, number, number]>(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; let d = seen.get(k); if (!d) seen.set(k, (d = [rng.range(-by, by), rng.range(-by, by), rng.range(-by, by)])); p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]); } const f = g.toNonIndexed(); f.computeVertexNormals(); return f; }
const stone = (rng: Rng, y = 1): Stuff => { const k = rng.range(0.8, 1.15), green = y < 0.9 ? 0.75 : 1; return { c: [0.215 * k * green, 0.215 * k, 0.205 * k * green], rough: y < 0.9 ? 0.45 : 0.85, metal: 0 }; };

/** One leaf, 3.7 wide and 3.6 high, its foot at the origin. */
export function leafGeometry(): BufferGeometry {
  const rng = new Rng(5), list: BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) { const x = (i - 3.5) * 0.46; for (const [y0, y1, s] of [[0, 1.0, WET], [1.0, 3.6, OAK]] as const) { const k = rng.range(0.8, 1.25); list.push(part(rough(new BoxGeometry(0.445, y1 - y0, 0.18).translate(x, (y0 + y1) / 2, rng.range(-0.02, 0.02)), rng, 0.008), { ...s, c: [s.c[0] * k, s.c[1] * k, s.c[2] * k] })); } }
  for (const y of [0.45, 1.75, 3.1]) { list.push(part(new BoxGeometry(3.66, 0.2, 0.07).translate(0, y, 0.12), IRON)); for (let i = 0; i < 8; i++) list.push(part(new SphereGeometry(0.05, 6, 4).translate((i - 3.5) * 0.46, y, 0.165), IRON)); }
  // The chain it hangs by, and a ring to it.
  list.push(part(new TorusGeometry(0.2, 0.05, 6, 12).translate(0, 3.68, 0.02), IRON));
  for (let i = 0; i < 7; i++) list.push(part(new TorusGeometry(0.10, 0.03, 5, 8).scale(0.75, 1.25, 1).rotateY(i % 2 ? Math.PI / 2 : 0).translate(0, 3.95 + i * 0.2, 0.02), IRON));
  return all(list);
}
/** Four piers and what lies across them. Its middle is at the origin, and it is looked at from +z. */
export function sluiceGeometry(): BufferGeometry {
  const rng = new Rng(9), list: BufferGeometry[] = [];
  for (const x of [-6, -2, 2, 6]) {
    for (let k = 0; k < 6; k++) { const y = k * 0.75 + 0.37 - 0.4, w = 0.62 - k * 0.012 + (k === 0 ? 0.14 : 0); list.push(part(rough(new BoxGeometry(w * (x % 6 ? 1 : 1.5), 0.73, 1.25 + (k === 0 ? 0.3 : 0), 2, 1, 2).translate(x + (x === 6 ? 0.2 : x === -6 ? -0.2 : 0), y, 0), rng, 0.028), stone(rng, y))); }
    list.push(part(rough(new BoxGeometry(0.95, 0.22, 1.5).translate(x, 4.1, 0), rng, 0.02), stone(rng)));
  }
  list.push(part(rough(new BoxGeometry(13.6, 0.4, 0.5, 8, 1, 1).translate(0, 4.42, 0.2), rng, 0.02), OAK), part(rough(new BoxGeometry(13.6, 0.4, 0.4, 8, 1, 1).translate(0, 4.42, -0.42), rng, 0.02), OAK));
  for (const x of [-4, 0, 4]) { list.push(part(new CylinderGeometry(0.26, 0.26, 1.1, 10).rotateZ(Math.PI / 2).translate(x, 4.85, 0), WORN)); for (const s of [-1, 1]) { list.push(part(new CylinderGeometry(0.52, 0.52, 0.1, 14).rotateZ(Math.PI / 2).translate(x + s * 0.6, 4.85, 0), IRON)); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; list.push(part(new BoxGeometry(0.1, 0.12, 0.1).rotateX(-a).translate(x + s * 0.6, 4.85 + Math.cos(a) * 0.56, Math.sin(a) * 0.56), IRON)); } } }
  return all(list);
}
/** A capstan with eight bars: a barrel of whelps that the chain bites into, a head with a square hole for each bar, and brass where hands go. */
export function wheelGeometry(): BufferGeometry {
  const rng = new Rng(27), list: BufferGeometry[] = [], shade = (s: Stuff, k: number): Stuff => ({ ...s, c: [s.c[0] * k, s.c[1] * k, s.c[2] * k] }), ring = (r: number, w: number, y0: number, y1: number, n: number, s: Stuff) => part(new LatheGeometry([[r - w, y0], [r, y0 + 0.012], [r + 0.006, (y0 + y1) / 2], [r, y1 - 0.012], [r - w, y1]].map(([x, y]) => new Vector2(x!, y!)), n), s);
  list.push(part(new CylinderGeometry(0.29, 0.37, 0.80, 16).translate(0, 0.60, 0), WET));
  for (let i = 0; i < 10; i++) {
    // A whelp: a rib of oak, thick at the foot, hollowed where the chain has run for two hundred years.
    const g = new BoxGeometry(0.135, 0.78, 0.13, 1, 7, 1), p = g.getAttribute('position'), k = rng.range(0.75, 1.3);
    for (let q = 0; q < p.count; q++) { const y = p.getY(q), out = p.getZ(q) > 0; p.setXYZ(q, p.getX(q) * (out ? 0.78 : 1.1), y, p.getZ(q) + 0.345 - y * 0.075 - (out ? 0.040 * Math.exp(-(((y + 0.10) / 0.16) ** 2)) : 0) + rng.range(-0.004, 0.004)); }
    g.computeVertexNormals(); list.push(part(g.rotateY(i / 10 * 6.283).translate(0, 0.60, 0), shade(OAK, k * 1.35)));
  }
  list.push(ring(0.455, 0.05, 0.235, 0.315, 24, IRON), ring(0.405, 0.05, 0.90, 0.965, 24, IRON));
  // The chain, three times round, link by link.
  for (let i = 0; i < 48; i++) { const a = i / 16 * 6.283, y = 0.42 + i / 48 * 0.27, r = 0.442 - (y - 0.55) * 0.05; list.push(part(new TorusGeometry(0.060, 0.021, 5, 9).scale(1.55, 1, 1).rotateX(i % 2 ? Math.PI / 2 * 0.86 : 0.18).rotateY(0).translate(0, y, r).rotateY(a), IRON)); }
  // Its head: two rounds of elm with the sockets between them, banded.
  list.push(part(new LatheGeometry([[0.0001, 0.965], [0.46, 0.965], [0.505, 0.985], [0.515, 1.03], [0.0001, 1.03]].map(([x, y]) => new Vector2(x!, y!)), 26), shade(OAK, 1.7)), part(new LatheGeometry([[0.0001, 1.13], [0.515, 1.13], [0.52, 1.175], [0.485, 1.205], [0.30, 1.225], [0.0001, 1.23]].map(([x, y]) => new Vector2(x!, y!)), 26), WORN), ring(0.528, 0.02, 1.135, 1.175, 26, IRON), ring(0.524, 0.02, 0.985, 1.025, 26, IRON));
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * 6.283; list.push(part(new BoxGeometry(0.24, 0.10, 0.36).translate(0, 1.08, 0.32).rotateY(a), shade(OAK, 1.2)), part(new SphereGeometry(0.022, 7, 5).scale(1, 0.7, 1).translate(0, 1.215, 0.44).rotateY(a), IRON)); }
  list.push(part(new LatheGeometry([[0.26, 1.215], [0.265, 1.245], [0.20, 1.27], [0.13, 1.315], [0.055, 1.345], [0.0001, 1.35]].map(([x, y]) => new Vector2(x!, y!)), 18), BRASS));
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.283, bar = new CylinderGeometry(0.034, 0.050, 1.02, 8, 5).rotateX(Math.PI / 2), p = bar.getAttribute('position'), k = rng.range(0.85, 1.2); for (let q = 0; q < p.count; q++) p.setY(q, p.getY(q) + 0.010 * Math.sin(p.getZ(q) * 5 + i)); bar.computeVertexNormals();
    list.push(part(bar.translate(0, 1.08, 0.90).rotateY(a), shade(WORN, k)));
    for (let q = 0; q < 6; q++) list.push(part(new TorusGeometry(0.041, 0.0095, 4, 9).translate(0, 1.08, 1.06 + q * 0.018).rotateY(a), { c: [0.20, 0.155, 0.095], rough: 0.9, metal: 0, as: 0 }));   // cord, where it is held
    list.push(part(new LatheGeometry([[0.0001, 0.17], [0.030, 0.165], [0.047, 0.13], [0.040, 0.08], [0.044, 0.02], [0.040, 0.0]].map(([x, y]) => new Vector2(x!, y!)), 9).rotateX(Math.PI / 2).translate(0, 1.08, 1.27).rotateY(a), BRASS));
  }
  return all(list);
}
/** What a capstan stands on: it does not turn. A drum of cut stone, and round it the way that feet have gone, each slab worn down in its middle. */
export function footGeometry(): BufferGeometry {
  const rng = new Rng(21), list: BufferGeometry[] = [];
  /** A piece of a ring, its top in a net, rounded at its edges. */
  const slab = (r0: number, r1: number, a0: number, a1: number, y0: number, y1: number, worn: number) => {
    const U = 6, V = 4, D = 2, at: number[] = [], idx: number[] = [], W = V + D, k = rng.range(0.70, 1.2), warm = rng.range(-0.008, 0.016), lean = rng.range(-0.015, 0.015);
    for (let v = 0; v <= W; v++) for (let u = 0; u <= U; u++) {
      const q = Math.min(1, v / V), t = a0 + (a1 - a0) * u / U, edge = Math.min(Math.min(u, U - u) / U * (a1 - a0) * r1, v <= V ? Math.min(q, 1 - q) * (r1 - r0) : 0), r = r0 + (r1 - r0) * q + (v > V ? 0.012 : 0), y = v > V ? y1 - 0.02 - (y1 - y0) * (v - V) / D : y1 + lean * (u / U - 0.5) - 0.026 * Math.exp(-edge / 0.03) - worn * Math.exp(-(((q - 0.5) / 0.28) ** 2)) + rng.range(-0.004, 0.004);
      at.push(Math.sin(t) * r, y, Math.cos(t) * r);
    }
    for (let v = 0; v < W; v++) for (let u = 0; u < U; u++) { const o = v * (U + 1) + u; idx.push(o, o + U + 1, o + 1, o + 1, o + U + 1, o + U + 2); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(idx); g.computeVertexNormals();
    list.push(part(g, { c: [(0.175 + warm) * k, 0.178 * k, (0.172 - warm) * k], rough: worn > 0.01 ? 0.46 : 0.7, metal: 0, as: 2 }));
  };
  const round = (n: number, r0: number, r1: number, y0: number, y1: number, worn: number, gap: number) => { let a = rng.range(0, 1); const end = a + 6.2832; for (let i = 0; i < n; i++) { const w = i === n - 1 ? end - a : 6.2832 / n * rng.range(0.82, 1.18); slab(r0, r1, a + gap / r1, a + w - gap / r1, y0, y1 + rng.range(-0.012, 0.008), worn); a += w; } };
  round(9, 0.30, 0.90, -0.05, 0.255, 0, 0.010); round(14, 1.42, 1.98, -0.06, 0.075, 0.030, 0.014);
  list.push(part(new CylinderGeometry(0.33, 0.33, 0.05, 20).translate(0, 0.245, 0), WET));
  // The pawl that keeps it from running back, on its bolt.
  list.push(part(new BoxGeometry(0.10, 0.07, 0.46).rotateX(0.10).translate(0.62, 0.30, 0.20), IRON), part(new CylinderGeometry(0.055, 0.065, 0.12, 9).translate(0.62, 0.30, 0.38), IRON));
  return all(list);
}
/** The high stone: two steps, and a top worn hollow by whoever stood there and looked for boats. Its middle is at the origin. */
export function stoneGeometry(): BufferGeometry {
  const rng = new Rng(33), list: BufferGeometry[] = [];
  /** A stone of a ring: its top and its outer face in a net of a hand's breadth, worn round along every edge, darker in the joints, weed as high as the tide goes. */
  const course = (n: number, r0: number, r1: number, y0: number, y1: number, shift: number) => { let a = shift; for (let i = 0; i < n; i++) {
    const wide = 6.2832 / n * (i === n - 1 ? (shift + 6.2832 - a) * n / 6.2832 : rng.range(0.78, 1.22)), a0 = a + 0.012 / r1, a1 = (a += wide) - 0.012 / r1, U = Math.max(4, Math.round((a1 - a0) * r1 / 0.10)), V = Math.max(2, Math.round((r1 - r0) / 0.11)), D = 4, sunk = rng.range(-0.022, 0.014), k = rng.range(0.72, 1.22), warm = rng.range(-0.008, 0.020), lean = rng.range(-0.02, 0.02), chip = rng.chance(0.4) ? rng.range(a0, a1) : 99;
    const at: number[] = [], idx: number[] = [], g = new BufferGeometry(), W = V + D;
    for (let v = 0; v <= W; v++) for (let u = 0; u <= U; u++) {
      const t = a0 + (a1 - a0) * u / U, q = Math.min(1, v / V), side = Math.min(u, U - u) / U * (a1 - a0) * r1, out = v <= V ? (1 - q) * (r1 - r0) : 0, down = v > V ? (v - V) / D : 0, near = Math.min(side, v <= V ? Math.min(out, v / V * (r1 - r0)) : 9), wave = Math.sin(t * r1 * 7 + v * 1.9 + i) * 0.006 + Math.sin(t * r1 * 15 - v * 2.3) * 0.004, bite = Math.abs(t - chip) * r1 < 0.12 && out < 0.05 ? 0.045 : 0;
      const r = r0 + (r1 - r0) * q - (out < 0.01 && down === 0 ? 0.022 : 0) - bite * (1 - down) + (down > 0 ? wave * 1.6 : 0), y = down > 0 ? y1 + sunk - 0.03 - (y1 - y0 - 0.03) * down : y1 + sunk + wave + lean * (t - a0) * r1 - 0.030 * Math.exp(-near / 0.035) - bite * 0.6;
      at.push(Math.sin(t) * r, y, Math.cos(t) * r);
    }
    for (let v = 0; v < W; v++) for (let u = 0; u < U; u++) { const o = v * (U + 1) + u; idx.push(o, o + U + 1, o + 1, o + 1, o + U + 1, o + U + 2); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setIndex(idx); g.computeVertexNormals();
    list.push(part(g, (x, y, z) => {
      const r = Math.hypot(x, z), t = Math.atan2(x, z), fold = (v: number) => { while (v < a0 - 1) v += 6.2832; while (v > a1 + 1) v -= 6.2832; return v; }, f = fold(t), edge = Math.min(Math.abs(f - a0) * r1, Math.abs(a1 - f) * r1, Math.abs(r - r0) + 0.02), joint = 1 - 0.55 * Math.exp(-edge / 0.045), grain = 0.86 + 0.16 * Math.sin(x * 23 + z * 9 + i) * Math.sin(z * 27 - x * 11) + 0.10 * Math.sin(x * 61 - z * 43);
      const weed = Math.max(0, Math.min(1, (0.50 - y) * 2.2 + 0.32 * Math.sin(t * 9 + i) * Math.sin(t * 4.1) + (1 - joint) * 0.7)), wet = y < 0.5 ? 0.40 : 0.62, m = k * joint * grain; return { c: [(0.150 + warm) * m * (1 - weed) + 0.030 * weed * grain, 0.154 * m * (1 - weed) + 0.046 * weed * grain, (0.152 - warm) * m * (1 - weed) + 0.018 * weed * grain], rough: wet, metal: 0 };
    }));
  } };
  course(11, 1.52, 2.42, -0.1, 0.47, 0.2); course(8, 0.72, 1.74, 0.40, 0.95, 0.55); course(5, 0.02, 0.73, 0.70, 0.93, 0.1);
  // Somebody cut nine strokes into it: one for every year she looked, and then did not go on.
  for (let i = 0; i < 9; i++) list.push(part(new BoxGeometry(0.035, 0.012, 0.26).rotateY(0.1 * (i % 2)).translate((i - 4) * 0.11, 0.972, 1.2), { c: [0.05, 0.05, 0.05], rough: 1, metal: 0 }));
  return all(list);
}
export function fishGeometry(): BufferGeometry {
  const silver: Stuff = { c: [0.50, 0.58, 0.62], rough: 0.24, metal: 0.35 }, dark: Stuff = { c: [0.12, 0.17, 0.18], rough: 0.3, metal: 0.2 }, list: BufferGeometry[] = [];
  list.push(part(new SphereGeometry(0.2, 12, 8).scale(0.42, 0.62, 1.5), (_x, y) => (y > 0.05 ? dark : silver)), part(new CylinderGeometry(0.0, 0.16, 0.22, 3).rotateX(Math.PI / 2).scale(0.2, 1.2, 1).translate(0, 0, -0.36), dark), part(new SphereGeometry(0.022, 6, 5).translate(0.068, 0.04, 0.2), { c: [0.02, 0.02, 0.02], rough: 0.2, metal: 0 }));
  list.push(part(new SphereGeometry(0.022, 6, 5).translate(-0.068, 0.04, 0.2), { c: [0.02, 0.02, 0.02], rough: 0.2, metal: 0 }));
  return all(list);
}
