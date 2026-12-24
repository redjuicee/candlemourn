import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, Vector2 } from 'three/webgpu';
import { Discard, Fn, attribute, cameraProjectionMatrix, cameraViewMatrix, dot, float, fract, max, saturate, select, sin, smoothstep, uniform, varyingProperty, vec2, vec3, vec4 } from './tsl.ts';
import { sceneDistance } from '../fx/depth.ts';
import { premultiplied } from '../fx/particles.ts';
import type { Sky } from './sky.ts';
import type { View } from './view.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** The box round where one looks in which they hang, and how high it is, metres. */
const BOX = 22, HIGH = 6.5;

/**
 * Grains of dust in the beams of the abbey. They hang everywhere, but only show where the light falls through them (the same sheet as the beams, sky.ts), and even there
 * only for as long as they turn a side to it: a glint, then nothing. Whatever is not lit is folded into a point before it is drawn, so one draw pays for a few dozen quads.
 */
export class Motes {
  private readonly at = uniform(new Vector2()) as N;
  private readonly mesh: Mesh;
  constructor(v: View, sky: Sky) {
    const count = v.quality.motes, g = new InstancedBufferGeometry(), seed = new Float32Array(count * 4), m = new MeshBasicNodeMaterial();
    for (let i = 0; i < count; i++) { seed[i * 4] = (i * 0.8191725) % 1; seed[i * 4 + 1] = (i * 0.6710436) % 1; seed[i * 4 + 2] = (i * 0.5497005) % 1; seed[i * 4 + 3] = (i * 0.4503) % 1; }
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('seed', new InstancedBufferAttribute(seed, 4)); g.instanceCount = count;
    m.name = 'motes'; premultiplied(m);
    const where: N = varyingProperty('vec3', 'moWhere'), lit: N = varyingProperty('vec3', 'moLit'), t: N = v.time;
    m.vertexNode = Fn(() => {
      const s: N = attribute('seed', 'vec4'), c: N = attribute('position', 'vec3'), own: N = fract(s.w.mul(17.3)).toVar(), turn: N = own.mul(40).toVar();
      const x: N = fract(s.x.add(t.mul(own.sub(0.4).mul(0.006))).sub(this.at.x.div(BOX))).sub(0.5).mul(BOX).add(this.at.x).add(sin(t.mul(0.31).add(turn)).mul(0.22)).toVar();
      const z: N = fract(s.y.add(t.mul(0.0035)).sub(this.at.y.div(BOX))).sub(0.5).mul(BOX).add(this.at.y).add(sin(t.mul(0.27).add(turn.mul(1.7))).mul(0.22)).toVar();
      // They sink, slowly, and come in again at the top.
      const y: N = fract(s.z.sub(t.mul(own.mul(0.006).add(0.003)))).mul(HIGH).add(0.05).toVar();
      const down: N = vec2(x, z).sub(sky.slide.mul(y)).toVar(), open: N = saturate(sky.rays ? sky.lane(down).mul(1.5).sub(0.35) : sky.falls(down, 0).mul(1.4).sub(0.25)).toVar();
      const glint: N = sin(t.mul(own.mul(1.3).add(0.5)).add(turn.mul(3))).mul(0.5).add(0.5).toVar(); glint.assign(glint.mul(glint).mul(glint).mul(glint));
      const k: N = open.mul(glint).mul(smoothstep(0, 0.6, y)).mul(smoothstep(0, 1.5, float(HIGH).sub(y))).toVar();
      const view: N = cameraViewMatrix.mul(vec4(x, y, z, 1)).toVar(), size: N = fract(s.w.mul(7.7)).toVar(); size.assign(size.mul(size).mul(size).mul(0.009).add(0.006));
      where.assign(vec3(c.xy, view.z.negate())); lit.assign(sky.color.mul(k.mul(sky.rays ? 0.42 : 0.65)));
      return cameraProjectionMatrix.mul(select(k.lessThan(0.02), vec4(0, 0, 1, 1), vec4(view.xy.add(c.xy.mul(size)), view.z, 1)));
    })();
    m.fragmentNode = Fn(() => {
      const d: N = dot(where.xy, where.xy).toVar();
      Discard(d.greaterThan(1));
      const a: N = max(d.oneMinus(), 0).toVar();
      return vec4(lit.mul(a.mul(a)).mul(saturate(sceneDistance().sub(where.z).mul(6))), 0);
    })();
    this.mesh = new Mesh(g, m); this.mesh.name = 'fx motes'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; this.mesh.matrixAutoUpdate = false;
    v.fxScene.add(this.mesh);
  }
  frame(x: number, z: number, shown: boolean) { this.at.value.set(x - 1.5, z - 1.5); this.mesh.visible = shown; }
}
