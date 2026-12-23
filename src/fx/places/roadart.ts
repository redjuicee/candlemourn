/** What stands on the Long Way Home and is made in code: the finger post and its arms, Tobit's cart, and the houses at the top of the hill. */
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry, TorusGeometry } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../../core/math.ts';
import { STEP } from '../../world/roadnet.ts';
import { part, type Stuff } from '../nights/props.ts';

const OAK: Stuff = { c: [0.120, 0.086, 0.054], rough: 0.78, metal: 0 }, DARK: Stuff = { c: [0.066, 0.048, 0.034], rough: 0.82, metal: 0 }, IRON: Stuff = { c: [0.090, 0.082, 0.078], rough: 0.5, metal: 0.5 }, PAINT: Stuff = { c: [0.27, 0.245, 0.195], rough: 0.7, metal: 0 };
const TIN: Stuff = { c: [0.34, 0.33, 0.32], rough: 0.36, metal: 0.7 }, COPPER: Stuff = { c: [0.46, 0.20, 0.085], rough: 0.36, metal: 0.6 }, RED: Stuff = { c: [0.36, 0.062, 0.040], rough: 0.9, metal: 0 }, CREAM: Stuff = { c: [0.52, 0.45, 0.32], rough: 0.92, metal: 0 }, CLOTH: Stuff = { c: [0.10, 0.13, 0.19], rough: 0.95, metal: 0 }, STONE: Stuff = { c: [0.20, 0.20, 0.19], rough: 0.9, metal: 0 };
const all = (list: BufferGeometry[]) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))!;
const box = (w: number, h: number, d: number, x: number, y: number, z: number, s: Stuff, turn = 0, lean = 0) => part(new BoxGeometry(w, h, d).rotateZ(lean).rotateY(turn).translate(x, y, z), s);
/** A flat shape with a thickness: `pts` go round it against the clock in x and y; it is `thick` along z, its middle at 0. */
function plate(pts: readonly (readonly [number, number])[], thick: number): BufferGeometry {
  const v: number[] = [], put = (x: number, y: number, z: number) => v.push(x, y, z), h = thick / 2, n = pts.length;
  for (let i = 1; i < n - 1; i++) { for (const k of [0, i, i + 1]) put(pts[k]![0], pts[k]![1], h); for (const k of [0, i + 1, i]) put(pts[k]![0], pts[k]![1], -h); }
  for (let i = 0; i < n; i++) { const a = pts[i]!, b = pts[(i + 1) % n]!; put(a[0], a[1], h); put(a[0], a[1], -h); put(b[0], b[1], -h); put(a[0], a[1], h); put(b[0], b[1], -h); put(b[0], b[1], h); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); return g;
}

/** Sixteen metres of what lies beyond the hedges, seen by nobody but in passing: hummocks and a few stones. It takes the colour it brings; its edges are level, so that one goes on in the next. */
export function beyondGeometry(): BufferGeometry {
  const rng = new Rng(61), g = new PlaneGeometry(16, 16, 16, 16).rotateX(-Math.PI / 2), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), edge = Math.max(Math.abs(x), Math.abs(z)) > 7.9; p.setY(i, edge ? 0 : rng.range(-0.05, 0.16)); if (!edge) { p.setX(i, x + rng.range(-0.3, 0.3)); p.setZ(i, z + rng.range(-0.3, 0.3)); } }
  const flat = g.toNonIndexed(); flat.computeVertexNormals();
  const list = [part(flat, (x, _y, z) => { const k = 0.8 + 0.25 * Math.sin(x * 1.3 + z * 0.4) * Math.sin(z * 1.1 - x * 0.7); return { c: [k, k, k], rough: 0.97, metal: 0, own: 1 }; })];
  for (let i = 0; i < 46; i++) { const s = rng.range(0.08, 0.26); list.push(part(new SphereGeometry(s, 5, 4).scale(1.3, 0.7, 1).rotateY(rng.range(0, 6)).translate(rng.range(-7.5, 7.5), 0, rng.range(-7.5, 7.5)), { c: [1.5, 1.45, 1.4], rough: 0.95, metal: 0, own: 1 })); }
  return all(list);
}

