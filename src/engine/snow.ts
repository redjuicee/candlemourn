import { BufferAttribute, DataTexture, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, MeshBasicNodeMaterial, RedFormat, UnsignedByteType, Vector4 } from 'three/webgpu';
import { Discard, Fn, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, dot, float, floor, fract, max, min, mix, saturate, sin, smoothstep, texture, uniform, varyingProperty, vec2, vec3, vec4 } from './tsl.ts';
import { sceneDistance } from '../fx/depth.ts';
import { premultiplied } from '../fx/particles.ts';
import type { Game } from '../game/game.ts';
import { lane } from '../game/lane.ts';
import { snow, snowDrawn } from '../game/systems/snow.ts';
import { SNOW_CELL } from '../world/snow.ts';
import type { View } from './view.ts';
import { tonight } from '../game/weather.ts';
import type { Snowground } from './snowground.ts';
import { liesOn } from './lie.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;


/** Cells along one side of the sheet, the largest level there is; seconds between two looks at the map; flakes, and the box they fall in round where one looks. */
const SIDE = 324, EVERY = 1 / 14, FLAKES = 900, BOX = 34, HIGH = 11;
/** What a weather makes of it (game/data/weather.ts): more of them, blown along; or none at all. */
const THICK = { flakes: 2600, fall: 1.7, along: 0.105, down: 0.058 } as const;
const thick = () => tonight.id === 1, clear = () => tonight.id === 2;

/** What only the Round has in its picture: how deep the snow lies, for the floor to read, and what is still coming down. One small texture, one draw. */
export class Winter {
  private readonly data = new Uint8Array(SIDE * SIDE);
  /** The ground it lies on (snowground.ts). Not on a small job. */ ground: Snowground | null = null;
  readonly tex = new DataTexture(this.data, SIDE, SIDE, RedFormat, UnsignedByteType);
  private readonly flakes: Mesh;
  /** Where one looks, x and z, the time, and how much of it comes down. */
  private readonly at: { value: Vector4 } = uniform(new Vector4(0, 0, 0, 1)) as N;
  private version = -1; private wait = 0;

