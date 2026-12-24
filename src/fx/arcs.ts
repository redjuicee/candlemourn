import { BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial, type DataTexture } from 'three/webgpu';
import { Fn, If, abs, attribute, cameraProjectionMatrix, cameraViewMatrix, cos, float, max, mix, saturate, select, sin, step, texture, uniform, varyingProperty, vec2, vec3, vec4 } from 'three/tsl';
import { blaze, ramp } from './ramp.ts';
import type { Art } from './art.ts';
import type { World } from '../core/ecs.ts';
import { lerp } from '../core/math.ts';
import { Transform } from '../game/components.ts';
import type { LightGrid } from '../engine/lights.ts';
import { Instances } from './buffer.ts';
import { sceneDistance } from './depth.ts';
import type { Rgb } from './palette.ts';
import { premultiplied, rnd } from './particles.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

export const A = {
  /** A blade's path: thin bright outer edge, torn trail. */ Blade: 0,
  /** The same in fire. */ Fire: 1,
  /** Hot wax thrown or pushed: covers, lit by the room. */ Wax: 2,
  /** A standing wall of flame, v = height. */ Wall: 3,
  /** River water thrown up: dark and clear at its foot, torn white at its edge, lit by the room. */ Water: 4,
  /** A heavy blade through burning wax: a white-hot edge, a body in strands that tears off behind it, soot. v = 1 at the edge. */ Slash: 5,
  /** Wax slung by a hand or a ladle: a sheet that breaks into threads and drops, hot where it is thick, lit by the room. */ Slung: 6,
} as const;
export type A = (typeof A)[keyof typeof A];

/** The shape of a swing. Angles in radians from the facing, positive to the character's left. */
export interface Swing {
  kind: A; color: Rgb; gain: number; cover?: number;
  from: number; to: number;
  /** Radius and height at the inner and at the outer edge. */
  r0: number; h0: number; r1: number; h1: number;
  /** Extra height per metre forwards and sideways. */
  pitch?: number; roll?: number;
  /** Seconds for the front to pass, and for the trail to die after it. */
  sweep: number; linger: number;
  /** Share of the arc that glows behind the front. */
  tail: number;
  /** How much the radius grows over its life. */
  grow?: number;
  /** The light its front carries over floor and bodies: how strong. */
  light?: number;
  /** What flies off its front, sparks and drops a second. */
  sheds?: number;
}

const SEG = 48, CAP = 160, NAMES = ['c0', 'c1', 'c2', 'c3', 'c4'] as const, F = NAMES.length * 4;
const LIVE = 64;

/** Weapon trails, wax waves and walls of fire: bent ribbons in one draw call. */
export class Arcs {
  readonly mesh: Mesh;
  private readonly inst: Instances;
  private readonly now: { value: number } = uniform(0) as N;
  private n = 0;
  // Swings under way.
  private readonly swing: (Swing | null)[] = new Array<Swing | null>(LIVE).fill(null);
  private readonly start = new Float32Array(LIVE);
  private readonly x = new Float32Array(LIVE); private readonly y = new Float32Array(LIVE); private readonly z = new Float32Array(LIVE);
  private readonly yaw = new Float32Array(LIVE); private readonly scale = new Float32Array(LIVE); private readonly sd = new Float32Array(LIVE);
  private readonly owner = new Int32Array(LIVE);
  private next = 0;
  get count() { return this.n; }

  constructor(lights: LightGrid, noise: DataTexture, art: Art, fine: boolean) {
    const strip = new BufferGeometry(), pos = new Float32Array((SEG + 1) * 2 * 3), idx = new Uint16Array(SEG * 6);
    for (let i = 0; i <= SEG; i++) for (let j = 0; j < 2; j++) { pos[(i * 2 + j) * 3] = i / SEG; pos[(i * 2 + j) * 3 + 1] = j; }
    for (let i = 0; i < SEG; i++) idx.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
    strip.setAttribute('position', new BufferAttribute(pos, 3)); strip.setIndex(new BufferAttribute(idx, 1));
    this.inst = new Instances(strip, CAP, NAMES);
    this.mesh = new Mesh(this.inst.geometry, this.material(lights, noise, art, fine));
    this.mesh.name = 'fx arcs'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 15; this.mesh.matrixAutoUpdate = false;
  }

