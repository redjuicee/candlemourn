import { AddEquation, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, Mesh, NodeMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, type Scene } from 'three/webgpu';
import { Fn, cameraViewMatrix, cameraProjectionMatrix, instancedDynamicBufferAttribute, length, max, mix, positionGeometry, saturate, sin, smoothstep, uv, varying, vec2, vec3, vec4 } from './tsl.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

/** Every standing flame: torches, braziers, candles and the wicks on the dead. One draw call. */
export const MAX_FLAMES = 1024;
export class Flames {
  /** x, y, z of the wick, height in metres. */
  private readonly a = new InstancedBufferAttribute(new Float32Array(MAX_FLAMES * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
  /** seed, brightness, lean x, lean z. */
  private readonly b = new InstancedBufferAttribute(new Float32Array(MAX_FLAMES * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
  private readonly mesh: Mesh;
  count = 0;
  /** How far the wind leans them, in shares of their height, along x and z. Nothing on a still night. */
  readonly wind = new Float32Array(2);

  constructor(scene: Scene, time: N, softDepth: (d: number, z?: N) => N) {
    const m = new NodeMaterial();
    m.transparent = true; m.depthTest = false; m.depthWrite = false; m.blending = CustomBlending; m.blendEquation = AddEquation; m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor;
    const A: N = instancedDynamicBufferAttribute(this.a), B: N = instancedDynamicBufferAttribute(this.b);
    const shape: N = varying(B, 'vFlameShape');
    // The billboard leans with movement, more towards its tip.
    const viewPos: N = Fn(() => {
      const c: N = cameraViewMatrix.mul(vec4(A.xyz.add(vec3(0, A.w.mul(0.42), 0)), 1));
      const up: N = positionGeometry.y.add(0.5), lean: N = cameraViewMatrix.mul(vec4(B.z, 0, B.w, 0)).xy.mul(up.mul(up));
      return vec3(c.xy.add(positionGeometry.xy.mul(vec2(A.w.mul(1.05), A.w.mul(1.5)))).add(lean), c.z.add(0.05));
    })();
    m.vertexNode = cameraProjectionMatrix.mul(vec4(viewPos, 1));
    const viewZ: N = varying(viewPos.z, 'vFlameZ');
    m.fragmentNode = Fn(() => {
      const p: N = uv().toVar(), t: N = time.mul(1.7).add(shape.x.mul(50)).toVar();
      const y: N = p.y.sub(0.16).toVar();
      const sway: N = sin(y.mul(7).sub(t.mul(5.3))).mul(0.055).add(sin(y.mul(13).sub(t.mul(8.9))).mul(0.03)).mul(saturate(y.mul(1.8)));
      const x: N = p.x.sub(0.5).add(sway).toVar();
      const tall: N = sin(t.mul(3.1)).mul(0.06).add(sin(t.mul(7.7)).mul(0.04)).add(0.72);
      const h: N = saturate(y.div(tall)).toVar();
      // Teardrop: wide low, drawn to a point.
      const w: N = max(h.oneMinus(), 0).pow(0.8).mul(smoothstep(-0.1, 0.22, h)).mul(0.17).add(0.0005);
      const d: N = x.abs().div(w).toVar();
      const body: N = smoothstep(0.25, 1.0, d).oneMinus().mul(smoothstep(0, 0.05, y)).mul(smoothstep(0.8, 1.0, h).oneMinus()).toVar();
      const core: N = smoothstep(0.0, 0.75, d).oneMinus().mul(smoothstep(0.1, 0.75, h).oneMinus()).mul(smoothstep(0, 0.07, y)).toVar();
      const blue: N = smoothstep(0.02, 0.16, y).oneMinus().mul(body);
      const halo: N = smoothstep(0.0, 0.5, length(vec2(x, p.y.sub(0.42).mul(0.8)))).oneMinus().toVar();
      const col: N = mix(vec3(1.0, 0.24, 0.03), vec3(1.0, 0.60, 0.17), core).mul(body.mul(3.4).add(core.mul(6))).add(vec3(0.1, 0.25, 1).mul(blue).mul(0.9));
      const glow: N = vec3(1.0, 0.38, 0.09).mul(halo.mul(halo).mul(halo)).mul(0.35);
      const k: N = shape.y.mul(softDepth(0.12, viewZ));
      return vec4(col.add(glow).mul(k), body.mul(0.35).mul(k));
    })();
    this.mesh = new Mesh(new PlaneGeometry(1, 1), m);
    this.mesh.name = 'flames'; this.mesh.frustumCulled = false; this.mesh.count = 1;
    scene.add(this.mesh);
  }
  begin() { this.count = 0; }
  /** Takes x, y, z, size, seed and brightness from `from`, starting at `o`. */
  put(from: Float32Array, o: number) {
    if (this.count >= MAX_FLAMES || from[o + 5]! <= 0.01) return;
    const i = this.count++ * 4, a = this.a.array, b = this.b.array, k = from[o + 5]!;
    a[i] = from[o]!; a[i + 1] = from[o + 1]!; a[i + 2] = from[o + 2]!; a[i + 3] = from[o + 3]! * (0.4 + 0.6 * k); b[i] = from[o + 4]!; b[i + 1] = k; b[i + 2] = this.wind[0]! * a[i + 3]!; b[i + 3] = this.wind[1]! * a[i + 3]!;
  }
  end() { this.mesh.count = Math.max(1, this.count); this.mesh.visible = this.count > 0; this.a.needsUpdate = true; this.b.needsUpdate = true; }
}
