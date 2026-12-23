/**
 * The snow coming down so that nobody sees three metres (Perrin Lowe's second part): one sheet over everything but a round about her, drawn after bodies, fire and smoke and before the
 * warnings on the floor, which always show. A lantern shines through it. One draw call, and none while it is clear.
 */
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicNodeMaterial, Vector4, type DataTexture } from 'three/webgpu';
import { Fn, attribute, cameraProjectionMatrix, cameraViewMatrix, exp, dot, max, min, mix, sqrt, texture, uniform, varyingProperty, vec2, vec3, vec4 } from 'three/tsl';
import { premultiplied } from '../particles.ts';
import { ramp } from '../ramp.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
/** Metres each way: more than any picture shows. */
const HALF = 30;

export class White {
  readonly mesh: Mesh;
  /** Her: x, y, z, and how white it is. */ readonly hero: { value: Vector4 } = uniform(new Vector4()) as N;
  /** The lantern: x, z, how bright; and the time. */ readonly lantern: { value: Vector4 } = uniform(new Vector4()) as N;
  /** The wind, as a direction. */ readonly wind: { value: Vector4 } = uniform(new Vector4(0, 1, 0, 0)) as N;
  constructor(noise: DataTexture) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-HALF, 0, -HALF, -HALF, 0, HALF, HALF, 0, HALF, HALF, 0, -HALF]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.mesh = new Mesh(g, this.material(noise));
    this.mesh.name = 'fx white'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 22; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
  }
  private material(noise: DataTexture) {
    const m = new MeshBasicNodeMaterial(); m.name = 'fx white'; premultiplied(m);
    const hero: N = this.hero, lantern: N = this.lantern, wind: N = this.wind, where: N = varyingProperty('vec3', 'whWhere');
    m.vertexNode = Fn(() => {
      const p: N = (attribute('position', 'vec3') as N).add(vec3(hero.x, hero.y.add(0.9), hero.z)).toVar();
      where.assign(p);
      return cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(p, 1)));
    })();
    m.fragmentNode = Fn(() => {
      const t: N = lantern.w, off: N = where.xz.sub(hero.xz).toVar(), d: N = sqrt(max(dot(off, off), 1e-6)).toVar();
      // Along the wind and across it: long and thin.
      const s: N = vec2(where.x.mul(wind.y).sub(where.z.mul(wind.x)), where.x.mul(wind.x).add(where.z.mul(wind.y))).toVar();
      const big: N = (texture(noise, vec2(s.x.mul(0.05), s.y.mul(0.022).sub(t.mul(0.16)))) as N).level(0).toVar(), fine: N = (texture(noise, vec2(s.x.mul(0.21), s.y.mul(0.055).sub(t.mul(0.55))).add(big.xy.mul(0.16))) as N).level(0).toVar();
      const thick: N = big.x.mul(0.6).add(fine.x.mul(0.4)).toVar();
      const a: N = ramp(2.3, 4.9, d.add(thick.sub(0.5).mul(2.2))).mul(mix(0.8, 0.97, thick)).toVar();
      // A little of it blows over her as well.
      a.assign(min(max(a, ramp(0.62, 0.95, fine.x).mul(0.16)), 0.94).mul(hero.w));
      const lx: N = where.xz.sub(lantern.xy).toVar(), l2: N = dot(lx, lx).toVar();
      // Whoever carries it stands in the way of it: a dark shape in the middle of the glow.
      a.mulAssign(exp(l2.mul(-0.42)).mul(min(lantern.z, 1)).mul(-0.62).add(1));
      const rgb: N = vec3(0.115, 0.15, 0.225).mul(thick.mul(0.75).add(0.55)).add(vec3(0.05, 0.06, 0.075).mul(ramp(0.55, 0.9, fine.x))).toVar();
      rgb.addAssign(vec3(1.15, 0.56, 0.16).mul(exp(l2.mul(-0.5)).mul(0.3).add(exp(l2.mul(-0.11)).mul(0.24))).mul(lantern.z));
      return vec4(max(rgb, vec3(0)).mul(a), a);
    })();
    return m;
  }
}