  /** Starts a swing. `owner`: handle of the entity it follows, or 0 to stay where it began. `delay` may be negative to join late. */
  play(s: Swing, x: number, y: number, z: number, yaw: number, scale = 1, delay = 0, owner = 0) {
    const q = this.w;
    q[0] = x; q[1] = y; q[2] = z; q[3] = yaw; q[4] = scale; q[5] = delay;
    this.begun(s, owner);
  }
  private begun(s: Swing, owner: number) {
    const q = this.w, i = this.next; this.next = (this.next + 1) % LIVE;
    this.swing[i] = s; this.start[i] = this.now.value + q[5]!; this.x[i] = q[0]!; this.y[i] = q[1]!; this.z[i] = q[2]!; this.yaw[i] = q[3]!; this.scale[i] = q[4]!; this.sd[i] = rnd(); this.owner[i] = owner;
  }

  /** Keeps swings on the characters that made them. Owners are entity handles, so a reused id never drags an old swing. */
  follow(world: World, alpha: number) {
    for (let i = 0; i < LIVE; i++) {
      if (this.swing[i] === null || this.owner[i]! <= 0) continue;
      const e = world.deref(this.owner[i]!);
      if (e < 0) { this.owner[i] = 0; continue; }
      this.x[i] = lerp(Transform.px[e]!, Transform.x[e]!, alpha); this.y[i] = lerp(Transform.py[e]!, Transform.y[e]!, alpha); this.z[i] = lerp(Transform.pz[e]!, Transform.z[e]!, alpha);
    }
  }

  begin(time: number) { this.now.value = time; this.n = 0; }

  /** Where the front of swing `i` is now: x, y, z of its edge, and the way it goes (x, z), into `front`. False if it carries nothing or is not on its way. */
  readonly front = new Float32Array(5);
  leading(i: number): Swing | null {
    const s = this.swing[i]; if (!s || (!s.light && !s.sheds)) return null;
    const age = this.now.value - this.start[i]!; if (age < 0 || age > s.sweep * 1.15) return null;
    const head = Math.min(1, age / s.sweep), rel = s.from + (s.to - s.from) * head * head * (3 - 2 * head), a = this.yaw[i]! + rel, k = this.scale[i]!, r = s.r1 * k * 0.94, f = this.front, way = s.to > s.from ? 1 : -1;
    f[0] = this.x[i]! + Math.sin(a) * r; f[2] = this.z[i]! + Math.cos(a) * r; f[1] = this.y[i]! + s.h1 + r * (Math.cos(rel) * (s.pitch ?? 0) + Math.sin(rel) * ((s.roll ?? 0) > 50 ? 0 : s.roll ?? 0));
    if ((s.roll ?? 0) > 50) { const out = Math.cos(rel) * r; f[0] = this.x[i]! + Math.sin(this.yaw[i]!) * out; f[2] = this.z[i]! + Math.cos(this.yaw[i]!) * out; f[1] = this.y[i]! + Math.max(0.1, s.h1 + Math.sin(rel) * r * 0.9); f[3] = Math.sin(this.yaw[i]!); f[4] = Math.cos(this.yaw[i]!); return s; }
    f[3] = Math.cos(a) * way; f[4] = -Math.sin(a) * way;
    return s;
  }
  readonly swings = LIVE;

  /** A ribbon for this frame only. head: where the front is, 0..1 along the arc. */
  show(kind: A, color: Rgb, gain: number, cover: number, x: number, y: number, z: number, yaw: number, from: number, span: number, r0: number, h0: number, r1: number, h1: number, pitch: number, roll: number, head: number, tail: number, fade: number, seed: number) {
    const q = this.w;
    q[0] = x; q[1] = y; q[2] = z; q[3] = yaw; q[4] = r0; q[5] = h0; q[6] = r1; q[7] = h1; q[8] = from; q[9] = span; q[10] = pitch; q[11] = roll;
    q[12] = gain; q[13] = cover; q[14] = head; q[15] = tail; q[16] = fade; q[17] = seed;
    this.lay(kind, color);
  }
  /** x, y, z, yaw, r0, h0, r1, h1, from, span, pitch, roll, gain, cover, head, tail, fade, seed. */
  readonly w = new Float32Array(18);
  /** `show` with its numbers in `w`, so that none becomes a heap object on the way here (see `Particles.spawn`). */
  lay(kind: A, color: Rgb) {
    const q = this.w, gain = q[12]!;
    if (this.n >= CAP || q[16]! <= 0.004) return;
    const d = this.inst.data, o = this.n++ * F;
    for (let i = 0; i < 12; i++) d[o + i] = q[i]!;
    d[o + 12] = color[0] * gain; d[o + 13] = color[1] * gain; d[o + 14] = color[2] * gain; d[o + 15] = q[13]!;
    d[o + 16] = q[14]!; d[o + 17] = q[15]!; d[o + 18] = q[16]!; d[o + 19] = kind + 0.1 + Math.min(1, Math.max(0, q[17]!)) * 0.4; // never near a whole number, which interpolation could cross
  }

