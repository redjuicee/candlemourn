import { BufferAttribute, DataTexture, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, MeshBasicNodeMaterial, RedFormat, UnsignedByteType, Vector4 } from 'three/webgpu';
import { Discard, Fn, attribute, cameraProjectionMatrix, cameraViewMatrix, dot, float, fract, max, min, mix, saturate, sin, smoothstep, texture, uniform, varyingProperty, vec2, vec3, vec4 } from './tsl.ts';
import { sceneDistance } from '../fx/depth.ts';
import { premultiplied } from '../fx/particles.ts';
import { Transform } from '../game/components.ts';
import type { Game } from '../game/game.ts';
import { SNOW_CELL, snowAsItFell } from '../world/snow.ts';
import type { DungeonData } from '../world/types.ts';
import type { View } from './view.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** The map of the snow as the rules keep it (game/systems/snow.ts): 255 deep, 0 trodden, cells of 0.4 m, and the box that has changed since it was last drawn. */
export interface SnowLies { on: boolean; w: number; h: number; deep: Uint8Array; dirty: { x0: number; z0: number; x1: number; z1: number }; version: number }
let rules: SnowLies | null = null, taken: () => void = () => {};
/** Hands over the map the rules keep. Without one the picture keeps its own, in which only she treads anything down. */
export function drawSnowOf(map: SnowLies, drawn: () => void) { rules = map; taken = drawn; }

/** Cells along one side of the sheet, the largest level there is; seconds between two looks at the map; flakes, and the box they fall in round where one looks. */
const SIDE = 324, EVERY = 1 / 14, FLAKES = 900, BOX = 34, HIGH = 11;

/** What only the Round has in its picture: how deep the snow lies, for the floor to read, and what is still coming down. One small texture, one draw. */
export class Winter {
  private readonly data = new Uint8Array(SIDE * SIDE);
  readonly tex = new DataTexture(this.data, SIDE, SIDE, RedFormat, UnsignedByteType);
  private readonly flakes: Mesh;
  /** Where one looks, x and z, the time, and how much of it comes down. */
  private readonly at: { value: Vector4 } = uniform(new Vector4(0, 0, 0, 1)) as N;
  private version = -1; private wait = 0; private own: Uint8Array = new Uint8Array(0); private cols = 0; private rows = 0; private x = 0; private z = 0;

  constructor(v: View) {
    this.tex.minFilter = this.tex.magFilter = LinearFilter; this.tex.needsUpdate = true;
    const g = new InstancedBufferGeometry(), seed = new Float32Array(FLAKES * 4);
    // Spread by the golden ratio and its relations, so that no two fall together.
    for (let i = 0; i < FLAKES; i++) { seed[i * 4] = (i * 0.8191725) % 1; seed[i * 4 + 1] = (i * 0.6710436) % 1; seed[i * 4 + 2] = (i * 0.5497005) % 1; seed[i * 4 + 3] = (i * 0.4503) % 1; }
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('seed', new InstancedBufferAttribute(seed, 4)); g.instanceCount = FLAKES;
    this.flakes = new Mesh(g, this.falling(v)); this.flakes.name = 'fx snow'; this.flakes.frustumCulled = false; this.flakes.renderOrder = 13; this.flakes.matrixAutoUpdate = false;
    v.fxScene.add(this.flakes);
  }

  /** How deep it lies at a point of the floor, 0..1, and which way it falls off (x, z). */
  depth(p: N): N {
    const uv: N = p.xz.div(SIDE * SNOW_CELL), e = 0.55 / (SIDE * SNOW_CELL); // shader-ok: a fixed size
    const read = (a: number, b: number): N => (texture(this.tex, uv.add(vec2(a, b))) as N).level(0).x;
    return Fn(() => {
      const l: N = read(-e, 0).toVar(), r: N = read(e, 0).toVar(), n: N = read(0, -e).toVar(), s: N = read(0, e).toVar();
      return vec3(l.add(r).add(n).add(s).mul(0.25), r.sub(l), s.sub(n));
    })();
  }

