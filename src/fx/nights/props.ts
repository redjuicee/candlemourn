/**
 * Two small things made in code, not by the kit: a pewter chamber stick with an end of candle on it, and a kitchen chair
 * with somebody's coat over its back. Each is one instanced draw in the main scene, there only while one of them is.
 */
import { BoxGeometry, BufferAttribute, LatheGeometry, Mesh, TorusGeometry, Vector2, BufferGeometry, type DataTexture, type Scene } from 'three/webgpu';
import { abs, attribute, cos, float, max, mix, positionWorld, sin, smoothstep, texture, transformNormalToView, varying, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Trail } from '../trails.ts';
import { Instances } from '../buffer.ts';
import { bare, calm, metal, relief } from '../../engine/matter.ts';
import type { Rgb } from '../palette.ts';
import { LeanMaterial } from '../../engine/shine.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
/** What a part is made of: its colour, then roughness, metal, how much of it takes the colour the instance brings, and how much it glows. */
export interface Stuff { c: Rgb; rough: number; metal: number; own?: number; glow?: number; /** what a pixel draws on it, where its colour would not say so: 0 nothing, 1 the grain of timber, 2 the cracks and stains of stone, 3 rust, 4 crumbs of earth and what grows close on it */ as?: number }

export function part(g: BufferGeometry, s: Stuff | ((x: number, y: number, z: number) => Stuff)): BufferGeometry {
  const p = g.getAttribute('position'), n = p.count, dye = new Float32Array(n * 3), what = new Float32Array(n * 4); let as = -1;
  for (let i = 0; i < n; i++) { const m = typeof s === 'function' ? s(p.getX(i), p.getY(i), p.getZ(i)) : s; dye.set(m.c, i * 3); what.set([m.rough, m.metal, m.own ?? 0, m.glow ?? 0], i * 4); as = m.as ?? as; }
  g.deleteAttribute('uv'); g.setAttribute('dye', new BufferAttribute(dye, 3)); g.setAttribute('stuff', new BufferAttribute(what, 4)); g.setAttribute('way', new BufferAttribute(grainOf(g, dye, what, as), 4));
  return g;
}
/** How many parts there have been: each is cut from another place of the log. */
let cut = 0;
/** Which way the grain of a part runs and what it is, so that a pixel can draw it: metres along the part's longest way, metres across it (both of the others, so that no side is without), what it is (0 plain, 1 timber, 2 stone, 3 metal). */
function grainOf(g: BufferGeometry, dye: Float32Array, what: Float32Array, as: number): Float32Array {
  const p = g.getAttribute('position').array as Float32Array, n = p.length / 3, out = new Float32Array(n * 4), m = [0, 0, 0], q = [0, 0, 0, 0, 0, 0]; cut++;
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) m[k]! += p[i * 3 + k]! / n;
  for (let i = 0; i < n; i++) { const x = p[i * 3]! - m[0]!, y = p[i * 3 + 1]! - m[1]!, z = p[i * 3 + 2]! - m[2]!; q[0]! += x * x; q[1]! += y * y; q[2]! += z * z; q[3]! += x * y; q[4]! += y * z; q[5]! += x * z; }
  // The longest way through it, by asking the same thing of a guess some dozen times.
  let a = q[0]! >= q[1]! && q[0]! >= q[2]! ? 1 : 0.1, b = q[1]! > q[0]! && q[1]! >= q[2]! ? 1 : 0.12, c = q[2]! > q[0]! && q[2]! > q[1]! ? 1 : 0.14;
  for (let k = 0; k < 14; k++) { const x = q[0]! * a + q[3]! * b + q[5]! * c, y = q[3]! * a + q[1]! * b + q[4]! * c, z = q[5]! * a + q[4]! * b + q[2]! * c, l = Math.hypot(x, y, z) || 1; a = x / l; b = y / l; c = z / l; }
  const ex = Math.abs(b) < 0.8 ? -c : 0, ey = Math.abs(b) < 0.8 ? 0 : c, ez = Math.abs(b) < 0.8 ? a : -b, el = Math.hypot(ex, ey, ez) || 1, fx = (b * ez - c * ey) / el, fy = (c * ex - a * ez) / el, fz = (a * ey - b * ex) / el;
  for (let i = 0; i < n; i++) {
    const x = p[i * 3]! - m[0]!, y = p[i * 3 + 1]! - m[1]!, z = p[i * 3 + 2]! - m[2]!, r = dye[i * 3]!, gr = dye[i * 3 + 1]!, bl = Math.max(1e-4, dye[i * 3 + 2]!), metal = what[i * 4 + 1]!, bare = what[i * 4 + 2]! === 0 && what[i * 4 + 3]! < 0.3;
    out[i * 4] = x * a + y * b + z * c + cut * 0.37 % 7; out[i * 4 + 1] = (x * ex + y * ey + z * ez) / el + (x * fx + y * fy + z * fz) * 0.83 + cut * 0.61 % 5;
    out[i * 4 + 2] = as >= 0 ? as : !bare ? 0 : metal > 0.3 ? 3 : r > bl * 1.6 && r < gr * 1.95 && gr > bl * 1.15 && r < 0.42 && what[i * 4]! < 0.9 ? 1 : Math.abs(r - bl) < r * 0.36 && r > 0.03 && r < 0.36 && what[i * 4]! > 0.38 ? 2 : 0;
  }
  return out;
}

