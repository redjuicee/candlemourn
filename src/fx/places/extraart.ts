/**
 * What the rooms that are only there on some nights have that no kit has (data/extras.ts): beds, a rack of a year's candles, a wave, a heap of
 * chaff, a well, a river on a floor, a harmonium, a font and logs. All of it is made here, one piece for what stands and one for what moves.
 * In the room's own metres: 0, 0 is its middle, the back wall is at z -4.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Extra, MARKS } from '../../game/data/extras.ts';
import { part, type Stuff } from '../nights/props.ts';
import type { Rgb } from '../palette.ts';

const st = (r: number, g: number, b: number, rough = 0.85, metal = 0, own = 0, glow = 0): Stuff => ({ c: [r, g, b], rough, metal, own, glow });
const OAK = st(0.17, 0.105, 0.06, 0.7), DARK = st(0.075, 0.048, 0.032, 0.6), PALE = st(0.34, 0.24, 0.14, 0.75), IRON = st(0.09, 0.09, 0.1, 0.45, 0.6), LINEN = st(0.56, 0.52, 0.44, 0.95), STONE = st(0.25, 0.235, 0.215, 0.9), WAX = st(0.72, 0.6, 0.4, 0.45), ROPE = st(0.36, 0.28, 0.16, 0.95);

class Make {
  readonly list: BufferGeometry[] = [];
  add(g: BufferGeometry, s: Stuff | ((x: number, y: number, z: number) => Stuff)) { this.list.push(part(g, s)); return this; }
  box(w: number, h: number, d: number, x: number, y: number, z: number, s: Stuff, turn = 0, lean = 0) { return this.add(new BoxGeometry(w, h, d).rotateX(lean).rotateY(turn).translate(x, y, z), s); }
  rod(r: number, h: number, x: number, y: number, z: number, s: Stuff, sides = 8, r2 = r) { return this.add(new CylinderGeometry(r2, r, h, sides).translate(x, y, z), s); }
  /** A bar lying from one point to another. */
  bar(r: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, s: Stuff, sides = 6) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz);
    return this.add(new CylinderGeometry(r, r, l, sides).rotateX(Math.atan2(flat, dy)).rotateY(Math.atan2(dx, dz)).translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), s);
  }
  /** `k`: how light all of it is, so that it stands among the pieces of its kit and not in front of them. */
  done(k = 0.72) { const g = mergeGeometries(this.list.map((q) => (q.index ? q.toNonIndexed() : q)))!, d = g.getAttribute('dye').array as Float32Array; for (let i = 0; i < d.length; i++) d[i] = d[i]! * k; return g; }
}
/** The room may lie along the world's z instead of its x: what is made in its metres changes places then, and so does which side of a face is out. */
export function laid(g: BufferGeometry, t: 0 | 1): BufferGeometry {
  if (!t) return g;
  for (const name of ['position', 'normal']) { const a = g.getAttribute(name); for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getZ(i), a.getY(i), a.getX(i)); }
  for (const name of Object.keys(g.attributes)) { const a = g.getAttribute(name), n = a.itemSize, d = a.array as Float32Array; for (let i = 0; i + 2 < a.count; i += 3) for (let k = 0; k < n; k++) { const q = d[(i + 1) * n + k]!; d[(i + 1) * n + k] = d[(i + 2) * n + k]!; d[(i + 2) * n + k] = q; } }
  return g;
}
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** One bed, its head at the wall, made up; `down`: the blanket turned back, as for somebody who is expected. */
function bed(m: Make, x: number, z: number, turn: number, blanket: Rgb, down: boolean) {
  const at = (g: BufferGeometry) => g.rotateY(turn).translate(x, 0, z), box = (w: number, h: number, d: number, bx: number, by: number, bz: number, q: Stuff) => m.add(at(new BoxGeometry(w, h, d).translate(bx, by, bz)), q);
  for (const u of [-1, 1]) { m.add(at(new CylinderGeometry(0.035, 0.035, 1.05, 7).translate(u * 0.45, 0.52, -0.97)), IRON); m.add(at(new CylinderGeometry(0.035, 0.035, 0.78, 7).translate(u * 0.45, 0.39, 0.97)), IRON); box(0.04, 0.07, 1.94, u * 0.45, 0.32, 0, IRON); m.add(at(new SphereGeometry(0.055, 8, 6).translate(u * 0.45, 1.07, -0.97)), IRON); }
  for (let i = 0; i < 5; i++) { box(0.02, 0.5, 0.02, -0.3 + i * 0.15, 0.7, -0.97, IRON); box(0.02, 0.3, 0.02, -0.3 + i * 0.15, 0.55, 0.97, IRON); }
  box(0.92, 0.035, 0.035, 0, 0.96, -0.97, IRON); box(0.92, 0.035, 0.035, 0, 0.7, 0.97, IRON);
  box(0.86, 0.17, 1.88, 0, 0.43, 0, LINEN);
  const soft = (w: number, h: number, d: number, by: number, bz: number, q: Stuff, seed: number) => {
    const g = new BoxGeometry(w, h, d, 10, 3, 14), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w * 2, y = p.getY(i), v = p.getZ(i) / d * 2, round = Math.max(Math.abs(u), Math.abs(v)) ** 4; p.setY(i, y * (1 - 0.35 * round) + (y > 0 ? 0.018 * Math.sin(u * 5 + seed) + 0.014 * Math.sin(v * 8 + u * 3 + seed) : 0)); }
    g.computeVertexNormals(); m.add(at(g.translate(0, by, bz)), q);
  };
  soft(0.66, 0.15, 0.36, 0.59, -0.7, st(0.66, 0.62, 0.54, 0.95), x);
  const cloth: Stuff = { c: blanket, rough: 0.95, metal: 0 };
  if (down) { soft(0.96, 0.1, 0.95, 0.54, 0.45, cloth, x * 3); soft(0.97, 0.12, 0.3, 0.6, 0.02, LINEN, 2); }
  else { soft(0.96, 0.1, 1.42, 0.54, 0.24, cloth, x * 3); soft(0.97, 0.1, 0.2, 0.57, -0.42, LINEN, 4); }
}

