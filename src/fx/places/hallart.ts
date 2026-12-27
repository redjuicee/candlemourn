/** What is whole on the Night of the Notice and made in code (docs/NOTICE.md): shelves, niches, bells in their frame, banners, the stone along the low walls, a window with light in it, and what lies outside in the morning. */
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DataTexture, ExtrudeGeometry, LatheGeometry, LinearFilter, LinearMipmapLinearFilter, OctahedronGeometry, PlaneGeometry, RedFormat, Shape, SphereGeometry, TorusGeometry, UnsignedByteType, Vector2 } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Rng } from '../../core/math.ts';
import { CROWN, DOWN, NICHE, SHELF } from '../../world/hallnet.ts';
import { part, type Stuff } from '../nights/props.ts';

const OAK: Stuff = { c: [0.170, 0.108, 0.060], rough: 0.62, metal: 0 }, WORN: Stuff = { c: [0.225, 0.150, 0.085], rough: 0.5, metal: 0 }, IRON: Stuff = { c: [0.080, 0.070, 0.062], rough: 0.5, metal: 0.5 }, GOLD: Stuff = { c: [0.78, 0.50, 0.17], rough: 0.34, metal: 0.75 };
const STONE: Stuff = { c: [0.20, 0.182, 0.150], rough: 0.86, metal: 0 }, PALE: Stuff = { c: [0.27, 0.243, 0.196], rough: 0.8, metal: 0 }, DEEP: Stuff = { c: [0.15, 0.115, 0.080], rough: 0.95, metal: 0, glow: 0.62 }, CLAY: Stuff = { c: [0.36, 0.25, 0.17], rough: 0.76, metal: 0 }, GLAZED: Stuff = { c: [0.27, 0.165, 0.085], rough: 0.36, metal: 0 }, BRONZE: Stuff = { c: [0.62, 0.36, 0.135], rough: 0.32, metal: 0.8 };
const all = (list: BufferGeometry[]) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))!;
const box = (w: number, h: number, d: number, x: number, y: number, z: number, s: Stuff) => part(new BoxGeometry(w, h, d).translate(x, y, z), s);
const v = (...p: number[]) => { const l: Vector2[] = []; for (let i = 0; i < p.length; i += 2) l.push(new Vector2(p[i]!, p[i + 1]!)); return l; };

/** Its back at z = 0, looking to +z. */
export function shelfGeometry(): BufferGeometry {
  const { long, deep, boards } = SHELF, top = 2.34, list: BufferGeometry[] = [box(long, top, 0.04, 0, top / 2, 0.02, OAK)];
  for (const y of boards) list.push(box(long, 0.05, deep, 0, y, deep / 2, WORN), box(long, 0.09, 0.03, 0, y - 0.05, deep - 0.02, OAK));
  for (const x of [-long / 2, -long / 6, long / 6, long / 2]) list.push(box(0.08, top, deep, x, top / 2, deep / 2, OAK));
  list.push(box(long + 0.2, 0.09, deep + 0.12, 0, top, deep / 2 + 0.02, WORN), box(long + 0.1, 0.1, deep + 0.06, 0, 0.05, deep / 2 + 0.01, OAK));
  return all(list);
}