  /** What `ring` draws: x, y, z, inner radius, outer radius, height, how far it leans (two ways), where its thin place is, brightness, cover. */
  readonly q = new Float32Array(11);
  /** A whole ring of light for this frame, lying round something. For many of them: takes its numbers from `q`. */
  ring(color: Rgb) {
    const q = this.q, gain = q[9]!;
    if (this.n >= CAP || gain <= 0.004) return;
    const d = this.inst.data, o = this.n++ * F;
    d[o] = q[0]!; d[o + 1] = q[1]!; d[o + 2] = q[2]!; d[o + 3] = q[8]!;
    d[o + 4] = q[3]!; d[o + 5] = q[5]!; d[o + 6] = q[4]!; d[o + 7] = q[5]!;
    d[o + 8] = 0; d[o + 9] = 7; d[o + 10] = q[6]!; d[o + 11] = q[7]!;
    d[o + 12] = color[0] * gain; d[o + 13] = color[1] * gain; d[o + 14] = color[2] * gain; d[o + 15] = q[10]!;
    d[o + 16] = 1; d[o + 17] = 50; d[o + 18] = 1; d[o + 19] = A.Blade + 0.3;
  }

  end(warm: boolean) {
    const now = this.now.value;
    for (let i = 0; i < LIVE; i++) {
      const s = this.swing[i];
      if (!s) continue;
      const age = now - this.start[i]!;
      if (age < 0) continue;
      const all = s.sweep + s.linger;
      if (age >= all) { this.swing[i] = null; continue; }
      const head = Math.min(1, age / s.sweep), ease = head * head * (3 - 2 * head), after = Math.max(0, (age - s.sweep) / s.linger), k = this.scale[i]! * (1 + (s.grow ?? 0) * (age / all));
      this.show(s.kind, s.color, s.gain, s.cover ?? 0, this.x[i]!, this.y[i]!, this.z[i]!, this.yaw[i]!, s.from, s.to - s.from, s.r0 * k, s.h0, s.r1 * k, s.h1, s.pitch ?? 0, s.roll ?? 0, ease * 1.02 + after * 0.25, s.tail, (1 - after) * (1 - after), this.sd[i]!);
    }
    this.inst.upload(0, Math.max(1, this.n));
    if (this.n === 0) this.inst.data[18] = 0;
    this.inst.flush();
    this.inst.geometry.instanceCount = Math.max(1, this.n);
    this.mesh.visible = warm || this.n > 0;
  }

  clear() { this.swing.fill(null); this.owner.fill(0); }

