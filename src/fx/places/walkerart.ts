/**
 * Whoever is walked home, and what goes across the narrow places, made in code. All twelve walkers are one geometry and one draw: each part knows whose it
 * is, and the shader folds away what does not belong to the one an instance stands for. They walk, duck and sit down in the shader too. They look along +z.
 */
import { BoxGeometry, BufferAttribute, ConeGeometry, CylinderGeometry, IcosahedronGeometry, LatheGeometry, Mesh, SphereGeometry, TorusGeometry, Vector2, type BufferGeometry, type DataTexture, type Scene } from 'three/webgpu';
import { abs, atan, attribute, cos, float, fract, max, min, mix, sin, smoothstep, step, texture, transformNormalToView, varying, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Trail } from '../trails.ts';
import { Instances } from '../buffer.ts';
import { bare, calm, metal, relief } from '../../engine/matter.ts';
import { part, type Stuff } from '../nights/props.ts';
import type { Rgb } from '../palette.ts';
import { LeanMaterial } from '../../engine/shine.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** What each one's lantern burns like, by walker (the interface has the same in LIGHT_OF). */
export const LIGHTS: readonly Rgb[] = [[2.3, 1.0, 0.3], [2.4, 0.62, 0.22], [0.75, 1.7, 1.95], [0.55, 1.05, 2.3], [2.3, 1.5, 0.26], [1.8, 1.6, 1.25], [2.2, 0.95, 1.0], [2.0, 1.05, 0.42], [1.35, 0.8, 2.2], [2.3, 1.95, 0.55], [0.85, 1.85, 0.6], [1.35, 1.5, 1.75]];
/** How tall each is, 1 a grown man. */
export const TALL: readonly number[] = [0.95, 0.8, 0.94, 1.04, 0.97, 1.1, 0.96, 1.02, 1.05, 0.84, 0.98, 0.98];
/** Where the lantern of a grown man hangs, before anybody walks. */
export const LANTERN: Rgb = [-0.34, 0.86, 0.3];

/** Which limb: the height it turns about, how it swings (-1, 1; 0 not at all), how far it folds when they sit, how much of a skirt it is. */
type Limb = readonly [number, number, number, number];
const TRUNK: Limb = [0.85, 0, 0, 0], LEFT: Limb = [0.8, 1, -1.5, 0], RIGHT: Limb = [0.8, -1, -1.5, 0], ARM: Limb = [1.22, -0.7, -0.35, 0], HELD: Limb = [1.22, 0.12, 0, 0], SKIRT: Limb = [0.85, 0, 0, 1];
const lathe = (pts: readonly (readonly [number, number])[], n = 14) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), n);
const cloth = (c: Rgb, rough = 0.92): Stuff => ({ c, rough, metal: 0 });
const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, rz = 0) => new BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z);