/** One niche, a metre wide, its foot at 0 and the wall at z = 0: a field for a name, and over it a small arch with a jar in it that somebody lights. */
export function nicheGeometry(): BufferGeometry {
  const { wide: W, high: H, deep: D } = NICHE, list: BufferGeometry[] = [], y0 = 0.28, half = 0.36, r = half, spring = H - 0.16 - r;
  // The front, with an arch cut out of it.
  const s = new Shape(); s.moveTo(-W / 2, y0); s.lineTo(-half, y0); s.lineTo(-half, spring); s.absarc(0, spring, r, Math.PI, 0, true); s.lineTo(half, y0); s.lineTo(W / 2, y0); s.lineTo(W / 2, H); s.lineTo(-W / 2, H); s.closePath();
  list.push(part(new ExtrudeGeometry(s, { depth: D - 0.03, bevelEnabled: false, curveSegments: 8 }), STONE));
  // The hollow behind it, round like an apse and clear of the wall's own stones; lit by the small flame that stands in it (hall.ts), less the further off.
  const hollow = new PlaneGeometry(half * 2 + 0.02, H - y0, 10, 12), hp = hollow.getAttribute('position'), FLAME = [0.17, 0.43, 0.16] as const, near = (x: number, y: number, z: number) => 1 / (1 + ((x - FLAME[0]) ** 2 + (y - FLAME[1]) ** 2 + (z - FLAME[2]) ** 2) / 0.045);
  for (let i = 0; i < hp.count; i++) hp.setXYZ(i, hp.getX(i), hp.getY(i) + (H + y0) / 2 - 0.02, 0.065 + 0.075 * (hp.getX(i) / half) ** 2);
  hollow.computeVertexNormals(); list.push(part(hollow, (x, y, z) => ({ ...DEEP, as: 2, glow: 0.98 * Math.sqrt(near(x, y, z)) })));
  // A moulding round the arch, a shelf, and the field for the name.
  list.push(part(new TorusGeometry(r + 0.035, 0.028, 5, 14, Math.PI).translate(0, spring, D - 0.03), PALE)); for (const x of [-1, 1]) list.push(box(0.056, spring - y0, 0.056, x * (r + 0.035), (spring + y0) / 2, D - 0.03, PALE));
  list.push(box(W, 0.07, D + 0.07, 0, y0, (D + 0.07) / 2, PALE), box(W, y0 - 0.03, D - 0.02, 0, (y0 - 0.03) / 2, (D - 0.02) / 2, STONE), box(W, 0.05, D + 0.03, 0, H - 0.02, (D + 0.03) / 2, PALE));
  list.push(part(new LatheGeometry(v(0.0001, 0, 0.09, 0.005, 0.15, 0.09, 0.155, 0.17, 0.11, 0.26, 0.075, 0.29, 0.1, 0.31, 0.06, 0.345, 0.02, 0.36, 0.0001, 0.39), 16).scale(0.88, 0.94, 0.88).translate(-0.1, y0 + 0.035, 0.205), (x, y, z) => {
    // An earthen jar, glazed as far down as the potter's hand held it, and the flame's side of it bright.
    const k = Math.hypot(x + 0.1, z - 0.205) || 1, to = Math.hypot(FLAME[0] - x, FLAME[1] - y, FLAME[2] - z), side = Math.max(0, ((x + 0.1) / k * (FLAME[0] - x) + (z - 0.205) / k * (FLAME[2] - z)) / to * 0.7 + 0.3);
    return { ...(y > y0 + 0.17 ? GLAZED : CLAY), as: 0, glow: 0.10 + 0.55 * side * Math.sqrt(near(x, y, z)) };
  }));
  return all(list);
}

/** Two posts and a beam for a bell a metre and a half across, which hangs along x. The bell itself swings and is drawn by itself. */
export const HANGS = 2.75;
export function frameGeometry(): BufferGeometry {
  const list: BufferGeometry[] = [box(3.1, 0.24, 0.26, 0, HANGS + 0.12, 0, WORN)];
  for (const x of [-1.3, 1.3]) {
    list.push(box(0.22, HANGS + 0.3, 0.22, x, (HANGS + 0.3) / 2, 0, OAK), box(0.26, 0.16, 1.5, x, 0.08, 0, OAK), box(0.3, 0.06, 0.3, x, HANGS + 0.33, 0, WORN));
    for (const s of [-1, 1]) list.push(part(new BoxGeometry(0.12, 1.15, 0.12).rotateX(s * 0.62).translate(x, 0.55, s * 0.33), OAK));
    list.push(part(new BoxGeometry(0.12, 0.9, 0.12).rotateZ(x > 0 ? 0.75 : -0.75).translate(x * 0.76, HANGS - 0.26, 0), OAK));
  }
  return all(list);
}
export function bellGeometry(): BufferGeometry {
  // From the crown down to the lip and up again inside; the origin is where it hangs.
  const body = new LatheGeometry(v(0.0001, -0.18, 0.2, -0.19, 0.31, -0.25, 0.36, -0.4, 0.385, -0.44, 0.38, -0.5, 0.41, -0.8, 0.48, -1.1, 0.505, -1.13, 0.51, -1.18, 0.6, -1.34, 0.73, -1.5, 0.75, -1.56, 0.7, -1.55, 0.55, -1.34, 0.4, -1.0, 0.33, -0.5, 0.0001, -0.32).reverse(), 26);
  const list = [part(body, (_x, y) => ({ ...BRONZE, c: y > -0.46 && y < -0.36 || y > -1.2 && y < -1.1 ? [0.86, 0.56, 0.22] : BRONZE.c }))];
  for (const a of [0, 1, 2]) list.push(part(new TorusGeometry(0.1, 0.035, 5, 10, Math.PI).rotateY(a * Math.PI / 3).translate(0, -0.17, 0), BRONZE));
  list.push(box(0.1, 0.24, 0.1, 0, -0.03, 0, IRON), part(new CylinderGeometry(0.03, 0.04, 1.1, 6).translate(0, -0.95, 0), IRON), part(new SphereGeometry(0.12, 10, 8).translate(0, -1.52, 0), IRON));
  return all(list);
}

