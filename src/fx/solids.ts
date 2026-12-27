import { FrontSide, IcosahedronGeometry, Mesh, type DataTexture } from 'three/webgpu';
import { Fn, If, abs, atan, attribute, cos, cross, dot, float, max, min, mix, normalFlat, positionWorld, saturate, select, sign, sin, smoothstep, sqrt, step, texture, transformNormalToView, uniform, varying, varyingProperty, vec2, vec3, vec4 } from 'three/tsl';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { blaze, ramp } from './ramp.ts';
import { Instances } from './buffer.ts';
import { Trail } from './trails.ts';
import { calm, relief, weave } from '../engine/matter.ts';
import type { Rgb } from './palette.ts';
import { rnd, spread } from './particles.ts';
import { solidThing } from '../engine/cheap.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

export const S = {
  /** A broken piece of wax or stone. */ Shard: 0,
  /** A blob of molten wax. */ Glob: 1,
  /** A thick candle: scale x is its radius, y half its height. */ Candle: 2,
  /** A keepsake tied up in cloth and sealed: loot on the floor. */ Parcel: 3,
  /** A plate off somebody's good service, with a rim: scale z is how thick it is. */ Plate: 4,
  /** A board, sawn square. */ Plank: 5,
  /** Molten wax in the air, drawn out along its flight: turn its z onto the way it goes. Heavy in front, torn into a tail behind. */ Slung: 6,
} as const;
export type S = (typeof S)[keyof typeof S];

const FRAME = 72, RING = 176, TOTAL = FRAME + RING, G = 13;
const NAMES = ['s0', 's1', 's2', 's3', 's4', 's5'] as const, F = NAMES.length * 4;

