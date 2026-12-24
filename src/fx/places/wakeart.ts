/** What stands on the green and is made in code: the lych gate, the bier with whoever it is under a sheet, one ring of the great candle, its foot, and a drip of wax. */
import { BoxGeometry, ConeGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry, TorusGeometry, type BufferGeometry } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../../core/math.ts';
import { part, type Stuff } from '../nights/props.ts';

const OAK: Stuff = { c: [0.105, 0.076, 0.050], rough: 0.74, metal: 0 }, WORN: Stuff = { c: [0.19, 0.135, 0.085], rough: 0.6, metal: 0 }, LINEN: Stuff = { c: [0.235, 0.22, 0.19], rough: 0.9, metal: 0 }, STONE: Stuff = { c: [0.21, 0.21, 0.205], rough: 0.85, metal: 0 };
const WAX: Stuff = { c: [0.46, 0.36, 0.22], rough: 0.42, metal: 0, glow: 0.55 }, POPPY: Stuff = { c: [0.42, 0.045, 0.03], rough: 0.6, metal: 0 }, IRON: Stuff = { c: [0.09, 0.078, 0.07], rough: 0.45, metal: 0.55 };
const all = (list: BufferGeometry[]) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))!;
/** How high one ring is, and what the first one stands on. */
export const RING = 0.19, FOOT = 0.62;

