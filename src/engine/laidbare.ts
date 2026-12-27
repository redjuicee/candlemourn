/** For looking at what surfaces are made of, without any light: `?still&show=rough`, `metal`, `albedo` (as its square root, or nothing of the night would be seen), `normal`, `open`. Whatever takes no light of the scene is magenta. */
import { FloatType, NearestFilter, NodeMaterial, QuadMesh, RenderTarget, UnsignedByteType, type Material, type Mesh, type PerspectiveCamera, type Scene, type Texture, type WebGPURenderer } from 'three/webgpu';
import * as TSL from 'three/tsl';
import type { Pipeline } from './pipeline.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const { diffuseColor, float, metalness, normalWorld, roughness, texture, uv, vec3, vec4 } = TSL as N;

export function layBare(show: string, scene: Scene, pipeline: Pipeline, renderer: WebGPURenderer) {
  const what = (m: N): N => (show === 'rough' ? vec3(roughness) : show === 'metal' ? vec3(metalness) : show === 'normal' ? normalWorld.mul(0.5).add(0.5) : show === 'open' ? vec3(m.aoNode ?? float(1)) : diffuseColor.rgb.max(0).sqrt()), done = new Set<Material>();
  scene.traverse((o) => { const m = (o as Mesh).material as N; if (!(o as Mesh).isMesh || !m || done.has(m)) return; done.add(m); m.outputNode = vec4(m.isMeshStandardNodeMaterial ? what(m) : vec3(1, 0, 1), 1); m.needsUpdate = true; });
  const size = () => pipeline.sceneBuf.rt, rt = new RenderTarget(4, 4, { type: UnsignedByteType, minFilter: NearestFilter, magFilter: NearestFilter }), copy = new NodeMaterial(); copy.fragmentNode = texture(rt.texture, uv()); copy.depthTest = copy.depthWrite = false; const quad = new QuadMesh(copy);
  pipeline.render = (s: Scene, _fx: Scene, camera: PerspectiveCamera) => { const { width, height } = size(); if (rt.width !== width || rt.height !== height) rt.setSize(width, height); renderer.setRenderTarget(rt); renderer.render(s, camera); renderer.setRenderTarget(pipeline.mirror); quad.render(renderer); };
}

/** What each layer of the stone's pictures holds: middle, and between which numbers nine in ten of its texels lie. For docs/MATERIALS.md: `await __cm.layers()` with `?still&show=layers`. */
export const layersOf = (renderer: WebGPURenderer, { albedo, orm }: { albedo: Texture; orm: Texture }) => async (): Promise<{ layer: number; albedo: number[]; tint: number[]; rough: number[]; metal: number[] }[]> => {
  const S = 128, rt = new RenderTarget(S, S, { type: FloatType, depthBuffer: false }), m = new NodeMaterial(), quad = new QuadMesh(m), out = []; m.depthTest = m.depthWrite = false;
  const read = async (t: Texture, l: number) => { m.fragmentNode = vec4(texture(t, uv()).depth(l).rgb, 1); m.needsUpdate = true; renderer.setRenderTarget(rt); quad.render(renderer); renderer.setRenderTarget(null); return (await renderer.readRenderTargetPixelsAsync(rt, 0, 0, S, S)) as Float32Array; };
  const row = (v: number[]) => { v.sort((a, b) => a - b); return [0.05, 0.5, 0.95].map((p) => +v[Math.floor(p * (v.length - 1))]!.toFixed(3)); }, deep = (albedo.image as { depth: number }).depth;
  for (let l = 0; l < deep; l++) { const a = await read(albedo, l), o = await read(orm, l), L: number[] = [], R: number[] = [], M: number[] = [], T = [0, 0, 0]; for (let i = 0; i < a.length; i += 4) { L.push(a[i]! * 0.2126 + a[i + 1]! * 0.7152 + a[i + 2]! * 0.0722); R.push(o[i + 1]!); M.push(o[i + 2]!); for (let k = 0; k < 3; k++) T[k]! += a[i + k]! / (S * S); } out.push({ layer: l, albedo: row(L), tint: T.map((v) => +v.toFixed(3)), rough: row(R), metal: row(M) }); }
  return out;
};