/** Where a corner of a solid is at a time, its normal, and what its material wants to know. Only inside a function of the shader. */
function thrown(read: (name: string) => N, now: N): { place: N; nt: N; info: N; color: N } {
  const s0: N = read('s0'), s1: N = read('s1'), s2: N = read('s2'), s3: N = read('s3'), s4: N = read('s4'), s5: N = read('s5');
  const p: N = attribute('position', 'vec3').toVar(), kind: N = s2.w, seed: N = kind.fract().sub(0.1).mul(2.5).toVar();
  const standing: N = s1.w.lessThanEqual(0), age: N = select(standing, float(0), now.sub(s0.w)).toVar();
  const alive: N = s2.x.greaterThan(0).and(standing.or(age.greaterThanEqual(0).and(age.lessThan(s1.w))));
  const local: N = p.toVar(), nrm: N = p.toVar();
  If(kind.lessThan(1), () => { // Shard: a lump with knocked-off corners
    const bump: N = sin(dot(p, vec3(3.1, 1.7, 2.3)).mul(1.6).add(seed.mul(31))).mul(0.3).add(0.85);
    local.assign(p.mul(bump).mul(s2.xyz));
  }).ElseIf(kind.lessThan(2), () => { // Glob
    const bump: N = sin(dot(p, vec3(2.1, 3.7, 1.3)).add(now.mul(11)).add(seed.mul(20))).mul(0.09).add(1);
    local.assign(p.mul(bump).mul(s2.xyz));
  }).ElseIf(kind.lessThan(3), () => { // Candle: the ball pulled out to a cylinder that has run
    const rr: N = max(sqrt(max(p.x.mul(p.x).add(p.z.mul(p.z)), 1e-6)), 1e-3).toVar(), top: N = max(rr, abs(p.y)).toVar();
    const c: N = p.div(max(top, 1e-3)).toVar();
    const cap: N = ramp(0.85, 1.12, abs(p.y).div(rr)).toVar();
    const down: N = saturate(c.y.mul(-0.5).add(0.5)).toVar();
    const run: N = sin(p.x.div(rr).mul(4.3).add(seed.mul(17))).mul(sin(p.z.div(rr).mul(3.7).add(seed.mul(9)))).toVar();
    const wide: N = down.mul(0.16).add(1).add(run.mul(0.13).mul(cap.oneMinus())).add(ramp(0.86, 1, down).mul(0.75));
    local.assign(vec3(c.x.mul(s2.x).mul(wide), c.y.mul(s2.y).add(run.mul(0.02)).sub(step(0.5, c.y).mul(cap).mul(rr.oneMinus()).mul(0.05)), c.z.mul(s2.x).mul(wide)));
    nrm.assign(mix(vec3(p.x.div(rr), 0.12, p.z.div(rr)), vec3(0, sign(p.y), 0), cap));
  }).ElseIf(kind.lessThan(4), () => { // Parcel: a soft box, pinched where it is tied
    const top: N = max(max(abs(p.x), abs(p.y)), max(abs(p.z), 0.05));
    const box: N = mix(p, p.div(top), 0.8).toVar();
    box.y.mulAssign(float(1).sub(ramp(0.35, 0, abs(p.x)).mul(0.16)).sub(ramp(0.35, 0, abs(p.z)).mul(0.12)));
    local.assign(box.mul(s2.xyz));
  }).ElseIf(kind.greaterThanEqual(6), () => { // Slung
    const back: N = saturate(p.z.mul(-0.5).add(0.5)).toVar(), thin: N = ramp(0.0, 0.42, back.oneMinus()).mul(0.88).add(0.10);
    const run: N = sin(p.z.mul(5).add(now.mul(23)).add(seed.mul(30))).mul(0.22).mul(back), bump: N = sin(dot(p, vec3(2.9, 3.7, 4.3)).add(now.mul(17)).add(seed.mul(20))).mul(0.16).add(1).toVar();
    local.assign(vec3(p.x.mul(thin).mul(bump).add(run), p.y.mul(thin).mul(bump).add(run.mul(0.6)), p.z.sub(back.mul(back).mul(1.5))).mul(s2.xyz));
    nrm.assign(vec3(p.x, p.y, p.z.mul(0.5)));
  }).ElseIf(kind.greaterThanEqual(5), () => { // Plank
    local.assign(p.div(max(max(abs(p.x), abs(p.y)), max(abs(p.z), 0.05))).mul(s2.xyz));
  }).Else(() => { // Plate: flat, with a well in the middle and a turned-up edge
    const far: N = sqrt(max(p.x.mul(p.x).add(p.y.mul(p.y)), 1e-6)).toVar(), lip: N = ramp(0.6, 0.8, far).toVar();
    local.assign(vec3(p.x.mul(s2.x), p.y.mul(s2.y), p.z.mul(0.5).add(lip).mul(s2.z)));
    nrm.assign(vec3(p.x.mul(lip).mul(-0.9), p.y.mul(lip).mul(-0.9), sign(p.z.add(0.01))));
  });
  // Turn about the axis (Rodrigues), until it has come to rest.
  const air: N = min(age, s5.y.mul(1.45)), rot: N = s5.x.add(s3.w.mul(air)).toVar();
  const co: N = cos(rot).toVar(), si: N = sin(rot).toVar(), k: N = s3.xyz;
  const turned: N = local.mul(co).add(cross(k, local).mul(si)).add(k.mul(dot(k, local).mul(co.oneMinus()))).toVar();
  const nt: N = nrm.mul(co).add(cross(k, nrm).mul(si)).add(k.mul(dot(k, nrm).mul(co.oneMinus())));
  const at: N = s0.xyz.toVar();
  If(standing.not(), () => {
    const t1: N = min(age, s5.y), t2: N = saturate(age.sub(s5.y).div(max(s5.y.mul(0.45), 1e-3))).mul(s5.y).mul(0.45).toVar();
    at.addAssign(vec3(s1.x, 0, s1.z).mul(t1.add(t2.mul(0.45))));
    const hop: N = s5.y.mul(0.45 * G * 0.5); // speed of a hop that lasts 0.45 of the flight
    const flying: N = s0.y.add(s1.y.mul(t1)).sub(t1.mul(t1).mul(G * 0.5));
    at.y.assign(select(age.lessThan(s5.y), flying, s5.z.add(max(hop.mul(t2).sub(t2.mul(t2).mul(G * 0.5)), 0))));
    turned.mulAssign(ramp(1, 0.8, age.div(max(s1.w, 1e-3))));
  });
  return { place: select(alive, at.add(turned), vec3(0, -500, 0)), nt, info: vec4(select(standing, float(1), saturate(age.mul(1.6).oneMinus())), kind, seed, 0), color: s4 };
}