/** What the hill at the end is made of, under its floor and its hedges: it begins at the origin and goes up towards -z as fast as the floor does (STEP in world/roadnet.ts), and falls away to both hands and behind. */
export function moundGeometry(): BufferGeometry {
  const rng = new Rng(77), W = 14, L = 27, g = new PlaneGeometry(1, 1, 18, 18).rotateX(-Math.PI / 2), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, back = (0.5 - p.getZ(i)) * L, side = Math.abs(u) * W, high = STEP / 2 * Math.min(back, 19) - 0.16, falls = Math.max(0, Math.min(1, (side - 9.4) / 4.4, 1), (back - 20.5) / 6.3), k = falls * falls * (3 - 2 * falls);
    p.setXYZ(i, u * W + (side > 9.6 ? rng.range(-0.3, 0.3) : 0), high * (1 - k) - 0.3 * k + (k > 0.05 && k < 0.95 ? rng.range(-0.08, 0.08) : 0), -back);
  }
  const flat = g.toNonIndexed(); flat.computeVertexNormals();
  return part(flat, (x, _y, z) => { const c = 0.85 + 0.2 * Math.sin(x * 1.7 + z) * Math.sin(z * 1.3); return { c: [c, c, c], rough: 0.97, metal: 0, own: 1 }; });
}

/** How high the first arm is, and how much lower each other. */
export const ARM = { high: 2.42, lower: 0.36, long: 1.45 } as const;
/** The post, which has stood there longer than the road: a collar of stones, a cap with a ball on it. */
export function postGeometry(): BufferGeometry {
  const rng = new Rng(4), list: BufferGeometry[] = [part(new CylinderGeometry(0.085, 0.115, 2.75, 8).translate(0, 1.37, 0), OAK), part(new CylinderGeometry(0.13, 0.13, 0.07, 8).translate(0, 2.76, 0), DARK), part(new SphereGeometry(0.1, 10, 8).translate(0, 2.88, 0), PAINT)];
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + 0.2, s = rng.range(0.13, 0.2); list.push(part(new SphereGeometry(s, 6, 5).scale(1.2, 0.8, 1).translate(Math.sin(a) * 0.25, 0.05, Math.cos(a) * 0.25), STONE)); }
  return all(list);
}
/** One arm. It points along +z from the post, and its board stands on edge; the end is cut to a point. */
export function armGeometry(): BufferGeometry {
  const L = ARM.long, h = 0.16, board = plate([[-0.22, -h], [L - 0.17, -h], [L, 0], [L - 0.17, h], [-0.22, h]], 0.05).rotateY(-Math.PI / 2);
  const list = [part(board, PAINT)];
  // A dark line painted round the board, and the iron it hangs in.
  for (const s of [-1, 1]) for (const y of [-h + 0.022, h - 0.022]) list.push(part(new BoxGeometry(0.004, 0.014, L - 0.06).translate(s * 0.027, y, L / 2 - 0.12), DARK));
  list.push(box(0.09, 0.32, 0.05, 0, 0, 0.1, IRON), box(0.09, 0.32, 0.05, 0, 0, -0.1, IRON));
  return all(list);
}