/** Cloth that hangs: the same turned shape, in folds that are deeper the further down, dark in their valleys and muddy at the hem. What each corner gets of its colour goes along in `userData.fold`. */
const folded = (pts: readonly (readonly [number, number])[], folds = 9, deep = 0.085, n = 26, from = 0, wide = 6.28319): BufferGeometry => {
  const end = pts[pts.length - 1]!;
  const lo = Math.min(pts[0]![1], end[1]), hi = Math.max(pts[0]![1], end[1]), g = new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), n, from, wide), p = g.getAttribute('position'), f = new Float32Array(p.count), own = pts[0]![0] * 97 + lo * 31;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), down = (hi - y) / Math.max(0.01, hi - lo), w = Math.sin(a * folds + 1.1 * Math.sin(a * 2 + own) + down * 0.9), k = 1 + deep * (0.25 + 0.75 * down) * w; p.setXYZ(i, x * k, y, z * k); f[i] = (0.70 + 0.42 * (w * 0.5 + 0.5)) * (1 - 0.5 * Math.exp(-(y - Math.min(lo, 9)) / 0.09) * (lo < 0.3 ? 1 : 0.35)); }
  g.computeVertexNormals(); const ix = g.index!, out = g.toNonIndexed(), fold = new Float32Array(ix.count); for (let i = 0; i < ix.count; i++) fold[i] = f[ix.getX(i)]!; out.userData = { fold }; return out;
};
export function walkersGeometry(): BufferGeometry {
  const list: BufferGeometry[] = [];
  const add = (who: number, g: BufferGeometry, s: Stuff, limb: Limb = TRUNK) => {
    const fold = g.userData['fold'] as Float32Array | undefined, a = part(g.index ? g.toNonIndexed() : g, s), n = a.getAttribute('position').count, dye = a.getAttribute('dye'), P = a.getAttribute('position'), pale = Math.min(s.c[0], s.c[1], s.c[2]) > 0.36 && !s.glow ? 0.64 : 1;
    // Washed linen is grey by night; and no cloth is one colour.
    if (!s.glow) for (let i = 0; i < n; i++) { const k = (fold ? fold[i]! : 0.92) * pale * (0.93 + 0.13 * Math.sin(P.getX(i) * 47 + P.getY(i) * 29 + who) * Math.sin(P.getZ(i) * 41 - P.getY(i) * 37)); dye.setXYZ(i, dye.getX(i) * k, dye.getY(i) * k, dye.getZ(i) * k); }
    a.userData = {}; const l = new Float32Array(n * 4), w = new Float32Array(n);
    for (let i = 0; i < n; i++) l.set(limb, i * 4); w.fill(who); a.setAttribute('limb', new BufferAttribute(l, 4)); a.setAttribute('whose', new BufferAttribute(w, 1)); list.push(a);
  };
  const skin = cloth([0.52, 0.33, 0.22], 0.7), boot = cloth([0.045, 0.032, 0.024], 0.6), iron: Stuff = { c: [0.09, 0.08, 0.075], rough: 0.45, metal: 0.6 }, wood = cloth([0.2, 0.12, 0.06], 0.8);
  /** One body: a coat or a skirt, arms, a head, boots. `tall` 1 is a grown man of 1.7 m. */
  const body = (who: number, coat: Rgb, more: { skirt?: Rgb; tall?: number; wide?: number; hair?: Rgb; apron?: Rgb; dx?: number; dz?: number; lantern?: boolean }) => {
    const t = more.tall ?? TALL[who]!, w = more.wide ?? 1, dx = more.dx ?? 0, dz = more.dz ?? 0, at = (g: BufferGeometry) => g.scale(1, t, 1).translate(dx, 0, dz), long = more.skirt !== undefined;
    if (long) add(who, at(folded([[0.31 * w, 0.05], [0.285 * w, 0.2], [0.23 * w, 0.52], [0.17 * w, 0.86], [0.15 * w, 0.95]], 8)), cloth(more.skirt!), SKIRT);
    else for (const s of [-1, 1]) add(who, at(new CylinderGeometry(0.085 * w, 0.07, 0.66, 7).translate(s * 0.095, 0.47, 0)), cloth([coat[0] * 0.5, coat[1] * 0.5, coat[2] * 0.5]), s < 0 ? LEFT : RIGHT);
    for (const s of [-1, 1]) add(who, at(new SphereGeometry(0.1, 8, 6).scale(0.8, 0.62, 1.4).translate(s * 0.095, 0.07, 0.05)), boot, s < 0 ? LEFT : RIGHT);
    add(who, at(folded([[0.24 * w, long ? 0.84 : 0.60], [0.215 * w, 0.9], [0.205 * w, 1.1], [0.2 * w, 1.24], [0.13, 1.34], [0.06, 1.37]], 5, 0.05, 18).scale(1, 1, 0.78)), cloth(coat));
    add(who, at(new CylinderGeometry(0.06, 0.05, 0.56, 7).translate(0, -0.27, 0).rotateZ(0.16).translate(0.21 * w, 1.24, 0)), cloth(coat), ARM); add(who, at(new SphereGeometry(0.055, 7, 6).translate(0.3 * w, 0.7, 0)), skin, ARM);
    add(who, at(new CylinderGeometry(0.06, 0.05, 0.42, 7).translate(0, -0.2, 0).rotateX(-0.75).rotateZ(-0.24).translate(-0.21 * w, 1.24, 0)), cloth(coat), HELD); add(who, at(new SphereGeometry(0.055, 7, 6).translate(-0.31 * w, 0.93, 0.29)), skin, HELD);
    add(who, at(new SphereGeometry(0.125, 12, 9).scale(0.94, 1.12, 1).translate(0, 1.5, 0.015)), skin); add(who, at(new SphereGeometry(0.03, 6, 5).translate(0, 1.485, 0.14)), skin);
    if (more.hair) add(who, at(new SphereGeometry(0.134, 11, 8, 0, 6.2832, 0, 1.75).scale(0.96, 1.1, 1).rotateX(-0.42).translate(0, 1.515, -0.005)), cloth(more.hair));
    if (more.apron) add(who, at(folded(([[0.300, 0.24], [0.262, 0.52], [0.200, 0.86], [0.186, 0.95]] as const).map(([r, y]) => [r * w, y] as const), 9, 0.085, 12, -0.75, 1.5)), cloth(more.apron), SKIRT);
    if (more.lantern !== false) {
      const [lx, , lz] = LANTERN, y = LANTERN[1] * t - 0.03; add(who, new TorusGeometry(0.05, 0.007, 4, 9).translate(lx, y + 0.13, lz), iron, HELD); add(who, new ConeGeometry(0.075, 0.06, 7).translate(lx, y + 0.095, lz), iron, HELD); add(who, new CylinderGeometry(0.066, 0.066, 0.02, 7).translate(lx, y - 0.075, lz), iron, HELD);
      add(who, new CylinderGeometry(0.05, 0.055, 0.13, 8).translate(lx, y, lz), { c: [0.9, 0.85, 0.7], rough: 0.3, metal: 0, glow: 1 }, HELD);
    }
  };
  const hat = (who: number, brim: number, high: number, top: number, c: Rgb, y = 1.56, tip = -0.08) => { add(who, lathe([[0.0001, 0.02], [brim * 0.6, 0.012], [brim, -0.012], [brim, 0], [0.13, 0.02], [top, high], [0.0001, high + 0.015]], 16).rotateX(tip).translate(0, y, 0), cloth(c)); };
  const shawl = (who: number, c: Rgb) => { add(who, folded([[0.31, 0.88], [0.27, 1.08], [0.23, 1.24], [0.15, 1.36], [0.13, 1.4]], 8, 0.07, 24).scale(1, 1, 0.86), cloth(c)); };
  const kerchief = (who: number, c: Rgb) => { add(who, new SphereGeometry(0.145, 12, 9, 0, 6.2832, 0, 1.9).scale(0.98, 1.1, 1.02).rotateX(-0.5).translate(0, 1.505, -0.01), cloth(c)); add(who, new ConeGeometry(0.07, 0.14, 6).rotateX(2.5).translate(0, 1.38, -0.12), cloth(c)); };

  // 0 the baker: white cap and apron, a basket on her arm with a cloth over it.
  body(0, [0.36, 0.17, 0.09], { skirt: [0.28, 0.12, 0.07], wide: 1.14, apron: [0.62, 0.57, 0.46], hair: [0.18, 0.1, 0.05] });
  add(0, new SphereGeometry(0.15, 12, 8).scale(1, 0.72, 1).translate(0, 1.56, -0.02), cloth([0.68, 0.63, 0.52])); add(0, lathe([[0.1, 0.62], [0.16, 0.66], [0.18, 0.78], [0.17, 0.79]], 12).scale(1.15, 1, 0.9).translate(0.34, 0, 0.08), cloth([0.32, 0.2, 0.08], 0.95), ARM); add(0, new SphereGeometry(0.15, 10, 6, 0, 6.2832, 0, 1.4).scale(1.2, 0.5, 0.95).translate(0.34, 0.77, 0.08), cloth([0.62, 0.55, 0.42]), ARM);
  // 1 the drummer: smaller, a cap with a peak, the drum before him.
  body(1, [0.30, 0.075, 0.045], { wide: 0.86, hair: [0.12, 0.07, 0.035] });
  add(1, new SphereGeometry(0.15, 12, 7, 0, 6.2832, 0, 1.6).scale(1.05, 0.8, 1.08).translate(0, 1.24, 0), cloth([0.16, 0.05, 0.035])); add(1, box(0.2, 0.014, 0.1, 0, 1.235, 0.17, 0.15), cloth([0.03, 0.025, 0.02]));
  add(1, new CylinderGeometry(0.17, 0.17, 0.2, 14).rotateX(0.3).translate(0.06, 0.72, 0.25), cloth([0.42, 0.12, 0.06], 0.7)); add(1, new CylinderGeometry(0.175, 0.175, 0.022, 14).rotateX(0.3).translate(0.09, 0.82, 0.28), cloth([0.62, 0.56, 0.42], 0.7)); add(1, box(0.05, 0.62, 0.02, 0.05, 0.92, 0.165, 0.1, 0.6), cloth([0.5, 0.45, 0.34]));
  // 2 two sisters, close together, one shawl between them.
  body(2, [0.07, 0.19, 0.23], { skirt: [0.05, 0.13, 0.17], dx: -0.13, wide: 0.88, hair: [0.17, 0.12, 0.07] }); body(2, [0.24, 0.10, 0.13], { skirt: [0.17, 0.07, 0.095], dx: 0.27, dz: -0.05, wide: 0.88, tall: 0.9, hair: [0.17, 0.12, 0.07], lantern: false });
  add(2, new SphereGeometry(0.06, 8, 6).translate(-0.13, 1.6, -0.06), cloth([0.17, 0.12, 0.07])); add(2, lathe([[0.42, 0.98], [0.38, 1.1], [0.28, 1.24], [0.16, 1.31]], 16).scale(1, 0.96, 0.62).translate(0.07, 0, -0.03), cloth([0.38, 0.35, 0.28]));
  // 3 the ferryman: a wide wet hat, a beard, a long coat, an oar over his shoulder.
  body(3, [0.055, 0.095, 0.16], { skirt: [0.045, 0.075, 0.125], wide: 1.08 }); hat(3, 0.33, 0.15, 0.1, [0.085, 0.105, 0.115], 1.63); add(3, new SphereGeometry(0.11, 9, 7).scale(1, 1.05, 0.72).translate(0, 1.46, 0.07), cloth([0.52, 0.5, 0.45]));
  add(3, new CylinderGeometry(0.018, 0.02, 2.0, 6).rotateX(-0.42).translate(0.23, 1.42, -0.1), wood); add(3, box(0.13, 0.42, 0.022, 0.23, 2.42, -0.55, -0.42), wood);
  // 4 the woman with bees: a straw hat with a veil hanging, a skep on her hip.
  body(4, [0.36, 0.26, 0.09], { skirt: [0.27, 0.19, 0.065] }); hat(4, 0.29, 0.13, 0.11, [0.5, 0.36, 0.13]); add(4, lathe([[0.21, 1.3], [0.235, 1.42], [0.245, 1.54]], 14).scale(1, 1, 0.98), cloth([0.4, 0.36, 0.24]));
  for (let i = 0; i < 6; i++) add(4, new TorusGeometry([0.13, 0.145, 0.14, 0.12, 0.085, 0.04][i]!, 0.032, 5, 12).rotateX(1.5708).translate(0.36, 0.72 + i * 0.045, 0.05), cloth([0.46, 0.32, 0.11], 0.95), ARM);
  // 5 the knocker-up: thin, a tall hat, a stick twice as long as he is.
  body(5, [0.135, 0.12, 0.095], { wide: 0.86, hair: [0.3, 0.28, 0.24] }); hat(5, 0.21, 0.3, 0.125, [0.05, 0.046, 0.04], 1.73, -0.04); add(5, new CylinderGeometry(0.013, 0.018, 3.1, 6).rotateX(0.05).translate(0.34, 1.55, 0.06), wood, ARM); add(5, new SphereGeometry(0.035, 7, 6).translate(0.34, 3.1, 0.14), iron, ARM);
  // 6 the midwife: a clean kerchief, an apron, a bag.
  body(6, [0.25, 0.085, 0.115], { skirt: [0.17, 0.06, 0.08], wide: 1.05, apron: [0.6, 0.56, 0.48] }); kerchief(6, [0.62, 0.58, 0.5]); add(6, box(0.13, 0.2, 0.32, 0.33, 0.56, 0.03), cloth([0.13, 0.065, 0.03], 0.55), ARM); add(6, new TorusGeometry(0.07, 0.012, 5, 10, 3.1416).rotateY(1.5708).translate(0.33, 0.66, 0.03), boot, ARM);
  // 7 the man who carries everything: a chair, a chest and a rolled carpet, on his back.
  body(7, [0.21, 0.13, 0.065], { wide: 1.22, hair: [0.12, 0.075, 0.04] }); add(7, box(0.56, 0.4, 0.28, 0, 1.12, -0.32), cloth([0.26, 0.15, 0.065], 0.75)); add(7, box(0.58, 0.035, 0.3, 0, 1.24, -0.32), iron); add(7, new CylinderGeometry(0.105, 0.105, 0.95, 10).rotateZ(1.5708).translate(0, 1.44, -0.32), cloth([0.32, 0.09, 0.06])); add(7, new SphereGeometry(0.12, 9, 7).scale(1, 0.85, 1).translate(0.14, 1.63, -0.3), { c: [0.34, 0.33, 0.3], rough: 0.35, metal: 0.3 });
  for (const x of [-0.16, 0.16]) add(7, box(0.035, 0.62, 0.035, x, 1.72, -0.42, -0.1), wood); add(7, box(0.36, 0.05, 0.03, 0, 1.95, -0.45, -0.1), wood); add(7, box(0.36, 0.04, 0.03, 0, 1.78, -0.43, -0.1), wood);
  // 8 the choir of one: a surplice down to the knee, white hair, a book.
  body(8, [0.55, 0.52, 0.45], { skirt: [0.15, 0.09, 0.24], wide: 0.9, hair: [0.55, 0.53, 0.48] }); add(8, lathe([[0.27, 0.5], [0.245, 0.7], [0.19, 1.0], [0.17, 1.1]], 14).scale(1, 1.02, 0.86), cloth([0.58, 0.55, 0.48]), SKIRT); add(8, lathe([[0.17, 1.38], [0.19, 1.42], [0.16, 1.46], [0.1, 1.44]], 12), cloth([0.64, 0.6, 0.52])); add(8, box(0.16, 0.03, 0.22, 0.27, 0.74, 0.1, 0.4), cloth([0.2, 0.06, 0.05]), ARM);
  // 9 the lamp boy: a flat cap, a red neckerchief, a ladder that is too long.
  body(9, [0.23, 0.19, 0.07], { wide: 0.88, hair: [0.26, 0.13, 0.05] }); add(9, lathe([[0.15, -0.025], [0.178, 0.005], [0.13, 0.05], [0.0001, 0.065]], 13).rotateX(0.1).translate(0, 1.36, 0.02), cloth([0.13, 0.11, 0.07])); add(9, new TorusGeometry(0.075, 0.03, 5, 11).rotateX(1.5708).translate(0, 1.12, 0.01), cloth([0.45, 0.09, 0.035]));
  for (const x of [0.16, 0.36]) add(9, box(0.03, 1.7, 0.04, x, 1.0, -0.22, -0.32), wood); for (let i = 0; i < 6; i++) { const u = -0.7 + i * 0.28; add(9, box(0.2, 0.026, 0.03, 0.26, 1.0 + u * 0.95, -0.22 - u * 0.315, -0.32), wood); }
  // 10 the poacher: a crushed hat, a coat with too many pockets, and ears out of one of them.
  body(10, [0.095, 0.135, 0.06], { skirt: [0.075, 0.105, 0.048], wide: 1.05 }); hat(10, 0.23, 0.13, 0.095, [0.13, 0.12, 0.065], 1.545, 0.14); add(10, lathe([[0.17, 1.28], [0.19, 1.4], [0.155, 1.45]], 12), cloth([0.08, 0.11, 0.05])); add(10, box(0.16, 0.17, 0.04, 0.12, 0.72, 0.21, 0.09), cloth([0.12, 0.16, 0.075]), SKIRT);
  for (const x of [0.09, 0.15]) add(10, new SphereGeometry(0.028, 6, 6).scale(0.8, 2.6, 0.6).translate(x, 0.88, 0.22), cloth([0.36, 0.24, 0.14]), SKIRT);
  // 11 nobody knows: a hood, and a cloak to the ground.
  body(11, [0.16, 0.17, 0.18], { skirt: [0.13, 0.14, 0.15] }); shawl(11, [0.18, 0.19, 0.2]); add(11, new SphereGeometry(0.175, 13, 10, 0, 6.2832, 0, 2.15).scale(0.96, 1.16, 1.05).rotateX(-0.62).translate(0, 1.49, -0.03), cloth([0.2, 0.21, 0.22]));
  return mergeGeometries(list)!;
}