/**
 * Small opaque things that belong to effects: chips knocked off the dead, wax in flight, the planted
 * candle, keepsakes. One lit draw call in the main scene, so they take real light and shadow.
 * Flying chips are written once; the shader throws them, bounces them once and lets them lie.
 */
export class Solids {
  readonly mesh: Mesh;
  share = 1;
  private readonly fine: boolean;
  private readonly inst: Instances;
  private readonly now: { value: number } = uniform(0) as N; private readonly ago: { value: number } = uniform(0) as N; private readonly trail: Trail;
  private n = 0; private before = 0;
  private head = 0; private fresh = 0; private until = 0;

  constructor(noise: DataTexture, fine: boolean) {
    const ball = new IcosahedronGeometry(1, 2);
    ball.deleteAttribute('uv'); ball.deleteAttribute('normal');
    this.inst = new Instances(mergeVertices(ball, 1e-4), TOTAL, NAMES);
    this.mesh = new Mesh(this.inst.geometry, this.material(noise, fine));
    this.mesh.name = 'fx solids'; this.mesh.frustumCulled = false; this.mesh.castShadow = fine; this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false; this.fine = fine;
    // What stands or lies throws a shadow. Chips in the air are too small and too many for it.
    let all = 0; this.mesh.onBeforeShadow = () => { all = this.inst.geometry.instanceCount; this.inst.geometry.instanceCount = Math.max(1, this.n); }; this.mesh.onAfterShadow = () => { this.inst.geometry.instanceCount = all; };
    // What stands is where it was put the last time; what flies is where its throw had it then. One in another shape than the last in its place is a new one.
    this.trail = new Trail('solids', this.inst, FRAME, NAMES, (read, was) => Fn(() => thrown(was ? (n) => select(attribute('s1', 'vec4').w.lessThanEqual(0), read(n), attribute(n, 'vec4')) : read, was ? this.ago : this.now).place)(),
      FrontSide, (was) => { const a: N = attribute('s0', 'vec4'), d: N = a.xyz.sub(was('s0').xyz); return (attribute('s1', 'vec4') as N).w.greaterThan(0).and(a.w.greaterThan(this.ago as N)).or((attribute('s1', 'vec4') as N).w.lessThanEqual(0).and(dot(d, d).greaterThan(2.6).or(was('s2').x.lessThanEqual(0)).or(abs((attribute('s2', 'vec4') as N).w.sub(was('s2').w)).greaterThan(0.001)))); });
  }

  begin(time: number) { this.ago.value = this.now.value; this.now.value = time; this.before = this.n; this.n = 0; }