/** An iron ring for candles, its cups at y = 0, on three rods and a chain that goes up out of the light. */
export function crownGeometry(): BufferGeometry {
  const { r, n } = CROWN, rng = new Rng(71), wax: Stuff = { c: [0.66, 0.52, 0.32], rough: 0.42, metal: 0 }, list: BufferGeometry[] = [];
  // A flat hoop with its two edges beaten over, and a smaller one inside it.
  for (const [q, h, w] of [[r, 0.085, 0.030], [r * 0.42, 0.055, 0.022]] as const) list.push(part(new LatheGeometry(v(q - w / 2, -0.11, q + w / 2, -0.112, q + w * 0.9, -0.112 + h * 0.12, q + w * 0.32, -0.112 + h * 0.25, q + w * 0.32, -0.112 + h * 0.78, q + w * 0.9, -0.112 + h * 0.9, q + w / 2, -0.110 + h, q - w / 2, -0.110 + h, q - w / 2, -0.11), 40), IRON));
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, x = Math.sin(a), z = Math.cos(a); list.push(part(new LatheGeometry(v(0.018, -0.115, 0.040, -0.085, 0.075, -0.045, 0.108, -0.022, 0.118, -0.006, 0.106, -0.008, 0.0001, -0.022), 11).translate(x * r, 0, z * r), IRON));
    // What it has lost lies in its pan, and hangs over on one side or two.
    list.push(part(new LatheGeometry(v(0.098, -0.014, 0.080, 0.002, 0.045, 0.010, 0.0001, 0.014), 9).translate(x * r, 0, z * r), wax));
    for (let k = rng.int(1, 3); k > 0; k--) { const b = rng.range(0, 6.283), l = rng.range(0.05, 0.19), t = rng.range(0.010, 0.017); list.push(part(new LatheGeometry(v(0.0001, -l - 0.02, t * 1.1, -l, t * 0.7, -l * 0.6, t, -0.02, t * 1.4, 0.004, 0.0001, 0.010), 6).translate(x * r + Math.sin(b) * 0.112, 0, z * r + Math.cos(b) * 0.112), wax)); }
    if (i % 3 === 0) list.push(part(new CylinderGeometry(0.013, 0.013, Math.hypot(r, 1.05), 5).rotateX(-Math.atan2(r, 1.05)).translate(0, 0.455, r / 2).rotateY(a), IRON), part(new BoxGeometry(0.045, 0.016, r).translate(0, -0.07, r / 2).rotateY(a), IRON), part(new TorusGeometry(0.030, 0.010, 4, 9).rotateY(Math.PI / 2).translate(0, -0.005, r).rotateY(a), IRON));
  }
  for (let k = 0; k < 9; k++) list.push(part(new TorusGeometry(0.045, 0.013, 4, 8).scale(0.7, 1.35, 1).rotateY(k % 2 ? Math.PI / 2 : 0).translate(0, 1.02 + k * 0.098, 0), IRON));
  return all(list);
}

