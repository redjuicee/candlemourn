/**
 * Fog that lies a hand deep on the river and knee deep between the benches. One sheet over what the camera sees, one draw, one layer:
 * how much of it there is stands in a small map with a point for every metre, which is thinned by whoever walks through and fills up again.
 * What is higher than the fog is not touched by it, so nobody ever hides in it.
 */
import { BufferAttribute, BufferGeometry, Color, DataTexture, LinearFilter, Mesh, MeshBasicNodeMaterial, RedFormat, UnsignedByteType, Vector4, type Scene } from 'three/webgpu';
import { Discard, Fn, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, clamp, dot, exp, float, max, mix, saturate, sqrt, texture, uniform, varyingProperty, vec2, vec3, vec4 } from 'three/tsl';
import type { View } from '../../engine/view.ts';
import type { LightGrid } from '../../engine/lights.ts';
import { Motion, Transform } from '../../game/components.ts';
import type { Query } from '../../core/ecs.ts';
import type { Game } from '../../game/game.ts';
import { RIVER } from '../../world/kit.ts';
import { Tile } from '../../world/types.ts';
import { roleOf } from '../../game/ids.ts';
import { sceneDistance } from '../depth.ts';
import { premultiplied } from '../particles.ts';
import { ramp } from '../ramp.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
/** Points along one side of the map, metres of the sheet from its middle to its edge, squares along it, and how high it stands. */
const SIDE = 160, HALF = 24, SQUARES = 28, TOP = 0.66;
/** What a point of the map belongs to: nothing, a hall (1 to 3: its lamp), the ground outside, the river. */
const YARD = 4, OUT = 5;
/** How thick it is there at the most, of 255. */
const THICK = [0, 235, 235, 235, 84, 255] as const;

export class Fog {
  readonly mesh: Mesh;
  private readonly map = new Uint8Array(SIDE * SIDE); private readonly tex = new DataTexture(this.map, SIDE, SIDE, RedFormat, UnsignedByteType);
  private readonly much = new Float32Array(SIDE * SIDE); private readonly of = new Uint8Array(SIDE * SIDE);
  /** The middle of what is seen, the time, and how much of it all. */ private readonly at: { value: Vector4 } = uniform(new Vector4()) as N;
  private readonly tint: { value: Color } = uniform(new Color(0.16, 0.185, 0.2)) as N;
  private turn = 0; private filled = false;
  /** Something that goes out over the floor and takes the fog along: x, z, how far it is, how far it goes. */ private readonly ring = new Float32Array(4);

