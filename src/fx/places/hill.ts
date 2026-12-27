/** What lies beyond the hedge of a small job's ground: the hill at night, grass and old plough lines, gone into the dark a long way before its end. One draw, under the floor. */
import { BufferAttribute, BufferGeometry, Mesh, Vector4, type DataTexture, type Scene } from 'three/webgpu';
import { attribute, mix, positionWorld, saturate, sin, texture, transformNormalToView, uniform, vec3 } from 'three/tsl';
import { LIE } from '../../world/tillage.ts';
import { relief } from '../../engine/matter.ts';
import { ramp } from '../ramp.ts';
import { LeanMaterial } from '../../engine/shine.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
/** Metres to its edge, and to where nothing of it is seen any more. */
const FAR = 64, GONE = 44;
/** Lower than the lowest rut of the ground before it (LIE in world/tillage.ts): at 0.08 it stood in them like flat blue water. */
const UNDER = LIE.low - 0.02;

export class Hill {
  private readonly mesh: Mesh; private readonly at = uniform(new Vector4()) as N;
  constructor(noise: DataTexture) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new LeanMaterial(); m.name = 'fx hill'; m.metalness = 0;
    const p: N = attribute('position', 'vec3'), o: N = this.at, w: N = positionWorld.xz; m.positionNode = vec3(p.x.mul(FAR).add(o.x), UNDER, p.z.mul(FAR).add(o.y));
    const big: N = texture(noise, w.mul(0.11)), mid: N = texture(noise, w.mul(0.43).add(0.31)), fine: N = texture(noise, w.mul(1.9).add(0.17));
    m.colorNode = mix(vec3(0.030, 0.044, 0.026), vec3(0.075, 0.092, 0.080), saturate(big.x.sub(0.30).mul(1.1).add(sin(w.x.mul(0.62).add(w.y.mul(0.38)).add(mid.x.mul(1.2))).mul(0.22)))).mul(fine.x.mul(0.3).add(0.85)).mul(ramp(14, GONE, w.sub(o.xy).length()).oneMinus());
    m.normalNode = relief(transformNormalToView(vec3(0, 1, 0)), fine.y.mul(0.05).add(mid.x.mul(0.12))); m.roughnessNode = fine.x.mul(0.2).add(0.78);
    this.mesh = new Mesh(g, m); this.mesh.name = 'fx hill'; this.mesh.frustumCulled = false; this.mesh.receiveShadow = this.mesh.castShadow = false; this.mesh.matrixAutoUpdate = false;
  }
  add(s: Scene) { s.add(this.mesh); }
  lay(x: number, z: number) { (this.at.value as Vector4).set(x, z, 0, 0); }
}