/** Height of the wick over the floor, for a dish of size 1. */
export const WICK = 0.31;
export function dishGeometry(): BufferGeometry {
  const pewter: Stuff = { c: [0.34, 0.35, 0.37], rough: 0.36, metal: 0.55 }, old = (y: number): Stuff => ({ ...pewter, c: y < 0.03 ? [0.2, 0.205, 0.22] : pewter.c });
  const v = (...p: number[]) => { const l: Vector2[] = []; for (let i = 0; i < p.length; i += 2) l.push(new Vector2(p[i]!, p[i + 1]!)); return l; };
  const plate = part(new LatheGeometry(v(0.0001, 0.018, 0.1, 0.02, 0.2, 0.024, 0.25, 0.05, 0.285, 0.085, 0.3, 0.083, 0.29, 0.064, 0.255, 0.028, 0.2, 0.002, 0.0001, 0.002), 28), (x, y, z) => { const r = Math.hypot(x, z), s = old(y), k = (r < 0.15 ? 0.42 : r < 0.22 ? 0.85 : r < 0.27 ? 0.72 : 1.12); return { ...s, c: [s.c[0] * k, s.c[1] * k, s.c[2] * k] }; }); // dull under the cup and in its turn, where no thumb gets to it
  const cup = part(new LatheGeometry(v(0.09, 0.02, 0.09, 0.078, 0.108, 0.088, 0.103, 0.096, 0.08, 0.09), 16), pewter);
  const loop = part(new TorusGeometry(0.062, 0.013, 6, 14).rotateX(Math.PI / 2).rotateZ(-0.25).translate(0.312, 0.07, 0), pewter);
  // An end of candle that has run down one side and stands in what it has lost.
  const wax: Stuff = { c: [0.86, 0.78, 0.6], rough: 0.42, metal: 0 };
  const stub = new LatheGeometry(v(0.0001, 0.262, 0.05, 0.258, 0.072, 0.276, 0.08, 0.258, 0.078, 0.17, 0.082, 0.1, 0.105, 0.056, 0.15, 0.036, 0.175, 0.025), 18), sp = stub.getAttribute('position');
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), low = Math.max(0, Math.cos(a - 0.9)), run = y < 0.1 ? 1 + 0.22 * Math.sin(a * 3 + 0.6) + 0.14 * Math.sin(a * 5) : 1 + 0.1 * low;
    sp.setXYZ(i, x * run, r > 0.02 && y > 0.12 ? y - 0.028 * low : y, z * run);
  }
  stub.computeVertexNormals(); part(stub, (_x, y) => { const k = Math.min(1, 0.52 + y * 2.4); return { ...wax, c: [0.86 * k, 0.78 * k * k ** 0.25, 0.6 * k * k ** 0.6], glow: Math.max(0, (y - 0.1) / 0.17) }; });
  const wick = part(new BoxGeometry(0.012, 0.045, 0.012).translate(0, 0.28, 0), { c: [0.03, 0.025, 0.02], rough: 0.9, metal: 0 });
  return mergeGeometries([plate, cup, loop, stub, wick])!;
}

