import { BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial, Vector4, type DataTexture } from 'three/webgpu';
import { Fn, If, Loop, abs, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, cross, dFdx, dFdy, dot, float, floor, fract, max, min, mix, mod, saturate, select, sign, sin, sqrt, step, texture, uniform, uniformArray, varyingProperty, vec2, vec3, vec4 } from 'three/tsl';
import { ramp } from './ramp.ts';
import { FLOOR, FLOOR_SIDE, levelOf, type Art } from './art.ts';
import type { LightGrid } from '../engine/lights.ts';
import { Instances } from './buffer.ts';
import { notHero, sceneDistance } from './depth.ts';
import type { Rgb } from './palette.ts';
import { ARC_DEPTH } from '../game/ids.ts';
import { premultiplied } from './particles.ts';
import { broken, held, kindled, lifeLeft, poured, raked, scorched, shaken, splattered, warned, type Ctx } from './ground.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

export const D = {
  /** Soft round light on the floor. */ Glow: 0,
  /** Warning shapes. t: 0 just announced, 1 lands. */ WarnCircle: 1, WarnCone: 2, WarnLine: 3, WarnRing: 4,
  /** Burnt floor with embers in the cracks. t: age 0..1. */ Scorch: 5,
  /** A line of fire along dir. t: age 0..1. */ FireLine: 6,
  /** Hot wax. t: 0 molten .. 1 set. With fill 2 it is honey: clear, smooth and set in cells; with fill 3 snow that has just melted: dark, wet, a rim of slush. */ Puddle: 7,
  /** The ground a planted candle holds. */ Vigil: 8,
  /** A ring running outwards; t is how far, 0..1. */ Shock: 9,
  /** Stone cracked by a blow. t: age 0..1. */ Cracks: 10,
  /** How far a lamp is lit. t: 0..1. */ Progress: 11,
  /** Light gone out of the floor for a moment. */ Dark: 12,
  /** Where the Mourner stands: a soft pool with a thin broken rim. */ Hearth: 13,
  /** Her health, as an arc round her feet that burns down from the far side towards the camera (dir). t: health 0..1, fill: what it was a moment ago, len: how low it is, which makes it thicker. */ Life: 14,
  /** The light of a window with four panes, lying on the floor along dir: r half its width, len half its length. t: how sharp, 0..1. */ Window: 15,
  /** The well-remembered: a thin ring with `len` small points on it like the flames of a crown. t: how far it has turned, 0..1. fill: how much of the ring glows. */ Mark: 16,
  /** The warning for a piece of a ring, ARC_DEPTH deep. len: half its angle. */ WarnArc: 17,
  /** Rings on water, lit by what stands near. t: age 0..1, len: how much foam the first of them carries. */ Ripple: 18,
  /** Wet hands round somebody's hem. len: how many pairs, t: how far they have closed, 0..1. */ Grip: 19,
  /** A wet foot on dry ground, r long, along dir. */ Print: 20,
  /** A square in chalk, r from its middle to its sides, with `len` strokes in it (one to ten). t: how fresh, 0..1. */ Chalk: 21,
  /** Wax that was thrown and lies there: hot, then set. len: which splash of `marks`, 0..3 fell straight down, 4..7 flew along dir. t: age 0..1. */ Splat: 22,
  /** What a swing leaves in the stone: a band of scratches and soot round x, z, out to r, len: half its angle. t: age 0..1. */ Rake: 23,
} as const;
/** How a warning shows in the floor: breaks that open, the bow of a sweep, wax that rises through the joints, scratches along a rush. Goes whole into a warning's seed. */
export const Manner = { Breaks: 0, Bow: 1, Seeps: 2, Rush: 3 } as const;
export type D = (typeof D)[keyof typeof D];

/** Metres outside a warning's line beyond which nothing of it is drawn. */
const HEM = 0.18;
const NAMES = ['d0', 'd1', 'd2', 'd3'] as const, F = NAMES.length * 4;

/**
 * Everything flat on the floor, in one draw call, rewritten each frame. Each pixel works out which
 * point of the world it is really looking at from the scene's depth, so shapes run over steps and
 * rubble, stop at walls and stay under feet.
 *
 * There are two of these: one under the fire and the smoke, and one over them for what has to be
 * read whatever burns there (`like` shares the material).
 */
/** How many warnings know of each other at once. */
export const TOGETHER = 12;
/** In place of a warning's own number among them: no other reaches it, so it need not ask. */
export const APART = -99;
export class Decals {
  /** The warnings that are out now, two vectors each: x, z, radius (half width), shape; dx, dz, length (half angle), 1. Every one is drawn without its edge where it lies in another. */
  readonly together: Vector4[]; readonly many: { value: number };
  readonly mesh: Mesh;
  private readonly inst: Instances;
  private readonly now: { value: number };
  private readonly cap: number;
  private n = 0;
  get count() { return this.n; }

