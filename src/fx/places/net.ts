/** An Eelwife's net and the lines of the Weir: rope that is really there, in the lit scene. Two draws, and only while there is a net or a line about. */
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, Vector3, Vector4, type DataTexture, type Scene } from 'three/webgpu';
import { Discard, Fn, abs, attribute, cameraPosition, cameraViewMatrix, cos, cross, dFdx, dFdy, float, fract, fwidth, max, min, mix, normalFlat, positionViewDirection, positionWorld, saturate, select, sin, sqrt, step, texture, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import { Instances } from '../buffer.ts';
import { Trail, trails } from '../trails.ts';
import { calm, relief } from '../../engine/matter.ts';
import type { Rgb } from '../palette.ts';
import { ramp } from '../ramp.ts';
import { solidThing } from '../../engine/cheap.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

const ROUND = 40, OUT = 14;
/** Metres of net from its middle to its hem. */
const LONG = 2.6;

/**
 * The net: a round sheet whose holes are cut in the shader. Three shapes run into each other: open in the air, turning and hanging back
 * at its hem; over somebody, down their shoulders and out over the floor; and lying there with nobody in it.
 */
export class Net {
  readonly mesh: Mesh;
  /** Where its middle is. */ readonly at: { value: Vector3 } = uniform(new Vector3()) as N;
  /** x, z: the way it flies. y: how far it has turned. w: how far it has opened, 0..1. */ readonly way: { value: Vector4 } = uniform(new Vector4(0, 0, 1, 0)) as N;
  /** x: over somebody, y: lying flat, z: torn, 0..1, w: a jerk going through it. */ readonly how: { value: Vector4 } = uniform(new Vector4()) as N;

  private readonly atWas = uniform(new Vector3()) as N; private readonly wayWas = uniform(new Vector4(0, 0, 1, 0)) as N; private readonly howWas = uniform(new Vector4()) as N; private way_: Mesh | null = null; private seen = false;
  constructor(noise: DataTexture) {
    const g = new BufferGeometry(), p = new Float32Array((ROUND + 1) * (OUT + 1) * 3), idx = new Uint16Array(ROUND * OUT * 6);
    for (let j = 0, i = 0; j <= OUT; j++) for (let k = 0; k <= ROUND; k++) { p[i++] = j / OUT; p[i++] = (k / ROUND) * Math.PI * 2; p[i++] = 0; }
    for (let j = 0, i = 0; j < OUT; j++) for (let k = 0; k < ROUND; k++) { const a = j * (ROUND + 1) + k, b = a + ROUND + 1; idx[i++] = a; idx[i++] = b; idx[i++] = a + 1; idx[i++] = a + 1; idx[i++] = b; idx[i++] = b + 1; }
    g.setAttribute('position', new BufferAttribute(p, 3)); g.setIndex(new BufferAttribute(idx, 1));
    this.mesh = new Mesh(g, this.material(noise));
    this.mesh.name = 'fx net'; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
  }

  /** Where a corner of it is, for one state of its three numbers. */
  private hangs(at: N, way: N, how: N): N {
    const grid: N = attribute('position', 'vec3');
    return Fn(() => {
      const r: N = grid.x, a: N = grid.y, open: N = way.w, turned: N = a.add(way.y), s: N = r.mul(LONG).toVar(), c: N = cos(turned).toVar(), q: N = sin(turned).toVar();
      const ca: N = cos(a).toVar(), sa: N = sin(a).toVar();
      const jerk: N = sin(s.mul(5).sub(how.w.mul(14))).mul(how.w).mul(0.09).toVar(), tear: N = how.z;
      // In the air: a dish across its way, its hem behind and rippling.
      const ahead: N = vec3(way.x, 0, way.z).toVar(), side: N = vec3(way.z, 0, way.x.negate()), up: N = ahead.mul(0.62).add(vec3(0, 0.78, 0));
      const wide: N = s.mul(open.mul(0.52).add(0.1)).toVar(), hem: N = r.mul(r).mul(sin(a.mul(5).add(way.y.mul(3))).mul(0.1).add(open.mul(0.5).add(0.15)));
      const flying: N = side.mul(c.mul(wide)).add(up.mul(q.mul(wide))).sub(ahead.mul(hem)).add(vec3(0, hem.mul(0.25), 0)).toVar();
      // Over somebody: a cap on the head, down the body in folds, and the rest lies round the feet.
      const down: N = max(s.sub(0.24), 0).toVar(), on: N = min(down, 2.0).toVar(), rest: N = max(down.sub(2.0), 0).toVar();
      const fold: N = sin(a.mul(7).add(sin(a.mul(2)).mul(1.9)).add(1.3)).mul(0.05).add(sin(a.mul(3).add(s.mul(2))).mul(0.085)).add(sin(a.mul(2).add(4)).mul(0.07)).mul(saturate(down.mul(1.3))).toVar();
      const out: N = min(s, 0.24).mul(1.4).add(sqrt(on.add(0.0001)).mul(0.17)).add(on.mul(0.2)).add(rest).add(fold).add(jerk).toVar(); // shader-ok: on is never negative
      const over: N = vec3(ca.mul(out), max(float(1.99).sub(min(s.mul(s).mul(0.35), 0.02)).sub(on), sin(a.mul(9)).mul(0.02).add(0.05)) as N, sa.mul(out)).toVar();
      // On the floor: bunched as it fell.
      const flat: N = vec3(ca.mul(s.mul(0.55).add(fold.mul(1.6))), sin(a.mul(4).add(s.mul(6))).mul(0.035).add(0.09) as N, sa.mul(s.mul(0.55).add(fold.mul(1.6))));
      const p: N = mix(mix(flying, over, how.x), flat, how.y).toVar();
      // Torn: it springs open and drops.
      const push: N = tear.mul(0.75).mul(r.add(0.35));
      p.addAssign(vec3(ca.mul(push), tear.mul(tear).mul(-1.5).add(tear.mul(0.55)), sa.mul(push)));
      return vec3(at.x.add(p.x), max(at.y.add(p.y), 0.045), at.z.add(p.z));
    })();
  }
  /** Its holes: every one is a diamond, and a knot sits where two ropes meet. */
  private rope(uv: N): { mesh: N; hem: N; across: N; along: N; u: N; w: N } {
    const across: N = uv.y.mul(22 / (Math.PI * 2)), along: N = sqrt(max(uv.x, 0)).mul(12), u: N = across.add(along).toVar(), w: N = across.sub(along).toVar();
    const half = (x: N): N => { const away: N = abs(fract(x).sub(0.5)), soft: N = fwidth(x); return ramp(soft.mul(0.8).add(0.035), soft.mul(0.3).add(0.03), float(0.5).sub(away)); };
    const mesh: N = max(half(u), half(w)), hem: N = step(0.978, uv.x).toVar();
    return { mesh, hem, across, along, u, w };
  }
  private material(noise: DataTexture) {
    const m = solidThing(); m.name = 'fx net'; m.side = DoubleSide; m.metalness = 0;
    const how: N = this.how, grid: N = attribute('position', 'vec3'), uv: N = varying(grid.xy, 'fnetUv');
    m.positionNode = this.hangs(this.at, this.way, how);
    // Two families of rope that cross: every hole is a diamond, and a knot sits where they meet.
    const { mesh, hem, across, along, u, w } = this.rope(uv), cork: N = step(fract(uv.y.mul(20 / (Math.PI * 2))), 0.3).mul(hem);
    m.colorNode = Fn(() => {
      const cloth: N = texture(noise, vec2(uv.y.mul(0.7), uv.x.mul(1.9))), worn: N = step(how.z.mul(0.85), cloth.x.mul(0.7).add(cloth.y.mul(0.3)));
      Discard(max(mesh, hem).lessThan(0.4).or(worn.lessThan(0.5)));
      return mix(vec3(0.15, 0.125, 0.075).mul(cloth.x.mul(0.8).add(0.5)), vec3(0.42, 0.24, 0.09), cork);
    })();
    const face: N = cross(dFdx(positionWorld) as N, dFdy(positionWorld) as N).toVar();
    // Every string is round and wound, and wet: light runs along it. Corks are dry.
    const string: N = max(ramp(0.085, 0.0, abs(fract(u).sub(0.5))), ramp(0.085, 0.0, abs(fract(w).sub(0.5)))), wound: N = sin(across.sub(along.mul(0.6)).mul(75)).mul(0.0014);
    m.normalNode = relief(select(face.dot(face).greaterThan(1e-14), normalFlat, vec3(0, 0, 1)), string.mul(0.010).add(wound.mul(cork.oneMinus())).add(cork.mul(0.012)));
    m.roughnessNode = calm(mix(float(0.46), float(0.85), cork));
    // A little light of its own, as everybody here has, so that it is seen over dark water.
    m.emissiveNode = mix(vec3(0.05, 0.062, 0.05), vec3(0.10, 0.06, 0.025), cork).mul(how.w.mul(1.6).add(1));
    return m;
  }
  add(scene: Scene) {
    scene.add(this.mesh); const uv: N = varying(attribute('position', 'vec3').xy, 'fnetWay'), maker = trails(); if (!maker) return; const r = this.rope(uv);
    const m = this.way_ = new Mesh(this.mesh.geometry, maker.trail('way of the net', this.hangs(this.at, this.way, this.how), this.hangs(this.atWas, this.wayWas, this.howWas), undefined, undefined, DoubleSide, undefined, max(r.mesh, r.hem)));
    m.name = 'way of the net'; m.frustumCulled = false; m.matrixAutoUpdate = false; maker.moving.add(m);
  }
  /** Once a frame, before its numbers change: what they were is where it was. */
  begin() { this.atWas.value.copy(this.at.value); this.wayWas.value.copy(this.way.value); this.howWas.value.copy(this.how.value); }
  /** And after: whether it moved. One that has just been thrown was nowhere. */
  end() { const on = this.mesh.visible; if (this.way_) this.way_.visible = on && this.seen && !(this.at.value.equals(this.atWas.value) && this.way.value.equals(this.wayWas.value) && this.how.value.equals(this.howWas.value)); this.seen = on; }
}

const SEG = 18, NAMES = ['l0', 'l1', 'l2'] as const, F = NAMES.length * 4, LINES = 6;
/** Lines between two places: how slack each of them is, and whether it hums. */
export class Lines {
  readonly mesh: Mesh;
  private readonly inst: Instances; private n = 0;
  constructor() {
    const g = new BufferGeometry(), p = new Float32Array((SEG + 1) * 2 * 3), idx = new Uint16Array(SEG * 6);
    for (let i = 0; i <= SEG; i++) for (let j = 0; j < 2; j++) { p[(i * 2 + j) * 3] = i / SEG; p[(i * 2 + j) * 3 + 1] = j * 2 - 1; }
    for (let i = 0; i < SEG; i++) idx.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
    g.setAttribute('position', new BufferAttribute(p, 3)); g.setIndex(new BufferAttribute(idx, 1));
    this.inst = new Instances(g, LINES, NAMES);
    this.mesh = new Mesh(this.inst.geometry, this.material());
    this.mesh.name = 'fx lines'; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false;
  }
  private trail: Trail | null = null;
  add(scene: Scene) { scene.add(this.mesh); this.trail = new Trail('lines', this.inst, LINES, NAMES, (read) => this.runs(read('l0'), read('l1'), read('l2')), DoubleSide); }
  begin() { this.n = 0; }
  /** What `put` draws: from (x, y, z), to (x, y, z), how far it sags in metres, half its thickness, how it hums, its number. */
  readonly q = new Float32Array(10);
  put(c: Rgb) {
    if (this.n >= LINES) return;
    const q = this.q, d = this.inst.data, o = this.n++ * F;
    d[o] = q[0]!; d[o + 1] = q[1]!; d[o + 2] = q[2]!; d[o + 3] = q[6]!;
    d[o + 4] = q[3]!; d[o + 5] = q[4]!; d[o + 6] = q[5]!; d[o + 7] = q[7]!;
    d[o + 8] = c[0]; d[o + 9] = c[1]; d[o + 10] = c[2]; d[o + 11] = q[8]!;
  }
  end(warm: boolean) {
    if (this.n === 0) this.inst.data.fill(0, 0, F);
    this.inst.upload(0, Math.max(1, this.n)); this.inst.flush();
    this.inst.geometry.instanceCount = Math.max(1, this.n);
    this.mesh.visible = warm || this.n > 0; this.trail?.end(this.n, this.mesh.visible);
  }
  /** Where a corner of a line is. */
  private runs(a: N, b: N, c: N): N {
    const p: N = attribute('position', 'vec3'), along: N = b.xyz.sub(a.xyz);
    return Fn(() => {
      const t: N = p.x, belly: N = t.mul(t.oneMinus()).mul(4).toVar(), at: N = a.xyz.add(along.mul(t)).toVar();
      at.y.assign(max(at.y.sub(belly.mul(a.w)).add(sin(t.mul(31)).mul(belly).mul(c.w)), 0.05));
      const look: N = cameraPosition.sub(at), side: N = cross(along, look).toVar();
      return at.add(side.div(max(sqrt(max(side.dot(side), 1e-8)), 1e-4)).mul(p.y.mul(b.w)));
    })();
  }
  private material() {
    const m = solidThing(); m.name = 'fx lines'; m.side = DoubleSide; m.metalness = 0;
    const a: N = attribute('l0', 'vec4'), b: N = attribute('l1', 'vec4'), c: N = attribute('l2', 'vec4'), p: N = attribute('position', 'vec3');
    const along: N = b.xyz.sub(a.xyz), len: N = max(sqrt(max(along.dot(along), 1e-6)), 1e-3), uv: N = varying(vec2(p.x.mul(len), p.y), 'flineUv'), dye: N = varying(c.xyz, 'flineDye');
    m.positionNode = this.runs(a, b, c);
    // Laid rope: strands that run round it.
    const strand: N = abs(fract(uv.x.mul(5.5).add(uv.y.mul(0.35))).sub(0.5)).mul(2), rope: N = strand.mul(0.55).add(0.6).mul(uv.y.mul(uv.y).mul(0.5).oneMinus());
    m.colorNode = dye.mul(rope); m.emissiveNode = dye.mul(rope).mul(0.22);
    // It turns to the camera, so its round side is worked out: across it from edge to edge, and in and out over the strands.
    const lie: N = varying(cameraViewMatrix.mul(vec4(along, 0)).xyz, 'flineWay'), l: N = lie.div(max(lie.length(), 1e-4)).toVar(), to: N = positionViewDirection, side: N = cross(l, to).toVar(), wind: N = sin(uv.x.mul(5.5).add(uv.y.mul(0.35)).mul(6.2832)).mul(0.28), s: N = uv.y.mul(0.85), bent: N = to.mul(sqrt(max(s.mul(s).oneMinus(), 0.05))).sub(side.div(max(side.length(), 1e-3)).mul(s)).add(l.mul(wind)).toVar();
    m.normalNode = bent.div(max(bent.length(), 1e-3)); m.roughnessNode = calm(float(0.62).add(strand.mul(-0.12)));
    return m;
  }
}
