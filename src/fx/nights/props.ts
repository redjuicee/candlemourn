/**
 * Two small things made in code, not by the kit: a pewter chamber stick with an end of candle on it, and a kitchen chair
 * with somebody's coat over its back. Each is one instanced draw in the main scene, there only while one of them is.
 */
import { BoxGeometry, BufferAttribute, LatheGeometry, Mesh, MeshStandardNodeMaterial, TorusGeometry, Vector2, type BufferGeometry, type DataTexture, type Scene } from 'three/webgpu';
import { attribute, cos, float, max, mix, positionWorld, sin, texture, transformNormalToView, varying, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Instances } from '../buffer.ts';
import type { Rgb } from '../palette.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
/** What a part is made of: its colour, then roughness, metal, how much of it takes the colour the instance brings, and how much it glows. */
export interface Stuff { c: Rgb; rough: number; metal: number; own?: number; glow?: number }

export function part(g: BufferGeometry, s: Stuff | ((x: number, y: number, z: number) => Stuff)): BufferGeometry {
  const p = g.getAttribute('position'), n = p.count, dye = new Float32Array(n * 3), what = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const m = typeof s === 'function' ? s(p.getX(i), p.getY(i), p.getZ(i)) : s; dye.set(m.c, i * 3); what.set([m.rough, m.metal, m.own ?? 0, m.glow ?? 0], i * 4); }
  g.deleteAttribute('uv'); g.setAttribute('dye', new BufferAttribute(dye, 3)); g.setAttribute('stuff', new BufferAttribute(what, 4));
  return g;
}

/** Height of the wick over the floor, for a dish of size 1. */
export const WICK = 0.31;
export function dishGeometry(): BufferGeometry {
  const pewter: Stuff = { c: [0.34, 0.35, 0.37], rough: 0.36, metal: 0.55 }, old = (y: number): Stuff => ({ ...pewter, c: y < 0.03 ? [0.2, 0.205, 0.22] : pewter.c });
  const v = (...p: number[]) => { const l: Vector2[] = []; for (let i = 0; i < p.length; i += 2) l.push(new Vector2(p[i]!, p[i + 1]!)); return l; };
  const plate = part(new LatheGeometry(v(0.0001, 0.018, 0.1, 0.02, 0.2, 0.024, 0.25, 0.05, 0.285, 0.085, 0.3, 0.083, 0.29, 0.064, 0.255, 0.028, 0.2, 0.002, 0.0001, 0.002), 28), (_x, y) => old(y));
  const cup = part(new LatheGeometry(v(0.09, 0.02, 0.09, 0.078, 0.108, 0.088, 0.103, 0.096, 0.08, 0.09), 16), pewter);
  const loop = part(new TorusGeometry(0.062, 0.013, 6, 14).rotateX(Math.PI / 2).rotateZ(-0.25).translate(0.312, 0.07, 0), pewter);
  // An end of candle that has run down one side and stands in what it has lost.
  const wax: Stuff = { c: [0.86, 0.78, 0.6], rough: 0.42, metal: 0 };
  const stub = new LatheGeometry(v(0.0001, 0.262, 0.05, 0.258, 0.072, 0.276, 0.08, 0.258, 0.078, 0.17, 0.082, 0.1, 0.105, 0.056, 0.15, 0.036, 0.175, 0.025), 18), sp = stub.getAttribute('position');
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), low = Math.max(0, Math.cos(a - 0.9)), run = y < 0.1 ? 1 + 0.22 * Math.sin(a * 3 + 0.6) + 0.14 * Math.sin(a * 5) : 1 + 0.1 * low;
    sp.setXYZ(i, x * run, r > 0.02 && y > 0.12 ? y - 0.028 * low : y, z * run);
  }
  stub.computeVertexNormals(); part(stub, (_x, y) => ({ ...wax, glow: Math.max(0, (y - 0.1) / 0.17) }));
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

const NAMES = ['n0', 'n1'] as const, F = NAMES.length * 4;
/** A handful of one of them. `put` each frame between `begin` and `end`. */
export class Props {
  readonly mesh: Mesh;
  private readonly inst: Instances; private readonly cap: number; private n = 0;
  constructor(name: string, geometry: BufferGeometry, cap: number, noise: DataTexture, shadow: boolean) {
    this.cap = cap; this.inst = new Instances(geometry, cap, NAMES);
    this.mesh = new Mesh(this.inst.geometry, material(noise));
    this.mesh.name = name; this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false;
  }
  add(scene: Scene) { scene.add(this.mesh); }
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
  }
}

function material(noise: DataTexture) {
  const m = new MeshStandardNodeMaterial(); m.name = 'fx props';
  const n0: N = attribute('n0', 'vec4'), n1: N = attribute('n1', 'vec4'), p: N = attribute('position', 'vec3'), nr: N = attribute('normal', 'vec3'), stuff: N = varying(attribute('stuff', 'vec4'), 'fnStuff'), dye: N = varying(attribute('dye', 'vec3'), 'fnDye'), own: N = varying(n1.xyz, 'fnOwn');
  const turn: N = n1.w.floor().mul(0.001), s: N = sin(turn), c: N = cos(turn), glow: N = varying(n1.w.fract().mul(2), 'fnGlow');
  const round = (v: N): N => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
  m.positionNode = round(p).mul(n0.w).add(n0.xyz);
  const nw: N = varying(round(nr), 'fnNormal');
  m.normalNode = transformNormalToView(nw.div(max(nw.length(), 1e-4)));
  const grain: N = texture(noise, positionWorld.xz.add(positionWorld.yy.mul(vec3(0.8, 1.3, 0).xy)).mul(1.1)), base: N = dye.mul(mix(vec3(1), own, stuff.z)).mul(grain.x.mul(0.45).add(0.75));
  m.colorNode = base; m.roughnessNode = stuff.x.add(grain.y.sub(0.5).mul(0.2)).clamp(0.2, 1); m.metalnessNode = stuff.y;
  // Wax is lit from inside by its own flame. And a little of the camera's own light, as everybody in the crowd gets, so that it reads in the dark.
  m.emissiveNode = vec3(1.1, 0.5, 0.16).mul(stuff.w.mul(stuff.w)).mul(glow).add(base.mul(vec3(0.2, 0.22, 0.27)).mul(nw.y.mul(0.35).add(0.65).max(float(0))));
  return m;
}