  /** What `put` writes: place, size, axis, gain, glow, turn, seed. See `Particles.spawn` for why. */
  readonly q = new Float32Array(13);
  /** One solid for this frame. (ax, ay, az) is a unit axis it is turned about by `rot`. */
  show(kind: S, color: Rgb, gain: number, glow: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, ax: number, ay: number, az: number, rot: number, seed: number) {
    const q = this.q;
    q[0] = x; q[1] = y; q[2] = z; q[3] = sx; q[4] = sy; q[5] = sz; q[6] = ax; q[7] = ay; q[8] = az; q[9] = gain; q[10] = glow; q[11] = rot; q[12] = seed;
    this.put(kind, color);
  }
  /** `show` with its numbers in `q`: place, size, axis, gain, glow, turn, seed. `sealed`: a parcel with a cord round it and somebody's seal on the knot. */
  put(kind: S, color: Rgb, sealed = false) {
    if (this.n >= FRAME) return;
    const q = this.q, d = this.inst.data, o = this.n++ * F, gain = q[9]!;
    d[o] = q[0]!; d[o + 1] = q[1]!; d[o + 2] = q[2]!; d[o + 3] = 0;
    d[o + 4] = 0; d[o + 5] = 0; d[o + 6] = 0; d[o + 7] = 0;
    d[o + 8] = q[3]!; d[o + 9] = q[4]!; d[o + 10] = q[5]!; d[o + 11] = kind + 0.1 + (q[12]! % 0.999) * 0.4;
    d[o + 12] = q[6]!; d[o + 13] = q[7]!; d[o + 14] = q[8]!; d[o + 15] = 0;
    d[o + 16] = color[0] * gain; d[o + 17] = color[1] * gain; d[o + 18] = color[2] * gain; d[o + 19] = q[10]!;
    d[o + 20] = q[11]!; d[o + 21] = 0; d[o + 22] = 0; d[o + 23] = sealed ? 1 : 0;
  }

  /** Chips flying off a blow. `size` in metres. */
  chips(color: Rgb, glow: number, n: number, x: number, y: number, z: number, floor: number, px: number, pz: number, speed: number, up: number, size: number, life = 2.2) {
    const c = this.c;
    c[0] = n; c[1] = x; c[2] = y; c[3] = z; c[4] = floor; c[5] = px; c[6] = pz; c[7] = speed; c[8] = up; c[9] = size; c[10] = life;
    c[11] = glow; this.chipping(color);
  }
  /** What `chips` throws: how many, place, floor, push, speed, up, size, life, glow (see `Particles.spawn`). */
  private readonly c = new Float64Array(12);
  private chipping(color: Rgb) {
    const c = this.c, glow = c[11]!, x = c[1]!, y = c[2]!, z = c[3]!, floor = c[4]!, px = c[5]!, pz = c[6]!, speed = c[7]!, up = c[8]!, size = c[9]!, life = c[10]!, count = Math.ceil(c[0]! * this.share), now = this.now.value;
    for (let i = 0; i < count; i++) {
      const s = size * (0.45 + 0.9 * rnd() * rnd()), a = rnd() * 6.2832, k = speed * (0.3 + 0.7 * rnd()), vy = up * (0.35 + 0.8 * rnd()), y0 = y + spread(0.2);
      const vx = Math.cos(a) * k + px * rnd(), vz = Math.sin(a) * k + pz * rnd(), rest = floor + s * 0.45, drop = Math.max(0, y0 - rest);
      const land = (vy + Math.sqrt(vy * vy + 2 * G * drop)) / G, l = life * (0.7 + 0.6 * rnd());
      let ax = spread(1), ay = spread(1), az = 0.3 + rnd(); const q = 1 / Math.sqrt(ax * ax + ay * ay + az * az); ax *= q; ay *= q; az *= q;
      const d = this.inst.data, o = (FRAME + this.head) * F, gain = 0.75 + 0.5 * rnd();
      d[o] = x + spread(0.18); d[o + 1] = y0; d[o + 2] = z + spread(0.18); d[o + 3] = now;
      d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = l;
      d[o + 8] = s; d[o + 9] = s * (0.3 + 0.4 * rnd()); d[o + 10] = s * (0.5 + 0.5 * rnd()); d[o + 11] = S.Shard + 0.1 + rnd() * 0.396;
      d[o + 12] = ax; d[o + 13] = ay; d[o + 14] = az; d[o + 15] = spread(16);
      d[o + 16] = color[0] * gain; d[o + 17] = color[1] * gain; d[o + 18] = color[2] * gain; d[o + 19] = glow;
      d[o + 20] = rnd() * 6.28; d[o + 21] = land; d[o + 22] = rest; d[o + 23] = 0;
      this.head = (this.head + 1) % RING; if (this.fresh < RING) this.fresh++;
      if (now + l > this.until) this.until = now + l;
    }
  }