/** Whole cloth on its pole: a snuffer sewn on in gold, a border, and a fringe. It takes the colour it brings. */
export function bannerGeometry(): BufferGeometry {
  const list: BufferGeometry[] = [part(new CylinderGeometry(0.028, 0.032, 2.9, 7).translate(0, 1.45, -0.06), OAK), part(new CylinderGeometry(0.024, 0.024, 1.36, 6).rotateZ(Math.PI / 2).translate(0, 2.62, -0.01), OAK), part(new SphereGeometry(0.065, 8, 6).scale(1, 1.5, 1).translate(0, 2.96, -0.06), GOLD), box(0.6, 0.06, 0.08, 0, 0.03, -0.06, OAK), box(0.08, 0.06, 0.6, 0, 0.03, -0.06, OAK)];
  for (const x of [-0.7, 0.7]) list.push(part(new SphereGeometry(0.045, 7, 5).translate(x, 2.62, -0.01), GOLD));
  const wave = (x: number, y: number) => 0.035 + Math.sin(x * 9 + y * 1.1) * 0.035 * (2.7 - y) * 0.5;
  const sheet = (w: number, y0: number, y1: number, nx: number, ny: number, off: number, st: Stuff | ((x: number, y: number, z: number) => Stuff), shape?: (x: number, k: number) => number) => {
    const g = new PlaneGeometry(w, y1 - y0, nx, ny).translate(0, (y0 + y1) / 2, 0), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i); const k = (y - y0) / (y1 - y0); if (shape) { x = shape(x, k); } else if (k < 0.01) y -= 0.2 * (1 - Math.abs(x) / (w / 2)); p.setXYZ(i, x, y, wave(x, y) + off); }
    g.computeVertexNormals(); return part(g, st);
  };
  const CLOTH: Stuff = { c: [1, 1, 1], rough: 0.88, metal: 0, own: 1 }, SEWN: Stuff = { ...GOLD, metal: 0.45, rough: 0.5 };
  for (const [off, flip] of [[0, 1], [-0.008, -1]] as const) { const g = sheet(1.16, 0.72, 2.6, 18, 14, off, (x, y) => (Math.abs(x) > 0.51 || y > 2.5 || y < 0.72 + 0.10 - 0.2 * (1 - Math.abs(x) / 0.58) ? SEWN : CLOTH)); if (flip < 0) { const n = g.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } } list.push(g); }
  // The snuffer: a cone with a handle.
  list.push(sheet(0.44, 1.35, 1.88, 6, 4, 0.012, SEWN, (x, k) => x * (1 - 0.74 * k)), sheet(0.07, 1.88, 2.28, 1, 3, 0.012, SEWN));
  return all(list);
}

const COPE: Stuff = { c: [0.118, 0.106, 0.088], rough: 0.8, metal: 0 }, SET: Stuff = { c: [0.082, 0.075, 0.064], rough: 0.9, metal: 0 };
/** Two metres of smooth stone over the broken top of the kit's low wall; the wall's face is at z = 0. */
export function copingGeometry(): BufferGeometry { return all([box(2.02, 0.12, 0.66, 0, 0.92, -0.24, COPE), box(2.0, 0.34, 0.56, 0, 0.72, -0.25, SET)]); }
export function capGeometry(): BufferGeometry { return all([box(0.86, 0.14, 0.86, 0, 1.08, 0, COPE), box(0.74, 0.55, 0.74, 0, 0.78, 0, SET)]); }

/** A tall window, with the room behind it burning. On the wall at z = 0. */
export function windowGeometry(): BufferGeometry {
  const w = 0.56, foot = 1.15, spring = 2.6, list: BufferGeometry[] = [], arch = (r: number) => { const s = new Shape(); s.moveTo(-r, foot - (r - w)); s.lineTo(r, foot - (r - w)); s.lineTo(r, spring); s.quadraticCurveTo(r, spring + r * 0.9, 0, spring + r * 1.5); s.quadraticCurveTo(-r, spring + r * 0.9, -r, spring); s.closePath(); return s; };
  const frame = arch(w + 0.16); frame.holes.push(arch(w)); list.push(part(new ExtrudeGeometry(frame, { depth: 0.12, bevelEnabled: false, curveSegments: 6 }), PALE));
  const pane = new ExtrudeGeometry(arch(w), { depth: 0.02, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, 0.012); list.push(part(pane, (x, y) => ({ c: [0.2, 0.12, 0.05], rough: 0.3, metal: 0, glow: 0.95 + 0.4 * Math.sin(y * 2 + 0.4) - Math.abs(x) * 0.5 })));
  list.push(box(0.055, 2.1, 0.06, 0, 2.2, 0.05, PALE)); for (const y of [1.55, 1.95, 2.35, 2.75]) list.push(box(w * 2, 0.028, 0.045, 0, y, 0.045, IRON)); for (const x of [-0.28, 0.28]) list.push(box(0.022, 1.7, 0.04, x, 2.0, 0.045, IRON));
  return all(list);
}

/** A strip of carpet, two metres of it, along z. */
export function runnerGeometry(): BufferGeometry {
  const g = new PlaneGeometry(1.9, 2, 38, 40).rotateX(-Math.PI / 2).translate(0, 0.012, 0), flat = g.toNonIndexed(), p = flat.getAttribute('position');
  const RED: Stuff = { c: [0.135, 0.018, 0.017], rough: 0.95, metal: 0 }, DARK: Stuff = { c: [0.045, 0.014, 0.022], rough: 0.95, metal: 0 }, THREAD: Stuff = { c: [0.36, 0.215, 0.065], rough: 0.7, metal: 0.15 };
  const of = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3; for (let k = 0; k < 3; k++) { of[(i + k) * 2] = Math.floor(x * 20 + 100) / 20 - 5 + 0.025; of[(i + k) * 2 + 1] = Math.floor(z * 20 + 100) / 20 - 5 + 0.025; } }
  // It has lain here for years: walked paler down its middle, no two knots of one dye, and it does not lie quite flat.
  for (let i = 0; i < p.count; i++) p.setY(i, 0.012 + 0.005 * (1 + Math.sin(p.getZ(i) * Math.PI * 2 + p.getX(i) * 1.7)) + 0.003 * (1 + Math.sin(p.getZ(i) * Math.PI * 5 - p.getX(i) * 4))); flat.setAttribute('normal', new BufferAttribute(new Float32Array(p.count * 3).map((_, i) => { const v = Math.floor(i / 3), x = p.getX(v), z = p.getZ(v), dz = 0.0314 * Math.cos(z * Math.PI * 2 + x * 1.7) + 0.0471 * Math.cos(z * Math.PI * 5 - x * 4), dx = 0.0085 * Math.cos(z * Math.PI * 2 + x * 1.7) - 0.012 * Math.cos(z * Math.PI * 5 - x * 4), l = Math.hypot(dx, 1, dz); return [-dx / l, 1 / l, -dz / l][i % 3]!; }), 3));
  let n = 0;
  return part(flat, () => { const own = of[n * 2]!, at = of[n * 2 + 1]!, s = yarn(), h = Math.sin(own * 127.1 + at * 311.7) * 43758.5, k = 0.74 + 0.46 * (h - Math.floor(h)) + 0.10 * Math.sin(at * 6.283 * 2 + own * 3), worn = Math.max(0, 1 - Math.abs(own) / 0.42) * 0.30; return { ...s, c: [s.c[0]! * k + worn * 0.045, s.c[1]! * k + worn * 0.030, s.c[2]! * k + worn * 0.022] }; });
  function yarn(): Stuff { const x = Math.abs(of[n * 2]!), z = of[n * 2 + 1]!; n++;  const u = Math.abs(((z + 1) % 1) - 0.5), dia = x + u; return x > 0.88 || (x > 0.70 && x < 0.76) ? THREAD : x > 0.7 ? DARK : Math.abs(dia - 0.45) < 0.036 ? THREAD : dia < 0.22 ? DARK : RED; }
}