  constructor(v: View) {
    this.tex.minFilter = this.tex.magFilter = LinearFilter; this.tex.needsUpdate = true;
    const n = v.quality.tier !== 'low' && thick() ? Math.round(THICK.flakes * v.quality.particles) : FLAKES, g = new InstancedBufferGeometry(), seed = new Float32Array(n * 4);
    // Spread by the golden ratio and its relations, so that no two fall together.
    for (let i = 0; i < n; i++) { seed[i * 4] = (i * 0.8191725) % 1; seed[i * 4 + 1] = (i * 0.6710436) % 1; seed[i * 4 + 2] = (i * 0.5497005) % 1; seed[i * 4 + 3] = (i * 0.4503) % 1; }
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('seed', new InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
    this.flakes = new Mesh(g, this.falling(v)); this.flakes.name = 'fx snow'; this.flakes.frustumCulled = false; this.flakes.renderOrder = 13; this.flakes.matrixAutoUpdate = false;
    v.fxScene.add(this.flakes);
  }

  /** How deep it lies at a point of the floor, 0..1, and which way it falls off (x, z). `crumbs`: noise about 0, by which its edges are broken up. */
  depth(p: N, crumbs: N): N {
    const uv: N = p.xz.add(vec2(crumbs, crumbs.mul(-0.7))).div(SIDE * SNOW_CELL), e = 0.55 / (SIDE * SNOW_CELL); // shader-ok: a fixed size
    const read = (a: number, b: number): N => (texture(this.tex, uv.add(vec2(a, b))) as N).level(0).x;
    return Fn(() => {
      // Three readings: what it costs is paid for every point of floor in the picture.
      const c: N = read(-e * 0.4, -e * 0.4).toVar(), r: N = read(e, 0).toVar(), s: N = read(0, e).toVar();
      return vec3(c.add(r).add(s).mul(0.3333), r.sub(c).mul(1.4), s.sub(c).mul(1.4));
    })();
  }

  /** How deep it lies there, 0..1, out of four readings that make sixteen: nobody can tell that the rules know squares. For corners (snowground.ts). */
  lies(p: N): N {
    return Fn(() => {
      const st: N = p.div(SNOW_CELL).sub(0.5).toVar(), i: N = floor(st).toVar(), f: N = st.sub(i).toVar(), g: N = f.oneMinus().toVar(), f2: N = f.mul(f), g2: N = g.mul(g); // shader-ok: a fixed size
      const w0: N = g2.mul(g).div(6).toVar(), w1: N = f2.mul(f.mul(3).sub(6)).add(4).div(6).toVar(), w3: N = f2.mul(f).div(6).toVar(), w2: N = float(1).sub(w0).sub(w1).sub(w3).toVar(), s0: N = w0.add(w1).toVar(), s1: N = w2.add(w3).toVar();
      const a: N = i.sub(0.5).add(w1.div(s0)).div(SIDE).toVar(), b: N = i.add(1.5).add(w3.div(s1)).div(SIDE).toVar(); // shader-ok: both sums are a sixth at least
      const read = (u: N, v: N): N => (texture(this.tex, vec2(u, v)) as N).level(0).x;
      return read(a.x, a.y).mul(s0.x).add(read(b.x, a.y).mul(s1.x)).mul(s0.y).add(read(a.x, b.y).mul(s0.x).add(read(b.x, b.y).mul(s1.x)).mul(s1.y));
    })();
  }

  private falling(v: View) {
    const m = new MeshBasicNodeMaterial(); m.name = 'fx snow'; premultiplied(m);
    const at: N = this.at, where: N = varyingProperty('vec4', 'snWhere'), lit: N = varyingProperty('vec4', 'snLit');
    m.vertexNode = Fn(() => {
      const s: N = attribute('seed', 'vec4'), c: N = attribute('position', 'vec3'), t: N = at.z;
      // Big and slow. The nearest are the biggest, and each goes its own way about it.
      const by = thick() ? THICK : null, fall: N = s.w.mul(0.55).add(0.55).mul(by ? by.fall : 1), sway: N = sin(t.mul(s.x.mul(0.6).add(0.5)).add(s.w.mul(60))), turn: N = sin(t.mul(s.z.mul(0.5).add(0.35)).add(s.y.mul(50)));
      const x: N = fract(s.x.add(t.mul(by ? by.along : 0.013).mul(by ? s.w.mul(0.5).add(0.75) : 1)).add(sway.mul(0.012)).sub(at.x.div(BOX))).sub(0.5).mul(BOX).add(at.x);
      const z: N = fract(s.y.add(t.mul(by ? by.down : 0.006).mul(by ? s.w.mul(0.5).add(0.75) : 1)).add(turn.mul(0.012)).sub(at.y.div(BOX))).sub(0.5).mul(BOX).add(at.y);
      const y: N = fract(s.z.sub(t.mul(fall).div(HIGH))).mul(HIGH).toVar();
      const view: N = cameraViewMatrix.mul(vec4(x, y, z, 1)).toVar(), size: N = fract(s.w.mul(17.3)).mul(0.035).add(0.022).toVar();
      view.assign(vec4(view.x.add(c.x.mul(size)), view.y.add(c.y.mul(size)), view.z, 1));
      where.assign(vec4(c.xy, view.z.negate(), size));
      const l: N = v.lights.irradianceAt(vec3(x, y, z), 4).toVar(), lamp: N = l.div(max(l.x, max(l.y, l.z)).mul(0.5).add(1)); // shader-ok: at least 1
      // It comes out of the dark above and is gone just before the ground.
      const there: N = smoothstep(0, 0.35, y).mul(smoothstep(0, 2, float(HIGH).sub(y))).mul(saturate(at.w.mul(1.2).sub(fract(s.w.mul(7.7))).mul(6)));
      lit.assign(vec4(vec3(0.115, 0.155, 0.235).add(lamp.mul(vec3(0.60, 0.56, 0.52))), there));
      return cameraProjectionMatrix.mul(view);
    })();
    m.fragmentNode = Fn(() => {
      const d: N = dot(where.xy, where.xy);
      Discard(d.greaterThan(1).or(lit.w.lessThan(0.01)));
      const a: N = smoothstep(0.15, 1, d).oneMinus().mul(0.72).mul(lit.w).mul(saturate(sceneDistance().sub(where.z).mul(6)));
      return vec4(lit.xyz.mul(a), a.mul(0.8));
    })();
    return m;
  }

  /** What stands on it asks how high (lie.ts). */ stood(g: Parameters<typeof liesOn>[0]) { liesOn(g, g ? this.data : null, SIDE); }
  /** On a new level. */
  lay() { this.version = -1; this.wait = 0; this.at.value.w = clear() ? 0 : 1; }
  /** Each cell with a little of those round it (1 4 1 both ways), and so one cell further than what has changed: the rules know squares, and nobody is to see them. */
  private copy(from: Uint8Array, w: number, h: number, x0: number, z0: number, x1: number, z1: number) {
    const X = Math.min(x1 + 1, SIDE - 1, w - 1), Z = Math.min(z1 + 1, SIDE - 1, h - 1);
    for (let z = Math.max(0, z0 - 1); z <= Z; z++) {
      const up = z > 0 ? -w : 0, down = z < h - 1 ? w : 0;
      for (let x = Math.max(0, x0 - 1), i = z * w + x, o = z * SIDE + x; x <= X; x++, i++, o++) {
        const a = x > 0 ? -1 : 0, b = x < w - 1 ? 1 : 0, u = i + up, d = i + down;
        this.data[o] = (from[i]! * 16 + (from[i + a]! + from[i + b]! + from[u]! + from[d]!) * 4 + from[u + a]! + from[u + b]! + from[d + a]! + from[d + b]! + 18) / 36;
      }
    }
    this.tex.needsUpdate = true;
  }
  frame(v: View, g: Game, dt: number) {
    const at = this.at.value, still = g.level.state === 'ended' || clear() ? 0 : lane.snowing;
    at.x = v.focusX; at.y = v.focusZ; at.z += dt; if (at.z > 5000) at.z -= 5000;
    // Drawn all the same at home, with nothing in it: whatever is shown for the first time later would be made later.
    const to = g.home.inside ? 0 : still; at.w = g.home.inside ? 0 : at.w + Math.max(-dt / 5, Math.min(dt, to - at.w));
    this.ground?.frame(g, v.focusX, v.focusZ, v.rig.reach, dt, g.home.inside);
    if ((this.wait -= dt) > 0) return;
    this.wait = EVERY; this.ground?.prints.send();
    const { dirty: b, w, h } = snow;
    if (!snow.on) return;
    if (snow.version !== this.version) { this.version = snow.version; this.data.fill(255); this.copy(snow.deep, w, h, 0, 0, w - 1, h - 1); snowDrawn(); }
    else if (b.x1 >= b.x0) { this.copy(snow.deep, w, h, b.x0, b.z0, b.x1, b.z1); snowDrawn(); }
  }
  dispose(v: View) { this.stood(null); v.fxScene.remove(this.flakes); this.flakes.geometry.dispose(); (this.flakes.material as MeshBasicNodeMaterial).dispose(); this.tex.dispose(); }
}

/** Snow and what has been trodden into it. `c` the bare colour, `grain` a little noise, `lies` how deep it is (Winter.depth), `way` where people went before, `white` 1 where the piece is snow at all, `lane` 1 where it is a lane, over which it has blown. */
export function trodden(c: N, grain: N, lies: N, way: N, white: N, lane: N): N {
  const deep: N = smoothstep(0.28, 0.72, lies.x.add(grain)), rim: N = min(lies.y.abs().add(lies.z.abs()), 1).mul(0.16);
  const fresh: N = c.mul(mix(vec3(1), vec3(0.78, 0.83, 0.92), way)), packed: N = c.mul(vec3(0.40, 0.43, 0.49)).mul(grain.mul(1.6).add(1));
  const blown: N = mix(c, vec3(0.53, 0.565, 0.62).mul(grain.mul(0.4).add(1)), deep.mul(0.94));
  return mix(mix(c, blown.mul(rim.oneMinus()), lane), mix(packed, fresh, deep).mul(rim.oneMinus()), white);
}

/** What the wind has made of snow nobody has walked on: long low waves across it and small ones on them. How the ground leans at a point, x and z. */
export function drift(p: N): N {
  const u: N = p.x.mul(0.86).add(p.y.mul(0.51)).toVar(), v: N = p.y.mul(0.86).sub(p.x.mul(0.51)).toVar();
  const long: N = sin(u.mul(1.15).add(sin(v.mul(0.55)).mul(1.7)).add(sin(v.mul(0.21)).mul(2.3))).mul(0.25), small: N = sin(u.mul(5.7).add(sin(v.mul(1.3).add(u.mul(0.6))).mul(1.9))).mul(sin(v.mul(0.83).add(u.mul(0.37))).mul(0.045).add(0.055));
  return vec2(0.86, 0.51).mul(long.add(small)); // the same way the waves run
}
/** Here and there a crystal turned just so. Each has its place in the snow and shines only as one looks from where it points, so they come and go as she walks and stand still when she does. 0..1. */
export function glint(p: N): N {
  const q: N = p.mul(24).toVar(), c: N = q.floor().mod(289).toVar(), h: N = fract(sin(dot(c, vec2(12.9898, 78.233))).mul(4375.85)).toVar(), k: N = fract(h.mul(61.7));
  const turn: N = fract(k.add(cameraPosition.x.mul(0.23)).add(cameraPosition.z.mul(0.17))).sub(0.5).abs();
  const f: N = q.sub(q.floor()).sub(0.5);
  return smoothstep(0.94, 0.97, h).mul(smoothstep(0.02, 0.10, turn).oneMinus()).mul(smoothstep(0.02, 0.16, dot(f, f)).oneMinus());
}