  private falling(v: View) {
    const m = new MeshBasicNodeMaterial(); m.name = 'fx snow'; premultiplied(m);
    const at: N = this.at, where: N = varyingProperty('vec4', 'snWhere'), lit: N = varyingProperty('vec4', 'snLit');
    m.vertexNode = Fn(() => {
      const s: N = attribute('seed', 'vec4'), c: N = attribute('position', 'vec3'), t: N = at.z;
      // Big and slow. The nearest are the biggest, and each goes its own way about it.
      const fall: N = s.w.mul(0.55).add(0.55), sway: N = sin(t.mul(s.x.mul(0.6).add(0.5)).add(s.w.mul(60))), turn: N = sin(t.mul(s.z.mul(0.5).add(0.35)).add(s.y.mul(50)));
      const x: N = fract(s.x.add(t.mul(0.013)).add(sway.mul(0.012)).sub(at.x.div(BOX))).sub(0.5).mul(BOX).add(at.x);
      const z: N = fract(s.y.add(t.mul(0.006)).add(turn.mul(0.012)).sub(at.y.div(BOX))).sub(0.5).mul(BOX).add(at.y);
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

  /** On a new level. */
  lay(d: DungeonData) {
    this.own = snowAsItFell(d); this.cols = Math.ceil(d.w / SNOW_CELL); this.rows = Math.ceil(d.h / SNOW_CELL); this.version = -1; this.at.value.w = 1;
    this.data.fill(0); this.copy(this.own, this.cols, 0, 0, this.cols - 1, this.rows - 1);
  }
  private copy(from: Uint8Array, w: number, x0: number, z0: number, x1: number, z1: number) {
    const X = Math.min(x1, SIDE - 1), Z = Math.min(z1, SIDE - 1);
    for (let z = z0; z <= Z; z++) for (let x = x0, i = z * w + x0, o = z * SIDE + x0; x <= X; x++, i++, o++) this.data[o] = from[i]!;
    this.tex.needsUpdate = true;
  }
  frame(v: View, g: Game, dt: number) {
    const at = this.at.value, over = g.level.state === 'ended';
    at.x = v.focusX; at.y = v.focusZ; at.z += dt; if (at.z > 5000) at.z -= 5000;
    // Drawn all the same at home, with nothing in it: whatever is shown for the first time later would be made later.
    const to = g.home.inside ? 0 : over ? 0 : 1; at.w = g.home.inside ? 0 : at.w + Math.max(-dt / 5, Math.min(dt, to - at.w));
    if ((this.wait -= dt) > 0) return;
    this.wait = EVERY;
    if (rules !== null && rules.on) {
      const { dirty: b, w, h } = rules;
      if (rules.version !== this.version) { this.version = rules.version; this.data.fill(0); this.copy(rules.deep, w, 0, 0, w - 1, h - 1); taken(); }
      else if (b.x1 >= b.x0) { this.copy(rules.deep, w, b.x0, b.z0, b.x1, b.z1); taken(); }
      return;
    }
    const e = g.player; if (e < 0) return;
    const x = Transform.x[e]!, z = Transform.z[e]!; if (Math.abs(x - this.x) + Math.abs(z - this.z) < 0.1) return;
    this.x = x; this.z = z;
    const r = 0.6, x0 = Math.max(0, Math.floor((x - r) / SNOW_CELL)), x1 = Math.min(this.cols - 1, Math.floor((x + r) / SNOW_CELL)), z0 = Math.max(0, Math.floor((z - r) / SNOW_CELL)), z1 = Math.min(this.rows - 1, Math.floor((z + r) / SNOW_CELL));
    for (let b = z0; b <= z1; b++) for (let a = x0; a <= x1; a++) { const u = (a + 0.5) * SNOW_CELL - x, w = (b + 0.5) * SNOW_CELL - z, i = b * this.cols + a; if (u * u + w * w < r * r) this.own[i] = Math.max(0, this.own[i]! - 160); }
    if (x1 >= x0 && z1 >= z0) this.copy(this.own, this.cols, x0, z0, x1, z1);
  }
  dispose(v: View) { v.fxScene.remove(this.flakes); this.flakes.geometry.dispose(); (this.flakes.material as MeshBasicNodeMaterial).dispose(); this.tex.dispose(); }
}

/** Snow and what has been trodden into it. `c` the bare colour, `grain` a little noise, `lies` how deep it is (Winter.depth), `way` where people went before, `white` 1 where the piece is snow at all. */
export function trodden(c: N, grain: N, lies: N, way: N, white: N): N {
  const deep: N = smoothstep(0.28, 0.72, lies.x.add(grain)), rim: N = min(lies.y.abs().add(lies.z.abs()), 1).mul(0.16);
  const fresh: N = c.mul(mix(vec3(1), vec3(0.78, 0.83, 0.92), way)), packed: N = c.mul(vec3(0.37, 0.42, 0.52)).mul(grain.add(1));
  return mix(c, mix(packed, fresh, deep).mul(rim.oneMinus()), white);
}
