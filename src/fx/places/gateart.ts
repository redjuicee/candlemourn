/** What stands at the Sea Gate and is made in code: three great leaves of oak between stone piers, the capstans that lift them, the high stone, and the fish. */
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, type BufferGeometry } from 'three/webgpu';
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
/** A capstan with eight bars, brass where hands go. */
export function wheelGeometry(): BufferGeometry {
  const list: BufferGeometry[] = [];
  list.push(part(new CylinderGeometry(0.36, 0.44, 0.75, 14).translate(0, 0.62, 0), OAK), part(new CylinderGeometry(0.5, 0.52, 0.2, 16).translate(0, 1.08, 0), WORN), part(new CylinderGeometry(0.2, 0.34, 0.14, 12).translate(0, 1.24, 0), BRASS));
  for (const y of [0.34, 0.92]) list.push(part(new CylinderGeometry(0.455, 0.455, 0.07, 16).translate(0, y, 0), IRON));
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; list.push(part(new CylinderGeometry(0.04, 0.055, 1.05, 6).rotateX(Math.PI / 2).translate(0, 1.08, 0.88).rotateY(a), WORN), part(new CylinderGeometry(0.06, 0.06, 0.24, 7).rotateX(Math.PI / 2).translate(0, 1.08, 1.32).rotateY(a), BRASS)); }
  // Chain wound round it.
  for (let k = 0; k < 3; k++) list.push(part(new TorusGeometry(0.44, 0.045, 5, 18).rotateX(Math.PI / 2).translate(0, 0.5 + k * 0.11, 0), IRON));
  return all(list);
}
/** What a capstan stands on: it does not turn. */
export function footGeometry(): BufferGeometry {
  const rng = new Rng(21), list: BufferGeometry[] = [];
  list.push(part(rough(new CylinderGeometry(0.82, 0.95, 0.3, 9).translate(0, 0.12, 0), rng, 0.03), stone(rng)));
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; list.push(part(rough(new BoxGeometry(0.62, 0.1, 0.5).translate(0, 0.05, 1.7).rotateY(a), rng, 0.015), stone(rng))); }
  return all(list);
}
/** The high stone: two steps, and a top worn hollow by whoever stood there and looked for boats. Its middle is at the origin. */
export function stoneGeometry(): BufferGeometry {
  const rng = new Rng(33), list: BufferGeometry[] = [];
  const course = (n: number, r: number, y: number, h: number, deep: number) => { for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 6.283, w = 2 * r * Math.tan(Math.PI / n) * 0.97; list.push(part(rough(new BoxGeometry(w, h, deep, 2, 1, 1).translate(0, y + h / 2, r - deep / 2).rotateY(a), rng, 0.025), stone(rng, y))); } };
  course(12, 2.42, -0.1, 0.56, 0.9); course(9, 1.72, 0.44, 0.5, 0.95);
  list.push(part(rough(new CylinderGeometry(0.95, 1.0, 0.46, 9, 1).translate(0, 0.70, 0), rng, 0.02), stone(rng)));
  // Somebody cut nine strokes into it: one for every year she looked, and then did not go on.
  for (let i = 0; i < 9; i++) list.push(part(new BoxGeometry(0.035, 0.012, 0.26).rotateY(0.1 * (i % 2)).translate((i - 4) * 0.11, 0.945, 1.2), { c: [0.05, 0.05, 0.05], rough: 1, metal: 0 }));
  return all(list);
}
export function fishGeometry(): BufferGeometry {
  const silver: Stuff = { c: [0.50, 0.58, 0.62], rough: 0.24, metal: 0.35 }, dark: Stuff = { c: [0.12, 0.17, 0.18], rough: 0.3, metal: 0.2 }, list: BufferGeometry[] = [];
  list.push(part(new SphereGeometry(0.2, 12, 8).scale(0.42, 0.62, 1.5), (_x, y) => (y > 0.05 ? dark : silver)), part(new CylinderGeometry(0.0, 0.16, 0.22, 3).rotateX(Math.PI / 2).scale(0.2, 1.2, 1).translate(0, 0, -0.36), dark), part(new SphereGeometry(0.022, 6, 5).translate(0.068, 0.04, 0.2), { c: [0.02, 0.02, 0.02], rough: 0.2, metal: 0 }));
  list.push(part(new SphereGeometry(0.022, 6, 5).translate(-0.068, 0.04, 0.2), { c: [0.02, 0.02, 0.02], rough: 0.2, metal: 0 }));
  return all(list);
}
