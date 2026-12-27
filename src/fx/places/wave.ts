/** The river coming over Hester's floor: one long wall of water that breaks as it runs, with a dry way through it. One draw, there only while it runs. */
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, Vector4, type DataTexture, type Scene } from 'three/webgpu';
import { Discard, Fn, abs, attribute, cross, dot, float, max, min, mix, positionWorld, saturate, sin, sqrt, texture, transformNormalToView, uniform, varying, vec2, vec3 } from 'three/tsl';
import { ramp } from '../ramp.ts';
import { LeanMaterial } from '../../engine/shine.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const LONG = 110, DEEP = 13;

export class Wave {
  readonly mesh: Mesh;
  /** x, z: the middle of the floor. y, w: the way it runs. */ readonly floor: { value: Vector4 } = uniform(new Vector4(0, 0, 0, 1)) as N;
  /** x: how far it has come, from the middle. y: how high it stands, 0..1. z: where the dry way is, across. w: half how wide that is. */ readonly how: { value: Vector4 } = uniform(new Vector4()) as N;
  /** x, y: how far it reaches to either side. z: time. */ readonly ends: { value: Vector4 } = uniform(new Vector4(-13, 13, 0, 0)) as N;

  constructor(noise: DataTexture) {
    const g = new BufferGeometry(), p = new Float32Array((LONG + 1) * (DEEP + 1) * 3), idx = new Uint16Array(LONG * DEEP * 6);
    for (let j = 0, i = 0; j <= DEEP; j++) for (let k = 0; k <= LONG; k++) { p[i++] = k / LONG; p[i++] = j / DEEP; p[i++] = 0; }
    for (let j = 0, i = 0; j < DEEP; j++) for (let k = 0; k < LONG; k++) { const a = j * (LONG + 1) + k, b = a + LONG + 1; idx[i++] = a; idx[i++] = b; idx[i++] = a + 1; idx[i++] = a + 1; idx[i++] = b; idx[i++] = b + 1; }
    g.setAttribute('position', new BufferAttribute(p, 3)); g.setIndex(new BufferAttribute(idx, 1));
    this.mesh = new Mesh(g, this.material(noise));
    this.mesh.name = 'fx wave'; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
  }
  add(scene: Scene) { scene.add(this.mesh); }

  private material(noise: DataTexture) {
    const m = new LeanMaterial(); m.name = 'fx wave'; m.side = DoubleSide; m.metalness = 0;
    const base: N = this.floor, how: N = this.how, ends: N = this.ends, grid: N = attribute('position', 'vec3');
    // Its shape: a long back, a crest that leans over, a hollow under it.
    const shape = Fn(([s_, q_]: N[]): N => {
      const s: N = s_.toVar(), q: N = q_.toVar(), t: N = ends.z;
      const bump: N = sin(s.mul(0.9).add(t.mul(2.1))).mul(0.10).add(sin(s.mul(2.3).sub(t.mul(3.3))).mul(0.07)).add(sin(s.mul(5.1).add(t.mul(4.7))).mul(0.04)).toVar();
      const gap: N = ramp(how.w, how.w.add(0.85), abs(s.sub(how.z))), edge: N = ramp(ends.x, ends.x.add(1), s).mul(ramp(ends.y, ends.y.sub(1), s));
      const k: N = gap.mul(edge).mul(how.y).toVar(), high: N = k.mul(bump.add(1.3)).toVar();
      const back: N = saturate(q.div(0.6)).toVar(), lip: N = saturate(q.sub(0.6).div(0.4)).toVar();
      const chop: N = sin(s.mul(9.3).add(t.mul(7))).mul(sin(s.mul(5.7).sub(t.mul(5)))).mul(0.13).mul(back.mul(back)).mul(back);
      const y: N = back.mul(back).mul(back.mul(0.72).add(0.28)).add(chop).mul(high).sub(lip.mul(lip).mul(high).mul(1.08));
      const w: N = back.oneMinus().mul(-3.1).add(sin(lip.mul(3.1416)).mul(0.55).mul(k)).add(lip.mul(0.12)).add(bump.mul(0.9)).add(sin(lip.mul(2.2)).mul(-0.1));
      return vec3(w, y.sub(k.oneMinus().mul(0.14)).sub(0.03), k);
    });
    const at = Fn(([s, q]: N[]): N => { const p: N = shape(s, q).toVar(), w: N = p.x.add(how.x); return vec3(base.x.add(base.w.mul(s)).add(base.y.mul(w)), p.y, base.z.sub(base.y.mul(s)).add(base.w.mul(w))); });
    const s: N = mix(ends.x, ends.y, grid.x), q: N = grid.y;
    const inside: N = varying(vec2(s, q), 'fwUv'), alive: N = varying(shape(s, q).z, 'fwAlive');
    m.positionNode = at(s, q);
    const n: N = varying(Fn(() => { const here: N = at(s, q).toVar(), a: N = at(s.add(0.12), q).sub(here), b: N = at(s, min(q.add(0.03), 1)).sub(at(s, max(q.sub(0.03), 0))); return cross(b, a); })(), 'fwNormal');
    m.normalNode = Fn(() => {
      const r: N = texture(noise, vec2(inside.x.mul(0.35), inside.y.mul(0.7).sub(ends.z.mul(0.5)))).toVar(), v: N = n.div(max(sqrt(max(dot(n, n), 1e-10)), 1e-5)).add(vec3(r.x.sub(0.5), 0, r.y.sub(0.5)).mul(0.9)).toVar();
      return transformNormalToView(v.div(max(sqrt(max(dot(v, v), 1e-6)), 1e-3)));
    })();
    // Its skin is drawn out the way it runs: streaks up its back, strings of foam down its lip.
    const f1: N = texture(noise, vec2(inside.x.mul(0.34), inside.y.mul(0.22).add(ends.z.mul(0.35)))), f2: N = texture(noise, vec2(inside.x.mul(0.95).add(0.3), inside.y.mul(0.45).add(ends.z.mul(0.6))));
    const crest: N = ramp(0.40, 0.62, inside.y).mul(ramp(1.02, 0.7, inside.y)), ragged: N = f1.x.sub(0.5).mul(0.30).add(f2.y.sub(0.5).mul(0.22));
    const top: N = ramp(0.53, 0.60, inside.y.add(ragged)).mul(ramp(0.86, 0.70, inside.y.add(f2.x.sub(0.5).mul(0.6)))), strings: N = ramp(0.60, 0.80, f2.z.mul(0.6).add(f1.y.mul(0.45))).mul(ramp(0.05, 0.45, inside.y)).mul(0.42);
    const foam: N = saturate(top.mul(f2.x.mul(0.8).add(0.5)).add(strings).add(ramp(0.88, 0.97, inside.y.add(ragged.mul(0.3))).mul(0.8))).toVar();
    m.colorNode = Fn(() => { Discard(positionWorld.y.lessThan(-0.02).or(alive.lessThan(0.04))); return mix(vec3(0.010, 0.026, 0.024), vec3(0.34, 0.41, 0.40), foam); })();
    m.roughnessNode = mix(float(0.16), float(0.75), foam);
    // The moon comes through it where it is thin.
    m.emissiveNode = vec3(0.008, 0.032, 0.029).mul(crest.mul(0.9).add(0.12)).add(vec3(0.05, 0.066, 0.064).mul(foam));
    return m;
  }
}