  private material(lights: LightGrid, noiseTex: DataTexture, art: Art, fine: boolean) {
    const m = new MeshBasicNodeMaterial();
    m.name = 'fx arcs';
    premultiplied(m);
    const vUv: N = varyingProperty('vec4', 'faUv'), vCol: N = varyingProperty('vec4', 'faCol'), vInfo: N = varyingProperty('vec4', 'faInfo'), vLit: N = varyingProperty('vec3', 'faLit');
    const now: N = this.now;

    m.vertexNode = Fn(() => {
      const c0: N = attribute('c0', 'vec4'), c1: N = attribute('c1', 'vec4'), c2: N = attribute('c2', 'vec4'), c3: N = attribute('c3', 'vec4'), c4: N = attribute('c4', 'vec4'), uv: N = attribute('position', 'vec3');
      const rel: N = c2.x.add(c2.y.mul(uv.x)).toVar(), ang: N = c0.w.add(rel).toVar();
      // A burning edge is never a compass line: it bellies and draws in, more the longer ago the blade went by.
      const loose: N = select(c4.w.greaterThanEqual(A.Slash).and(c2.w.lessThan(50)), saturate(c4.x.sub(uv.x).mul(2.2)).mul(0.020).add(0.004), float(0));
      const r: N = mix(c1.x, c1.z, uv.y).mul(sin(ang.mul(3).add(now.mul(2.1)).add(c4.w.mul(40))).mul(0.5).add(sin(ang.mul(7).sub(now.mul(3.4)))).mul(loose).add(1)), h: N = mix(c1.y, c1.w, uv.y);
      const tilt: N = r.mul(cos(rel).mul(c2.z).add(sin(rel).mul(c2.w)));
      // roll 99: the arc stands upright, leaning a little so it is never seen edge-on.
      const upright: N = c2.w.greaterThan(50), reach: N = cos(rel).mul(r), fs: N = sin(c0.w), fc: N = cos(c0.w), aside: N = fc.sub(fs).mul(0.707);
      const lean: N = sin(rel).mul(r).mul(mix(1.0, 0.25, abs(aside))).mul(select(aside.lessThan(0), float(1), float(-1)));
      const standing: N = vec3(fs.mul(reach).add(fc.mul(lean)), max(h.add(sin(rel).mul(r).mul(0.9)), 0.04), fc.mul(reach).sub(fs.mul(lean)));
      const flat: N = vec3(sin(ang).mul(r) as N, max(h.add(tilt), 0.04) as N, cos(ang).mul(r) as N);
      const p: N = (c0.xyz as N).add(select(upright, standing, flat)).toVar();
      const view: N = cameraViewMatrix.mul(vec4(p, 1)).toVar();
      const len: N = abs(c2.y).mul(max(c1.z, c1.x));
      vUv.assign(vec4(uv.x, uv.y, len, view.z.negate()));
      vCol.assign(c3); vInfo.assign(c4); vLit.assign(vec3(0));
      If(c4.w.greaterThanEqual(A.Wax).and(c4.w.lessThan(A.Wall)).or(c4.w.greaterThanEqual(A.Water)), () => { const lit: N = lights.irradianceAt(p, 3).toVar(); vLit.assign(lit.div(max(lit.x, max(lit.y, lit.z)).mul(0.45).add(1)).add(vec3(0.02, 0.024, 0.03))); }); // shader-ok: at least 1
      return select(c4.z.greaterThan(0), cameraProjectionMatrix.mul(view), vec4(0, 0, 2, 1));
    })();

    m.fragmentNode = Fn(() => {
      const u: N = vUv.x, v: N = vUv.y, kind: N = vInfo.w, head: N = vInfo.x, tail: N = max(vInfo.y, 0.02), seed: N = kind.mul(3.31);
      const n: N = (texture(noiseTex, vec2(u.mul(vUv.z).mul(0.07).add(seed), v.mul(0.42).add(seed.mul(1.7)))) as N).toVar();
      const w: N = (texture(noiseTex, vec2(u.mul(vUv.z).mul(0.16).add(seed), v.mul(0.3).sub(now.mul(0.75)))) as N).toVar();
      const back: N = head.sub(u).toVar(); // how far behind the front
      const trail: N = ramp(-0.004, 0.012, back).mul(saturate(back.div(tail).oneMinus())).toVar();
      // A swing comes to a point at both ends.
      const lead: N = ramp(0, 0.16, back).mul(ramp(1, 0.86, u)).mul(ramp(0, 0.08, u)).toVar();
      const rgb: N = vec3(0).toVar(), a: N = float(0).toVar(), base: N = vCol.xyz;
      If(kind.lessThan(1), () => { // Blade
        const wide: N = lead.mul(trail).mul(0.85).toVar();
        const inside: N = ramp(wide.oneMinus().sub(0.04), wide.oneMinus().add(0.3), v).mul(ramp(1, 0.965, v)).toVar();
        const lines: N = (texture(noiseTex, vec2(u.mul(vUv.z).mul(0.018).add(seed), v.mul(0.8).add(seed))) as N).toVar();
        const hair: N = ramp(0.35, 0.85, lines.y).mul(0.75).add(0.12);
        const edge: N = ramp(0.86, 0.95, v).mul(ramp(1, 0.965, v)).mul(lead);
        rgb.assign(base.mul(edge.mul(trail.mul(trail)).mul(1.5).add(inside.mul(hair).mul(trail).mul(v).mul(0.62))));
        a.assign(inside.mul(trail).mul(vCol.w));
      }).ElseIf(kind.lessThan(2), () => { // Fire
        const body: N = ramp(0, 0.7, v).mul(ramp(1, 0.86, v)).mul(lead.mul(0.8).add(0.2)).toVar();
        const heat: N = saturate(body.mul(trail).mul(w.x.mul(1.1).add(0.35)).sub(trail.oneMinus().mul(n.y).mul(0.55))).toVar();
        if (fine) rgb.assign(blaze(base, heat.mul(0.88)).mul(ramp(0, 0.1, heat))); else rgb.assign(mix(base.mul(vec3(0.45, 0.2, 0.1)), base, heat).mul(heat).add(vec3(1, 0.62, 0.26).mul(base.r).mul(ramp(0.7, 1, heat)).mul(0.6)));
        a.assign(heat.mul(vCol.w));
      }).ElseIf(kind.lessThan(3), () => { // Wax
        const lip: N = ramp(1, 0.72, v.add(n.y.sub(0.5).mul(0.5))), foot: N = ramp(0, 0.12, v.add(n.x.sub(0.5).mul(0.2)));
        const e: N = lip.mul(foot).mul(ramp(0, 0.35, trail.mul(select(vUv.z.greaterThan(20), float(1), lead)).add(n.x.sub(0.45).mul(0.5)))).toVar();
        const fold: N = n.w.mul(0.75).add(0.35);
        rgb.assign(vec3(0.46, 0.37, 0.24).mul(vLit).mul(fold).mul(e).add(base.mul(e).mul(ramp(0.55, 1, n.z).mul(0.7).add(ramp(0.6, 0.1, v).mul(0.35))).mul(trail)));
        a.assign(e.mul(vCol.w));
      }).ElseIf(kind.greaterThanEqual(6), () => { // Slung
        const L: N = vUv.z, s1: N = (texture(art.strand, vec2(u.mul(L).mul(0.13).add(seed), v.mul(0.34).add(seed))) as N).level(0).toVar(), old: N = saturate(back.div(tail)).toVar(), f: N = saturate(vInfo.z).toVar();
        // Thick at the front, threads behind it, and holes that open as it goes.
        const wide: N = ramp(-0.01, 0.10, back).mul(old.oneMinus().mul(0.85).add(0.15)).mul(ramp(1, 0.9, u)).toVar(), q: N = v.oneMinus().sub(0.22).div(max(wide.mul(0.78), 0.02)).toVar();
        const holes: N = s1.y.mul(0.65).add(s1.x.mul(0.55)).sub(old.mul(0.42)).sub(f.oneMinus().mul(0.70)).sub(0.02).toVar();
        const e: N = ramp(0.34, 0.44, holes).mul(ramp(1.05, 0.85, abs(q.sub(0.35)).mul(1.5).add(s1.x.sub(0.5).mul(0.7)))).mul(step(-0.003, back)).toVar();
        const thick: N = ramp(0.36, 0.80, holes).mul(ramp(1, 0.2, abs(q.sub(0.35)).mul(1.5))).toVar();
        const heat: N = thick.mul(0.42).add(ramp(0.10, 0, back).mul(0.30)).add(s1.w.mul(0.15)).mul(f.mul(0.65).add(0.35));
        rgb.assign(vec3(0.23, 0.18, 0.12).mul(vLit).mul(s1.z.mul(0.5).add(ramp(0.40, 0.62, holes).mul(0.5)).add(0.15)).mul(e).add(vLit.mul(ramp(0.70, 0.95, s1.x)).mul(0.12).mul(e)).add(blaze(base, heat).mul(e)).div(max(f, 0.05)));
        a.assign(e.mul(vCol.w).div(max(f, 0.05)));
      }).ElseIf(kind.greaterThanEqual(5), () => { // Slash
        const L: N = vUv.z, old: N = saturate(back.div(tail)).toVar(), f: N = saturate(vInfo.z).toVar();
        const s1: N = (texture(art.strand, vec2(u.mul(L).mul(0.085).add(seed), v.mul(0.40).add(seed.mul(0.7)))) as N).level(0).toVar(), s2: N = (texture(art.strand, vec2(u.mul(L).mul(0.21).add(seed).sub(now.mul(0.9)), v.mul(0.85).add(old.mul(0.10)))) as N).level(0).toVar();
        // A crescent: a point in front, broad right behind it, thinning to threads. The inner side is torn.
        const wide: N = ramp(-0.005, 0.13, back).mul(old.oneMinus().mul(old.oneMinus()).mul(0.62).add(0.36)).mul(ramp(1.0, 0.90, u)).mul(ramp(-0.02, 0.12, u)).add(0.02).toVar(), q: N = v.oneMinus().div(wide).toVar(); // shader-ok: at least 0.02
        const lip: N = ramp(1.0, 0.972, v.add(s2.y.sub(0.5).mul(0.10).mul(old.mul(1.6).add(0.2)))).mul(step(0, back)).toVar();
        const die: N = f.oneMinus().mul(0.95).add(old.mul(0.34)).toVar(), fibre: N = s1.x.mul(0.55).add(s2.y.mul(0.50)).toVar();
        const body: N = ramp(1.05, 0.30, q.add(fibre.sub(0.5).mul(-1.1))).mul(ramp(die.sub(0.08), die.add(0.30), fibre.add(0.12))).mul(lip).toVar();
        const edge: N = ramp(0.13, 0.0, q.mul(wide)).mul(lip).mul(ramp(1, 0.25, old.add(f.oneMinus()))).toVar();
        const heat: N = body.mul(ramp(0.95, 0.0, q).mul(0.40).add(s1.x.mul(0.30)).add(s2.w.mul(0.16))).mul(old.mul(-0.62).add(1)).mul(f.mul(0.6).add(0.4)).add(edge.mul(0.42)).add(ramp(0.07, 0, back).mul(body).mul(0.35)).toVar();
        rgb.assign(blaze(base, heat).mul(ramp(0, 0.12, body.add(edge))).div(max(f, 0.05)));
        // It covers what is behind it, more where it has begun to smoke.
        a.assign(max(body.mul(old.mul(0.45).add(0.30)), edge.mul(0.7)).mul(vCol.w).mul(ramp(0, 0.35, f)).div(max(f, 0.05)));
      }).ElseIf(kind.greaterThanEqual(4), () => { // Water
        const along: N = trail.mul(select(vUv.z.greaterThan(20), float(1), lead)).toVar();
        const teeth: N = (texture(noiseTex, vec2(u.mul(vUv.z).mul(0.95).add(seed), now.mul(0.2))) as N).x.sub(0.45).mul(1.5);
        const torn: N = v.add(n.x.sub(0.5).mul(0.6)).add(w.y.sub(0.5).mul(0.3)).add(teeth.mul(v)).toVar(), body: N = ramp(1, 0.8, torn).mul(ramp(0, 0.12, along.add(n.y.sub(0.5).mul(0.2)))).toVar();
        const streak: N = (texture(noiseTex, vec2(u.mul(vUv.z).mul(0.5).add(seed), v.mul(0.12).sub(now.mul(0.35)))) as N).toVar();
        const foam: N = ramp(0.45, 0.95, torn.add(streak.x.sub(0.5).mul(0.7))).add(ramp(0.62, 0.9, streak.z).mul(0.45)).mul(body).toVar();
        rgb.assign(vec3(0.016, 0.05, 0.04).mul(vLit.add(0.4)).mul(body).add(base.mul(vLit.mul(0.85).add(0.22)).mul(foam)));
        a.assign(body.mul(foam.mul(0.4).add(0.6)).mul(vCol.w));
      }).Else(() => { // Wall
        const up: N = v.add(w.x.sub(0.5).mul(0.75)).add(w.y.sub(0.5).mul(0.25)).toVar();
        const heat: N = ramp(0.95, 0.05, up).mul(ramp(0, 0.06, v)).mul(ramp(0, 0.03, trail)).toVar();
        if (fine) { const s1: N = (texture(art.strand, vec2(v.mul(0.22).sub(now.mul(0.5)), u.mul(vUv.z).mul(0.21).add(seed))) as N).level(0).toVar(); heat.mulAssign(s1.x.mul(0.8).add(s1.y.mul(0.5)).add(0.1)); rgb.assign(blaze(base, heat.mul(0.95))); }
        else rgb.assign(mix(base.mul(vec3(0.4, 0.17, 0.09)), base, heat).mul(heat).add(vec3(1, 0.6, 0.25).mul(base.r).mul(ramp(0.72, 1, heat)).mul(0.4)));
        a.assign(heat.mul(vCol.w));
      });
      const soft: N = saturate(sceneDistance().sub(vUv.w).div(0.3).add(0.2));
      const k: N = saturate(vInfo.z).mul(soft); // the two new ones take their own fading out again: they come apart, they do not pale
      return vec4(max(rgb, vec3(0)).mul(k), saturate(a.mul(k)));
    })();
    return m;
  }
}