export function chairGeometry(): BufferGeometry {
  const wood: Stuff = { c: [0.2, 0.125, 0.07], rough: 0.68, metal: 0 }, worn: Stuff = { c: [0.22, 0.14, 0.075], rough: 0.55, metal: 0 }, list: BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, s: Stuff, lean = 0, tilt = 0) => list.push(part(new BoxGeometry(w, h, d).rotateX(lean).rotateZ(tilt).translate(x, y, z), s));
  // It faces +z, like everybody. Four legs that stand a little apart, a seat, two rails, a back that leans.
  for (const x of [-1, 1]) { box(0.05, 0.46, 0.05, x * 0.21, 0.23, 0.19, wood, -0.05, x * 0.05); box(0.05, 0.48, 0.05, x * 0.2, 0.23, -0.2, wood, 0.08, x * 0.05); box(0.045, 0.62, 0.045, x * 0.2, 0.75, -0.25, wood, -0.12); box(0.03, 0.03, 0.4, x * 0.215, 0.2, 0, wood); }
  box(0.5, 0.045, 0.46, 0, 0.465, 0, worn); box(0.42, 0.09, 0.03, 0, 1.01, -0.28, worn, -0.12); box(0.42, 0.06, 0.03, 0, 0.76, -0.25, wood, -0.12); box(0.4, 0.03, 0.03, 0, 0.26, 0.19, wood);
  // The coat: shoulders over the top rail, the back of it hanging behind, the fronts and the empty sleeves before.
  const cloth: Stuff = { c: [1, 1, 1], rough: 0.92, metal: 0, own: 1 };
  const coat = new BoxGeometry(1, 1, 1, 16, 18, 6), p = coat.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, h = p.getY(i) + 0.5, d = p.getZ(i) * 2, down = 1 - h, shoulder = 1 - 0.8 * Math.pow(Math.abs(u), 2.4);
    const fold = Math.sin(u * 9 + down * 1.6) * 0.022 * down + Math.sin(u * 17 + 1) * 0.008 * down, wide = 0.245 + 0.05 * down, behind = d < 0;
    const y = 1.1 * shoulder + (1 - shoulder) * 0.98 - down * (behind ? 0.98 : 0.5) - (1 - Math.min(1, h * 6)) * 0.02 * Math.sin(u * 7);
    p.setXYZ(i, u * wide, Math.max(0.04, y), -0.275 + d * (0.045 + 0.05 * down) + fold + (behind ? -0.03 : 0.02) + down * (behind ? -0.03 : 0.05));
  }
  coat.computeVertexNormals(); list.push(part(coat, cloth));
  for (const x of [-1, 1]) {
    const arm = new BoxGeometry(0.1, 0.62, 0.075, 3, 8, 3), a = arm.getAttribute('position');
    for (let i = 0; i < a.count; i++) { const t = 0.5 - a.getY(i) / 0.62, k = 1 + 0.25 * t; a.setXYZ(i, a.getX(i) * k + x * (0.3 + 0.07 * Math.sin(t * 2.4)), 0.99 - t * 0.6, a.getZ(i) * k - 0.2 + 0.09 * t + 0.02 * Math.sin(t * 9)); }
    arm.computeVertexNormals(); list.push(part(arm, cloth));
  }
  const lining: Stuff = { c: [0.6, 0.5, 0.36], rough: 0.9, metal: 0 };
  box(0.17, 0.035, 0.12, 0, 1.075, -0.27, lining);
  return mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}