/** Out of doors in the morning, from the foot of the abbey's wall along +z: the ground beside the steps, the road, its grass and its walls. The steps begin at z = 0 and are eight metres long. */
const bend = (z: number) => Math.sin(Math.max(0, z - 10) * 0.12) * 0.7;
/** How high the ground lies by the last road. */
const roadLie = (x: number, z: number) => { const side = Math.abs(x - bend(z)), k = Math.max(0, Math.min(1, (side - 2.4) / 2.6)), bank = k * k * (3 - 2 * k); return -8 * DOWN - 0.03 + bank * (0.16 + 0.10 * Math.sin(x * 0.7 + z * 0.35)) + Math.max(0, side - 8) * 0.10; };
/** One tuft: eight blades that lean out and bend over, half of them with the wind; dark at the foot, and each takes the colour it brings. */
export function tuftGeometry(): BufferGeometry {
  const rng = new Rng(41), at: number[] = [], up: number[] = [], dye: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + rng.range(-0.4, 0.4), out = 0.12 + 0.80 * Math.sqrt(rng.next()), x = Math.sin(a) * out, z = Math.cos(a) * out, h = rng.range(0.6, 1.15) * (1.15 - out * 0.45), t = rng.range(0, 6.283), sx = Math.cos(t), sz = Math.sin(t), w = rng.range(0.040, 0.066), lean = rng.range(0.12, 0.42), dx = Math.sin(a) * lean + 0.22, dz = Math.cos(a) * lean + 0.12, k = rng.range(0.75, 1.15), dry = rng.chance(0.2) ? 1 : 0;
    const row = [0, 0.5, 1].map((u) => ({ x: x + dx * h * u * u * 0.8, y: h * (u - 0.22 * u * u) * 0.95, z: z + dz * h * u * u * 0.8, w: w * (1 - u * u * 0.96), c: (0.16 + 0.70 * u + 0.35 * u * u) * k }));
    const put = (q: { x: number; y: number; z: number; w: number; c: number }, s: number, back: number) => { at.push(q.x + sx * q.w * s, q.y, q.z + sz * q.w * s); const nx = -sz * back * 0.35 + dx * 0.5, nz = sx * back * 0.35 + dz * 0.5, l = Math.hypot(nx, 0.8, nz); up.push(nx / l, 0.8 / l, nz / l); dye.push(q.c * (1 + dry * 0.9), q.c * (1 + dry * 0.35), q.c * (1 + dry * 0.1)); };
    for (const b of [1, -1]) { const [p, q, r] = row as [typeof row[0], typeof row[0], typeof row[0]], tri = (...v: [typeof p, number][]) => { for (const [c, s] of b > 0 ? v : v.reverse()) put(c, s, b); }; tri([p, -1], [p, 1], [q, 1]); tri([p, -1], [q, 1], [q, -1]); tri([q, -1], [q, 1], [r, 0]); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(up), 3)); g.setIndex([...Array(at.length / 3).keys()]);
  const n = at.length / 3, what = new Float32Array(n * 4); for (let i = 0; i < n; i++) what.set([0.62, 0, 1, 0], i * 4);
  g.setAttribute('dye', new BufferAttribute(new Float32Array(dye), 3)); g.setAttribute('stuff', new BufferAttribute(what, 4)); return g;
}
/** Where the tufts stand by the last road, in its own metres: x, y, z, size, turn, and the colour each brings. Thin on the crown of the road, long under the walls, grey here and there with dew. */
export function* tufts(want: number): Generator<readonly [number, number, number, number, number, number, number, number]> {
  const rng = new Rng(57);
  for (let n = 0, tries = 0; n < want && tries < want * 6; tries++) {
    const z = rng.range(8.8, 47), far = rng.next(), s = rng.chance(0.5) ? 1 : -1, x = bend(z) + (rng.chance(0.05) ? rng.range(-0.35, 0.35) : s * (1.25 + Math.pow(far, 1.35) * 10)), side = Math.abs(x - bend(z)), clump = Math.sin(x * 1.9 + Math.sin(z * 1.4) * 2) * Math.sin(z * 1.7 + Math.sin(x * 1.1) * 2);
    if (side < 2.3 && rng.next() > Math.max(0.10, (side - 1.1) * 0.75)) continue; if (side > 8.5 && rng.chance(0.45)) continue; if (clump < -0.45 && rng.chance(0.5)) continue;
    const wall = Math.exp(-(((side - 6.1) / 0.75) ** 2)), h = (0.17 + 0.11 * rng.next() + Math.max(0, clump) * 0.17 + wall * 0.22) * Math.min(1, 0.38 + side * 0.17), dry = Math.max(0, Math.min(1, 0.35 + 0.5 * Math.sin(x * 0.45 + 1.2) * Math.sin(z * 0.31 + x * 0.12) + rng.range(-0.3, 0.3))), k = rng.range(0.7, 1.15), dew = rng.chance(0.2) ? 0.05 : 0;
    n++; yield [x, roadLie(x, z) - 0.02, z, h * 1.25, rng.range(0, 6.283), (0.120 + 0.24 * dry) * k + dew, (0.200 + 0.095 * dry) * k + dew, (0.055 + 0.03 * dry) * k + dew];
  }
}
export function morningGeometry(): BufferGeometry {
  const rng = new Rng(29), W = 34, L = 62, low = -8 * DOWN - 0.03, list: BufferGeometry[] = [], g = new PlaneGeometry(W, L, 136, 124).rotateX(-Math.PI / 2).translate(0, 0, L / 2 - 3.4), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    // Its last metres are drawn out on both hands and at the end, as far as one can see from the road: no edge to the world.
    const X = p.getX(i), Z = p.getZ(i), x = Math.abs(X) > 13 ? Math.sign(X) * (13 + (Math.abs(X) - 13) * 7) : X, z = Z > 50 ? 50 + (Z - 50) * 5 : Z; p.setX(i, x); p.setZ(i, z);
    const side = Math.abs(x - bend(z)), down = Math.max(0, Math.min(1, z / 8)), k = Math.max(0, Math.min(1, (side - 2.4) / 2.6)), bank = k * k * (3 - 2 * k);
    const y = low * down - 0.12 * (1 - down) - (z < 9 && side < 2.3 ? 0.3 : 0) + bank * (0.16 + 0.10 * Math.sin(x * 0.7 + z * 0.35)) + Math.max(0, side - 8) * 0.10 + (side > 1.7 ? rng.range(-0.035, 0.045) : side > 1.1 || side < 0.45 ? rng.range(0, 0.02) : -0.03);
    // Under the passage out of the abbey, and up to its wall, it keeps below the floor.
    p.setY(i, z < 1.5 ? Math.min(y, side < 2.6 ? -0.6 : -0.08) : y);
  }
  g.computeVertexNormals(); const flat = g.toNonIndexed();
  list.push(part(flat, (x, _y, z) => {
    const side = Math.abs(x - bend(z)), t = 0.86 + 0.16 * Math.sin(x * 2.1 + z * 0.7) * Math.sin(z * 1.7 - x), k = Math.max(0, Math.min(1, (side - 1.5) / 0.9)), rut = 0.88 + 0.12 * Math.sin(z * 3.1 + x * 5) - 0.42 * Math.exp(-(((side - 0.80 + 0.10 * Math.sin(z * 0.9)) / 0.20) ** 2)), dry = Math.max(0, Math.sin(x * 0.45 + 1.2) * Math.sin(z * 0.31 + x * 0.12) + 0.25);
    return { c: [(0.150 * rut * (1 - k) + (0.058 + dry * 0.05) * k) * t, (0.124 * rut * (1 - k) + (0.070 + dry * 0.03) * k) * t, (0.092 * rut * (1 - k) + 0.036 * k) * t], rough: 0.94, metal: 0, as: 4 };
  }));
  const lie = roadLie;
  // What the wheels have not pressed in yet.
  for (let i = 0; i < 620; i++) { const z = rng.range(8.6, 50), x = bend(z) + rng.range(-1, 1) * rng.range(0.2, 2.3), r = rng.range(0.018, 0.055) * (rng.chance(0.06) ? 2 : 1), c = rng.range(0.10, 0.26); list.push(part(new OctahedronGeometry(r, 0).scale(1.2, 0.6, 1).rotateY(rng.range(0, 6)).translate(x, lie(x, z) + 0.004, z), { c: [c, c * 0.96, c * 0.88], rough: 0.8, metal: 0 })); }
  // Dry walls on both hands, with gaps where they have come down: three courses of what the field gave, and flat ones set on edge along the top.
  const rubble = (x: number, y: number, z: number, w: number, h: number, d: number, turn: number) => {
    const g = new BoxGeometry(w, h, d, 2, 1, 2), q = g.getAttribute('position'), own = rng.range(0, 9), c = rng.range(0.085, 0.215), warm = rng.range(-0.012, 0.022), moss = rng.next() * 0.8;
    for (let i = 0; i < q.count; i++) { const X = q.getX(i), Y = q.getY(i), Z = q.getZ(i), k = 1 - 0.16 * (Math.abs(X) / w * Math.abs(Y) / h + Math.abs(Z) / d * Math.abs(Y) / h) * 4 + 0.05 * Math.sin(X * 19 + Y * 23 + Z * 17 + own); q.setXYZ(i, X * k, Y * k, Z * k); } g.computeVertexNormals(); g.rotateY(turn).translate(x, y, z);
    list.push(part(g, (X, Y, Z) => { const top = Math.max(0, Math.min(1, (Y - y) / h + 0.5)), m = moss * top * Math.max(0, 0.4 + Math.sin(X * 11 + Z * 13 + own)), k = (0.45 + 0.6 * top) * (0.9 + 0.2 * Math.sin(X * 31 + Z * 27)); return { c: [((c + warm) * (1 - m) + 0.085 * m) * k, (c * (1 - m) + 0.115 * m) * k, ((c - warm) * (1 - m) + 0.035 * m) * k], rough: 0.92, metal: 0, as: 2 }; }));
  };
  for (const s of [-1, 1]) for (let course = 0; course < 4; course++) for (let z = 11 + rng.range(0, 0.3); z < 50;) {
    const edge = course === 3, long = edge ? rng.range(0.24, 0.58) : rng.range(0.28, 0.62), m = z + long / 2; z += long + 0.012; if ((m > 26.5 - course * 0.25 && m < 35 + course * 0.3) || (m > 21 - course * 0.2 && m < 23.4 + course * 0.25)) continue;
    const y = lie(s * 6.1, m) - 0.04, x = s * 6.1 + Math.sin(m * 0.5) * 0.10 + rng.range(-0.035, 0.035); if (edge) rubble(x, y + 0.66, m, rng.range(0.42, 0.56), rng.range(0.09, 0.15), long, rng.range(-0.16, 0.16)); else rubble(x, y + 0.10 + course * 0.195, m, rng.range(0.40, 0.52) - course * 0.03, 0.205, long, rng.range(-0.1, 0.1));
  }
  // Thorns that have lost their leaves, a stone that says how far it is, and a heap of what was left over from the wall.
  const branch = (x: number, y: number, z: number, dx: number, dy: number, dz: number, long: number, thick: number, deep: number) => {
    const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; const X = x + dx * long, Y = y + dy * long, Z = z + dz * long, c = new CylinderGeometry(thick * 0.6, thick, long, 5, 1, true).translate(0, long / 2, 0).rotateZ(-Math.acos(Math.max(-1, Math.min(1, dy)))).rotateY(Math.atan2(-dz, dx)).translate(x, y, z);
    list.push(part(c, { c: [0.085, 0.074, 0.062], rough: 0.95, metal: 0 })); if (deep > 0) for (let i = 0, n = deep > 1 ? 3 : 2; i < n; i++) branch(X, Y, Z, dx + rng.range(-0.9, 0.9), dy + rng.range(-0.15, 0.6), dz + rng.range(-0.9, 0.9), long * rng.range(0.55, 0.85), thick * 0.58, deep - 1);
  };
  for (const [x, z] of [[-8.6, 13], [8.2, 17.5], [-9.4, 23.5], [9.6, 25], [-8, 44], [8.8, 43]] as const) branch(x, low + 0.1, z, rng.range(-0.2, 0.2), 1, rng.range(-0.2, 0.2), rng.range(1, 1.4), 0.15, 4);
  list.push(part(new CylinderGeometry(0.2, 0.24, 0.75, 9).scale(1.1, 1, 0.6).translate(2.7, low + 0.42, 13.5), { c: [0.17, 0.17, 0.155], rough: 0.9, metal: 0 })); for (let i = 0; i < 9; i++) list.push(part(new SphereGeometry(rng.range(0.14, 0.27), 6, 4).scale(1.2, 0.7, 1).translate(rng.range(4.6, 5.7), low + 0.2, rng.range(21, 23.4)), { c: [0.13, 0.13, 0.118], rough: 0.95, metal: 0 }));
  return all(list.map((q) => (q.index ? q.toNonIndexed() : q)));
}