/** What stands there. */
export function standing(kind: number): BufferGeometry | null {
  const m = new Make();
  switch (kind) {
    case Extra.Infirmary: {
      const wool: readonly Rgb[] = [[0.23, 0.07, 0.055], [0.10, 0.13, 0.19], [0.20, 0.17, 0.10], [0.10, 0.13, 0.19], [0.23, 0.07, 0.055]];
      bed(m, -3.1, -2.75, 0, wool[0]!, false); bed(m, -0.95, -2.75, 0, wool[1]!, true); bed(m, 3.1, -2.75, 0, wool[2]!, false); bed(m, -2.75, 0.2, Math.PI / 2, wool[3]!, false); bed(m, -2.75, 2.3, Math.PI / 2, wool[4]!, false);
      // The frame of the window, and the sky behind it.
      m.box(1.5, 0.1, 0.16, 1, 0.95, -3.82, OAK); m.box(1.5, 0.1, 0.14, 1, 2.6, -3.83, OAK); for (const u of [-1, 1]) m.box(0.1, 1.7, 0.14, 1 + u * 0.7, 1.78, -3.83, OAK);
      m.box(1.3, 1.58, 0.02, 1, 1.78, -3.88, st(0.12, 0.2, 0.36, 0.5, 0, 0)); m.box(0.04, 1.58, 0.05, 1, 1.78, -3.85, OAK); m.box(1.3, 0.04, 0.05, 1, 1.9, -3.85, OAK);
      // Slippers by each bed, side by side.
      for (const [x, z] of [[-2.35, -1.9], [-0.2, -1.9], [2.35, -1.9], [-1.55, 0.85], [-1.55, 1.7]] as const) for (const u of [-1, 1]) m.box(0.09, 0.06, 0.22, x + u * 0.07, 0.03, z, st(0.2, 0.09, 0.06));
      break;
    }
    case Extra.Loft: {
      m.rod(0.085, 1.25, 2.6, 0.62, -3.55, OAK); m.bar(0.035, 2.35, 0.98, -3.5, 2.85, 0.98, -3.5, OAK);
      for (let i = 0; i < 4; i++) m.add(new TorusGeometry(0.12 + i * 0.012, 0.022, 5, 14).rotateY(0.5).translate(2.6, 0.93 + i * 0.03, -3.47), ROPE);
      m.bar(0.02, 2.6, 1, -3.5, 2.6, 4.4, -3.6, ROPE); m.add(new TorusGeometry(0.2, 0.024, 5, 16).rotateX(Math.PI / 2).translate(2.95, 0.03, -3.05), ROPE); m.add(new TorusGeometry(0.16, 0.024, 5, 16).rotateX(Math.PI / 2).translate(2.98, 0.07, -3.03), ROPE);
      // Drips under it, one row for each.
      for (let i = 0; i < 26; i++) m.add(new SphereGeometry(0.06 + 0.08 * hash(i), 7, 4).scale(1, 0.18, 1).translate(-1.9 + Math.floor(i % 6) * 0.76 + 0.2 * hash(i + 40), 0.012, -1.4 + Math.floor(i / 6) * 0.8), WAX);
      break;
    }
    case Extra.Chaff: {
      const straw = st(0.5, 0.37, 0.15, 0.95, 0, 1);
      // A foot deep in the middle, and nothing at its edge.
      const disc = new SphereGeometry(1, 44, 14), p = disc.getAttribute('position');
      for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i)), wide = 2.75 + 0.22 * Math.sin(a * 3 + 1) + 0.14 * Math.sin(a * 7); p.setXYZ(i, Math.cos(a) * r * wide, Math.max(-0.02, p.getY(i)) * (0.12 + 0.05 * Math.sin(a * 5 + r * 6)), Math.sin(a) * r * wide); }
      disc.computeVertexNormals(); m.add(disc.translate(0.6, 0, 0.2), (x, _y, z) => { const k = 0.8 + 0.22 * Math.sin(x * 3.1 + z * 1.7) * Math.sin(z * 2.6 - x) + 0.2 * hash(Math.round(x * 6) + Math.round(z * 6) * 31); return { ...straw, c: [straw.c[0] * k, straw.c[1] * k * 0.97, straw.c[2] * k * 0.85] }; });
      for (let i = 0; i < 150; i++) { const a = hash(i) * 6.283, r = Math.sqrt(hash(i + 200)) * 3.1; m.box(0.018, 0.012, 0.2 + 0.2 * hash(i + 90), 0.6 + Math.sin(a) * r, 0.13 * Math.max(0.1, 1 - (r / 2.9) ** 2) + 0.012, 0.2 + Math.cos(a) * r, st(0.62, 0.47, 0.2, 0.9, 0, 1), hash(i + 7) * 3.1, 0.12 * (hash(i + 3) - 0.5)); }
      break;
    }
    case Extra.Well: {
      const z = -1.35;
      for (let row = 0; row < 3; row++) for (let i = 0; i < 13; i++) { const a = (i + row * 0.5) / 13 * Math.PI * 2, k = 0.85 + 0.3 * hash(i * 7 + row); m.box(0.37, 0.235, 0.24, Math.sin(a) * 0.76, 0.12 + row * 0.24, z + Math.cos(a) * 0.76, st(0.27 * k, 0.25 * k, 0.215 * k, 0.92), a); }
      m.add(new CylinderGeometry(0.63, 0.63, 0.02, 24).translate(0, 0.3, z), st(0.012, 0.02, 0.028, 0.12, 0.2));
      for (const u of [-1, 1]) { m.rod(0.06, 2.0, u * 0.86, 1, z, OAK); m.bar(0.035, u * 0.86, 1.55, z, u * 0.6, 1.95, z, OAK); }
      m.bar(0.07, -0.95, 1.45, z, 0.95, 1.45, z, PALE, 9); m.bar(0.022, 0.95, 1.45, z, 1.12, 1.45, z, IRON); m.bar(0.022, 1.12, 1.45, z, 1.12, 1.12, z, IRON); m.bar(0.03, 1.12, 1.12, z, 1.3, 1.12, z, OAK);
      for (let i = 0; i < 5; i++) m.add(new TorusGeometry(0.085, 0.016, 5, 10).rotateY(Math.PI / 2).translate(-0.12 + i * 0.05, 1.45, z), ROPE);
      // A small roof of straw, thin enough to look under.
      for (const u of [-1, 1]) for (let i = 0; i < 9; i++) m.box(0.235, 0.07, 0.66, -0.94 + i * 0.235, 2.12 + 0.012 * hash(i + u * 9), z + u * 0.27, st(0.36 + 0.07 * hash(i), 0.27, 0.12, 0.95), 0, u * 0.62);
      m.bar(0.055, -1.05, 2.33, z, 1.05, 2.33, z, st(0.3, 0.22, 0.1, 0.95), 7);
      // Where they put their hats down.
      for (let i = 0; i < 4; i++) { const a = 1 + i * 1.35; m.add(new LatheGeometry([new Vector2(0.25, 0.012), new Vector2(0.125, 0.03), new Vector2(0.105, 0.125), new Vector2(0.001, 0.14)], 14).translate(Math.sin(a) * 1.55, 0.01, z + 1.4 + Math.cos(a) * 1.3), st(0.5, 0.39, 0.18, 0.95)); }
      break;
    }
    case Extra.Maps: {
      // Boards with paper pasted over them, the fields in their colours, the river, and the way round it in stitches.
      const flat = (pts: readonly (readonly [number, number])[], y: number, s: Stuff) => { const v: number[] = [], nn: number[] = []; for (let i = 1; i + 1 < pts.length; i++) for (const q of [pts[0]!, pts[i + 1]!, pts[i]!]) { v.push(q[0], y, q[1]); nn.push(0, 1, 0); } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nn), 3)); return m.add(g, s); };
      const rect = (x0: number, z0: number, x1: number, z1: number, y: number, s: Stuff) => flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y, s);
      rect(-3.05, -2.4, 3.25, 2.65, 0.012, st(0.1, 0.055, 0.03, 0.7)); rect(-2.95, -2.3, 3.15, 2.55, 0.016, st(0.25, 0.21, 0.135, 0.85));
      for (const [x, z, r, c] of [[-2.3, 1.7, 0.9, [0.33, 0.33, 0.22]], [2.35, -0.5, 1.0, [0.5, 0.37, 0.13]], [0.2, -1.35, 0.8, [0.30, 0.35, 0.20]], [-2.1, -1.5, 0.85, [0.56, 0.56, 0.53]], [0.9, 1.9, 0.62, [0.25, 0.33, 0.24]]] as const) { const pts: [number, number][] = []; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, k = r * (1 + 0.12 * Math.sin(i * 2.3 + x)); pts.push([Math.max(-2.9, Math.min(3.1, x + Math.cos(a) * k)), Math.max(-2.25, Math.min(2.5, z + Math.sin(a) * k))]); } flat(pts, 0.019, st(c[0] * 0.55, c[1] * 0.55, c[2] * 0.55, 0.85)); }
      const river = (u: number): [number, number] => [-2.95 + u * 6.1, 0.25 + 0.75 * Math.sin(u * 5.6 + 0.3) + 0.35 * u];
      for (let i = 0; i < 40; i++) { const [ax, az] = river(i / 40), [bx, bz] = river((i + 1) / 40), w = 0.2 + 0.12 * (i / 40); flat([[ax, az - w], [bx, bz - w], [bx, bz + w], [ax, az + w]], 0.023, st(0.045, 0.11, 0.16, 0.45)); flat([[ax, az - w - 0.03], [bx, bz - w - 0.03], [bx, bz - w], [ax, az - w]], 0.024, DARK); flat([[ax, az + w], [bx, bz + w], [bx, bz + w + 0.03], [ax, az + w + 0.03]], 0.024, DARK); }
      for (let k = 0; k < MARKS.length; k++) { const a = MARKS[k]!, b = MARKS[(k + 1) % MARKS.length]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(l / 0.26), turn = Math.atan2(b[0] - a[0], b[1] - a[1]); for (let i = 2; i < n - 1; i++) m.box(0.05, 0.006, 0.13, a[0] + (b[0] - a[0]) * (i + 0.5) / n, 0.028, a[1] + (b[1] - a[1]) * (i + 0.5) / n, st(0.36, 0.05, 0.035, 0.8), turn); }
      // Each place as the top class made it, of cigar boxes, a hand high, beside where one stands.
      const chalk = st(0.62, 0.58, 0.5, 0.8), slate = st(0.12, 0.13, 0.16, 0.7), red = st(0.34, 0.09, 0.05, 0.8), gable = (w0: number, h0: number, d0: number, x: number, z: number, wall: Stuff, roof: Stuff) => { const w = w0 * 1.5, h = h0 * 1.5, d = d0 * 1.5; m.box(w, h, d, x, h / 2, z, wall); m.add(new CylinderGeometry(0.001, d * 0.76, h * 0.8, 4, 1).rotateY(Math.PI / 4).scale(w / d, 1, 1).translate(x, h * 1.4, z), roof); };
      gable(0.42, 0.2, 0.24, -2.72, 1.45, STONE, slate); m.box(0.2, 0.75, 0.2, -2.32, 0.375, 1.22, STONE); m.add(new CylinderGeometry(0.001, 0.17, 0.27, 4).rotateY(0.785).translate(-2.32, 0.885, 1.22), slate);
      gable(0.3, 0.22, 0.22, 1.35, 1.6, OAK, red); m.add(new TorusGeometry(0.22, 0.035, 5, 14).translate(1.3, 0.24, 1.82), PALE); for (let i = 0; i < 4; i++) m.bar(0.016, 1.3 - 0.22 * Math.cos(i * 0.785), 0.24 - 0.22 * Math.sin(i * 0.785), 1.82, 1.3 + 0.22 * Math.cos(i * 0.785), 0.24 + 0.22 * Math.sin(i * 0.785), 1.82, PALE, 4);
      for (const [x, z] of [[2.8, -0.75], [2.45, -0.95], [2.1, -0.85]] as const) { m.add(new CylinderGeometry(0.13, 0.16, 0.2, 9).translate(x, 0.1, z), st(0.55, 0.4, 0.14)); m.add(new CylinderGeometry(0.005, 0.18, 0.2, 9).translate(x, 0.3, z), st(0.45, 0.32, 0.1)); }
      gable(0.46, 0.2, 0.22, 0.3, -1.5, chalk, slate); m.box(0.1, 0.56, 0.1, 0.72, 0.28, -1.4, chalk); m.add(new SphereGeometry(0.07, 7, 5).translate(0.72, 0.6, -1.4), st(0.5, 0.36, 0.08, 0.35, 0.6));
      for (const [x, z] of [[-2.5, -1.95], [-2.15, -2.05], [-1.75, -1.95]] as const) gable(0.2, 0.13, 0.17, x, z, chalk, st(0.72, 0.76, 0.82));
      // A rose of the winds in one corner, for whoever thinks he is lost.
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, l = i % 2 ? 0.17 : 0.3; flat([[2.7, 2.1], [2.7 + Math.cos(a - 0.35) * 0.09, 2.1 + Math.sin(a - 0.35) * 0.09], [2.7 + Math.cos(a) * l, 2.1 + Math.sin(a) * l], [2.7 + Math.cos(a + 0.35) * 0.09, 2.1 + Math.sin(a + 0.35) * 0.09]], 0.03, i % 2 ? red : DARK); }
      break;
    }
    case Extra.Music: {
      const x = -1, z = -3.35;
      m.box(1.42, 0.84, 0.5, x, 0.42, z, OAK); m.box(1.5, 0.07, 0.6, x, 0.86, z + 0.02, DARK); m.box(1.42, 0.62, 0.3, x, 1.18, z - 0.12, OAK); m.box(1.52, 0.07, 0.4, x, 1.52, z - 0.1, DARK);
      m.box(1.2, 0.07, 0.26, x, 0.84, z + 0.38, DARK); m.box(1.12, 0.03, 0.2, x, 0.89, z + 0.39, st(0.72, 0.66, 0.52, 0.4)); for (let i = 0; i < 23; i++) { m.box(0.004, 0.032, 0.2, x - 0.54 + i * 0.049, 0.892, z + 0.39, DARK); if (i % 7 !== 2 && i % 7 !== 6 && i < 22) m.box(0.026, 0.03, 0.12, x - 0.515 + i * 0.049, 0.915, z + 0.35, st(0.02, 0.02, 0.022, 0.35)); }
      for (let i = 0; i < 9; i++) { m.rod(0.022, 0.05, x - 0.44 + i * 0.11, 1.02, z + 0.05, st(0.6, 0.55, 0.45, 0.4)); m.add(new CylinderGeometry(0.02, 0.02, 0.03, 8).rotateX(Math.PI / 2).translate(x - 0.44 + i * 0.11, 1.02, z + 0.05), st(0.6, 0.55, 0.45, 0.4)); }
      // Cut boards with red cloth behind, two pedals, and the hymn that is open.
      for (const u of [-1, 0, 1]) { m.box(0.32, 0.34, 0.02, x + u * 0.42, 1.27, z + 0.035, st(0.26, 0.05, 0.035)); for (let i = 0; i < 4; i++) m.box(0.025, 0.34, 0.02, x + u * 0.42 - 0.12 + i * 0.08, 1.27, z + 0.05, OAK); }
      for (const u of [-1, 1]) { m.box(0.25, 0.03, 0.3, x + u * 0.2, 0.12, z + 0.38, IRON, 0, 0.35); m.box(0.24, 0.32, 0.012, x + u * 0.125, 1.75, z - 0.02, st(0.7, 0.65, 0.52, 0.9), u * -0.12, -0.2); for (let i = 0; i < 4; i++) m.box(0.18, 0.012, 0.004, x + u * 0.125, 1.65 + i * 0.065, z - 0.0 + i * -0.013, DARK, u * -0.12, -0.2); }
      for (const u of [-1, 1]) { m.rod(0.075, 0.03, x + u * 0.62, 1.57, z - 0.05, IRON); m.rod(0.03, 0.2, x + u * 0.62, 1.68, z - 0.05, { ...WAX, glow: 0.5 }); }
      m.add(new CylinderGeometry(0.19, 0.19, 0.06, 14).translate(x, 0.55, z + 0.98), st(0.26, 0.05, 0.035)); m.rod(0.04, 0.5, x, 0.27, z + 0.98, OAK); m.rod(0.17, 0.04, x, 0.02, z + 0.98, OAK);
      break;
    }
    case Extra.Font: {
      const z = -1.35, stone = (y: number): Stuff => { const k = 0.85 + 0.25 * hash(Math.round(y * 9)); return st(0.33 * k, 0.33 * k, 0.33 * k, 0.88); };
      m.add(new CylinderGeometry(0.72, 0.8, 0.16, 8).translate(0, 0.08, z), stone(0)); m.add(new CylinderGeometry(0.27, 0.34, 0.5, 8).translate(0, 0.4, z), stone(1)); m.add(new CylinderGeometry(0.62, 0.32, 0.26, 8).translate(0, 0.74, z), stone(2));
      m.add(new LatheGeometry([new Vector2(0.62, 0.86), new Vector2(0.62, 1.0), new Vector2(0.5, 1.0), new Vector2(0.46, 0.9)], 8), stone(3)); m.list[m.list.length - 1]!.rotateY(Math.PI / 8).translate(0, 0, z);
      m.add(new CylinderGeometry(0.49, 0.49, 0.02, 20).translate(0, 0.9, z), st(0.05, 0.1, 0.14, 0.12, 0.1));
      // Frost up the sides, and small icicles where it ran over.
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, l = 0.08 + 0.2 * hash(i); m.add(new CylinderGeometry(0.022, 0.003, l, 5).translate(Math.sin(a) * 0.61, 0.98 - l / 2, z + Math.cos(a) * 0.61), st(0.55, 0.68, 0.8, 0.2)); }
      // Snow in through the roof, on the floor behind it.
      for (let i = 0; i < 5; i++) m.add(new SphereGeometry(0.5 - 0.05 * i, 12, 6).scale(1.2, 0.2, 0.9).translate(-0.9 + i * 0.5, 0, -3.5 + 0.2 * hash(i)), st(0.62, 0.68, 0.76, 0.9));
      break;
    }
    case Extra.Logs: {
      for (const u of [-1, 1]) { m.box(0.12, 1.3, 0.12, u * 1.35, 0.65, -2.62, OAK, 0, 0.1); m.box(0.1, 0.1, 1.2, u * 1.35, 0.06, -3.25, OAK); }
      m.bar(0.05, -1.45, 0.9, -2.55, 1.9, 0.9, -2.55, PALE); m.add(new TorusGeometry(0.1, 0.022, 5, 12).rotateY(Math.PI / 2).translate(1.95, 0.9, -2.55), ROPE);
      for (let i = 0; i < 40; i++) m.box(0.05 + 0.05 * hash(i), 0.02, 0.1 + 0.12 * hash(i + 9), -2.4 + 4.8 * hash(i + 30), 0.012, -2.6 + 3 * hash(i + 60), hash(i) > 0.5 ? PALE : DARK, hash(i + 5) * 3);
      // The block, and the axe that is still in it.
      m.rod(0.27, 0.42, 2.9, 0.21, -0.6, st(0.2, 0.13, 0.08)); m.add(new CylinderGeometry(0.255, 0.255, 0.012, 14).translate(2.9, 0.425, -0.6), PALE); m.bar(0.022, 2.88, 0.5, -0.6, 2.5, 0.98, -0.45, PALE); m.box(0.2, 0.15, 0.035, 2.9, 0.5, -0.6, IRON, 0.5);
      break;
    }
    default: return null;
  }
  return m.done(light(kind));
}