  constructor(lights: LightGrid, noise: DataTexture) {
    this.tex.minFilter = this.tex.magFilter = LinearFilter; this.tex.needsUpdate = true;
    const g = new BufferGeometry(), n = SQUARES + 1, p = new Float32Array(n * n * 3), idx = new Uint16Array(SQUARES * SQUARES * 6);
    for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++) { p[i++] = (k / SQUARES) * 2 - 1; p[i++] = 0; p[i++] = (j / SQUARES) * 2 - 1; }
    for (let j = 0, i = 0; j < SQUARES; j++) for (let k = 0; k < SQUARES; k++) { const a = j * n + k, b = a + n; idx[i++] = a; idx[i++] = b; idx[i++] = a + 1; idx[i++] = a + 1; idx[i++] = b; idx[i++] = b + 1; }
    g.setAttribute('position', new BufferAttribute(p, 3)); g.setIndex(new BufferAttribute(idx, 1));
    this.mesh = new Mesh(g, this.material(lights, noise));
    this.mesh.name = 'fx fog'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; this.mesh.matrixAutoUpdate = false;
  }
  add(scene: Scene) { scene.add(this.mesh); }

  /** Reads out of the plan where fog can lie. */
  attach(g: Game) {
    const d = g.dungeon, { of } = this; of.fill(0); this.much.fill(0); this.map.fill(0); this.filled = false; this.ring.fill(0);
    for (const r of d.rooms) {
      const role = roleOf(r.place); if (r.place === 'house' || role === 'house') continue;
      let kind: number = YARD; if (role === 'hall') { for (let q = 0; q < d.lamps.length; q++) if (d.lamps[q]!.place === r.place) kind = q + 1; }
      // Beyond the edge of the three that stand in the river there is nothing but river, for as far as one sees.
      const wide = role === 'start' || role === 'way' || role === 'keep' ? 16 : 3;
      for (let z = Math.max(0, Math.floor(r.z - wide)); z < Math.min(d.h, SIDE, r.z + r.d + wide); z++) for (let x = Math.max(0, Math.floor(r.x - wide)); x < Math.min(d.w, SIDE, r.x + r.w + wide); x++) {
        const i = z * d.w + x, k = z * SIDE + x, t = d.tile[i]!;
        if (d.roomOf[i] === r.id + 1 && t !== Tile.Wall) { if (role !== 'keep') of[k] = (d.water?.[i] ?? 0) > 0 ? OUT : kind; }
        else if (t !== Tile.Floor && t !== Tile.Gate && t !== Tile.Wall && of[k] === 0) of[k] = OUT;
      }
    }
    this.tex.needsUpdate = true;
  }
  /** The bell on the rope goes out over the hall, and the fog goes before it. */
  clear(x: number, z: number, far: number) { const r = this.ring; r[0] = x; r[1] = z; r[2] = 0.01; r[3] = far; }

  frame(v: View, g: Game, dt: number, bodies: Query | null, warm: boolean) {
    const at = this.at.value; at.x = v.focusX; at.z = v.focusZ; at.y += dt; at.w = 1;
    this.mesh.visible = warm || !g.home.inside; if (g.home.inside) return;
    if (v.pipeline) { const f = v.pipeline.fogTint.value as Color; this.tint.value.setRGB(f.r * 0.75 + 0.03, f.g * 0.75 + 0.035, f.b * 0.75 + 0.04); }
    const { much, of, map, ring } = this, l = g.level, x0 = Math.max(0, Math.floor(v.focusX - HALF)), x1 = Math.min(SIDE - 1, Math.ceil(v.focusX + HALF)), z0 = Math.max(0, Math.floor(v.focusZ - HALF)), z1 = Math.min(SIDE - 1, Math.ceil(v.focusZ + HALF));
    // Half of the rows in one frame and half in the next. The first time all of it is there at once.
    const first = !this.filled, fill = first ? 1 : Math.min(1, dt * 0.9), gone = first ? 1 : Math.min(1, dt * 0.8), all = l.state === 'ended' ? 0 : 1 - l.lampsLit * 0.14; this.filled = true; this.turn ^= 1;
    for (let z = first ? z0 : z0 + ((z0 + this.turn) & 1); z <= z1; z += first ? 1 : 2) for (let x = x0, i = z * SIDE + x0; x <= x1; x++, i++) {
      const k = of[i]!, now = much[i]!; if (k === 0 && now === 0) continue;
      const to = k === 0 || (k < YARD && l.lamps[k - 1]?.lit) ? 0 : THICK[k]! * all; if (to === now) continue;
      much[i] = Math.abs(to - now) < 0.6 ? to : now + (to - now) * (to > now ? fill : gone);
    }
    // Whoever walks takes some of it along and leaves a lane, which is a while closing.
    if (bodies !== null) for (let b = 0; b < bodies.count; b++) this.tread(bodies.ids[b]!, dt);
    if (g.player >= 0) this.tread(g.player, dt * 1.6);
    if (ring[2]! > 0) {
      const from = ring[2]!, to = (ring[2] = from + dt * 14); if (to > ring[3]!) ring[2] = 0;
      for (let z = Math.max(z0, Math.floor(ring[1]! - to)); z <= Math.min(z1, ring[1]! + to); z++) for (let x = Math.max(x0, Math.floor(ring[0]! - to)); x <= Math.min(x1, ring[0]! + to); x++) { const ax = x + 0.5 - ring[0]!, az = z + 0.5 - ring[1]!, q = ax * ax + az * az; if (q < to * to && q > (from - 1.5) * Math.abs(from - 1.5)) much[z * SIDE + x] = much[z * SIDE + x]! * Math.max(0, 1 - dt * 14); }
    }
    for (let z = z0; z <= z1; z++) for (let x = x0, i = z * SIDE + x0; x <= x1; x++, i++) map[i] = much[i]!;
    this.tex.needsUpdate = true;
  }
  private tread(e: number, dt: number) {
    const vx = Motion.vx[e]!, vz = Motion.vz[e]!, v2 = vx * vx + vz * vz; if (v2 < 0.5) return;
    const x = Transform.x[e]!, z = Transform.z[e]!, big = 0.9 + Motion.mass[e]! * 0.06, by = Math.min(0.5, dt * Math.sqrt(v2) * 1.3), a = Math.round(x), b = Math.round(z);
    if (a < 2 || b < 2 || a > SIDE - 3 || b > SIDE - 3) return;
    for (let j = b - 2; j < b + 2; j++) for (let i = a - 2; i < a + 2; i++) { const ax = i + 0.5 - x, az = j + 0.5 - z, w = 1 - (ax * ax + az * az) / (big * big * 2.2); if (w > 0) this.much[j * SIDE + i] = this.much[j * SIDE + i]! * (1 - by * w); }
  }

  private material(lights: LightGrid, noise: DataTexture) {
    const m = new MeshBasicNodeMaterial(); m.name = 'fx fog'; premultiplied(m);
    const at: N = this.at, tint: N = this.tint, where: N = varyingProperty('vec4', 'fgWhere'), lit: N = varyingProperty('vec3', 'fgLit');
    m.vertexNode = Fn(() => {
      const p: N = (attribute('position', 'vec3') as N).mul(HALF).add(vec3(at.x, TOP, at.z)).toVar(), view: N = cameraViewMatrix.mul(vec4(p, 1)).toVar();
      where.assign(vec4(p, view.z.negate()));
      const l: N = lights.irradianceAt(p, 4).toVar(); lit.assign(l.div(max(l.x, max(l.y, l.z)).mul(0.6).add(1))); // shader-ok: at least 1
      return cameraProjectionMatrix.mul(view);
    })();
    m.fragmentNode = Fn(() => {
      const ray: N = where.xyz.sub(cameraPosition).toVar(), scene: N = sceneDistance().toVar();
      const hit: N = cameraPosition.add(ray.mul(scene.div(max(where.w, 0.1)))).toVar(); // shader-ok: at least 0.1
      const low: N = clamp(hit.y, RIVER, TOP).toVar(), deep: N = float(TOP).sub(low).toVar();
      // Halfway down through it, which is where most of it is that one sees.
      const down: N = max(ray.y.negate(), 0.05).toVar(), mid: N = where.xyz.add(ray.mul(deep.mul(0.5).div(down))).toVar(); // shader-ok: at least 0.05
      const there: N = (texture(this.tex, mid.xz.div(SIDE)) as N).level(0).x.toVar();
      Discard(there.lessThan(0.012).or(deep.lessThan(0.01)));
      const t: N = at.y, big: N = (texture(noise, mid.xz.mul(0.041).add(vec2(t.mul(-0.011), t.mul(0.004)))) as N).level(0).toVar(), fine: N = (texture(noise, mid.xz.mul(0.13).add(vec2(t.mul(-0.021), t.mul(-0.009))).add(big.xy.mul(0.12))) as N).level(0).toVar();
      const billow: N = ramp(0.22, 0.78, big.x.mul(0.62).add(fine.x.mul(0.38))).toVar();
      const long: N = sqrt(max(dot(ray, ray), 1e-6)).mul(deep).div(down).toVar();
      // It is thin at the top, and thickest where it touches the water.
      const a: N = saturate(exp(long.mul(deep.mul(0.9).add(0.45)).mul(there.mul(there)).mul(mix(0.16, 1.5, billow)).negate()).oneMinus()).mul(0.86).toVar();
      const edge: N = max(where.x.sub(at.x).abs(), where.z.sub(at.z).abs()).div(HALF);
      a.mulAssign(ramp(1, 0.86, edge));
      const rgb: N = tint.mul(fine.y.mul(0.35).add(billow.mul(0.35)).add(0.62)).add(lit.mul(vec3(0.105, 0.108, 0.11)));
      return vec4(max(rgb, vec3(0)).mul(a), a);
    })();
    return m;
  }
}