  /** `forged`: the floor itself cracks, seeps and burns. Without it (the other places) warnings are drawn on it as lines. */
  constructor(lights: LightGrid, noise: DataTexture, hero: N, art: Art, forged: boolean, fine: boolean, cap = 224, like: Decals | null = null) {
    this.together = like ? like.together : Array.from({ length: TOGETHER * 2 }, () => new Vector4()); this.many = like ? like.many : uniform(0, 'int') as N;
    this.cap = cap; this.now = like ? like.now : uniform(0) as N;
    const quad = new BufferGeometry();
    // Eight corners for whatever is round, a sixth less of the floor to work out; for the rest they fold back into four.
    const k = Math.SQRT2 - 1;
    quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -k, -1, 0, k, -k, 0, 1, k, 0, 1, 1, 0, k, 1, 0, -k, k, 0, -1, -k, 0, -1]), 3));
    quad.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]);
    this.inst = new Instances(quad, cap, NAMES);
    this.mesh = new Mesh(this.inst.geometry, like ? like.mesh.material : this.material(lights, noise, hero, art, forged, fine));
    this.mesh.name = like ? 'fx warnings' : 'fx floor'; this.mesh.frustumCulled = false; this.mesh.renderOrder = like ? 24 : 10; this.mesh.matrixAutoUpdate = false;
  }

  begin(time: number) { this.now.value = time; this.n = 0; }

  /**
   * r: radius (half width for lines). len: half length for lines, inner radius share for rings, half
   * angle in radians for cones. (dx, dz) must be a unit vector. fill: how strongly the inside of a warning glows.
   */
  push(kind: D, x: number, y: number, z: number, r: number, dx: number, dz: number, len: number, color: Rgb, gain: number, cover: number, t: number, seed = 0, fill = 1) {
    const q = this.q;
    q[0] = x; q[1] = y; q[2] = z; q[3] = r; q[4] = dx; q[5] = dz; q[6] = len; q[7] = gain; q[8] = cover; q[9] = t; q[10] = seed; q[11] = fill; q[12] = 0;
    this.lay(kind, color);
  }
  /** What `lay` draws: x, y, z, r, dx, dz, len, gain, cover, t, seed, fill, and for a warning how pale the floor is under it, 0..1. */
  readonly q = new Float32Array(13);
  /** `push` with its numbers in `q`, so that none becomes a heap object on the way here (see `Particles.spawn`). */
  lay(kind: D, color: Rgb) {
    const q = this.q, gain = q[7]!, cover = q[8]!;
    if (this.n >= this.cap || (gain <= 0.003 && cover <= 0.003) || q[3]! <= 0) return;
    const d = this.inst.data, o = this.n++ * F;
    d[o] = q[0]!; d[o + 1] = q[1]!; d[o + 2] = q[2]!; d[o + 3] = q[3]!;
    d[o + 4] = q[4]!; d[o + 5] = q[5]!; d[o + 6] = q[6]!; d[o + 7] = kind;
    d[o + 8] = color[0] * gain; d[o + 9] = color[1] * gain; d[o + 10] = color[2] * gain; d[o + 11] = cover;
    d[o + 12] = q[9]!; d[o + 13] = q[10]!; d[o + 14] = q[11]!; d[o + 15] = q[12]!;
  }

  /** `lay` for a round light on level ground: only x, z, r and gain (0, 2, 3 and 7) have to be in `q`. */
  pool(kind: D, color: Rgb) { const q = this.q; q[1] = q[4] = q[6] = q[8] = q[9] = q[10] = q[12] = 0; q[5] = q[11] = 1; this.lay(kind, color); }

  end(warm: boolean) {
    this.inst.upload(0, Math.max(1, this.n));
    if (this.n === 0) this.inst.data[3] = 0;
    this.inst.flush();
    this.inst.geometry.instanceCount = Math.max(1, this.n);
    this.mesh.visible = warm || this.n > 0;
  }

  private material(lights: LightGrid, noiseTex: DataTexture, hero: N, art: Art, forged: boolean, fine: boolean) {
    const m = new MeshBasicNodeMaterial();
    m.name = 'fx floor';
    premultiplied(m);
    const vWorld: N = varyingProperty('vec4', 'fdWorld'), v0: N = varyingProperty('vec4', 'fd0'), v1: N = varyingProperty('vec4', 'fd1'), v2: N = varyingProperty('vec4', 'fd2'), v3: N = varyingProperty('vec4', 'fd3'), vLit: N = varyingProperty('vec3', 'fdLit');
    const now: N = this.now;

    m.vertexNode = Fn(() => {
      const d0: N = attribute('d0', 'vec4'), d1: N = attribute('d1', 'vec4'), d2: N = attribute('d2', 'vec4'), d3: N = attribute('d3', 'vec4'), eight: N = attribute('position', 'vec3');
      const isLine: N = d1.w.equal(D.WarnLine).or(d1.w.equal(D.FireLine)).or(d1.w.equal(D.Window)), corner: N = select(isLine.or(d1.w.greaterThan(D.Grip + 0.5).and(d1.w.lessThan(D.Splat - 0.5))), sign(eight), eight);
      const grow: N = d0.w.mul(select(d1.w.equal(D.Puddle), float(1.24), float(1.08))).add(0.06), along: N = select(isLine, d1.z.add(d0.w).add(0.06), grow);
      // Nothing of a sweep lies behind whoever makes it.
      const ahead: N = select(d1.w.equal(D.WarnCone).or(d1.w.equal(D.Rake)).and(d1.z.lessThan(1.5)), max(corner.z, -0.03), corner.z);
      const p: N = d0.xyz.add(vec3(d1.x, 0, d1.y).mul(ahead.mul(along))).add(vec3(d1.y, 0, d1.x.negate()).mul(corner.x.mul(grow))).toVar();
      p.y.addAssign(0.02);
      const view: N = cameraViewMatrix.mul(vec4(p, 1)).toVar();
      vWorld.assign(vec4(p, view.z.negate()));
      v0.assign(d0); v1.assign(d1); v2.assign(d2); v3.assign(d3);
      vLit.assign(vec3(0));
      If(d1.w.equal(D.Puddle).or(d1.w.greaterThan(D.WarnArc + 0.5)).or(fine ? d1.w.equal(D.Scorch).or(d1.w.equal(D.Cracks)).or(d1.w.equal(D.Vigil)).or(d1.w.equal(D.Shock)).or(d1.w.equal(D.Progress)) : d1.w.lessThan(-1)), () => { const lit: N = lights.irradianceAt(p.add(vec3(0, 0.25, 0)), 4).toVar(); vLit.assign(lit.div(max(lit.x, max(lit.y, lit.z)).mul(0.75).add(1)).add(vec3(0.012, 0.014, 0.02))); }); // shader-ok: at least 1
      return select(d0.w.greaterThan(0), cameraProjectionMatrix.mul(view), vec4(0, 0, 2, 1));
    })();

    m.fragmentNode = Fn(() => {
      // Slide along the view ray from the quad to the surface that was really drawn.
      const scene: N = sceneDistance().toVar(), ray: N = vWorld.xyz.sub(cameraPosition);
      const reach: N = scene.div(max(vWorld.w, 0.1)).toVar();
      const known: N = scene.lessThan(5e3);
      const hit: N = select(known, cameraPosition.add(ray.mul(reach)), vWorld.xyz).toVar();
      const rise: N = hit.y.sub(v0.y).toVar();
      // Only what faces up: steps and rubble yes, walls, pillars and legs no.
      const hx: N = (dFdx(hit) as N).toVar(), hy: N = (dFdy(hit) as N).toVar(), face: N = (cross(hx, hy) as N).toVar(), level: N = abs(face.y).div(max(sqrt(max(dot(face, face) as N, 1e-20)), 1e-10));
      const life: N = floor(v1.w.add(0.5)).equal(D.Life).toVar();
      // Nothing of it lies on her own hem or on the knees of those who stand in it.
      const ground: N = ramp(fine ? 0.34 : 0.62, fine ? 0.20 : 0.4, rise).mul(ramp(-0.9, -0.5, rise)).mul(select(known, max(ramp(0.45, 0.65, level), ramp(0.2, 0.1, rise)), float(1))).mul(fine ? ramp(0.93, 0.99, notHero()) : float(1)).toVar(); // nor on the keeper's train (Crowd.clean)
      // Her health shows, dimly, through whoever stands on it, but never on herself.
      const over: N = select(life.and(scene.lessThan(vWorld.w)), notHero().mul(v1.z.mul(0.3).add(0.5)), float(0)).toVar();
      hit.assign(select(over.greaterThan(ground), vWorld.xyz, hit));
      ground.assign(max(ground, over));
      // Metres of floor under one pixel, for picking the level of a picture. At the foot of a wall it jumps, so it is held.
      const foot: N = sqrt(max(min(dot(hx.xz, hx.xz) as N, dot(hy.xz, hy.xz) as N), 1e-8)).clamp(0.001, 0.08).toVar();
      const rel: N = hit.xz.sub(v0.xz), R: N = max(v0.w, 1e-3), dir: N = v1.xy, kind: N = floor(v1.w.add(0.5)).toVar(), t: N = v3.x, seed: N = v3.y, len: N = v1.z;
      const lx: N = rel.x.mul(dir.y).sub(rel.y.mul(dir.x)).toVar(), lz: N = rel.x.mul(dir.x).add(rel.y.mul(dir.y)).toVar();
      const dist: N = sqrt(max(dot(rel, rel), 1e-8)).toVar(), rn: N = dist.div(R).toVar();
      // Done here with whatever lies outside its shape: walls, bodies, the corners of the square, and of a sweep all that is beside it. (`Discard`
      // would throw the pixel away only at the end: the card goes on working it out until then.) Everything below asks for its levels itself, so nobody needs its neighbours.
      const warns: N = kind.greaterThan(0.5).and(kind.lessThan(4.5)).or(kind.equal(D.WarnArc)), half: N = max(len, 0.05);
      const beside: N = select(kind.equal(D.WarnCone).or(kind.equal(D.WarnArc)).and(half.lessThan(1.57)), abs(lx).mul(sin(half.add(1.5708))).sub(lz.mul(sin(half))), float(-1));
      const beyond: N = select(kind.equal(D.WarnLine), max(abs(lx).sub(R), abs(lz).sub(len)), max(dist.sub(R), select(lz.lessThan(0), min(beside, dist), beside)));
      const out: N = select(warns, beyond.greaterThan(HEM), select(kind.equal(D.Splat), max(abs(lx), abs(lz)).greaterThan(R), float(0).greaterThan(1)));
      const all: N = vec4(0).toVar();
      If(ground.greaterThanEqual(0.01).and(out.not()), () => {
      const base: N = v2.xyz, cover: N = v2.w;
      const rgb: N = vec3(0).toVar(), a: N = float(0).toVar();
      const off: N = vec2(seed.mul(3.7), seed.mul(8.3));
      const n: N = (texture(noiseTex, hit.xz.mul(0.23).add(off)) as N).level(0).toVar();

      /** What lies in the floor here: breaks, fine breaks, the skin of wax, soot. */
      const inFloor = (at: N): N => (texture(art.floor, at.div(FLOOR)) as N).level(levelOf(foot.mul(FLOOR_SIDE / FLOOR))); // shader-ok: a constant
      const from: N = cameraPosition.xz.sub(v0.xz), eye: N = from.div(max(sqrt(max(dot(from, from) as N, 1e-6)), 1e-3)).toVar(); // the side the camera sees, on the floor
      const ctx: Ctx = { art, now, base, cover, rgb, a, rel, dist, rn, R, lx, lz, len, t, seed, hit, n, foot, eye, lit: vLit, share: v3.z, inFloor, noise: noiseTex, off };

      If(kind.lessThan(0.5), () => { // Glow
        const g: N = saturate(rn.mul(rn).oneMinus());
        rgb.assign(base.mul(g.mul(g).mul(g)).mul(n.x.mul(0.3).add(0.85)));
        a.assign(g.mul(g).mul(cover));
      }).ElseIf(kind.lessThan(4.5).or(kind.equal(D.WarnArc)), () => { // Warnings: distance to the far edge and to the flanks, then the same drawing for all of them
        const edge: N = R.sub(dist).toVar(), flank: N = float(9).toVar(), fill: N = rn.toVar();
        If(kind.equal(D.WarnCone).or(kind.equal(D.WarnArc)), () => {
          const half: N = max(len, 0.05), edgeX: N = sin(half), edgeZ: N = sin(half.add(1.5708));
          const side: N = abs(lx).mul(edgeZ).sub(lz.mul(edgeX)).negate();
          flank.assign(select(lz.lessThan(0).and(half.lessThan(1.57)), dist.negate(), side));
          If(kind.equal(D.WarnArc), () => { const deep: N = dist.sub(R.sub(ARC_DEPTH)).toVar(); edge.assign(min(edge, deep)); fill.assign(deep.div(ARC_DEPTH)); }); // shader-ok: a constant, 3
        }).ElseIf(kind.equal(D.WarnLine), () => {
          edge.assign(len.sub(lz)); flank.assign(min(R.sub(abs(lx)), len.add(lz)));
          fill.assign(lz.add(len).div(max(len.mul(2), 0.05)));
        }).ElseIf(kind.equal(D.WarnRing), () => {
          const inner: N = R.mul(len);
          edge.assign(min(edge, dist.sub(inner)));
          fill.assign(dist.sub(inner).div(max(R.sub(inner), 0.05)));
        });
        if (forged) {
          // How deep this place lies in any other warning: there only the outline of all of them together burns, and the strands of each give way to the breaks they share.
          const deep: N = float(-1).toVar(), list: N = uniformArray(this.together, 'vec4');
          Loop({ start: 0, end: select(v3.w.lessThan(APART + 1), 0, this.many as N), type: 'int', condition: '<' }, ({ i }: N) => {
            const p: N = list.element(i.mul(2)).toVar(), q: N = list.element(i.mul(2).add(1)).toVar();
            If(abs(float(i).sub(v3.w)).greaterThan(0.5), () => {
              const r: N = hit.xz.sub(p.xy).toVar(), x: N = abs(r.x.mul(q.y).sub(r.y.mul(q.x))).toVar(), z: N = r.x.mul(q.x).add(r.y.mul(q.y)).toVar(), round: N = p.z.sub(sqrt(max(dot(r, r) as N, 1e-8)));
              deep.assign(max(deep, select(p.w.lessThan(0.5), round, select(p.w.lessThan(1.5), min(round, z.mul(sin(q.z)).sub(x.mul(sin(q.z.add(1.5708))))), min(p.z.sub(x), q.z.sub(abs(z)))))));
            });
          });
          warned(ctx, edge, flank, fill, deep); return;
        }
        const sdf: N = min(edge, flank).toVar(), inside: N = ramp(0, 0.03, sdf).toVar(), urgent: N = t.mul(t).toVar();
        // The far edge says how far it reaches and is drawn whole. The flanks fade towards whoever strikes,
        // so that four blows at once are four arcs and not a tangle of crossing lines.
        const pale: N = v3.w, wide: N = mix(0.04, 0.075, urgent).mul(pale.mul(0.45).add(1)), far: N = ramp(wide.mul(2), wide, edge), beside: N = ramp(wide.mul(1.6), wide.mul(0.7), flank).mul(max(ramp(0.35, 1, fill), pale.mul(0.6))).mul(pale.mul(0.35).add(0.6));
        const rim: N = inside.mul(max(far, beside)).toVar();
        const inward: N = ramp(0.6, 0, edge).mul(inside);
        // Heat runs outwards and reaches the rim exactly when the blow lands.
        const front: N = ramp(t.add(0.02), t.sub(0.04), fill).mul(inside).toVar();
        const lip: N = front.mul(ramp(t.sub(0.16), t, fill)).toVar();
        const grain: N = n.z.mul(0.55).add(n.x.mul(0.6)).toVar();
        rgb.assign(base.mul(rim.mul(mix(0.45, 1.15, urgent)).add(inward.mul(mix(0.05, 0.11, urgent)).add(front.mul(grain).mul(mix(0.03, 0.1, urgent))).add(lip.mul(mix(0.12, 0.32, urgent))).mul(v3.z))));
        // Outside its line a dark hem, so that the line stands out on gold stubble as it does on black water.
        const hem: N = ramp(mix(-0.13, -0.17, pale), mix(-0.03, -0.06, pale), sdf).mul(ramp(0.02, -0.01, sdf)).mul(select(edge.lessThan(flank), float(1), max(ramp(0.35, 1, fill), pale.mul(0.8)).mul(mix(0.7, 0.95, pale))));
        // On snow a glow comes to nothing: there the line has a bed of its own, as dark as stone, and so has the hem.
        const bed: N = max(max(far, beside).mul(inside), hem).mul(pale).mul(0.96);
        a.assign(max(max(inside.mul(mix(mix(0.6, 0.85, front), float(0.9), pale)), hem.mul(0.8)).mul(cover), bed.mul(ramp(0, 0.5, cover))));
      }).ElseIf(kind.equal(D.Puddle).and(v3.z.lessThan(fine ? 1.5 : -1)), () => { if (fine) poured(ctx);
      }).ElseIf(kind.lessThan(5.5), () => { if (fine) { scorched(ctx); return; } // Scorch
        const e: N = ramp(1, 0.35, rn.add(n.x.sub(0.5).mul(0.75))).toVar();
        const live: N = saturate(t.mul(2.6).oneMinus()).toVar();
        a.assign(e.mul(cover).mul(ramp(1, 0.6, t)));
        const vein: N = (texture(noiseTex, hit.xz.mul(0.37).add(off)) as N).level(0).toVar();
        // Charred: mostly soot, a few seams still alight, crumbs of ember.
        rgb.assign(base.mul(ramp(0.6, 1, vein.z).mul(ramp(0.42, 0.7, n.x)).mul(0.7).add(ramp(0.8, 0.95, vein.y).mul(0.4))).mul(e.mul(e)).mul(live.mul(live)));
      }).ElseIf(kind.lessThan(6.5), () => { // FireLine
        const z: N = max(abs(lz).sub(len), 0), d: N = sqrt(max(lx.mul(lx).add(z.mul(z)), 1e-8)).div(R).toVar();
        const lick: N = (texture(noiseTex, vec2(lx.mul(0.4).add(seed), lz.mul(0.3).sub(now.mul(0.35)))) as N).level(0).toVar();
        const e: N = ramp(1, 0.15, d.add(n.x.sub(0.5).mul(0.8))).toVar(), fade: N = ramp(1, 0.55, t).toVar();
        rgb.assign(base.mul(e.mul(e).mul(lick.x.mul(1.3).add(0.1)).add(ramp(0.5, 0.95, n.z).mul(e).mul(0.8))).mul(fade));
        a.assign(e.mul(cover).mul(fade.mul(0.5).add(0.5)).mul(ramp(1, 0.8, t)));
      }).ElseIf(kind.lessThan(7.5), () => { // Puddle
        const e: N = ramp(1, 0.86, rn.add(n.x.sub(0.5).mul(0.34)).add(n.y.sub(0.5).mul(0.1))).toVar();
        const flow: N = hit.xz.mul(0.27).add(off).add(vec2(now.mul(0.012), now.mul(-0.009))).toVar();
        const crust: N = (texture(noiseTex, flow) as N).level(0).toVar(), beside: N = (texture(noiseTex, flow.add(vec2(0.014, 0.014))) as N).level(0).toVar();
        const hot: N = t.oneMinus().toVar(), body: N = ramp(1, 0.5, rn.add(n.x.sub(0.5).mul(0.5))).toVar();
        // Slopes of the skin, seen from the camera's side: folds, a rounded lip, a wet shine.
        const melt: N = step(2.5, v3.z).toVar(), honey: N = step(1.5, v3.z).sub(melt).toVar();
        const slope: N = crust.x.sub(beside.x).mul(5).add(crust.y.sub(beside.y).mul(1.2)).mul(honey.mul(-0.55).add(melt.mul(-0.5)).add(1)).toVar();
        const lip: N = e.mul(body.oneMinus()).toVar(), shine: N = ramp(0.32, 0.75, slope).toVar();
        const lit: N = saturate(slope.add(0.5)).mul(0.9).add(0.2).mul(mix(1, 0.62, lip));
        // Honey: the light goes in and comes back amber, paler where it is thin, and the walls of the comb show from below.
        const ha: N = mod(hit.xz.mul(1.9), vec2(1, 1.732)).sub(vec2(0.5, 0.866)), hb: N = mod(hit.xz.mul(1.9).add(vec2(0.5, 0.866)), vec2(1, 1.732)).sub(vec2(0.5, 0.866));
        const cell: N = abs(select(dot(ha, ha).lessThan(dot(hb, hb)), ha, hb)).toVar(), wall: N = ramp(0.38, 0.49, max(cell.x, dot(cell, vec2(0.5, 0.866)))).mul(ramp(0.75, 0.35, crust.x)).toVar();
        const clear: N = mix(vec3(0.60, 0.44, 0.045), vec3(0.98, 0.93, 0.55), lip.mul(0.9).add(wall.mul(0.9)));
        const skin: N = mix(mix(vec3(0.42, 0.33, 0.2), clear, honey), mix(vec3(0.075, 0.065, 0.085), vec3(0.72, 0.68, 0.74), lip.mul(1.4).min(1)), melt);
        rgb.assign(skin.mul(vLit).mul(lit).add(vLit.mul(shine).mul(honey.mul(0.34).add(melt.mul(0.4)).add(0.16))).mul(e).mul(cover));
        const molten: N = ramp(0.62, 0.3, crust.x.add(rn.mul(0.35)).sub(hot.mul(0.28))).mul(body), seam: N = ramp(0.5, 1, crust.z).mul(body);
        rgb.addAssign(base.mul(mix(molten.mul(0.15).add(seam.mul(0.40)), wall.mul(0.2).add(lip.mul(0.22)).add(body.mul(0.035)), honey)).mul(melt.mul(-0.6).add(1)).mul(hot).mul(e));
        a.assign(e.mul(cover));
      }).ElseIf(kind.lessThan(8.5), () => { if (fine) { held(ctx); return; } // Vigil
        const g: N = saturate(rn.oneMinus()), edge: N = ramp(0.09, 0, abs(dist.sub(R.mul(0.965)))).toVar();
        const crawl: N = (texture(noiseTex, vec2(rn.mul(0.6).add(now.mul(0.11)), lx.mul(0.05).add(lz.mul(0.07))).add(off)) as N).level(0).toVar();
        const inside: N = ramp(1, 0.94, rn);
        // Rings of warmth going out from the candle, and an edge like a run of wax: thick, thin, broken.
        const wave: N = sin(rn.mul(17).sub(now.mul(2.4)).add(n.x.mul(3))).mul(0.5).add(0.5).toVar();
        const line: N = edge.mul(ramp(0.3, 0.62, n.y.mul(0.6).add(crawl.x.mul(0.5)))).toVar();
        rgb.assign(base.mul(line.mul(0.55).add(inside.mul(g.mul(g).mul(0.2).add(0.006)).mul(crawl.x.mul(0.8).add(0.3))).add(inside.mul(wave.mul(wave)).mul(rn.mul(0.06).add(0.02)).mul(n.x))).mul(t));
        a.assign(inside.mul(cover).mul(t));
      }).ElseIf(kind.lessThan(9.5), () => { if (fine) { shaken(ctx); return; } // Shock
        const at: N = t.oneMinus().mul(t.oneMinus()).oneMinus().toVar(), w: N = max(len, 0.05);
        const x: N = rn.sub(at.mul(0.95)).add(n.x.sub(0.5).mul(0.05)).toVar();
        const wake: N = ramp(0.02, 0, x).mul(ramp(w.negate(), 0, x)).toVar(), m: N = x.mul(R), lip: N = ramp(0.03, 0, m).mul(ramp(-0.2, -0.03, m)); // the lip is as wide on a big ring as on a small one
        const fade: N = t.oneMinus();
        rgb.assign(base.mul(lip.mul(n.y.mul(0.6).add(0.5)).add(wake.mul(wake).mul(wake).mul(0.2))).mul(fade));
        a.assign(wake.mul(wake).mul(cover).mul(fade));
      }).ElseIf(kind.lessThan(10.5), () => { if (fine) { broken(ctx); return; } // Cracks
        const web: N = (texture(noiseTex, hit.xz.mul(0.29).add(off)) as N).level(0).toVar();
        // Breaks running out from the blow, each of its own length, tapering, with fine ones between.
        const s: N = max(abs(lx).add(abs(lz)), 1e-4), k: N = lz.div(s);
        const turn: N = select(lx.greaterThanEqual(0), k.oneMinus().mul(0.25), k.mul(0.25).add(0.75)).mul(11).add(n.x.sub(0.5).mul(1.5)).add(n.y.sub(0.5).mul(0.7)).add(seed.mul(11)).toVar();
        const id: N = floor(turn), reachOf: N = fract(sin(id.mod(11).mul(12.9898).add(seed.mul(78.2))).mul(43758.5)).mul(0.6).add(0.4).toVar();
        const away: N = abs(fract(turn).sub(0.5)).mul(dist).mul(0.571).toVar();
        const thick: N = max(rn.div(reachOf).oneMinus(), 0).mul(0.075).toVar();
        const main: N = ramp(thick, thick.mul(0.35), away).mul(step(0.004, thick));
        const line: N = max(main, ramp(0.7, 1, web.z).mul(ramp(0.75, 0.2, rn.add(n.x.sub(0.5).mul(0.5)))).mul(0.8)).toVar();
        const live: N = saturate(t.mul(3).oneMinus());
        a.assign(max(line.mul(cover), ramp(0.6, 0, rn.add(n.x.sub(0.5).mul(0.4))).mul(cover).mul(0.5)).mul(ramp(1, 0.7, t)));
        rgb.assign(base.mul(line.mul(line)).mul(live.mul(live)).mul(ramp(1, 0.3, rn)));
      }).ElseIf(kind.lessThan(11.5), () => { if (fine) { kindled(ctx); return; } // Progress
        const band: N = ramp(0.05, 0.015, abs(dist.sub(R.mul(0.93)))).toVar();
        // Angle without atan: a full turn as a smooth 0..1 ramp from the diamond angle.
        const s: N = max(abs(lx).add(abs(lz)), 1e-4), k: N = lz.div(s);
        const turn: N = select(lx.greaterThanEqual(0), k.oneMinus().mul(0.25), k.mul(0.25).add(0.75));
        const lit: N = ramp(t.add(0.004), t.sub(0.004), turn).toVar();
        const haze: N = ramp(1, 0.2, rn).mul(0.1).mul(t);
        rgb.assign(base.mul(band.mul(mix(0.1, 1, lit)).add(haze)));
        a.assign(band.mul(cover));
      }).ElseIf(kind.lessThan(12.5), () => { // Dark
        const g: N = saturate(rn.oneMinus());
        a.assign(ramp(0, 0.6, g).mul(cover));
      }).ElseIf(kind.greaterThan(22.5), () => { raked(ctx);
      }).ElseIf(kind.greaterThan(21.5), () => { splattered(ctx);
      }).ElseIf(kind.greaterThan(20.5), () => { // Chalk: four lines a hand has drawn, and strokes to be counted, in fives
        const rough: N = (texture(noiseTex, hit.xz.mul(1.9).add(off)) as N).level(0).toVar(), sway: N = n.x.sub(0.5).mul(0.05).toVar();
        const side: N = abs(max(abs(lx.add(sway)), abs(lz.sub(sway))).sub(R)).toVar();
        const two: N = step(5.5, len).toVar(), upper: N = step(0, lz).toVar(), many: N = mix(len, mix(len.sub(5), float(5), upper), two).toVar();
        const u: N = lx.div(0.105).add(many.mul(0.5)).toVar(), v: N = lz.sub(two.mul(upper.mul(2).sub(1)).mul(0.13)).toVar();
        const stroke: N = abs(fract(u).sub(0.5).add(v.mul(0.5))).mul(0.105).toVar(), here: N = step(0, u).mul(step(u, many)).mul(ramp(0.09, 0.075, abs(v)));
        const line: N = max(ramp(0.042, 0.018, side), ramp(0.03, 0.014, stroke).mul(here)).toVar();
        a.assign(line.mul(ramp(0.2, 0.55, rough.x.mul(0.6).add(rough.z.mul(0.5))).mul(0.6).add(0.4)).mul(mix(0.6, 0.95, t)).mul(cover));
        rgb.assign(vLit.mul(base).mul(1.35).add(base.mul(0.02)).mul(a));
      }).ElseIf(kind.greaterThan(19.5), () => { // Print: the ball of the foot and the heel
        const u: N = lx.div(R).toVar(), w: N = lz.div(R).toVar(), ball: N = u.mul(u).mul(9).add(w.sub(0.3).mul(w.sub(0.3)).mul(3.6)).toVar(), heel: N = u.mul(u).mul(14).add(w.add(0.55).mul(w.add(0.55)).mul(9));
        const e: N = max(ramp(1, 0.55, ball.add(n.x.sub(0.5).mul(0.9))), ramp(1, 0.5, heel.add(n.y.sub(0.5).mul(0.6)))).toVar();
        a.assign(e.mul(cover));
        rgb.assign(vLit.mul(vec3(0.10, 0.12, 0.11)).mul(ramp(0.5, 0.8, n.z)).mul(a));
      }).ElseIf(kind.greaterThan(18.5), () => { // Grip
        const s: N = max(abs(lx).add(abs(lz)), 1e-4), k: N = lz.div(s);
        const turn: N = select(lx.greaterThanEqual(0), k.oneMinus().mul(0.25), k.mul(0.25).add(0.75)).toVar();
        const q4: N = fract(turn.mul(4)).sub(0.5).toVar(), even: N = turn.add(q4.mul(q4.mul(q4).sub(0.25)).mul(-0.241)).add(seed).add(1).toVar();
        // Hands from all sides, one more than there are arms, so that some are always in front of her. Each is a palm at the rim and what it closes: four fingers and a thumb.
        const hands: N = max(len, 1).mul(2).add(1).toVar(), one: N = fract(even.mul(hands)).sub(0.5).mul(6.2832).div(hands).toVar(); // shader-ok: at least 3
        const gx: N = sin(one).mul(rn).toVar(), gy: N = sin(one.add(1.5708)).mul(rn).oneMinus().sub(t.mul(0.30)).add(0.20).add(sin(now.mul(7).add(floor(even.mul(hands)).mul(2.1))).mul(0.012)).toVar();
        const bone = (x0: number, y0: number, x1: number, y1: number, thick: number): N => {
          const ex: number = x1 - x0, ey: number = y1 - y0, k: N = saturate(gx.sub(x0).mul(ex).add(gy.sub(y0).mul(ey)).mul(1 / (ex * ex + ey * ey))).toVar(), u: N = gx.sub(k.mul(ex)).sub(x0), w: N = gy.sub(k.mul(ey)).sub(y0);
          return sqrt(max(u.mul(u).add(w.mul(w)), 1e-8)).sub(k.mul(-0.014).add(thick));
        };
        const near: N = min(min(min(bone(-0.09, 0.12, -0.19, 0.36, 0.043), bone(-0.03, 0.15, -0.065, 0.45, 0.045)), min(bone(0.035, 0.15, 0.06, 0.44, 0.045), bone(0.095, 0.12, 0.17, 0.35, 0.041))), min(bone(-0.05, 0.05, 0.05, 0.05, 0.105), bone(0.10, 0.02, 0.25, 0.16, 0.042))).toVar();
        const wrist: N = bone(0, -0.3, 0, 0.02, 0.075), finger: N = ramp(0.012, -0.008, min(near, wrist)).mul(ramp(1.06, 0.98, rn)).toVar(), ridge: N = ramp(0.002, -0.05, min(near, wrist)).mul(0.65).add(0.35);
        const pool: N = ramp(1, 0.86, rn.add(n.x.sub(0.5).mul(0.22))).toVar(), lip: N = pool.mul(ramp(0.78, 0.95, rn.add(n.x.sub(0.5).mul(0.22)))).toVar();
        const skin: N = vLit.mul(vec3(0.42, 0.5, 0.46)).add(vec3(0.30, 0.42, 0.37)).mul(ridge);
        rgb.assign(base.mul(skin).mul(finger).add(base.mul(vLit.mul(0.25).add(0.12)).mul(lip)).mul(cover));
        a.assign(max(finger, pool.mul(0.72)).mul(cover));
      }).ElseIf(kind.greaterThan(17.5), () => { // Ripple
        const at: N = t.oneMinus().mul(t.oneMinus()).oneMinus().toVar(), x: N = rn.add(n.x.sub(0.5).mul(0.05)).toVar(), fine: N = max(float(0.05).div(R), 0.02).toVar();
        const one: N = ramp(fine, 0, abs(x.sub(at.mul(0.94)))).toVar(), two: N = ramp(fine, 0, abs(x.sub(at.mul(0.68)))), three: N = ramp(fine, 0, abs(x.sub(at.mul(0.42))));
        const line: N = one.mul(n.y.mul(0.7).add(0.45)).add(two.mul(0.55)).add(three.mul(0.3)).toVar(), foam: N = ramp(0.16, 0, abs(x.sub(at.mul(0.88)))).mul(ramp(0.42, 0.72, n.z.mul(0.6).add(n.y.mul(0.5)))).mul(len).toVar();
        const fade: N = t.oneMinus().toVar();
        rgb.assign(base.mul(vLit.mul(0.9).add(0.3)).mul(line.mul(0.8).add(foam)).mul(fade));
        a.assign(max(foam.mul(0.6), ramp(at.add(0.02), at.sub(0.1), x).mul(0.22)).mul(cover).mul(fade));
      }).ElseIf(kind.greaterThan(15.5), () => { // Mark
        const s: N = max(abs(lx).add(abs(lz)), 1e-4), k: N = lz.div(s);
        const turn: N = select(lx.greaterThanEqual(0), k.oneMinus().mul(0.25), k.mul(0.25).add(0.75)).toVar();
        // A diamond's corner is not a circle's: bend it back, so that the points stand evenly.
        const q4: N = fract(turn.mul(4)).sub(0.5).toVar(), even: N = turn.add(q4.mul(q4.mul(q4).sub(0.25)).mul(-0.241)).toVar();
        const cell: N = fract(even.add(t).mul(len)).sub(0.5).toVar(), out: N = dist.sub(R.mul(0.78)).toVar(), tall: N = R.mul(0.2).toVar();
        const up: N = saturate(out.div(max(tall, 1e-3))).toVar(), side: N = abs(cell).mul(R.mul(4.9)).div(max(len, 1)).toVar();
        const point: N = ramp(0.012, -0.012, side.sub(up.oneMinus().mul(tall).mul(0.3))).mul(ramp(-0.01, 0.01, out)).mul(ramp(1, 0.92, up)).toVar();
        const line: N = ramp(0.03, 0.01, abs(out)).toVar(), haze: N = ramp(R.mul(0.3), 0, abs(out)).mul(0.1);
        rgb.assign(base.mul(line.mul(0.55).add(point.mul(0.9)).add(haze).add(ramp(1, 0.2, rn).mul(0.05).mul(v3.z))));
        a.assign(max(max(line, point).mul(0.75), ramp(0.16, 0.05, abs(out)).mul(0.5)).mul(cover));
      }).ElseIf(kind.greaterThan(14.5), () => { // Window
        const u: N = lx.div(R).toVar(), w: N = lz.div(max(len, 1e-3)).toVar(), blur: N = mix(0.4, 0.09, t).toVar();
        const frame: N = ramp(1, blur.oneMinus(), abs(u)).mul(ramp(1, blur.oneMinus(), abs(w))).toVar();
        const bars: N = ramp(0.03, blur.mul(0.6).add(0.05), abs(u)).mul(ramp(0.03, blur.mul(0.6).add(0.05), abs(w))).mul(0.8).add(0.2);
        rgb.assign(base.mul(frame.mul(bars)).mul(n.x.mul(0.4).add(0.8)));
        a.assign(frame.mul(cover));
      }).ElseIf(kind.greaterThan(13.5), () => { if (fine) { lifeLeft(ctx); return; } // Life
        const share: N = lz.div(max(abs(lx).add(abs(lz)), 1e-4)).oneMinus().mul(0.5).toVar(), away: N = abs(dist.sub(R.mul(0.92))).toVar();
        const lit: N = ramp(t.add(0.004), t.sub(0.004), share).toVar(), was: N = ramp(v3.z.add(0.004), v3.z.sub(0.004), share).mul(lit.oneMinus()).toVar();
        const line: N = ramp(v1.z.mul(0.026).add(0.036), v1.z.mul(0.026).add(0.018), away).toVar(), hair: N = ramp(0.018, 0.006, away), bead: N = ramp(t.sub(0.045), t, share).mul(lit).mul(step(t, 0.995));
        rgb.assign(base.mul(line.mul(lit).mul(bead.mul(1.1).add(0.85)).add(ramp(0.16, 0, away).mul(lit).mul(0.1)).add(hair.mul(lit.oneMinus()).mul(0.2)).add(line.mul(was).mul(0.38))));
        a.assign(ramp(v1.z.mul(0.03).add(0.12), v1.z.mul(0.03).add(0.05), away).mul(lit.mul(0.2).add(0.72)).mul(cover)); // a dark bed, so that it stands out on fire as well as on stone
        // The same arc round anybody else (whoever the Bidder has knocked) stays well behind the hero's own.
        const from: N = v0.xz.sub(hero.xz), mine: N = select(dot(from, from).lessThan(0.3), float(1), float(0.36));
        rgb.mulAssign(mine); a.mulAssign(mine);
      }).Else(() => { // Hearth
        const off_: N = dist.sub(R.mul(0.74)).add(n.x.sub(0.5).mul(0.12)).toVar(), line: N = ramp(0.05, 0.008, abs(off_)).mul(ramp(0.3, 0.75, n.y).mul(0.75).add(0.25)).mul(0.62);
        const pool: N = saturate(rn.mul(1.2).oneMinus());
        rgb.assign(base.mul(line.add(pool.mul(0.2)).add(ramp(0.4, 0, abs(off_)).mul(0.1))));
        a.assign(ramp(1, 0.7, rn).mul(cover));
      });
      // Fire and wax underfoot burn low round whoever is played. Warnings and her own ring never do.
      const under: N = hit.xz.sub(hero.xz), quiet: N = kind.lessThan(0.5).or(kind.greaterThan(4.5).and(kind.lessThan(7.5))).or(kind.greaterThan(8.5).and(kind.lessThan(10.5)));
      rgb.mulAssign(select(quiet, ramp(0.55, 1.6, sqrt(max(dot(under, under), 1e-6))).oneMinus().mul(hero.w).mul(0.78).oneMinus(), float(1)));
      all.assign(vec4(max(rgb, vec3(0)), saturate(a)).mul(ground));
      });
      return all;
    })();
    return m;
  }
}