const NAMES = ['n0', 'n1', 'n2'] as const, F = NAMES.length * 4;
/** Up to `cap` of them, in one draw. */
export class Walkers {
  readonly mesh: Mesh; private readonly inst: Instances; private readonly cap: number; private n = 0;
  constructor(cap: number, noise: DataTexture) {
    this.cap = cap; this.inst = new Instances(walkersGeometry(), cap, NAMES); this.mesh = new Mesh(this.inst.geometry, walkerMaterial(noise));
    this.mesh.name = 'fx walkers'; this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false;
  }
  private trail: Trail | null = null;
  add(s: Scene) { s.add(this.mesh); this.trail = new Trail(this.mesh.name, this.inst, this.cap, NAMES, (read) => strides(read('n0'), read('n1'), read('n2')).place); }
  begin() { this.n = 0; }
  /** x, y, z, duck 0..1; who, turn, where in the stride, how wide it is 0..1; how the light burns 0..1, sits 0..1. */
  readonly q = new Float32Array(10);
  put() {
    if (this.n >= this.cap) return; const q = this.q, d = this.inst.data, o = this.n++ * F, l = LIGHTS[q[4]!]!, lit = q[8]!;
    for (let k = 0; k < 8; k++) d[o + k] = q[k]!; d[o + 8] = l[0] * lit; d[o + 9] = l[1] * lit; d[o + 10] = l[2] * lit; d[o + 11] = q[9]!;
  }
  end(warm: boolean) { const n = Math.max(1, this.n); if (this.n === 0) { this.inst.data[1] = -99; } this.inst.upload(0, n); this.inst.flush(); this.inst.geometry.instanceCount = n; this.mesh.visible = warm || this.n > 0; this.trail?.end(this.n, this.mesh.visible); }
}