/** The same corners in 36 bytes and not 68, and each of them once: the road of the last morning is a quarter of a million. */
function packed(g: BufferGeometry): BufferGeometry {
  if (!g.getAttribute('way')) g.setAttribute('way', new BufferAttribute(new Float32Array(g.getAttribute('position').count * 4), 4));
  const P = g.getAttribute('position').array, N = g.getAttribute('normal').array, D = g.getAttribute('dye').array, S = g.getAttribute('stuff').array, W = g.getAttribute('way').array, n = P.length / 3, words = new Uint32Array(n * 9), f = new Float32Array(words.buffer), b = new Int8Array(words.buffer), h = new Uint16Array(words.buffer), c = new Uint8Array(words.buffer), w = new Int16Array(words.buffer);
  for (let i = 0; i < n; i++) {
    const o = i * 9; for (let k = 0; k < 3; k++) { f[o + k] = P[i * 3 + k]!; b[o * 4 + 12 + k] = Math.round(Math.max(-1, Math.min(1, N[i * 3 + k]!)) * 127); h[o * 2 + 8 + k] = Math.round(Math.max(0, Math.min(1, D[i * 3 + k]! / 2)) * 65535); }
    for (let k = 0; k < 4; k++) c[o * 4 + 24 + k] = Math.round(Math.max(0, Math.min(1, S[i * 4 + k]! / 2)) * 255);
    w[o * 2 + 14] = Math.round(Math.max(-160, Math.min(160, W[i * 4]!)) * 200); w[o * 2 + 15] = Math.round(Math.max(-160, Math.min(160, W[i * 4 + 1]!)) * 200); w[o * 2 + 16] = Math.round(W[i * 4 + 2]! * 8000);
  }
  const from = g.index, all = from ? from.count : n, index = new Uint32Array(all), size = 1 << Math.ceil(Math.log2(n * 1.6 + 8)), table = new Int32Array(size).fill(-1), at = new Int32Array(n).fill(-1); let kept = 0;
  for (let i = 0; i < all; i++) {
    const v = from ? from.getX(i) : i; if (at[v]! >= 0) { index[i] = at[v]!; continue; }
    let q = 2166136261; for (let k = 0; k < 9; k++) q = Math.imul(q ^ words[v * 9 + k]!, 16777619) ^ (q >>> 13); q = (q >>> 0) & (size - 1);
    for (;;) { const t = table[q]!; if (t < 0) { words.copyWithin(kept * 9, v * 9, v * 9 + 9); table[q] = kept; at[v] = kept++; break; } let same = true; for (let k = 0; k < 9 && same; k++) same = words[t * 9 + k] === words[v * 9 + k]; if (same) { at[v] = t; break; } q = (q + 1) & (size - 1); }
    index[i] = at[v]!;
  }
  const out = new BufferGeometry(), I8 = new Int8Array(kept * 4), U16 = new Uint16Array(kept * 4), U8 = new Uint8Array(kept * 4), I16 = new Int16Array(kept * 4), F32 = new Float32Array(kept * 3);
  for (let i = 0; i < kept; i++) { const o = i * 9; for (let k = 0; k < 3; k++) F32[i * 3 + k] = f[o + k]!; for (let k = 0; k < 4; k++) { I8[i * 4 + k] = b[o * 4 + 12 + k]!; U16[i * 4 + k] = h[o * 2 + 8 + k]!; U8[i * 4 + k] = c[o * 4 + 24 + k]!; I16[i * 4 + k] = w[o * 2 + 14 + k]!; } }
  out.setAttribute('position', new BufferAttribute(F32, 3)); out.setAttribute('normal', new BufferAttribute(I8, 4, true)); out.setAttribute('dye', new BufferAttribute(U16, 4, true)); out.setAttribute('stuff', new BufferAttribute(U8, 4, true)); out.setAttribute('way', new BufferAttribute(I16, 4, true));
  out.setIndex(new BufferAttribute(kept > 65535 ? index : new Uint16Array(index), 1)); return out;
}

const NAMES = ['n0', 'n1'] as const, F = NAMES.length * 4;
/** A handful of one of them. `put` each frame between `begin` and `end`. */
export class Props {
  readonly mesh: Mesh;
  private readonly inst: Instances; private readonly cap: number; private n = 0;
  private trail: Trail | null = null;
  constructor(name: string, geometry: BufferGeometry, cap: number, noise: DataTexture, shadow: boolean) {
    this.cap = cap; this.inst = new Instances(packed(geometry), cap, NAMES);
    this.mesh = new Mesh(this.inst.geometry, material(noise));
    this.mesh.name = name; this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false;
  }
  add(scene: Scene) { scene.add(this.mesh); this.trail = new Trail(this.mesh.name, this.inst, this.cap, NAMES, (read) => stood(attribute('position', 'vec3'), read('n0'), read('n1'))); }
  begin() { this.n = 0; }
  /** What `put` stands there: x, y, z, size, how far it is turned, how it glows. */
  readonly q = new Float32Array(6);
  put(own: Rgb) {
    const q = this.q;
    if (this.n >= this.cap || q[3]! <= 0.01) return;
    const d = this.inst.data, o = this.n++ * F;
    d[o] = q[0]!; d[o + 1] = q[1]!; d[o + 2] = q[2]!; d[o + 3] = q[3]!;
    // The colour it brings, and turn and glow in one: the whole part is the turn in thousandths.
    d[o + 4] = own[0]; d[o + 5] = own[1]; d[o + 6] = own[2]; d[o + 7] = Math.floor(q[4]! * 1000) + Math.min(0.99, Math.max(0, q[5]! * 0.5));
  }
  end(warm: boolean) {
    if (this.n === 0) this.inst.data[3] = 0;
    this.inst.upload(0, Math.max(1, this.n)); this.inst.flush();
    this.inst.geometry.instanceCount = Math.max(1, this.n);
    this.mesh.visible = warm || this.n > 0;
    this.trail?.end(this.n, this.mesh.visible);
  }
}

