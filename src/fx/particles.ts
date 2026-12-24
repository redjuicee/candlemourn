import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, MeshBasicNodeMaterial, OneFactor, OneMinusSrcAlphaFactor, Vector3, Vector4, type DataTexture } from 'three/webgpu';
import { Fn, If, abs, attribute, cameraProjectionMatrix, cameraViewMatrix, dFdx, dFdy, dot, exp, float, floor, fract, max, min, mix, saturate, select, sign, sin, sqrt, texture, uniform, varyingProperty, vec2, vec3, vec4 } from 'three/tsl';
import { blaze, ramp } from './ramp.ts';
import { levelOf, M, mark, type Art } from './art.ts';
import type { LightGrid } from '../engine/lights.ts';
import { Instances } from './buffer.ts';
import { sceneDistance } from './depth.ts';
import type { Rgb } from './palette.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** What a particle looks like. The shader branches on it, so every kind shares one draw call. */
export const P = {
  /** Round soft light. */ Glow: 0,
  /** Billow of fire that burns away from its edges. `cover` is how much soot it hides behind itself. */ Fire: 1,
  /** Lit smoke or dust. `cover` is its opacity. */ Smoke: 2,
  /** Hot streak along its own motion. */ Spark: 3,
  /** A standing flame: base at the position, leaning along the velocity vector. */ Flame: 4,
  /** A soft column of light: base at the position, along the velocity vector. */ Beam: 5,
  /** A wet drop, lit, with a highlight. */ Drop: 6,
  /** Four-pointed flash. */ Flare: 7,
  /** A thread of light from the position to the end of the velocity vector, slack and alive, with beads running along it. Only for `show`: h is its length, cover its slack. */ Thread: 8,
  /** A stalk, a feather, a splinter: a thin thing that tumbles. `cover` is how solid it is. */ Straw: 9,
  /** A dark bird, wings going. */ Bird: 10,
  /** The flash of a blow, thrown forward from the position along the velocity vector, `end` long at the last. */ Burst: 11,
} as const;
export type P = (typeof P)[keyof typeof P];

export const Homing = { None: 0, Player: 1, Boss: 2 } as const;

/** One recipe for a particle. Kept as constants, so spawning allocates nothing. */
export interface Spec {
  kind: P; color: Rgb; life: number; size: number; end: number;
  cover?: number; gravity?: number; drag?: number; stretch?: number; spin?: number; wobble?: number;
  homing?: number;
  /** Dust and smoke that only fills the air: when there is a good deal of it already, less comes on top (`thick`). */
  filler?: boolean;
  /** Metres over which it fades into the surface behind it. */
  soft?: number;
  /** Share of life and size that varies, 0..1. */
  vary?: number;
  /** The same as plain numbers, made the first time it is used: reading a fraction from an object that may not have it costs a new object. */
  flat?: Float32Array;
}
function flatten(s: Spec) {
  const c = s.color;
  return (s.flat = new Float32Array([s.life, s.size, s.end, s.vary ?? 0.3, s.spin ?? 0, c[0], c[1], c[2], s.cover ?? 0, s.kind, s.gravity ?? 0, s.drag ?? 0, s.homing ?? 0, s.stretch ?? 0, s.wobble ?? 0, s.soft ?? 0.35, s.filler ? s.end * s.end * s.life : 0])); // alloc-ok: once for each recipe
}

const SMOKE_CAP = 768, FRAME_CAP = 640, HOT_CAP = 2816;
const HOT0 = SMOKE_CAP + FRAME_CAP, TOTAL = HOT0 + HOT_CAP;
/** Square metres of filler (radius squared, over a second) that are thick enough. A picture is some 300 square metres of floor. */
const THICK = 160;
/**
 * What a slow card gives up first. Seven or eight layers of smoke are what a heavy fight costs more than a quiet hall, just when the picture is being made smaller to keep up: so from
 * the first step down of the render scale the air holds less of it, and at 0.7 two fifths. Nothing that says anything is ever left out: no spark of a blow, no wick, no warning, nothing of the hero's.
 */
export const roomFor = (scale: number) => Math.max(0.4, Math.min(1, 0.4 + (scale - 0.7) * 2.4));
const NAMES = ['p0', 'p1', 'p2', 'p3', 'p4', 'p5'] as const, F = NAMES.length * 4;

/** Presentation-only noise. Never used by the simulation. */
const seed = new Uint32Array([0x1234567]); // a typed array, because a plain variable this large is put on the heap at every write
export function rnd() { let s = seed[0]!; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; seed[0] = s; return (s >>> 0) / 4294967296; }
export const spread = (r: number) => (rnd() * 2 - 1) * r;

/**
 * Every billboard in the game in one draw call. A particle is written once, when it is born; the
 * vertex shader works out where it is from its age. Order inside the buffer is draw order:
 * smoke first, then the flames that are rewritten every frame, then sparks and fire.
 */