/** Four posts and a roof of stone slates, seen from +z; its middle at the origin, wide enough for four who carry. */
export function lychGeometry(): BufferGeometry {
  const rng = new Rng(4), list: BufferGeometry[] = [];
  for (const x of [-2.35, 2.35]) for (const z of [-1, 1]) {
    list.push(part(new BoxGeometry(0.5, 0.5, 0.5).translate(x, 0.25, z), STONE), part(new BoxGeometry(0.26, 2.5, 0.26).translate(x, 1.7, z), OAK));
    list.push(part(new BoxGeometry(0.14, 1, 0.14).rotateZ(x > 0 ? 0.75 : -0.75).translate(x - Math.sign(x) * 0.42, 2.62, z), OAK));
  }
  for (const z of [-1, 1]) list.push(part(new BoxGeometry(5.5, 0.24, 0.24).translate(0, 3.02, z), OAK));
  for (const x of [-2.35, 0, 2.35]) list.push(part(new BoxGeometry(0.2, 0.2, 2.6).translate(x, 3.2, 0), OAK), part(new BoxGeometry(0.16, 1.1, 0.16).translate(x, 3.8, 0), OAK));
  // Stone slates, small ones over large ones, split by hand: no two of a width or a colour, their lower edges dark and thick, moss creeping up from the eaves.
  for (const s of [-1, 1]) for (let c = 0; c < 8; c++) for (let x = -2.95 - rng.range(0, 0.2); x < 2.95;) {
    const up = c / 8, w = rng.range(0.24, 0.46) * (1.15 - up * 0.4), mx = Math.min(2.95, x + w / 2); x += w; if (rng.chance(0.012)) continue;
    const k = rng.range(0.55, 1.25), warm = rng.range(-0.012, 0.022), moss = Math.max(0, Math.sin(mx * 1.9 + s * 2) * 0.5 + 0.35 - up * 1.1 + rng.range(-0.25, 0.25)), tilt = rng.range(-0.05, 0.05);
    const g = new BoxGeometry(w * 0.97, 0.05, 0.40, 3, 1, 2), P = g.getAttribute('position'), own = rng.range(0, 6); for (let i = 0; i < P.count; i++) if (P.getZ(i) * s > 0.1) P.setZ(i, P.getZ(i) + Math.sin(P.getX(i) * 31 + own) * 0.022); g.computeVertexNormals();
    const y0 = 3.12 + up * 1.34 + rng.range(-0.012, 0.016), z0 = s * (1.62 - up * 1.52); g.rotateY(tilt).rotateX(s * 0.72).translate(mx, y0, z0);
    list.push(part(g, (px, py) => { const eave = py < y0 - 0.10 ? 0.45 : 1, m = Math.min(1, moss * (0.8 + 0.4 * Math.sin(px * 17 + own))), q = (v: number, t: number) => (v + (t - v) * m) * k * eave; return { c: [q(0.120 + warm, 0.050), q(0.116, 0.066), q(0.116 - warm, 0.026)], rough: 0.62 + m * 0.3, metal: 0 }; }));
  }
  list.push(part(new BoxGeometry(6, 0.14, 0.24).translate(0, 4.5, 0), STONE));
  return all(list);
}
/** Trestles, boards, a sheet, whoever it is, and poppies somebody picked. Lies along z, the head at -z; the candle stands beyond that. */
export function bierGeometry(): BufferGeometry {
  const list: BufferGeometry[] = [], rng = new Rng(8);
  for (const z of [-0.6, 0.9]) for (const x of [-0.36, 0.36]) list.push(part(new BoxGeometry(0.08, 0.7, 0.08).rotateZ(x > 0 ? 0.16 : -0.16).translate(x, 0.33, z), OAK));
  list.push(part(new BoxGeometry(0.92, 0.07, 2.2).translate(0, 0.68, 0.15), WORN), part(new BoxGeometry(1.0, 0.035, 2.06).translate(0, 0.73, 0.15), LINEN));
  for (const x of [-0.5, 0.5]) list.push(part(new BoxGeometry(0.03, 0.3, 2.04).translate(x, 0.6, 0.15), LINEN), part(new CylinderGeometry(0.035, 0.035, 2.9, 6).rotateX(Math.PI / 2).translate(x * 0.86, 0.66, 0.15), OAK));
  // One sheet over all of it: head, folded hands, feet, and what hangs over the sides.
  const sheet = new PlaneGeometry(1.06, 2.1, 22, 44).rotateX(-Math.PI / 2).translate(0, 0, 0.15), p = sheet.getAttribute('position'), hump = (v: number, at: number, w: number) => Math.exp(-(((v - at) / w) ** 2));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), wide = 0.17 + 0.17 * hump(z, -0.28, 0.32) + 0.06 * hump(z, 0.4, 0.5), high = 0.36 * hump(z, -0.68, 0.14) + 0.34 * hump(z, -0.2, 0.34) + 0.24 * hump(z, 0.4, 0.45) + 0.36 * hump(z, 1.0, 0.13);
    const fold = 0.012 * Math.sin(z * 17 + x * 9) * (0.4 + Math.abs(x) * 1.6), side = Math.max(0, Math.abs(x) - 0.46) * 1.9;
    p.setY(i, 0.755 + high * Math.exp(-((x / wide) ** 2) * 0.9) + fold - side); if (side > 0) p.setX(i, Math.sign(x) * (0.46 + (Math.abs(x) - 0.46) * 0.35));
  }
  sheet.computeVertexNormals(); list.push(part(sheet, (_x, y) => { const k = Math.min(1, 0.55 + Math.max(0, y - 0.76) * 1.9); return { ...LINEN, c: [LINEN.c[0]! * k, LINEN.c[1]! * k, LINEN.c[2]! * k] }; }));
  for (let i = 0; i < 7; i++) list.push(part(new SphereGeometry(0.055, 6, 5).scale(1, 0.6, 1).translate(rng.range(-0.16, 0.16), 1.1 + rng.range(-0.015, 0.01), rng.range(-0.36, -0.02)), POPPY));
  return all(list);
}
/** One ring of it: wax that ran over its edge while it was the top one. */
export function ringGeometry(): BufferGeometry {
  const list: BufferGeometry[] = [part(new CylinderGeometry(0.235, 0.25, RING, 18).translate(0, RING / 2, 0), WAX), part(new TorusGeometry(0.236, 0.034, 6, 18).rotateX(Math.PI / 2).translate(0, RING - 0.02, 0), WAX)], rng = new Rng(3);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + rng.range(-0.3, 0.3), l = rng.range(0.08, 0.2); list.push(part(new CylinderGeometry(0.03, 0.042, l, 6).translate(Math.sin(a) * 0.245, RING - l / 2, Math.cos(a) * 0.245), WAX)); }
  return all(list);
}
/** An iron dish on a stone, where the wax goes that is not needed. */
export function footGeometry(): BufferGeometry {
  return all([part(new CylinderGeometry(0.42, 0.5, 0.34, 8).translate(0, 0.15, 0), STONE), part(new CylinderGeometry(0.13, 0.2, 0.24, 10).translate(0, 0.42, 0), IRON), part(new CylinderGeometry(0.42, 0.28, 0.08, 18).translate(0, FOOT - 0.05, 0), IRON), part(new TorusGeometry(0.42, 0.025, 6, 18).rotateX(Math.PI / 2).translate(0, FOOT - 0.01, 0), IRON)]);
}
export function dripGeometry(): BufferGeometry { return all([part(new SphereGeometry(0.1, 10, 7).scale(1, 0.8, 1).translate(0, 0.08, 0), { ...WAX, glow: 1 }), part(new ConeGeometry(0.075, 0.14, 8).translate(0, 0.2, 0), { ...WAX, glow: 1 })]); }
