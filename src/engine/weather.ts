import { BufferAttribute, Color, DataTexture, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, MeshBasicNodeMaterial, RedFormat, UnsignedByteType, Vector4 } from 'three/webgpu';
import { Discard, Fn, attribute, cameraProjectionMatrix, cameraViewMatrix, dot, float, floor, fract, length, max, mix, saturate, select, sin, smoothstep, texture, uniform, varyingProperty, vec2, vec3, vec4 } from './tsl.ts';
import { sceneDistance } from '../fx/depth.ts';
import { premultiplied } from '../fx/particles.ts';
import { ROOFED } from '../game/data/weather.ts';
import type { Game } from '../game/game.ts';
import { AreaId } from '../game/ids.ts';
import { tonight, weatherNow } from '../game/weather.ts';
import type { DungeonData } from '../world/types.ts';
import type { Look } from './mood.ts';
import type { Sky } from './sky.ts';
import type { View } from './view.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const C = (r: number, g: number, b: number, k = 1) => new Color(r, g, b).multiplyScalar(k);

/**
 * How each weather looks, by AreaId, in the order of game/data/weather.ts. Null: as the place always looks (the Field stays golden, whatever goes over it).
 * `ground`: how fast the haze thins out upwards, 0.42 for the usual.
 */
export const SKIES: readonly (readonly (Look | null)[])[] = [
  [
    { fog: C(0.050, 0.072, 0.112), density: 0.024, haze: 0.24, tint: C(0.90, 0.98, 1.10), night: 0.98, saturation: 0.86, vignette: 0.34, exposure: 1.02, near: 1, moon: C(0.46, 0.60, 0.86, 2.6), shafts: 1.0 },
    { fog: C(0.034, 0.068, 0.150), density: 0.011, haze: 0.16, tint: C(0.80, 0.98, 1.30), night: 1.0, saturation: 0.96, vignette: 0.34, exposure: 1.02, near: 1, moon: C(0.70, 0.85, 1, 9.2), shafts: 2.1 },
  ],
  [
    { fog: C(0.052, 0.080, 0.086), density: 0.027, haze: 0.28, tint: C(0.84, 0.98, 0.94), night: 1.06, saturation: 0.86, vignette: 0.34, exposure: 1.08, near: 1, moon: C(0.56, 0.78, 0.78, 2.3), shafts: 0.35 },
    { fog: C(0.032, 0.080, 0.096), density: 0.012, haze: 0.18, tint: C(0.82, 1.02, 0.94), night: 1.1, saturation: 1.0, vignette: 0.34, exposure: 1.06, near: 1, moon: C(0.70, 0.94, 0.92, 6.2), shafts: 0.6 },
  ],
  [null, null],
  [
    { fog: C(0.62, 0.589, 0.533), density: 0.10, haze: 0.10, tint: C(2.0, 1.54, 1.10), night: 1.9, saturation: 0.98, vignette: 0.20, exposure: 1.02, near: 1, moon: C(1, 0.84, 0.58, 5.6), shafts: 0.12, wall: 1.5, from: 10, ground: 0.6 },
    { fog: C(0.50, 0.545, 0.575), density: 0.012, haze: 0.30, tint: C(1.62, 1.36, 1.05), night: 1.7, saturation: 0.80, vignette: 0.28, exposure: 1.02, near: 1, moon: C(0.76, 0.86, 0.96, 1.9), shafts: 0.2, wall: 15, from: 9 },
  ],
  [
    { fog: C(0.090, 0.112, 0.155), density: 0.017, haze: 0.30, tint: C(0.78, 0.88, 1.18), night: 0.92, saturation: 0.90, vignette: 0.36, exposure: 1.04, near: 1, moon: C(0.50, 0.66, 0.94, 1.5), shafts: 0.2, wall: 3.5, from: 8 },
    { fog: C(0.026, 0.056, 0.100), density: 0.007, haze: 0.2, tint: C(0.60, 0.86, 1.26), night: 0.84, saturation: 1.02, vignette: 0.38, exposure: 1.05, near: 1, moon: C(0.50, 0.70, 1, 2.6), shafts: 0.2 },
  ],
];
/** What a flash puts on top of the moon, and what it does to the night: soft, blue, and well short of white. */
export const BOLT = { moon: C(0.62, 0.76, 1, 10), night: 0.55 } as const;