export class Particles {
  readonly mesh: Mesh;
  readonly player: { value: Vector3 } = uniform(new Vector3()) as N;
  readonly boss: { value: Vector3 } = uniform(new Vector3()) as N;
  readonly now: { value: number } = uniform(0) as N;
  /** The middle of whoever is played, and how much everything that flies keeps clear of them (0..1): fire and sparks thin out in front of the body. */
  readonly hero: { value: Vector4 } = uniform(new Vector4()) as N;
  /** Share of filler particles to spawn, from the quality tier. */
  share = 1;
  private readonly inst: Instances;
  private smokeHead = 0; private smokeNew = 0;
  private hotHead = 0; private hotNew = 0;
  private frameCount = 0; private frameBefore = 0;

  /** `fine`: fire and smoke are pictures of a real fluid (art.ts); without it they are drawn from noise, as the Long Field has them. */
  constructor(lights: LightGrid, noise: DataTexture, puffs: DataTexture, art: Art, fine: boolean) {
    const quad = new BufferGeometry();
    // Eight corners: whatever is round is drawn without the empty ones of its square, a sixth of its pixels. For the rest they fold back into four.
    const k = Math.SQRT2 - 1;
    quad.setAttribute('position', new BufferAttribute(new Float32Array([-k, -1, 0, k, -1, 0, 1, -k, 0, 1, k, 0, k, 1, 0, -k, 1, 0, -1, k, 0, -1, -k, 0]), 3));
    quad.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]);
    this.inst = new Instances(quad, TOTAL, NAMES);
    this.mesh = new Mesh(this.inst.geometry, this.material(lights, noise, puffs, art, fine));
    this.mesh.name = 'fx particles'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.matrixAutoUpdate = false;
  }

  /** What `go` lets fly: place, speed, scale, delay. */
  readonly o = new Float32Array(8); private readonly r = new Float32Array(5);
  /** Until when there is smoke, and until when there are sparks. */
  private readonly ends = new Float64Array(2);
  /** How much filler hangs in the air, as the squares of its radii: rises with each that comes, halves in seven tenths of a second. */
  private readonly thick = new Float64Array(1);
  /** What of THICK there is room for tonight, 0.4 to 1: less while the card is behind (`roomFor`). Only for smoke and dust that fill the air. */
  room = 1;

  /**
   * Lets one particle go. `delay` seconds from now. This and the other doors of the effects only put their
   * numbers into an array and call something that takes none: small enough to be inlined where they are
   * called, and a fraction handed to a function that is not inlined becomes a heap object each time.
   */
  spawn(s: Spec, x: number, y: number, z: number, vx = 0, vy = 0, vz = 0, scale = 1, delay = 0) {
    const o = this.o;
    o[0] = x; o[1] = y; o[2] = z; o[3] = vx; o[4] = vy; o[5] = vz; o[6] = scale; o[7] = delay;
    this.go(s);
  }
  /** `spawn` with its numbers already in `o`, for the crowd. */
  go(s: Spec) {
    const q = this.o, ends = this.ends, p = s.flat ?? flatten(s), r = this.r, smoke = s.kind === P.Smoke, which = smoke ? 0 : 1;
    // Five throws of `rnd`, written out for the same reason.
    let n = seed[0]!;
    for (let i = 0; i < 5; i++) { n ^= n << 13; n ^= n >>> 17; n ^= n << 5; r[i] = (n >>> 0) / 4294967296; }
    seed[0] = n;
    // Past THICK the eye sees no more of it, but the card would draw every one: from there on so many are left out that it stays about that thick.
    if (p[16]! > 0) { const thick = this.thick[0]!, most = THICK * this.share * this.room; if (thick > most && ((r[4]! * 977) % 1) * thick > most) return; this.thick[0] = thick + p[16]! * q[6]! * q[6]!; }
    const life = p[0]! * (1 + (r[0]! * 2 - 1) * p[3]!), scale = q[6]! * (1 + (r[1]! * 2 - 1) * p[3]!), birth = this.now.value + q[7]!;
    const d = this.inst.data, o = (smoke ? this.smokeHead : HOT0 + this.hotHead) * F;
    d[o] = q[0]!; d[o + 1] = q[1]!; d[o + 2] = q[2]!; d[o + 3] = birth;
    d[o + 4] = q[3]!; d[o + 5] = q[4]!; d[o + 6] = q[5]!; d[o + 7] = life;
    d[o + 8] = p[1]! * scale; d[o + 9] = p[2]! * scale; d[o + 10] = r[2]! * 6.283; d[o + 11] = (r[3]! * 2 - 1) * p[4]!;
    d[o + 12] = p[5]!; d[o + 13] = p[6]!; d[o + 14] = p[7]!; d[o + 15] = p[8]!;
    d[o + 16] = p[9]!; d[o + 17] = p[10]!; d[o + 18] = p[11]!; d[o + 19] = p[12]!;
    d[o + 20] = p[13]!; d[o + 21] = r[4]!; d[o + 22] = p[14]!; d[o + 23] = p[15]!;
    if (birth + life > ends[which]!) ends[which] = birth + life;
    if (smoke) { this.smokeHead = (this.smokeHead + 1) % SMOKE_CAP; if (this.smokeNew < SMOKE_CAP) this.smokeNew++; }
    else { this.hotHead = (this.hotHead + 1) % HOT_CAP; if (this.hotNew < HOT_CAP) this.hotNew++; }
  }

  /** A loose ball of particles: `speed` in every direction plus a shared push. */
  burst(s: Spec, n: number, x: number, y: number, z: number, radius: number, speed: number, up = 0, px = 0, pz = 0, scale = 1, delay = 0) {
    const c = this.c;
    c[0] = n; c[1] = x; c[2] = y; c[3] = z; c[4] = radius; c[5] = speed; c[6] = up; c[7] = px; c[8] = pz; c[9] = scale; c[10] = delay;
    this.bursting(s);
  }
  /** What `burst` and `ring` let fly: how many, place, radius, speed, up, push, scale, delay. */
  private readonly c = new Float64Array(11);
  private bursting(s: Spec) {
    const c = this.c, x = c[1]!, y = c[2]!, z = c[3]!, radius = c[4]!, speed = c[5]!, up = c[6]!, px = c[7]!, pz = c[8]!, scale = c[9]!, delay = c[10]!, count = Math.ceil(c[0]! * this.share);
    for (let i = 0; i < count; i++) {
      const a = rnd() * 6.2832, h = spread(1), r = Math.sqrt(Math.max(0, 1 - h * h)), k = 0.35 + 0.65 * rnd(), sx = Math.cos(a) * r, sz = Math.sin(a) * r;
      this.spawn(s, x + sx * radius, y + h * radius, z + sz * radius, sx * speed * k + px * k, h * speed * k + up * (0.4 + 0.6 * rnd()), sz * speed * k + pz * k, scale, delay);
    }
  }

  /** A flat ring moving outwards (negative speed: inwards) along the floor. */
  ring(s: Spec, n: number, x: number, y: number, z: number, radius: number, speed: number, up = 0, scale = 1, delay = 0) {
    const c = this.c;
    c[0] = n; c[1] = x; c[2] = y; c[3] = z; c[4] = radius; c[5] = speed; c[6] = up; c[9] = scale; c[10] = delay;
    this.ringing(s);
  }
  private ringing(s: Spec) {
    const w = this.c, x = w[1]!, y = w[2]!, z = w[3]!, radius = w[4]!, speed = w[5]!, up = w[6]!, scale = w[9]!, delay = w[10]!, count = Math.ceil(w[0]! * this.share), a0 = rnd() * 6.2832;
    for (let i = 0; i < count; i++) {
      const a = a0 + (i / count) * 6.2832 + spread(0.15), k = 0.75 + 0.5 * rnd(), c = Math.cos(a), q = Math.sin(a);
      this.spawn(s, x + c * radius, y, z + q * radius, c * speed * k, up * rnd(), q * speed * k, scale, delay);
    }
  }

  /** One sprite that lives for this frame only. Flames and beams stand along (ax, ay, az). */
  show(kind: P, color: Rgb, gain: number, x: number, y: number, z: number, ax: number, ay: number, az: number, w: number, h: number, id: number, soft = 0.2, cover = 0) {
    const q = this.q;
    q[0] = x; q[1] = y; q[2] = z; q[3] = ax; q[4] = ay; q[5] = az; q[6] = w; q[7] = h; q[8] = gain; q[9] = id; q[10] = soft; q[11] = cover;
    this.put(kind, color);
  }

  /** What `put` draws: position, axis, width, height, gain, id, soft, cover. */
  readonly q = new Float32Array(12);
  /** `show` for the many: takes its numbers from `q`. */
  put(kind: P, color: Rgb) {
    const q = this.q, gain = q[8]!;
    if (this.frameCount >= FRAME_CAP || gain <= 0.004 || q[6]! <= 0) return;
    const d = this.inst.data, o = (SMOKE_CAP + this.frameCount++) * F;
    d[o] = q[0]!; d[o + 1] = q[1]!; d[o + 2] = q[2]!; d[o + 3] = 0;
    d[o + 4] = q[3]!; d[o + 5] = q[4]!; d[o + 6] = q[5]!; d[o + 7] = 0;
    d[o + 8] = q[6]!; d[o + 9] = q[7]!; d[o + 10] = 0; d[o + 11] = 0;
    d[o + 12] = color[0] * gain; d[o + 13] = color[1] * gain; d[o + 14] = color[2] * gain; d[o + 15] = q[11]!;
    d[o + 16] = kind; d[o + 17] = 0; d[o + 18] = 0; d[o + 19] = 0;
    d[o + 20] = 0; d[o + 21] = q[9]!; d[o + 22] = 0; d[o + 23] = q[10]!;
  }

  begin(dt: number) { this.now.value += dt; this.thick[0] = this.thick[0]! * Math.exp(-dt); this.frameBefore = this.frameCount; this.frameCount = 0; }

  end(warm: boolean) {
    const { inst } = this, t = this.now.value;
    for (let i = this.frameCount; i < this.frameBefore; i++) inst.data[(SMOKE_CAP + i) * F + 8] = 0;
    inst.upload(SMOKE_CAP, SMOKE_CAP + Math.max(this.frameCount, this.frameBefore));
    this.ringUpload(0, SMOKE_CAP, this.smokeHead, this.smokeNew);
    this.ringUpload(HOT0, HOT_CAP, this.hotHead, this.hotNew);
    this.smokeNew = this.hotNew = 0;
    inst.flush();
    const n = t < this.ends[1]! ? TOTAL : this.frameCount > 0 ? SMOKE_CAP + this.frameCount : t < this.ends[0]! ? SMOKE_CAP : 0;
    inst.geometry.instanceCount = Math.max(1, n);
    this.mesh.visible = warm || n > 0;
  }

  private ringUpload(base: number, cap: number, head: number, fresh: number) {
    if (fresh === 0) return;
    const from = head - fresh;
    if (fresh >= cap) this.inst.upload(base, base + cap);
    else if (from >= 0) this.inst.upload(base + from, base + head);
    else { this.inst.upload(base + cap + from, base + cap); this.inst.upload(base, base + head); }
  }

  clear() {
    this.inst.data.fill(0); this.smokeHead = this.hotHead = 0; this.ends[0] = this.ends[1] = 0; this.frameCount = this.frameBefore = 0;
    this.smokeNew = SMOKE_CAP; this.hotNew = HOT_CAP; this.inst.upload(SMOKE_CAP, HOT0);
  }

  /** Live counts, for the overlay and tests. */
  get flames() { return this.frameCount; }

  private material(lights: LightGrid, noiseTex: DataTexture, puffTex: DataTexture, art: Art, fine: boolean) {
    const m = new MeshBasicNodeMaterial();
    m.name = 'fx particles';
    premultiplied(m);
    const vUv: N = varyingProperty('vec4', 'fxUv'), vCol: N = varyingProperty('vec4', 'fxCol'), vInfo: N = varyingProperty('vec4', 'fxInfo'), vDepth: N = varyingProperty('vec4', 'fxDepth');
    const now: N = this.now, player: N = this.player, boss: N = this.boss, hero: N = this.hero;

    m.vertexNode = Fn(() => {
      const a0: N = attribute('p0', 'vec4'), a1: N = attribute('p1', 'vec4'), a2: N = attribute('p2', 'vec4'), a3: N = attribute('p3', 'vec4'), a4: N = attribute('p4', 'vec4'), a5: N = attribute('p5', 'vec4');
      const kind0: N = a4.x, corner: N = select(kind0.lessThan(P.Smoke + 0.5), attribute('position', 'vec3'), sign(attribute('position', 'vec3')) as N).toVar();
      const clip: N = vec4(0, 0, 2, 1).toVar();
      const standing: N = a1.w.lessThanEqual(0).toVar();
      const age: N = select(standing, now, now.sub(a0.w)).toVar();
      const life: N = max(a1.w, 1e-3);
      vUv.assign(vec4(0)); vCol.assign(vec4(0)); vInfo.assign(vec4(0)); vDepth.assign(vec4(1, 1, 0, 0));
      If(a2.x.greaterThan(0).and(standing.or(age.greaterThanEqual(0).and(age.lessThan(a1.w)))), () => {
        const kind: N = a4.x.toVar(), sd: N = a5.y.toVar();
        const t: N = select(standing, float(0.3), saturate(age.div(life))).toVar();
        const pos: N = a0.xyz.toVar(), vel: N = a1.xyz.toVar();
        // Flames and beams use their vector as a direction and stay where they are.
        const upright: N = kind.greaterThan(P.Flame - 0.5).and(kind.lessThan(P.Beam + 0.5)).or(kind.greaterThan(P.Thread - 0.5).and(kind.lessThan(P.Thread + 0.5))).or(kind.greaterThan(P.Burst - 0.5)).toVar();
        If(standing.or(upright).not(), () => {
          const k: N = max(a4.z, 1e-3), fall: N = exp(k.mul(age).negate()).toVar();
          pos.addAssign(a1.xyz.mul(fall.oneMinus().div(k)));
          pos.y.subAssign(a4.y.mul(age).mul(age).mul(0.5));
          vel.mulAssign(fall); vel.y.subAssign(a4.y.mul(age));
          const w: N = a5.z.mul(t), ph: N = sd.mul(40);
          pos.addAssign(vec3(sin(age.mul(3.1).add(ph)), sin(age.mul(2.3).add(ph.mul(1.7))).mul(0.5), sin(age.mul(2.7).add(ph.mul(2.3)))).mul(w));
          If(a4.w.greaterThan(0.5), () => {
            const target: N = select(a4.w.lessThan(1.5), player, boss), h: N = t.mul(t).mul(t).toVar();
            vel.assign(mix(vel, target.sub(pos).mul(3), h));
            pos.assign(mix(pos, target, h));
          });
          // Nothing sinks into the floor: what lands, lies.
          pos.y.assign(max(pos.y, 0.03));
        });
        const view: N = cameraViewMatrix.mul(vec4(pos, 1)).xyz.toVar();
        const beside: N = view.xy.sub(cameraViewMatrix.mul(vec4(hero.xyz, 1)).xy).mul(vec2(1, 0.74)).toVar();
        const eased: N = t.oneMinus().mul(t.oneMinus()).oneMinus();
        const size: N = mix(a2.x, a2.y, eased).toVar();
        If(upright.or(kind.greaterThan(P.Spark - 0.5).and(kind.lessThan(P.Spark + 0.5))), () => {
          const axis: N = cameraViewMatrix.mul(vec4(vel, 0)).xyz.toVar();
          const speed: N = sqrt(max(dot(axis, axis), 1e-6)).toVar();
          axis.divAssign(speed); // shader-ok: speed is at least 0.001
          const flat: N = max(sqrt(max(dot(axis.xy, axis.xy), 1e-8)), 1e-3).toVar();
          const side: N = vec3(axis.y.negate().div(flat), axis.x.div(flat), 0);
          If(upright, () => {
            const along: N = corner.y.mul(0.56).add(0.44);
            // A burst grows out of its place: what it is drawn on starts behind it, so that its heart lies on the contact.
            const burst: N = kind.greaterThan(P.Burst - 0.5), long: N = a2.y.mul(eased.mul(0.45).add(0.55));
            view.addAssign(select(burst, axis.mul(corner.y.mul(0.5).add(0.36).mul(long)).add(side.mul(corner.x.mul(a2.x).mul(eased.mul(0.3).add(0.7)))), axis.mul(along.mul(a2.y)).add(side.mul(corner.x.mul(a2.x)))));
          }).Else(() => {
            const len: N = size.add(min(speed.mul(a5.x), 1.4));
            view.addAssign(axis.mul(corner.y.mul(len)).add(side.mul(corner.x.mul(size))));
          });
        }).Else(() => {
          const round: N = a2.z.add(a2.w.mul(age)), r: N = fine ? select(kind.greaterThan(P.Fire - 0.5).and(kind.lessThan(P.Smoke + 0.5)), a2.z.sub(3.14).mul(0.42).add(a2.w.mul(age).mul(0.3)), round) : round, c: N = sin(r.add(1.5708)), s: N = sin(r);
          // One film for all of them, so each is squeezed its own way.
          // An ember is a flake that turns over as it goes, not a dot.
          const flake: N = kind.lessThan(0.5).and(a2.x.lessThan(0.10)).and(standing.not()).and(a4.w.lessThan(0.5));
          const at: N = fine ? corner.xy.mul(select(kind.greaterThan(P.Fire - 0.5).and(kind.lessThan(P.Smoke + 0.5)), vec2(fract(sd.mul(37.3)).mul(0.60).add(0.72), fract(sd.mul(53.9)).mul(0.60).add(0.78)), select(flake, vec2(0.34, 1.0), vec2(1)))).toVar() : corner.xy;
          view.xy.addAssign(vec2(at.x.mul(c).sub(at.y.mul(s)), at.x.mul(s).add(at.y.mul(c))).mul(size));
        });

        const col: N = a3.xyz.toVar();
        If(kind.equal(P.Smoke).or(kind.equal(P.Drop)), () => { const lit: N = lights.irradianceAt(pos, 4).toVar(); col.mulAssign(lit.div(max(max(lit.x, max(lit.y, lit.z)), 1.6)).mul(0.9).add(vec3(0.05, 0.065, 0.09))); });
        const fadeIn: N = select(kind.equal(P.Smoke), ramp(0, 0.18, t), ramp(0, 0.04, t));
        const fade: N = select(standing, float(1), fadeIn.mul(ramp(0.55, 1, t).oneMinus()));
        // Where to read the tiling noise: up a flame or a beam, or drifting through a billow.
        const rise: N = vec2(corner.x.mul(0.16).add(sd.mul(7.3)), corner.y.mul(0.14).sub(now.mul(select(kind.equal(P.Beam), 0.12, 0.62))).add(sd.mul(3.1)));
        const drift: N = corner.xy.mul(0.22).add(vec2(sd.mul(5.7), sd.mul(9.1).add(age.mul(0.12))));
        vUv.assign(vec4(corner.xy, select(upright, rise, drift)));
        // Measured to the edge of a big billow, not to its middle. What flies to her on purpose, and what stands (wicks, her lantern), is left alone.
        const clear: N = ramp(0.2, 1.05, sqrt(max(dot(beside, beside), 1e-6)).sub(min(size.mul(0.55), 0.8))).oneMinus().mul(hero.w).mul(0.82).oneMinus();
        const thin: N = select(standing.or(a4.w.greaterThan(0.5).and(a4.w.lessThan(1.5))), float(1), clear);
        if (fine) col.mulAssign(select(kind.lessThan(0.5).and(a2.x.lessThan(0.10)).and(standing.not()), sin(age.mul(sd.mul(9).add(9)).add(sd.mul(50))).mul(0.42).add(0.62), float(1)));
        vCol.assign(vec4(col, a3.w).mul(thin));
        // The last of a puff is its largest and nobody sees it: it is not drawn at all.
        If(kind.equal(P.Smoke).not().or(a3.w.mul(thin).mul(fade).greaterThan(0.012)), () => { clip.assign(cameraProjectionMatrix.mul(vec4(view, 1))); });
        vInfo.assign(vec4(kind, t, fade, sd));
        vDepth.assign(vec4(view.z.negate(), max(a5.w, 0.02), 0, 0));
        // How many texels of its picture lie under a pixel, at 1080 lines; and which way round it is.
        if (fine) vDepth.zw.assign(vec2(levelOf(max(view.z.negate(), 1).div(max(select(upright, a2.x, size), 0.01)).mul(select(kind.lessThan(P.Smoke + 0.5), 0.034, 0.068))), sign(fract(sd.mul(91.7)).sub(0.5).add(1e-4)))); // shader-ok: at least 0.01
      });
      return clip;
    })();

    m.fragmentNode = Fn(() => {
      const q: N = vUv.xy, kind: N = vInfo.x, t: N = vInfo.y, sd: N = vInfo.w;
      // Only what flickers asks for the noise. Smoke, which is most of what is drawn, sparks and glows don't.
      const n: N = vec4(0.5).toVar(), nx: N = dFdx(vUv.zw).toVar(), ny: N = dFdy(vUv.zw).toVar();
      const flickers: N = fine ? kind.greaterThan(P.Fire - 0.5).and(kind.lessThan(P.Fire + 0.5)).or(kind.greaterThan(P.Flame - 0.5).and(kind.lessThan(P.Beam + 0.5))).or(kind.greaterThan(P.Thread - 0.5).and(kind.lessThan(P.Thread + 0.5))) : kind.greaterThan(0.5);
      If(flickers, () => { n.assign((texture(noiseTex, vUv.zw) as N).grad(nx, ny)); });
      let puff: N = float(0);
      if (!fine) {
        const puff4: N = (texture(puffTex, q.mul(0.5).add(0.5).add(n.xy.sub(0.5).mul(t.mul(0.12)))) as N).toVar();
        const pick: N = fract(sd.mul(17.31)).mul(4);
        puff = select(pick.lessThan(1), puff4.r, select(pick.lessThan(2), puff4.g, select(pick.lessThan(3), puff4.b, puff4.a))).toVar();
      }
      const r2: N = dot(q, q).toVar();
      const rgb: N = vec3(0).toVar(), a: N = float(0).toVar();
      const base: N = vCol.xyz;

      const soft: N = saturate(sceneDistance().sub(vDepth.x).div(vDepth.y).add(0.12)).toVar(); // shader-ok: vDepth.y is at least 0.02
      // Behind a wall or a body, or in the corner of a round light, there is nothing to work out.
      If(soft.greaterThan(0).and(kind.greaterThanEqual(0.5).or(r2.lessThan(1))), () => {
      If(kind.lessThan(0.5), () => { // Glow
        const g: N = saturate(r2.oneMinus());
        rgb.assign(fine ? blaze(base, g.mul(g).mul(0.96)) : base.mul(g.mul(g).mul(g)));
      }).ElseIf(kind.greaterThan(P.Burst - 0.5), () => { // Burst
        const m: N = mark(art.marks, vec2(q.x.mul(vDepth.w), q.y), M.Burst, vDepth.z).toVar(), burn: N = m.z.sub(t.mul(m.y).mul(0.75)).sub(t.mul(0.12)).toVar();
        rgb.assign(blaze(base, burn.mul(1.05)).mul(ramp(0, 0.10, burn)));
        a.assign(ramp(0.05, 0.5, burn).mul(vCol.w));
      }).ElseIf(kind.lessThan(fine ? 2.5 : -1), () => { // Fire and smoke, photographed: a frame, the next, and what lies between
        const smoke: N = kind.greaterThan(1.5), at: N = select(smoke, mix(23, 58, t), mix(8, 32, t.mul(0.5).add(t.mul(t).mul(0.5)))).toVar(), one: N = floor(at).toVar();
        const p: N = vec2(q.x.mul(vDepth.w), q.y.negate()).mul(0.485).add(0.5).toVar(), see = (i: N): N => (texture(art.fire, p.add(vec2(i.mod(8), floor(i.div(8)))).div(8)) as N).level(vDepth.z);
        const f: N = mix(see(one), see(one.add(1)), at.sub(one)).toVar();
        If(smoke, () => {
          a.assign(f.y.mul(vCol.w));
          rgb.assign(base.mul(f.z.mul(1.15).add(0.22)).mul(a));
        }).Else(() => {
          // Cools from what it shows and with its age; what no longer glows hides what is behind it.
          const heat: N = saturate(f.x.mul(1.42).add(f.w.mul(0.16)).sub(t.mul(0.10)).add(n.y.sub(0.5).mul(0.10))).toVar();
          rgb.assign(blaze(base, heat).add(vec3(0.020, 0.017, 0.016).mul(f.z.mul(2).add(0.3))).mul(f.y));
          a.assign(f.y.mul(heat.oneMinus().mul(0.55).add(vCol.w).min(1)));
        });
      }).ElseIf(kind.lessThan(1.5), () => { // Fire
        const cut: N = mix(0.06, 0.62, t);
        const e: N = ramp(cut, cut.add(0.26), puff.add(n.y.sub(0.5).mul(0.22))).toVar();
        const heat: N = saturate(e.mul(t.oneMinus()).mul(1.25)).toVar();
        rgb.assign(mix(base.mul(vec3(0.3, 0.13, 0.08)), base, heat).add(vec3(1, 0.56, 0.2).mul(base.r.mul(0.7)).mul(ramp(0.62, 1, heat))).mul(e));
        a.assign(e.mul(vCol.w));
      }).ElseIf(kind.lessThan(2.5), () => { // Smoke
        const cut: N = mix(0.02, 0.42, t);
        const ball: N = saturate(r2.oneMinus()).toVar();
        const e: N = ramp(cut, cut.add(0.75), puff.mul(0.55).add(ball.mul(0.5)).add(n.x.sub(0.5).mul(0.3))).mul(ramp(0, 0.35, ball)).toVar();
        a.assign(e.mul(vCol.w));
        rgb.assign(base.mul(puff.mul(0.6).add(0.6)).mul(a));
      }).ElseIf(kind.lessThan(3.5), () => { // Spark
        const w: N = saturate(abs(q.x).oneMinus()), l: N = saturate(q.y.mul(q.y).oneMinus());
        const line: N = w.mul(w).mul(l).toVar();
        if (fine) { const heat: N = line.mul(q.y.mul(0.28).add(0.80)).mul(mix(1.12, 0.45, t)); rgb.assign(blaze(base, heat)); a.assign(line.mul(0.35)); } // hottest in front, red before it is out
        else rgb.assign(mix(base, vec3(1, 0.75, 0.45).mul(base.r), line.mul(line)).mul(line).mul(mix(1.3, 0.5, t)));
      }).ElseIf(kind.lessThan(4.5), () => { // Flame
        const y: N = q.y.mul(0.56).add(0.44).toVar(); // 0 at the wick, 1 at the tip
        const up: N = saturate(y);
        const x: N = q.x.add(n.x.sub(0.5).mul(up).mul(1.5)).add(n.y.sub(0.5).mul(up).mul(0.35)).toVar();
        const width: N = ramp(-0.12, 0.2, y).mul(saturate(up.oneMinus())).mul(sqrt(max(up.oneMinus(), 1e-4))).mul(0.72).add(0.012).toVar();
        const d: N = saturate(abs(x).div(width).oneMinus()).toVar(); // shader-ok: width is at least 0.012
        const body: N = ramp(0, 0.45, d).mul(ramp(-0.12, 0, y)).toVar();
        const core: N = ramp(0.35, 0.95, d).mul(ramp(0.75, 0.1, y)).toVar();
        const blue: N = body.mul(ramp(0.16, 0, y)).mul(0.25);
        rgb.assign(mix(base.mul(vec3(0.75, 0.42, 0.25)), base, core).mul(body).add(vec3(1, 0.64, 0.26).mul(base.r).mul(core).mul(0.8)).mul(blue.oneMinus()).add(vec3(0.12, 0.2, 0.55).mul(base.r).mul(blue)));
        // Red where it licks out, orange in the body, white only just above the wick.
        if (fine) rgb.assign(blaze(base.mul(1.15), body.mul(core.mul(0.50).add(0.44)).mul(ramp(1.15, 0.45, y).mul(0.35).add(0.68))).mul(ramp(0, 0.25, body)).add(vec3(0.06, 0.10, 0.30).mul(base.r).mul(blue)));
        const halo: N = saturate(q.x.mul(q.x).add(y.sub(0.32).mul(y.sub(0.32)).mul(2.6)).oneMinus());
        rgb.addAssign(base.mul(halo.mul(halo).mul(halo).mul(0.055)));
        a.assign(body.mul(vCol.w));
      }).ElseIf(kind.lessThan(5.5), () => { // Beam
        const y: N = saturate(q.y.mul(0.56).add(0.44)), w: N = saturate(abs(q.x).oneMinus());
        const streak: N = mix(0.55, 1.35, n.x).mul(mix(0.7, 1.2, n.w));
        rgb.assign(base.mul(w.mul(w).mul(w)).mul(y.oneMinus().mul(y.oneMinus())).mul(ramp(0, 0.06, y)).mul(streak));
      }).ElseIf(kind.lessThan(6.5), () => { // Drop
        const e: N = ramp(1, 0.78, r2).toVar();
        const hi: N = ramp(0.16, 0.02, dot(q.sub(vec2(-0.32, 0.36)), q.sub(vec2(-0.32, 0.36))));
        a.assign(e);
        rgb.assign(base.mul(q.y.mul(0.3).add(0.75)).add(base.mul(hi.mul(1.6))).mul(e));
      }).ElseIf(kind.greaterThan(9.5), () => { // Bird: two wings that meet in a body, seen from wherever
        const span: N = abs(q.x).toVar(), beat: N = sin(now.mul(17).add(sd.mul(63))).toVar();
        const wing: N = span.mul(beat.mul(0.55).add(0.12)).sub(span.mul(span).mul(0.42)).toVar(), thick: N = span.oneMinus().mul(0.2).add(0.035);
        const body: N = saturate(q.x.mul(q.x).mul(70).add(q.y.mul(q.y).mul(9)).oneMinus());
        a.assign(max(ramp(0.05, -0.02, abs(q.y.sub(wing)).sub(thick)).mul(ramp(1, 0.94, span)), ramp(0, 0.3, body)).mul(vCol.w));
        rgb.assign(base.mul(a));
      }).ElseIf(kind.greaterThan(8.5), () => { // Straw
        const wide: N = abs(sin(t.mul(23).add(sd.mul(40)))).mul(0.03).add(0.03);
        a.assign(ramp(wide.add(0.04), wide, abs(q.x.add(q.y.mul(q.y).mul(0.05)))).mul(ramp(1, 0.9, abs(q.y))).mul(vCol.w));
        rgb.assign(base.mul(q.y.mul(0.2).add(0.85)).mul(a));
      }).ElseIf(kind.greaterThan(7.5), () => { // Thread
        const y: N = saturate(q.y.mul(0.56).add(0.44)).toVar(), ends: N = ramp(0, 0.05, y).mul(ramp(1, 0.95, y)).toVar();
        const belly: N = y.mul(y.oneMinus()).mul(4), x: N = q.x.add(n.x.sub(0.5).mul(2.2).add(n.y.sub(0.5).mul(0.7)).mul(belly).mul(vCol.w)).toVar();
        const line: N = saturate(abs(x).mul(7).oneMinus()).toVar(), glow: N = saturate(abs(x).oneMinus()).toVar(), bead: N = ramp(0.62, 0.95, n.w);
        rgb.assign(base.mul(line.mul(line).mul(bead.mul(1.6).add(0.75)).add(glow.mul(glow).mul(glow).mul(0.16))).mul(ends));
      }).Else(() => { // Flare
        if (fine) { const m: N = mark(art.marks, q, M.Star, vDepth.z).toVar(); rgb.assign(blaze(base, m.z.sub(t.mul(m.y).mul(0.6)))); return; }
        const c: N = saturate(abs(q.x).oneMinus()).mul(saturate(abs(q.y).mul(9).oneMinus())).add(saturate(abs(q.y).oneMinus()).mul(saturate(abs(q.x).mul(9).oneMinus())));
        const g: N = saturate(r2.mul(3).oneMinus());
        rgb.assign(base.mul(c.mul(c).mul(0.8).add(g.mul(g).mul(1.6))));
      });
      });

      const k: N = vInfo.z.mul(soft);
      return vec4(max(rgb, vec3(0)).mul(k), saturate(a.mul(k)));
    })();
    return m;
  }
}

/** Additive and covering at once: rgb is added, alpha hides what is behind. */
export function premultiplied(m: MeshBasicNodeMaterial) {
  m.transparent = true; m.depthWrite = false; m.depthTest = false; m.side = DoubleSide; m.forceSinglePass = true; m.fog = false; m.lights = false; m.toneMapped = false;
  m.blending = CustomBlending; m.blendEquation = AddEquation;
  m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor; m.blendSrcAlpha = OneFactor; m.blendDstAlpha = OneMinusSrcAlphaFactor;
}

