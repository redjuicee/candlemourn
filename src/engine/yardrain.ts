import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, Vector2, Vector4, type DataTexture } from 'three/webgpu';
import { Discard, Fn, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, exp, float, floor, fract, length, max, min, mix, saturate, select, smoothstep, texture, uniform, varyingProperty, vec2, vec3, vec4 } from './tsl.ts';
import { sceneDistance } from '../fx/depth.ts';
import { premultiplied } from '../fx/particles.ts';
import { weatherNow } from '../game/weather.ts';
import { YARD } from '../world/yard.ts';
import type { View } from './view.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** The room as a box that no drop may be seen in front of: the picture has taken its roof and two of its walls away, and rain over the supper table would be a leak. Metres from its far corner. */
const ROOM = { x: 12.45, z: 10.45, high: 3.4 } as const;
/** The box in which it falls, round where one looks, and how high; how the wind leans it. */
const BOX = 30, HIGH = 8, LEAN = [0.17, 0.07] as const, MANY = { rain: 3600, drizzle: 2200 } as const;

/**
 * The rain on the yard of the Late House, where it always rains but for the Round: streaks that come down outside and take the light of the windows they fall past, and small
 * splashes on the stones. One draw, and only at home; the rain of the place itself (weather.ts) is not drawn then. The yard's sheet says how warm it is where one falls.
 */