/** Tobit's cart. Its long side is x, and what he has for sale hangs to +z. */
export function cartGeometry(): BufferGeometry {
  const rng = new Rng(12), list: BufferGeometry[] = [];
  list.push(box(2.7, 0.09, 1.1, 0, 0.84, 0, OAK));
  for (const z of [-0.55, 0.55]) list.push(box(2.75, 0.24, 0.05, 0, 0.98, z, z > 0 ? RED : OAK));
  for (const x of [-1.36, 1.36]) list.push(box(0.05, 0.24, 1.1, x, 0.98, 0, RED));
  for (const z of [-0.45, 0.45]) list.push(box(1.5, 0.08, 0.07, 1.9, 0.88, z, OAK, 0, -0.10), box(0.07, 0.86, 0.07, 1.15, 0.42, z, DARK));
  // Two wheels, red, with ten spokes.
  for (const z of [-0.68, 0.68]) {
    list.push(part(new TorusGeometry(0.58, 0.05, 6, 24).translate(-0.35, 0.62, z), DARK), part(new CylinderGeometry(0.11, 0.11, 0.2, 10).rotateX(Math.PI / 2).translate(-0.35, 0.62, z), IRON));
    for (let i = 0; i < 10; i++) list.push(part(new BoxGeometry(0.045, 0.54, 0.045).translate(0, 0.29, 0).rotateZ(i / 10 * 6.283).translate(-0.35, 0.62, z), RED));
  }
  // An awning in stripes on four poles, down towards whoever comes.
  for (const x of [-1.25, 1.25]) for (const z of [-0.5, 0.5]) list.push(box(0.05, 1.5, 0.05, x, 1.6 - (z > 0 ? 0.08 : 0), z, OAK));
  for (let i = 0; i < 10; i++) { const x = (i - 4.5) * 0.29, s = i % 2 ? RED : CREAM; list.push(part(new BoxGeometry(0.29, 0.025, 1.55, 1, 1, 3).rotateX(0.17).translate(x, 2.36, 0.12), s)); const drop = plate([[-0.145, 0], [-0.10, -0.15], [0, -0.2], [0.10, -0.15], [0.145, 0]].reverse() as [number, number][], 0.02).rotateY(Math.PI).translate(x, 2.23, 0.885); list.push(part(drop, s)); }
  list.push(box(2.6, 0.04, 0.04, 0, 2.05, 0.52, DARK));
  // Pans and a kettle from the rail, coats at the back, boxes and jars on the boards, and a hat on the end.
  for (const [x, r, s] of [[-1.0, 0.17, COPPER], [-0.62, 0.13, TIN], [-0.3, 0.10, COPPER], [0.92, 0.15, TIN]] as const) list.push(part(new CylinderGeometry(r, r * 0.9, 0.06, 14).rotateX(Math.PI / 2).translate(x, 1.70 - r * 0.5, 0.54), s), box(0.025, 0.24, 0.02, x, 1.9, 0.54, s));
  list.push(part(new SphereGeometry(0.13, 10, 8).scale(1, 0.9, 1).translate(0.45, 1.68, 0.54), TIN), part(new TorusGeometry(0.1, 0.012, 5, 12).translate(0.45, 1.86, 0.54), DARK));
  for (let i = 0; i < 6; i++) { const k = rng.range(0.7, 1.3); list.push(part(new BoxGeometry(0.3, 0.95 * rng.range(0.85, 1.05), 0.1, 2, 4, 1).translate(-0.95 + i * 0.37, 1.55, -0.46), { ...(i % 3 === 1 ? RED : i % 3 === 2 ? OAK : CLOTH), c: (i % 3 === 1 ? RED : i % 3 === 2 ? OAK : CLOTH).c.map((c) => c * k) as [number, number, number] })); }
  for (const [x, w, y, h, s] of [[-1.05, 0.42, 1.03, 0.3, OAK], [-0.55, 0.34, 1.0, 0.24, DARK], [0.0, 0.46, 1.04, 0.32, OAK], [0.55, 0.3, 0.98, 0.2, CREAM]] as const) list.push(box(w, h, 0.36, x, y, 0.2, s, rng.range(-0.15, 0.15)));
  for (let i = 0; i < 5; i++) list.push(part(new CylinderGeometry(0.055, 0.06, 0.17, 8).translate(-0.12 + i * 0.13, 1.29, 0.2 + (i % 2) * 0.08), i % 2 ? COPPER : CREAM));
  list.push(part(new CylinderGeometry(0.11, 0.13, 0.16, 12).translate(1.12, 1.18, 0.1), CLOTH), part(new CylinderGeometry(0.22, 0.22, 0.02, 14).translate(1.12, 1.1, 0.1), CLOTH));
  // His lantern, at the corner.
  list.push(box(0.17, 0.03, 0.17, 1.25, 2.0, 0.62, IRON), box(0.13, 0.2, 0.13, 1.25, 1.88, 0.62, { c: [0.8, 0.6, 0.3], rough: 0.4, metal: 0, glow: 1.4 }), box(0.17, 0.03, 0.17, 1.25, 1.77, 0.62, IRON));
  return all(list);
}