/** The Long Field lies in the evening sun, and everything of its kit is darker for it. */
const light = (kind: number) => (kind === Extra.Chaff || kind === Extra.Well ? 0.5 : 0.72);

/** What moves: one of it, around its own middle. How many there can be is in `MOVING`. */
export const MOVING: Readonly<Partial<Record<number, number>>> = { [Extra.Infirmary]: 2, [Extra.Loft]: 1, [Extra.Eels]: 22, [Extra.Lock]: 14, [Extra.Well]: 1, [Extra.Maps]: 5, [Extra.Font]: 6, [Extra.Logs]: 9 };
export function moving(kind: number): BufferGeometry | null {
  const m = new Make();
  switch (kind) {
    case Extra.Infirmary: { // A leaf of the shutter, from its hinge along +x
      for (let i = 0; i < 4; i++) m.box(0.158, 1.5, 0.03, 0.09 + i * 0.163, 0, 0, i % 2 ? OAK : st(0.2, 0.125, 0.07, 0.7)); for (const y of [-0.5, 0.5]) { m.box(0.64, 0.09, 0.03, 0.33, y, 0.03, OAK); m.box(0.4, 0.035, 0.012, 0.2, y, 0.05, IRON); }
      break;
    }
    case Extra.Loft: { // The rack: bars, and pairs of candles over them by the wick
      for (const x of [-1.85, 0, 1.85]) m.box(0.1, 0.12, 3.6, x, 0.32, 0, OAK);
      for (let r = 0; r < 7; r++) {
        const z = -1.62 + r * 0.54; m.bar(0.028, -2.05, 0.4, z, 2.05, 0.4, z, PALE, 5);
        for (let i = 0; i < 12; i++) { const x = -1.9 + i * 0.345 + 0.05 * hash(i + r * 20), l = 0.34 + 0.22 * hash(i * 3 + r); if (hash(i * 5 + r * 11) < 0.08) continue; for (const u of [-1, 1]) m.add(new CylinderGeometry(0.022, 0.05, l, 6).translate(x, 0.34 - l / 2, z + u * 0.075), st(0.66 + 0.1 * hash(i), 0.53 + 0.08 * hash(i), 0.34, 0.5)); }
      }
      for (const [x, z] of [[-1.85, -1.6], [1.85, -1.6], [-1.85, 1.6], [1.85, 1.6]] as const) m.bar(0.018, x, 0.4, z, x * 0.2, 1.7, z * 0.2, ROPE, 5);
      break;
    }
    case Extra.Eels: {
      let ax = 0, az = -0.5; const skin: Stuff = st(0.075, 0.1, 0.075, 0.18, 0.15), belly: Stuff = st(0.3, 0.31, 0.24, 0.25);
      for (let i = 1; i <= 14; i++) { const u = i / 14, bz = -0.5 + u, bx = 0.11 * Math.sin(u * 9) * (0.4 + 0.6 * u), r = 0.052 * Math.min(1, 0.55 + u * 3) * Math.sqrt(Math.max(0.05, 1 - Math.max(0, 0.55 - u) * 1.5)) * (u > 0.93 ? 0.7 : 1); m.bar(r, ax, r, az, bx, r, bz, i % 5 === 0 ? belly : skin, 7); ax = bx; az = bz; }
      break;
    }
    case Extra.Lock: { // A length of the wave, a metre wide: it comes over itself
      const g = new BoxGeometry(1.12, 1, 1, 5, 8, 9), p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++) { const h = p.getY(i) + 0.5, v = p.getZ(i), x = p.getX(i); p.setXYZ(i, x, h * (0.72 * Math.exp(-((v - 0.1) ** 2) * 7) + 0.05) + 0.03 * h * Math.sin(x * 9 + v * 6), v * 1.5 + h * h * 0.34 * Math.max(0, 1 - Math.abs(v - 0.2) * 1.4)); }
      g.computeVertexNormals(); m.add(g, (_x, y, z) => { const k = Math.min(1, Math.max(0, (y - 0.34) * 3.4 + (z > 0.45 ? 0.5 : 0))); return st(0.05 + 0.5 * k, 0.13 + 0.5 * k, 0.16 + 0.48 * k, 0.16 + 0.6 * k); });
      break;
    }
    case Extra.Well: {
      m.add(new CylinderGeometry(0.17, 0.13, 0.27, 12, 1, true).translate(0, 0.135, 0), PALE); m.add(new CylinderGeometry(0.16, 0.16, 0.015, 12).translate(0, 0.22, 0), st(0.1, 0.2, 0.26, 0.1)); for (const y of [0.05, 0.21]) m.add(new TorusGeometry(0.135 + y * 0.15, 0.012, 5, 14).rotateX(Math.PI / 2).translate(0, y, 0), IRON);
      m.add(new TorusGeometry(0.165, 0.01, 4, 12, Math.PI).translate(0, 0.27, 0), IRON); m.bar(0.013, 0, 0.43, 0, 0, 1.1, 0, ROPE, 5);
      break;
    }
    case Extra.Maps: { // An end of candle in a saucer
      m.add(new CylinderGeometry(0.13, 0.09, 0.03, 14).translate(0, 0.04, 0), st(0.5, 0.5, 0.52, 0.35)); m.add(new CylinderGeometry(0.04, 0.05, 0.16, 9).translate(0, 0.13, 0), { ...WAX, glow: 0.75 }); m.rod(0.007, 0.04, 0, 0.225, 0, DARK, 4);
      break;
    }
    case Extra.Font: { // A sixth of the ice
      const g = new CylinderGeometry(0.485, 0.485, 0.045, 4, 1, false, 0, Math.PI / 3); m.add(g, st(0.5, 0.66, 0.78, 0.14)); break;
    }
    case Extra.Logs: {
      const g = new CylinderGeometry(0.2, 0.215, 2.5, 11, 5), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.07 * Math.sin(a * 5 + y * 1.3) + 0.04 * Math.sin(a * 2 + y * 3); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
      g.rotateZ(Math.PI / 2); g.computeVertexNormals(); m.add(g, (_x, y, z) => { const k = 0.75 + 0.5 * hash(Math.round(Math.atan2(y, z) * 4)); return st(0.17 * k, 0.115 * k, 0.075 * k, 0.95); });
      for (const u of [-1, 1]) { m.add(new CylinderGeometry(0.185, 0.185, 0.02, 14).rotateZ(Math.PI / 2).translate(u * 1.255, 0, 0), st(0.46, 0.33, 0.19, 0.85)); m.add(new TorusGeometry(0.1, 0.008, 4, 14).rotateY(Math.PI / 2).translate(u * 1.268, 0, 0), st(0.3, 0.2, 0.11)); }
      m.box(0.09, 0.12, 0.05, 0.4, 0.2, 0.05, st(0.12, 0.08, 0.05), 0.4);
      break;
    }
    default: return null;
  }
  return m.done(light(kind));
}