/** Wet stone, by how much of the rain gets to a place: darker, and it shines. */
export const WET = { dark: 0.24, smooth: 0.46 } as const;
/** The largest level, and metres to a cell of the sheet that says where there is a roof. */
const SIDE = 324;

/** What comes down or goes by, the box round where one looks in which it does, and how high that is. */
const BOX = 34, HIGH = 11, COUNT = { rain: 1900, holes: 3400, seed: 260, leaf: 420 } as const;
/** How the wind leans the rain out of doors, in metres to a metre of falling. In the abbey it comes in as the light does. */
const LEAN = [0.17, 0.07] as const;

/** Everything of a weather that is not in the numbers of the picture: one draw of rain or of what the wind carries, and where there is a roof. */
export class WeatherAir {
  private mesh: Mesh | null = null;
  /** Where one looks (x, z), the time, and how much of it there is. */
  private readonly at: { value: Vector4 } = uniform(new Vector4(0, 0, 0, 1)) as N;
  readonly wet: boolean;
  private readonly data = new Uint8Array(tonight.area !== AreaId.Abbey && weatherNow()?.falls === 'rain' ? SIDE * SIDE : 1).fill(255);
  /** 1 where it is open to the sky. One texel to a metre. */
  readonly cover: DataTexture;

  private readonly sky: Sky;
  constructor(v: View, sky: Sky) {
    this.sky = sky;
    const falls = weatherNow()?.falls ?? '', n = Math.sqrt(this.data.length); this.wet = falls === 'rain';
    this.cover = new DataTexture(this.data, n, n, RedFormat, UnsignedByteType); this.cover.minFilter = this.cover.magFilter = LinearFilter; this.cover.unpackAlignment = 1; this.cover.needsUpdate = true;
    if (falls === '' || falls === 'snow' || v.quality.tier === 'low') return;
    const abbey = tonight.area === AreaId.Abbey, count = Math.round((falls === 'rain' ? (abbey ? COUNT.holes : COUNT.rain) : COUNT[falls]) * v.quality.particles), g = new InstancedBufferGeometry(), seed = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) { seed[i * 4] = (i * 0.8191725) % 1; seed[i * 4 + 1] = (i * 0.6710436) % 1; seed[i * 4 + 2] = (i * 0.5497005) % 1; seed[i * 4 + 3] = (i * 0.4503) % 1; }
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('seed', new InstancedBufferAttribute(seed, 4)); g.instanceCount = count;
    this.mesh = new Mesh(g, falls === 'rain' ? this.rain(v, abbey) : this.blown(v, falls)); this.mesh.name = 'fx weather'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 13; this.mesh.matrixAutoUpdate = false;
    v.fxScene.add(this.mesh);
  }

  /** How much of the rain comes down on a point of the ground, 0..1. */
  reaches(p: N): N { return tonight.area === AreaId.Abbey ? smoothstep(0.10, 0.42, this.sky.opening(p)) : (texture(this.cover, p.xz.div(SIDE)) as N).level(0).x; } // shader-ok: a fixed size

  /** Streaks on their way down, and for three in ten a ring where one has landed. */
  private rain(v: View, abbey: boolean) {
    const m = new MeshBasicNodeMaterial(); m.name = 'fx rain'; premultiplied(m);
    const at: N = this.at, where: N = varyingProperty('vec4', 'waWhere'), lit: N = varyingProperty('vec4', 'waLit'), L: N = this.sky.direction;
    m.vertexNode = Fn(() => {
      const s: N = attribute('seed', 'vec4'), c: N = attribute('position', 'vec3'), t: N = at.z, own: N = fract(s.w.mul(17.3)).toVar(), ring: N = own.lessThan(0.3).toVar();
      const speed: N = fract(s.w.mul(7.7)).mul(3).add(select(ring, float(1.4), float(12))).toVar();
      // Every time it has come down it comes down somewhere else.
      const go: N = t.mul(speed).div(select(ring, float(1), float(HIGH))).add(s.z).toVar(), turn: N = floor(go).toVar(), life: N = go.sub(turn).toVar();
      const fx: N = fract(s.x.add(turn.mul(0.754878)).sub(at.x.div(BOX))).sub(0.5).mul(BOX).add(at.x).toVar(), fz: N = fract(s.y.add(turn.mul(0.569840)).sub(at.y.div(BOX))).sub(0.5).mul(BOX).add(at.y).toVar();
      const lean: N = abbey ? L.xz.div(max(L.y, 0.2)) : vec2(...LEAN), y: N = life.oneMinus().mul(HIGH).toVar();
      const from: N = cameraViewMatrix.mul(vec4(fx.add(lean.x.mul(y)), y, fz.add(lean.y.mul(y)), 1)).toVar(), long: N = own.mul(0.45).add(0.42).toVar();
      const to: N = cameraViewMatrix.mul(vec4(fx.add(lean.x.mul(y.add(long))), y.add(long), fz.add(lean.y.mul(y.add(long))), 1)).toVar();
      const way: N = to.xy.sub(from.xy).toVar(), side: N = vec2(way.y.negate(), way.x).div(max(length(way), 0.01));
      const streak: N = vec4(mix(from.xyz, to.xyz, c.y.mul(0.5).add(0.5)).add(vec3(side.mul(c.x).mul(0.0115), 0)), 1);
      const wide: N = life.mul(0.085).add(0.02), splash: N = cameraViewMatrix.mul(vec4(fx.add(c.x.mul(wide)), 0.035, fz.add(c.y.mul(wide)), 1));
      const view: N = select(ring, splash, streak).toVar();
      where.assign(vec4(c.xy, view.z.negate(), select(ring, life, float(-1))));
      const here: N = this.reaches(vec3(fx, 0, fz)).toVar();
      const l: N = v.lights.irradianceAt(vec3(fx, 0.8, fz), 4).toVar(), lamp: N = l.div(max(l.x, max(l.y, l.z)).mul(0.5).add(1)); // shader-ok: at least 1
      const there: N = here.mul(at.w).mul(select(ring, life.oneMinus(), smoothstep(0, 0.4, y).mul(smoothstep(0, 1.5, float(HIGH).sub(y)))));
      lit.assign(vec4(this.day(this.sky.night).add(this.sky.color.mul(abbey ? 0.075 : 0.05)).add(lamp.mul(vec3(0.55, 0.50, 0.44))), there));
      // What nobody would see is folded into a point.
      return cameraProjectionMatrix.mul(select(there.lessThan(0.02), vec4(0, 0, 1, 1), view));
    })();
    m.fragmentNode = Fn(() => {
      Discard(lit.w.lessThan(0.01));
      const behind: N = sceneDistance().sub(where.z).toVar(), d: N = length(where.xy).toVar();
      const line: N = where.x.abs().oneMinus().mul(smoothstep(-1, -0.4, where.y)).mul(smoothstep(-0.2, 1, where.y).oneMinus()).mul(0.34).mul(saturate(behind.mul(6)));
      // A ring lies on something, or it is not there: over the river the water has rings of its own.
      const hoop: N = smoothstep(0.5, 0.8, d).mul(smoothstep(0.82, 1, d).oneMinus()).mul(0.30).mul(smoothstep(0.12, 0.22, behind.abs()).oneMinus());
      const a: N = select(where.w.lessThan(0), line, hoop).mul(lit.w).toVar();
      return vec4(lit.xyz.mul(a), a.mul(0.5));
    })();
    return m;
  }
  /** What a drop has of the night round it. The school's rain falls through daylight. */
  private day(night: N): N { return (tonight.area === AreaId.School ? vec3(0.34, 0.37, 0.39) : vec3(0.085, 0.115, 0.150)).mul(night.mul(0.3).add(0.4)); }

  /** Seeds in the last of the sun, or bits of leaf and foam off the river: they go by, turn over, and are gone. */
  private blown(v: View, kind: 'seed' | 'leaf') {
    const m = new MeshBasicNodeMaterial(); m.name = `fx ${kind}`; premultiplied(m);
    const at: N = this.at, where: N = varyingProperty('vec4', 'waWhere'), lit: N = varyingProperty('vec4', 'waLit'), leaf = kind === 'leaf', fast = leaf ? 6.2 : tonight.id === 2 ? 2.6 : 0.75, top = leaf ? 3.4 : 4.2;
    m.vertexNode = Fn(() => {
      const s: N = attribute('seed', 'vec4'), c: N = attribute('position', 'vec3'), t: N = at.z, own: N = fract(s.w.mul(17.3)).toVar(), go: N = t.mul(fast).mul(own.mul(0.6).add(0.7)).toVar();
      const x: N = fract(s.x.add(go.mul(0.84 / BOX)).sub(at.x.div(BOX))).sub(0.5).mul(BOX).add(at.x).toVar();
      const z: N = fract(s.y.add(go.mul(0.54 / BOX)).sub(at.y.div(BOX))).sub(0.5).mul(BOX).add(at.y).add(sin(t.mul(own.add(0.4)).add(s.w.mul(60))).mul(0.5)).toVar();
      const y: N = s.z.mul(top).add(0.25).add(sin(t.mul(own.mul(0.8).add(0.6)).add(s.y.mul(40))).mul(0.35)).max(0.08).toVar();
      const view: N = cameraViewMatrix.mul(vec4(x, y, z, 1)).toVar(), size: N = fract(s.w.mul(7.7)).mul(leaf ? 0.035 : 0.018).add(leaf ? 0.03 : 0.022).toVar();
      // Tumbling: it is wide and narrow by turns.
      const turn: N = t.mul(own.mul(5).add(leaf ? 4 : 1.1)).add(s.x.mul(50)).toVar(), thin: N = leaf ? sin(turn).abs().mul(0.8).add(0.2) : float(1), a: N = turn.mul(0.37), u: N = c.x.mul(size), w: N = c.y.mul(size).mul(leaf ? 0.55 : 1).mul(thin);
      view.assign(vec4(view.x.add(u.mul(a.cos())).sub(w.mul(a.sin())), view.y.add(u.mul(a.sin())).add(w.mul(a.cos())), view.z, 1));
      where.assign(vec4(c.xy, view.z.negate(), own));
      const l: N = v.lights.irradianceAt(vec3(x, y, z), 4).toVar(), lamp: N = l.div(max(l.x, max(l.y, l.z)).mul(0.5).add(1)); // shader-ok: at least 1
      const rim: N = smoothstep(0.38, 0.5, max(x.sub(at.x).abs(), z.sub(at.y).abs()).div(BOX)).oneMinus();
      const sun: N = this.sky.irradianceAt(vec3(x, y, z)).mul(leaf ? 0.09 : 0.16);
      lit.assign(vec4((leaf ? vec3(0.055, 0.075, 0.062) : vec3(0.10, 0.075, 0.06)).add(sun.mul(leaf ? vec3(1, 1, 0.9) : vec3(1, 0.9, 0.7))).add(lamp.mul(leaf ? vec3(0.42, 0.36, 0.24) : vec3(0.5, 0.42, 0.3))), rim.mul(at.w)));
      return cameraProjectionMatrix.mul(view);
    })();
    m.fragmentNode = Fn(() => {
      const d: N = dot(where.xy, where.xy);
      Discard(d.greaterThan(1).or(lit.w.lessThan(0.01)));
      // A seed is a bright grain with down round it, a leaf is all of it leaf.
      const body: N = leaf ? smoothstep(0.7, 1, d).oneMinus().mul(0.85) : smoothstep(0.02, 0.16, d).oneMinus().add(smoothstep(0.1, 1, d).oneMinus().mul(0.3)).min(1).mul(0.9);
      const a: N = body.mul(lit.w).mul(saturate(sceneDistance().sub(where.z).mul(5)));
      return vec4(lit.xyz.mul(a), a.mul(leaf ? 0.9 : 0.55));
    })();
    return m;
  }

  /** On a new level: where there is a roof. */
  lay(d: DungeonData) {
    if (this.data.length === 1) return;
    this.data.fill(255);
    for (let z = 0; z < Math.min(SIDE, d.h); z++) for (let x = 0; x < Math.min(SIDE, d.w); x++) {
      // A wall belongs to the room behind it.
      let under = false;
      for (let k = 0; k < 9 && !under; k++) { const X = x + (k % 3) - 1, Z = z + ((k / 3) | 0) - 1, r = X < 0 || Z < 0 || X >= d.w || Z >= d.h ? 0 : d.roomOf[Z * d.w + X]!; under = r > 0 && ROOFED.has(d.rooms[r - 1]!.place); }
      if (under) this.data[z * SIDE + x] = 0;
    }
    this.cover.needsUpdate = true;
  }
  frame(v: View, g: Game, dt: number) {
    if (!this.mesh) return;
    const at = this.at.value; at.x = v.focusX - 1.5; at.y = v.focusZ - 1.5; at.z += dt; if (at.z > 4000) at.z -= 4000;
    at.w = g.home.inside ? 0 : min1(at.w + dt); this.mesh.visible = at.w > 0; // at home the yard has rain of its own (yardrain.ts)
  }
}
const min1 = (n: number) => (n > 1 ? 1 : n);
/** Slow shadows of clouds over the Field, 1 in the sun: as wide as half the picture, soft at the edge, and on their way, so that there is always one in sight and always sun beside it. Nothing on any other night. */
export function cloudShadow(p: N, t: N): N {
  const u: N = p.x.mul(0.84).add(p.y.mul(0.54)).sub(t.mul(1.3)).toVar(), w: N = p.y.mul(0.84).sub(p.x.mul(0.54)).toVar();
  const k: N = sin(u.mul(0.21).add(sin(w.mul(0.16)).mul(1.4))).mul(sin(w.mul(0.18).add(sin(u.mul(0.11).add(2)).mul(1.7))));
  return smoothstep(0, 0.36, k).mul(0.72).oneMinus().mul(1.08);
}
/** Northern light on the snow: curtains of it, low and slow, green with a little violet at their hem. Added to what the night gives. */
export function northern(p: N, t: N): N {
  const u: N = p.x.mul(0.70).sub(p.y.mul(0.72)).toVar(), w: N = p.x.mul(0.72).add(p.y.mul(0.70)).toVar();
  const fold: N = sin(w.mul(0.15).add(t.mul(0.11)).add(sin(u.mul(0.16).sub(t.mul(0.07))).mul(1.9))).mul(0.5).add(0.5).toVar(), rays: N = sin(u.mul(0.9).add(sin(w.mul(0.3).add(t.mul(0.21))).mul(2))).mul(0.12).add(0.88);
  const k: N = fold.mul(fold).mul(fold).mul(rays).mul(sin(t.mul(0.19)).mul(0.22).add(0.78));
  return mix(vec3(0.10, 0.42, 0.24), vec3(0.24, 0.14, 0.40), smoothstep(0.15, 0.6, fold).oneMinus()).mul(k.mul(0.9).add(fold.mul(0.10)));
}
/** What the clouds that go over leave of the moon on a windy night, 0..1. */
export const moonThrough = (time: number) => (tonight.area === AreaId.Weir && tonight.id === 2 ? 0.62 + 0.38 * Math.sin(time * 0.23 + Math.sin(time * 0.11) * 1.5) : 1);