/** The front of a small house, 4.1 m wide: its wall is at z = 0, all the rest behind it. The window and the light over the door glow by as much as the house is told to; the roof takes the colour it brings. */
export function houseGeometry(): BufferGeometry {
  const rng = new Rng(27), list: BufferGeometry[] = [], LIME: Stuff = { c: [0.30, 0.275, 0.225], rough: 0.95, metal: 0 }, ROOF: Stuff = { c: [1, 1, 1], rough: 0.95, metal: 0, own: 1 }, PANE: Stuff = { c: [0.05, 0.05, 0.055], rough: 0.25, metal: 0, glow: 1.75 }, DOOR: Stuff = { c: [0.075, 0.135, 0.115], rough: 0.7, metal: 0 };
  list.push(box(4.0, 2.7, 2.6, 0, 1.25, -1.3, LIME), box(4.06, 0.42, 0.08, 0, 0.12, 0.02, STONE));
  for (const x of [-1.96, -0.1, 1.96]) list.push(box(0.15, 2.65, 0.1, x, 1.3, 0.02, DARK)); list.push(box(4.1, 0.15, 0.1, 0, 2.55, 0.02, DARK));
  // The roof: two slopes with the ridge along the front, laid in courses that are nowhere quite straight, and a chimney.
  for (let k = 0; k < 6; k++) for (let i = 0; i < 6; i++) list.push(part(new BoxGeometry(0.79, 0.10, 0.50).rotateX(0.72).translate((i - 2.5) * 0.76, 2.52 + k * 0.265 + rng.range(-0.02, 0.02), 0.34 - k * 0.31 + rng.range(-0.02, 0.02)), ROOF));
  list.push(part(new BoxGeometry(4.6, 0.1, 2.5).rotateX(-0.72).translate(0, 3.35, -2.35), ROOF), part(new CylinderGeometry(0.13, 0.13, 4.6, 7).rotateZ(Math.PI / 2).translate(0, 4.13, -1.38), ROOF));
  for (const x of [-1.95, 1.95]) list.push(part(plate([[-1.3, 2.55], [1.3, 2.55], [0, 4.0]], 0.12).rotateY(Math.PI / 2).translate(x, 0, -1.3), LIME));
  list.push(box(0.5, 1.5, 0.5, 1.25, 4.05, -1.7, STONE), box(0.6, 0.12, 0.6, 1.25, 4.8, -1.7, STONE), part(new CylinderGeometry(0.11, 0.14, 0.28, 8).translate(1.25, 4.98, -1.7), RED));
  // A door with two steps before it, a bootscraper, and a light over it.
  list.push(box(0.95, 2.0, 0.08, -1.02, 1.0, 0.03, DOOR), box(1.18, 0.12, 0.14, -1.02, 2.36, 0.05, DARK)); for (const x of [-1.55, -0.49]) list.push(box(0.11, 2.3, 0.14, x, 1.15, 0.05, DARK));
  for (let i = 0; i < 4; i++) list.push(box(0.012, 1.9, 0.02, -1.36 + i * 0.23, 1.0, 0.075, DARK));
  list.push(box(0.86, 0.2, 0.05, -1.02, 2.16, 0.04, { ...PANE, glow: 1.3 }), part(new SphereGeometry(0.04, 8, 6).translate(-0.68, 1.0, 0.11), COPPER), box(1.25, 0.12, 0.5, -1.02, 0.06, 0.3, STONE));
  // A window of six panes, with a sill, a pot on it, and shutters.
  list.push(box(1.0, 0.95, 0.05, 0.95, 1.5, 0.03, PANE)); for (const x of [0.45, 0.785, 1.115, 1.45]) list.push(box(0.05, 1.0, 0.07, x, 1.5, 0.05, CREAM)); for (const y of [1.02, 1.5, 1.98]) list.push(box(1.05, 0.05, 0.07, 0.95, y, 0.05, CREAM));
  list.push(box(1.25, 0.07, 0.2, 0.95, 0.96, 0.1, OAK), part(new CylinderGeometry(0.09, 0.065, 0.15, 8).translate(1.25, 1.07, 0.13), RED), part(new SphereGeometry(0.12, 7, 5).translate(1.25, 1.2, 0.13), { c: [0.07, 0.13, 0.05], rough: 1, metal: 0 }));
  for (const x of [0.24, 1.66]) list.push(box(0.34, 1.0, 0.04, x, 1.5, 0.05, DOOR));
  return all(list);
}