/** Whoever has a niche. Ordinary names, none of them anybody's in the story. */
const NAMES = ['Cicely Corder', 'Giles Holm', 'Avis Dove', 'Adam Stook', 'Sibyl Penn', 'Alys Rook', 'Robin Wicker', 'Tobe Tawse', 'Simon Hollin', 'Beton Ottery', 'Jude Peck', 'Amice Latch', 'Colin Moat', 'Hal Tiller', 'Dick Bracken', 'Eda Mullen', 'Fulk Pinnock', 'Gilly Swale', 'Idony Underhill', 'Nicol Askew', 'Perkin Bowyer', 'Quentin Coggan', 'Sam Ebbs', 'Vera Flint', 'Ysolt Gorse', 'Dinah Inkpen', 'Flora Jessop', 'Gregory Lorimer', 'Jasper Plover', 'Adela Selwyn', 'Alban Upton', 'Anselm Vetch', 'Blanche Wharton', 'Cecil Hoskin', 'Clara Dabney', 'Conrad Emery', 'Delia Gaunt', 'Denys Heron', 'Edgar Loomis', 'Fabian Medlar', 'Harold Oxley', 'Ingrid Pruett', 'Ivo Rowsell', 'Jocelyn Skelton', 'Judith Tuckett', 'Kenelm Uffley', 'Linus Bagshot', 'Lydia Culpin', 'Miles Droy', 'Muriel Ambler', 'Ogden Dorling', 'Philippa Elvery', 'Roland Fettle', 'Selma Gosling', 'Sylvia Hambly', 'Theo Izzard', 'Vincent Jolley', 'Oswin Kerslake', 'Gerard Lathbury', 'Eustace Mundy', 'Drusilla Orpin', 'Bertram Padgett', 'Beryl Quarles', 'Astrid Sproat'];
export const NAME_COLUMNS = 4, NAME_ROWS = 16;
/** All the names on one sheet, white on black, to be read as how much gold there is. */
export function namesTexture(): DataTexture {
  const c = document.createElement('canvas'), W = 256, H = 64; c.width = W * NAME_COLUMNS; c.height = H * NAME_ROWS; const x = c.getContext('2d')!;
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 46px ${getComputedStyle(document.body).fontFamily || 'Georgia, serif'}`;
  NAMES.forEach((n, i) => x.fillText(n, (i % NAME_COLUMNS + 0.5) * W, (Math.floor(i / NAME_COLUMNS) + 0.53) * H, W - 14));
  const of = x.getImageData(0, 0, c.width, c.height).data, one = new Uint8Array(c.width * c.height); for (let i = 0; i < one.length; i++) one[i] = of[i * 4]!;
  const t = new DataTexture(one, c.width, c.height, RedFormat, UnsignedByteType); t.generateMipmaps = true; t.needsUpdate = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 8; t.flipY = false; return t;
}