export class YardRain {
  readonly mesh: Mesh;
  private readonly at: { value: Vector4 } = uniform(new Vector4()) as N; private readonly home = uniform(new Vector2()) as N;
  constructor(v: View, sheet: DataTexture, ox: number, oz: number) {
    (this.home.value as Vector2).set(ox, oz);
    const n = Math.round((weatherNow()?.falls === 'rain' ? MANY.rain : MANY.drizzle) * v.quality.particles), g = new InstancedBufferGeometry(), seed = new Uint16Array(n * 4);
    for (let i = 0; i < n * 4; i++) seed[i] = (((i >> 2) * [0.8191725, 0.6710436, 0.5497005, 0.4503][i & 3]!) % 1) * 65535;
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new InstancedBufferAttribute(seed, 4, true)); g.instanceCount = n;
    this.mesh = new Mesh(g, this.material(sheet)); this.mesh.name = 'fx yard rain'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 13; this.mesh.matrixAutoUpdate = false;
  }
  frame(v: View, time: number) { this.at.value.set(v.focusX, v.focusZ, time % 4000, 1); }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as MeshBasicNodeMaterial).dispose(); }

  private material(sheet: DataTexture): MeshBasicNodeMaterial {
    const m = new MeshBasicNodeMaterial(); m.name = 'fx yard rain'; premultiplied(m);
    const at: N = this.at, where: N = varyingProperty('vec4', 'yrWhere'), lit: N = varyingProperty('vec4', 'yrLit');
    m.vertexNode = Fn(() => {
      const s: N = attribute('seed', 'vec4'), c: N = attribute('position', 'vec3'), own: N = fract(s.w.mul(17.3)).toVar(), ring: N = own.lessThan(0.30).toVar();
      const speed: N = fract(s.w.mul(7.7)).mul(3).add(select(ring, float(1.7), float(11))).toVar(), go: N = at.z.mul(speed).div(select(ring, float(1), float(HIGH))).add(s.z).toVar(), turn: N = floor(go).toVar(), life: N = go.sub(turn).toVar();
      // Every time it has come down it comes down somewhere else.
      const fx: N = fract(s.x.add(turn.mul(0.754878)).sub(at.x.div(BOX))).sub(0.5).mul(BOX).add(at.x).toVar(), fz: N = fract(s.y.add(turn.mul(0.569840)).sub(at.y.div(BOX))).sub(0.5).mul(BOX).add(at.y).toVar();
      const y: N = select(ring, float(-0.09), life.oneMinus().mul(HIGH)).toVar(), long: N = own.mul(0.5).add(0.42).toVar(), lean: N = vec2(...LEAN);
      const low: N = vec3(fx.add(lean.x.mul(y.max(0))), y, fz.add(lean.y.mul(y.max(0)))).toVar(), high: N = low.add(vec3(lean.x, 1, lean.y).mul(long)).toVar();
      const from: N = cameraViewMatrix.mul(vec4(low, 1)).toVar(), to: N = cameraViewMatrix.mul(vec4(high, 1)).toVar(), way: N = to.xy.sub(from.xy).toVar(), side: N = vec2(way.y.negate(), way.x).div(max(length(way), 0.01));
      const streak: N = vec4(mix(from.xyz, to.xyz, c.y.mul(0.5).add(0.5)).add(vec3(side.mul(c.x).mul(0.013), 0)), 1), wide: N = life.mul(0.075).add(0.02), splash: N = cameraViewMatrix.mul(vec4(fx.add(c.x.mul(wide)), y, fz.add(c.y.mul(wide)), 1));
      const view: N = select(ring, splash, streak).toVar(); where.assign(vec4(c.xy, view.z.negate(), select(ring, life, float(-1))));
      // Does the way from the eye through this drop go through the room?
      const a: N = cameraPosition.sub(vec3(this.home.x, 0, this.home.y)).toVar(), d: N = low.sub(cameraPosition).toVar(); d.assign(select(d.abs().lessThan(1e-3), vec3(1e-3), d));
      const t0: N = vec3(-0.45, -0.1, -0.45).sub(a).div(d).toVar(), t1: N = vec3(ROOM.x, ROOM.high, ROOM.z).sub(a).div(d).toVar(), lo: N = min(t0, t1).toVar(), hi: N = max(t0, t1).toVar(); // shader-ok: no part of d is nearer to nought than a millimetre, see the line above
      const inside: N = max(lo.x, max(lo.y, lo.z)).lessThan(min(hi.x, min(hi.y, hi.z))), q: N = vec2(fx, fz).sub(this.home).toVar(), under: N = q.x.greaterThan(-0.6).and(q.x.lessThan(ROOM.x + 0.2)).and(q.y.greaterThan(-0.6)).and(q.y.lessThan(ROOM.z + 0.2));
      const uv: N = q.sub(vec2(YARD.x0, YARD.z0)).div(vec2(YARD.x1 - YARD.x0, YARD.z1 - YARD.z0)).toVar(), sh: N = (texture(sheet, uv.clamp(0, 1)) as N).level(0).toVar(), edge: N = smoothstep(0.02, 0.16, min(min(uv.x, uv.y), min(uv.x.oneMinus(), uv.y.oneMinus()))); // shader-ok: a fixed size
      const stone: N = select(ring, smoothstep(0.35, 0.65, sh.a).oneMinus().mul(sh.b.oneMinus()), float(1)); // no splash is seen in grass, and standing water has rings of its own
      const there: N = select(inside.or(under), float(0), float(1)).mul(edge).mul(stone).mul(select(ring, life.oneMinus(), smoothstep(0, 0.35, y).mul(smoothstep(0, 1.4, float(HIGH).sub(y))))).toVar();
      const warm: N = sh.g.mul(2).mul(exp(y.max(0).mul(-0.55))).toVar();
      lit.assign(vec4(vec3(0.105, 0.140, 0.190).add(vec3(0.10, 0.145, 0.22).mul(sh.r)).add(vec3(0.95, 0.52, 0.20).mul(warm)), there));
      return cameraProjectionMatrix.mul(select(there.lessThan(0.02), vec4(0, 0, 1, 1), view)); // what nobody would see is folded into a point
    })();
    m.fragmentNode = Fn(() => {
      Discard(lit.w.lessThan(0.01)); const behind: N = sceneDistance().sub(where.z).toVar(), d: N = length(where.xy).toVar();
      const line: N = where.x.abs().oneMinus().mul(smoothstep(-1, -0.4, where.y)).mul(smoothstep(-0.2, 1, where.y).oneMinus()).mul(0.50).mul(saturate(behind.mul(6)));
      const hoop: N = smoothstep(0.4, 0.75, d).mul(smoothstep(0.80, 1, d).oneMinus()).mul(0.40).mul(smoothstep(0.14, 0.26, behind.abs()).oneMinus());
      const a: N = select(where.w.lessThan(0), line, hoop).mul(lit.w).toVar(); return vec4(lit.xyz.mul(a), a.mul(0.4));
    })();
    return m;
  }
}