/** Where a corner of one of them is, and what the material wants to know of how it got there. */
function strides(n0: N, n1: N, n2: N) {
  const p: N = attribute('position', 'vec3'), limb: N = attribute('limb', 'vec4'), whose: N = attribute('whose', 'float');
  const mine: N = step(abs(whose.sub(n1.x)), 0.5), wide: N = n1.w, sit: N = n2.w, angle: N = sin(n1.z).mul(wide).mul(limb.y).mul(0.62).add(sit.mul(limb.z)), s: N = sin(angle), c: N = cos(angle);
  const bend = (v: N): N => vec3(v.x, v.y.mul(c).sub(v.z.mul(s)), v.y.mul(s).add(v.z.mul(c)));
  const q: N = p.sub(vec3(0, limb.x, 0)), b: N = bend(q).add(vec3(0, limb.x, 0));
  // A skirt goes with the knees, and lies round whoever sits.
  const down: N = float(0.85).sub(b.y).max(0).mul(limb.w), knees: N = sin(n1.z).mul(wide).mul(down).mul(0.16).mul(p.x.mul(6).clamp(-1, 1)), hem: N = vec3(b.x.mul(sit.mul(down).mul(0.35).add(1)), b.y.add(down.mul(sit).mul(0.55)), b.z.add(knees).add(down.mul(sit).mul(0.45)));
  const bob: N = abs(cos(n1.z)).mul(wide).mul(0.045), high: N = n0.w.mul(-0.34).add(1), local: N = vec3(hem.x.add(sin(n1.z).mul(wide).mul(hem.y).mul(0.022)), hem.y.sub(sit.mul(0.62)).max(0.012).add(bob).mul(high), hem.z.add(n0.w.mul(hem.y).mul(0.2)).add(wide.mul(hem.y).mul(0.05)));
  const sn: N = sin(n1.y), cn: N = cos(n1.y), round = (v: N): N => vec3(v.x.mul(cn).add(v.z.mul(sn)), v.y, v.z.mul(cn).sub(v.x.mul(sn)));
  return { place: round(local).mul(mine).add(n0.xyz) as N, local, round, bend };
}
function walkerMaterial(noise: DataTexture) {
  const m = new LeanMaterial(); m.name = 'fx walkers';
  const n0: N = attribute('n0', 'vec4'), n1: N = attribute('n1', 'vec4'), n2: N = attribute('n2', 'vec4'), p: N = attribute('position', 'vec3'), nr: N = attribute('normal', 'vec3'), whose: N = attribute('whose', 'float');
  const stuff: N = varying(attribute('stuff', 'vec4'), 'fwStuff'), dye: N = varying(attribute('dye', 'vec3'), 'fwDye'), light: N = varying(n2.xyz, 'fwLight');
  const { place, local, round, bend } = strides(n0, n1, n2);
  m.positionNode = place;
  const nw: N = varying(round(bend(nr)), 'fwNormal'), at: N = varying(local, 'fwLocal'), rest: N = varying(p, 'fwRest'), whose_: N = varying(whose, 'fwWhose'), unit: N = nw.div(max(nw.length(), 1e-4)); m.normalNode = transformNormalToView(unit);
  // Wool: folds that run down it, a weave that only shows close by, and mud from the hem up.
  const fall: N = texture(noise, vec2(rest.x.add(rest.z.mul(0.8)).mul(2.3).add(whose_.mul(0.37)), rest.y.mul(0.34))).toVar(), grain: N = texture(noise, vec2(rest.x.add(rest.z), rest.y).mul(3.1)).toVar(), mud: N = grain.x.mul(0.35).add(0.12).sub(rest.y).mul(3.2).clamp(0, 1).mul(stuff.w.oneMinus());
  const base: N = mix(bare(dye, stuff.y).mul(fall.w.mul(0.75).add(0.55)).mul(grain.y.mul(0.5).add(0.72)), vec3(0.050, 0.038, 0.026), mud.mul(0.6)).toVar(); m.normalNode = relief(m.normalNode as N, fall.w.mul(0.020).add(grain.y.mul(0.006))); m.colorNode = base; m.roughnessNode = calm(stuff.x.add(mud.mul(0.2)).add(grain.y.sub(0.5).mul(0.18)).clamp(0.2, 1)); m.metalnessNode = metal(stuff.y).mul(mud.oneMinus());
  // Their own lantern on them, worked out here: it is near, and costs nothing. And a little of the night, so that the shape reads.
  const to: N = vec3(LANTERN[0], LANTERN[1], LANTERN[2] + 0.06).sub(at), d2: N = to.dot(to), face: N = round(to).div(max(to.length(), 1e-3)).dot(unit).mul(0.5).add(0.5).max(0), near: N = face.mul(face).div(d2.mul(3.2).add(0.12)).min(3);
  m.emissiveNode = light.mul(stuff.w).mul(1.7).add(base.mul(light).mul(near).mul(0.62).mul(stuff.w.oneMinus())).add(base.mul(vec3(0.24, 0.27, 0.34)).mul(unit.y.mul(0.35).add(0.65).max(0)));
  return m;
}