export { relief } from '../../engine/matter.ts';
const turned = (v: N, n1: N): N => { const turn: N = n1.w.floor().mul(0.001), s: N = sin(turn), c: N = cos(turn); return vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))); };
/** Where a corner of one of them stands. */
const stood = (p: N, n0: N, n1: N): N => turned(p, n1).mul(n0.w).add(n0.xyz);
function material(noise: DataTexture) {
  const m = new LeanMaterial(); m.name = 'fx props';
  const n0: N = attribute('n0', 'vec4'), n1: N = attribute('n1', 'vec4'), p: N = attribute('position', 'vec3'), nr: N = (attribute('normal', 'vec4') as N).xyz, stuff: N = varying((attribute('stuff', 'vec4') as N).mul(2), 'fnStuff'), dye: N = varying((attribute('dye', 'vec4') as N).xyz.mul(2), 'fnDye'), own: N = varying(n1.xyz, 'fnOwn');
  const glow: N = varying(n1.w.fract().mul(2), 'fnGlow');
  m.positionNode = stood(p, n0, n1);
  const nw: N = varying(turned(nr, n1), 'fnNormal');
  m.normalNode = transformNormalToView(nw.div(max(nw.length(), 1e-4)));
  // Timber has its grain along it, stone its cracks and stains, iron its rust: read from the one small picture of noise, drawn out along the part.
  const way: N = varying((attribute('way', 'vec4') as N).xyz.mul(vec3(32767 / 200, 32767 / 200, 32767 / 8000)), 'fnWay'), is = (k: number): N => way.z.sub(k).abs().lessThan(0.5).select(float(1), float(0)), oak: N = is(1), rock: N = is(2), iron: N = is(3), soil: N = is(4);
  // Whatever is none of these is cloth, or wax and glazed ware: soft folds and worn patches, or dents that a hand would find.
  const plain: N = max(max(oak, rock), max(iron, soil)).oneMinus(), cloth: N = plain.mul(smoothstep(0.78, 0.9, stuff.x)).toVar(), glaze: N = plain.sub(cloth).mul(stuff.w.oneMinus().clamp(0, 1)).toVar(), known: N = abs(way.x).add(abs(way.y)).greaterThan(0.001).select(plain, float(0));
  const at: N = mix(positionWorld.xz.add(positionWorld.yy.mul(vec3(0.8, 1.3, 0).xy)).mul(1.1), way.xy.mul(mix(mix(vec3(0.9, 0.9, 0), vec3(1.35, 0.8, 0), soil), vec3(0.34, 4.6, 0), oak).xy), max(max(oak, rock), max(max(iron, soil), known))), grain: N = texture(noise, at).toVar();
  const vein: N = grain.w.mul(0.6).add(grain.y.mul(0.4)).toVar(), high: N = oak.mul(vein.mul(0.006)).add(rock.mul(grain.y.mul(0.010).add(grain.x.mul(0.016)).sub(grain.z.mul(0.014)))).add(iron.mul(grain.x.mul(0.0030).add(grain.y.mul(0.0007)))).add(soil.mul(grain.y.mul(0.022).add(grain.w.mul(0.012)))).add(cloth.mul(grain.x.mul(0.020).add(grain.y.mul(0.007)))).add(glaze.mul(grain.x.mul(0.008).add(grain.y.mul(0.0015)))).toVar();
  const rust: N = iron.mul(grain.x.sub(0.46).mul(4).clamp(0, 1)).mul(stuff.y.mul(-1.6).add(1.5).clamp(0, 1)).toVar(), base: N = mix(bare(dye, stuff.y).mul(mix(vec3(1), own, stuff.z)), vec3(0.115, 0.050, 0.022), rust.mul(0.6))
    .mul(mix(mix(mix(grain.x.mul(0.45).add(0.75), vein.mul(1.35).add(0.36), oak), grain.x.mul(0.75).add(grain.y.mul(0.35)).add(0.42).mul(grain.z.mul(-0.55).add(1)), rock), mix(grain.y.mul(0.7).add(0.65), grain.y.mul(0.95).add(grain.w.mul(0.55)).add(0.22), soil), max(iron, soil))).toVar();
  m.normalNode = relief(m.normalNode as N, high);
  m.colorNode = base; m.roughnessNode = calm(stuff.x.add(grain.y.sub(0.5).mul(0.2)).add(oak.mul(float(0.5).sub(vein)).mul(0.55)).add(rust.mul(0.3)).add(glaze.mul(grain.x.sub(0.45)).mul(0.35)).clamp(0.2, 1)); m.metalnessNode = metal(stuff.y).mul(rust.mul(0.85).oneMinus());
  // Wax is lit from inside by its own flame. And a little of the camera's own light, as everybody in the crowd gets, so that it reads in the dark.
  m.emissiveNode = vec3(1.1, 0.5, 0.16).mul(stuff.w.mul(stuff.w)).mul(glow).add(base.mul(vec3(0.2, 0.22, 0.27)).mul(nw.y.mul(0.35).add(0.65).max(float(0))));
  return m;
}