  end(warm: boolean) {
    const { inst } = this;
    for (let i = this.n; i < this.before; i++) inst.data[i * F + 8] = 0;
    inst.upload(0, Math.max(this.n, this.before));
    if (this.fresh > 0) {
      const from = this.head - this.fresh;
      if (this.fresh >= RING) inst.upload(FRAME, TOTAL);
      else if (from >= 0) inst.upload(FRAME + from, FRAME + this.head);
      else { inst.upload(TOTAL + from, TOTAL); inst.upload(FRAME, FRAME + this.head); }
      this.fresh = 0;
    }
    inst.flush();
    const flying = this.now.value < this.until;
    inst.geometry.instanceCount = Math.max(1, flying ? TOTAL : this.n);
    this.mesh.visible = warm || flying || this.n > 0; this.mesh.castShadow = this.fine && (warm || this.n > 0);
    this.trail.end(this.n, this.mesh.visible, flying ? TOTAL : 0);
  }

  clear() { this.inst.data.fill(0); this.until = 0; this.head = 0; this.fresh = RING; this.n = this.before = 0; this.inst.upload(0, FRAME); }

  private material(noiseTex: DataTexture, fine: boolean) {
    const m = solidThing();
    m.name = 'fx solids';
    const vNormal: N = varyingProperty('vec3', 'fsNormal'), vInfo: N = varyingProperty('vec4', 'fsInfo'), vCol: N = varyingProperty('vec4', 'fsCol');
    const now: N = this.now;

    m.positionNode = Fn(() => {
      const { place, nt, info, color } = thrown((n) => attribute(n, 'vec4'), now);
      vNormal.assign(nt); vInfo.assign(info); vCol.assign(color);
      return place;
    })();

    // What it is made of goes by its shape and its colour: cloth with a cord and a seal, planks out of a tree, paper, pewter and glaze, snow, wax that has run. `on` is the ball it was pulled out of.
    const on: N = varying(attribute('position', 'vec3'), 'fsOn'), sealed: N = varying((attribute('s5', 'vec4') as N).w, 'fsSealed'), kind: N = vInfo.y, is = (from: number, to: number): N => kind.greaterThanEqual(from).and(kind.lessThan(to)).select(float(1), float(0));
    const grain: N = texture(noiseTex, positionWorld.xz.add(positionWorld.yy.mul(0.7)).mul(0.9)).toVar(), smoothKind: N = kind.greaterThanEqual(1).and(kind.lessThan(3)).or(kind.greaterThanEqual(4).and(kind.lessThan(5))).or(kind.greaterThanEqual(6));
    const len: N = max(sqrt(max(dot(vNormal, vNormal), 1e-6)), 1e-3), light: N = dot(vCol.xyz, vec3(0.3, 0.55, 0.15)).toVar(), brown: N = smoothstep(1.35, 1.7, vCol.x.div(max(vCol.z, 1e-3))).mul(ramp(0.55, 0.4, light) as N).toVar();
    const parcel: N = is(3, 4).toVar(), oak: N = is(5, 6).mul(brown).toVar(), ware: N = is(4, 5).toVar(), snow: N = is(1, 2).mul(smoothstep(0.7, 0.78, light)).toVar(), wax: N = max(is(1, 2), is(2, 3)).mul(snow.oneMinus()).toVar();
    const wood: N = texture(noiseTex, vec2(on.x.add(on.z.mul(0.7)).mul(0.33).add(vInfo.z), on.y.mul(0.05).add(vInfo.z.mul(3)))).toVar();
    // A keepsake: homespun drawn in to a knot, two turns of cord, and the seal where they cross.
    const across: N = min(abs(on.x), abs(on.z)).toVar(), out: N = sqrt(max(on.x.mul(on.x).add(on.z.mul(on.z)), 1e-6)).toVar(), cord: N = ramp(0.100, 0.070, across).mul(sealed).mul(parcel).toVar(), round: N = atan(on.z, on.x.add(1e-5)).toVar(); // shader-ok: never both nought
    const seal: N = ramp(0.30, 0.25, out.add(sin(round.mul(5).add(vInfo.z.mul(20))).mul(0.018))).mul(step(0, on.y)).mul(sealed).mul(parcel).toVar(), press: N = ramp(0.17, 0.14, out).mul(seal).toVar();
    const pulled: N = sin(round.mul(9).add(grain.x.mul(5))).mul(ramp(1.0, 0.25, out)).mul(smoothstep(0.05, 0.25, out)), cloth: N = parcel.mul(max(cord, seal).oneMinus()).toVar();
    const high: N = cloth.mul(pulled.mul(0.0075).add(grain.x.mul(0.012)).add(weave(on.xz, 26).mul(0.0012))).add(cord.mul(0.010)).add(seal.mul(0.016)).sub(press.mul(0.007)).add(oak.mul(wood.w.mul(0.006))).add(wax.mul(grain.x.mul(0.006).add(grain.y.mul(0.002)))).add(snow.mul(grain.y.mul(0.010))).add(is(0, 1).mul(grain.x.mul(0.010).add(grain.y.mul(0.004)))).toVar();
    m.normalNode = relief(select(smoothKind, transformNormalToView(vNormal.div(len)), normalFlat), high);
    const own: N = vCol.xyz.mul(mix(grain.x.mul(0.5).add(0.72), wood.w.mul(1.1).add(0.40), oak)).mul(cloth.mul(pulled.mul(0.10).add(weave(on.xz, 26).mul(0.10))).add(1));
    const tied: N = mix(own, vec3(0.115, 0.066, 0.030).mul(sin(on.x.add(on.z).mul(60)).mul(0.25).add(0.85)), cord);
    m.colorNode = mix(tied, vec3(0.250, 0.014, 0.012).mul(grain.x.mul(0.4).add(0.8)), seal);
    // Pewter, and what else is grey and laid flat; everything else here is no metal.
    const pewter: N = ware.mul(ramp(0.10, 0.03, abs(vCol.x.sub(vCol.z)).div(max(light, 0.05)).mul(0.5))).mul(smoothstep(0.18, 0.28, light)).mul(ramp(0.62, 0.5, light)).toVar(), felt: N = max(is(4, 5), is(2, 3)).mul(ramp(0.17, 0.10, light)).toVar();
    const dull: N = float(0.62).add(cloth.mul(0.28)).add(cord.mul(0.25)).sub(seal.mul(0.30)).add(oak.mul(float(0.55).sub(wood.w)).mul(0.5)).sub(ware.mul(0.30)).sub(wax.mul(0.26)).add(snow.mul(0.22)).add(felt.mul(0.45)).add(grain.y.sub(0.5).mul(0.22)).clamp(0.2, 1);
    m.roughnessNode = calm(dull); m.metalnessNode = pewter;
    // Fresh breaks and molten wax glow, hottest in the seams.
    if (fine) {
      const crust: N = texture(noiseTex, vNormal.xy.mul(0.31).add(vNormal.zx.mul(0.17)).add(vInfo.z.mul(3.7)).add(now.mul(0.35)));
      const slung: N = vInfo.y.greaterThanEqual(6), heat: N = select(slung, crust.x.mul(1.5).add(crust.z.mul(0.35)).add(crust.y.mul(0.4)).sub(0.34), ramp(0.35, 0.95, grain.z).mul(0.35).add(0.42)).mul(vCol.w).mul(vInfo.x);
      m.emissiveNode = blaze(vec3(2.4, 0.62, 0.085), heat);
    } else m.emissiveNode = vec3(3.0, 0.8, 0.12).mul(vCol.w).mul(vInfo.x).mul(ramp(0.35, 0.95, grain.z).mul(0.8).add(0.35));
    return m;
  }
}