// ------------------------------------------------------------------------------------------ what goes across

/** A barrel, standing; `Barrels` lays it down. */
export function barrelGeometry(): BufferGeometry {
  const oak: Stuff = { c: [0.25, 0.13, 0.055], rough: 0.7, metal: 0 }, iron: Stuff = { c: [0.13, 0.12, 0.115], rough: 0.45, metal: 0.6 }, hoop = (y: number, r: number) => part(new TorusGeometry(r, 0.022, 5, 18).rotateX(1.5708).translate(0, y, 0), iron);
  const all = [part(lathe([[0.0001, -0.5], [0.4, -0.5], [0.43, -0.48], [0.5, -0.22], [0.525, 0], [0.5, 0.22], [0.43, 0.48], [0.4, 0.5], [0.0001, 0.5]], 18), oak), hoop(-0.36, 0.475), hoop(-0.14, 0.52), hoop(0.14, 0.52), hoop(0.36, 0.475), part(new BoxGeometry(0.1, 0.5, 0.05).translate(0.5, 0, 0), { ...oak, c: [0.14, 0.075, 0.035] })];
  return mergeGeometries(all.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}
/** One of somebody's sheep, looking along +z. */
export function sheepGeometry(): BufferGeometry {
  const wool: Stuff = { c: [0.56, 0.52, 0.44], rough: 0.98, metal: 0 }, dark: Stuff = { c: [0.05, 0.042, 0.038], rough: 0.8, metal: 0 }, ball = new IcosahedronGeometry(0.34, 3), p = ball.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.07 * Math.sin(x * 26 + 1) * Math.sin(y * 23) * Math.sin(z * 25 + 2) + 0.05 * Math.sin(x * 13) * Math.cos(z * 11); p.setXYZ(i, x * k, y * k * 0.92, z * k * 1.45); } ball.computeVertexNormals();
  const all = [part(ball.translate(0, 0.62, 0), wool), part(new SphereGeometry(0.13, 9, 7).scale(0.8, 0.95, 1.35).rotateX(0.35).translate(0, 0.78, 0.56), dark), part(new SphereGeometry(0.14, 9, 7).scale(0.9, 0.7, 0.8).translate(0, 0.91, 0.46), wool)];
  for (const s of [-1, 1]) { all.push(part(new SphereGeometry(0.05, 6, 5).scale(1.7, 0.6, 0.8).translate(s * 0.15, 0.85, 0.48), dark)); for (const z of [-0.28, 0.28]) all.push(part(new CylinderGeometry(0.035, 0.03, 0.4, 6).translate(s * 0.15, 0.2, z), dark)); }
  return mergeGeometries(all.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}

const ROLL = ['n0', 'n1'] as const;
const laidDown = (v: N, n1: N): N => { const s: N = sin(n1.z), c: N = cos(n1.z), f: N = v.x.mul(c).add(v.z.mul(s)), u: N = v.z.mul(c).sub(v.x.mul(s)); return vec3(n1.x.mul(f).add(n1.y.mul(v.y)), u, n1.y.mul(f).sub(n1.x.mul(v.y))); };
/** Barrels: each rolls the way it goes. */
export class Barrels {
  readonly mesh: Mesh; private readonly inst: Instances; private readonly cap: number; private n = 0;
  constructor(cap: number, noise: DataTexture) {
    this.cap = cap; this.inst = new Instances(barrelGeometry(), cap, ROLL);
    const m = new LeanMaterial(); m.name = 'fx barrels'; const n0: N = attribute('n0', 'vec4'), n1: N = attribute('n1', 'vec4'), p: N = attribute('position', 'vec3'), nr: N = attribute('normal', 'vec3'), stuff: N = varying(attribute('stuff', 'vec4'), 'fbStuff'), dye: N = varying(attribute('dye', 'vec3'), 'fbDye');
    // Its axis (y in the drawing) lies across the way it goes; it turns about that.
    const lies = (v: N): N => laidDown(v, n1);
    m.positionNode = lies(p).mul(n0.w).add(n0.xyz); const nw: N = varying(lies(nr), 'fbNormal'), unit: N = nw.div(max(nw.length(), 1e-4)); m.normalNode = transformNormalToView(unit);
    const rest: N = varying(p, 'fbRest'), oak: N = metal(stuff.y).oneMinus().toVar(), round_: N = atan(rest.z, rest.x.add(1e-5)).mul(2.5465).toVar(), stave: N = fract(round_).toVar(), g: N = texture(noise, vec2(round_.floor().mul(0.37).add(stave.mul(0.14)), rest.y.mul(0.42))).toVar(), rust: N = texture(noise, vec2(round_.mul(0.25), rest.y.mul(3))).x.sub(0.46).mul(4).clamp(0, 1).mul(oak.oneMinus()).toVar(); // shader-ok: never both nought
    // Sixteen staves, the seam between two dark and a little open, the grain along them; hoops of black iron with rust on them.
    const seam: N = smoothstep(0.0, 0.07, min(stave, stave.oneMinus())), base: N = mix(bare(dye, stuff.y).mul(mix(g.y.mul(0.4).add(0.8), g.w.mul(0.95).add(0.42).mul(seam.mul(0.7).add(0.3)), oak)), vec3(0.115, 0.050, 0.022), rust.mul(0.6)).toVar();
    m.normalNode = relief(m.normalNode as N, oak.mul(seam.mul(0.008).add(g.w.mul(0.007))).add(rust.mul(0.002))); m.colorNode = base; m.roughnessNode = calm(stuff.x.add(oak.mul(g.w.sub(0.5)).mul(-0.25)).add(rust.mul(0.3)).clamp(0.2, 1)); m.metalnessNode = metal(stuff.y).mul(rust.mul(0.85).oneMinus()); m.emissiveNode = base.mul(vec3(0.24, 0.27, 0.34)).mul(unit.y.mul(0.35).add(0.65).max(0));
    this.mesh = new Mesh(this.inst.geometry, m); this.mesh.name = 'fx barrels'; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false;
  }
  private trail: Trail | null = null;
  add(s: Scene) { s.add(this.mesh); this.trail = new Trail(this.mesh.name, this.inst, this.cap, ROLL, (read) => laidDown(attribute('position', 'vec3'), read('n1')).mul(read('n0').w).add(read('n0').xyz)); }
  begin() { this.n = 0; }
  /** x, y, z, size, the way it goes (dx, dz), how far it has turned. */
  readonly q = new Float32Array(7);
  put() { if (this.n >= this.cap) return; const d = this.inst.data, o = this.n++ * 8, q = this.q; for (let k = 0; k < 7; k++) d[o + k] = q[k]!; }
  end(warm: boolean) { const n = Math.max(1, this.n); if (this.n === 0) this.inst.data[3] = 0; this.inst.upload(0, n); this.inst.flush(); this.inst.geometry.instanceCount = n; this.mesh.visible = warm || this.n > 0; this.trail?.end(this.n, this.mesh.visible); }
}
