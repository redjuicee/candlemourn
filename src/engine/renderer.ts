import { AmbientLight, ColorManagement, DirectionalLight, GPUTimer, HalfFloatType, NoToneMapping, NodeMaterial, PCFShadowMap, QuadMesh, RenderTarget, RGBAFormat, WebGPURenderer, type PerspectiveCamera, type Scene } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { Fn, Loop, cos, float, positionWorld, sin, uv, vec3, vec4 } from './tsl.ts';
import { GridLighting, type LightGrid } from './lights.ts';
import type { Quality } from './quality.ts';
import type { Sky } from './sky.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;

export interface GpuInfo { backend: 'WebGPU' | 'WebGL 2'; name: string; software: boolean }

export async function createRenderer(canvas: HTMLCanvasElement, lights: LightGrid, forceWebGL: boolean): Promise<{ renderer: WebGPURenderer; info: GpuInfo }> {
  const renderer = new WebGPURenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, forceWebGL, powerPreference: 'high-performance' });
  // The pipeline tone maps and encodes by itself; the renderer must not add an extra pass for either.
  renderer.toneMapping = NoToneMapping;
  renderer.outputColorSpace = ColorManagement.workingColorSpace;
  renderer.lighting = new GridLighting(lights);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // Effects accumulate over transparent black; every opaque pass writes alpha 1 itself.
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(1);
  await renderer.init();
  const b = renderer.backend as N;
  let name = 'unknown';
  if (b.isWebGLBackend) { const gl = b.gl as WebGL2RenderingContext, ext = gl.getExtension('WEBGL_debug_renderer_info'); name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); }
  else { const i = b.device?.adapterInfo; if (i) name = [i.vendor, i.architecture, i.device, i.description].filter(Boolean).join(' '); }
  return { renderer, info: { backend: b.isWebGLBackend ? 'WebGL 2' : 'WebGPU', name, software: /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name) } };
}

/** The one shadow-casting key light: moonlight through the holes of the vault, with cascades. */
export function keyLight(scene: Scene, sky: Sky, q: Quality): DirectionalLight {
  const key = new DirectionalLight(0xffffff, 1), d = sky.direction.value;
  key.position.copy(d).multiplyScalar(30); key.target.position.set(0, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(q.shadowSize, q.shadowSize);
  key.shadow.camera.near = 1; key.shadow.camera.far = 90;
  key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 1.6;
  if (!q.softShadows) (key.shadow as N).filterNode = (TSL as N).BasicShadowFilter;
  // The lens is long and the far plane close, so the cascades split what is actually on screen.
  key.shadow.shadowNode = new CSMShadowNode(key, { cascades: q.cascades, maxFar: 34, mode: 'custom', lightMargin: 24, customSplitsCallback: (n: number, _near: number, _far: number, out: number[]) => { if (n === 1) out.push(1); else out.push(0.64, 1); } } as N) as N;
  (key as N).colorNode = sky.irradianceAt(positionWorld);
  scene.add(key, key.target);
  const fill = new AmbientLight(0xffffff, 1);
  (fill as N).colorNode = sky.nightLight();
  scene.add(fill);
  return key;
}

/** Waits until the GPU has finished everything submitted so far. */
export async function gpuIdle(renderer: WebGPURenderer) {
  const b = renderer.backend as N;
  if (b.isWebGLBackend) { const gl = b.gl as WebGL2RenderingContext; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
  else await b.device.queue.onSubmittedWorkDone();
}

/** Times a fixed fill-heavy shader at 1280x720 and returns milliseconds per pass, best of several. */
export async function gpuProbe(renderer: WebGPURenderer): Promise<number> {
  const rt = new RenderTarget(1280, 720, { type: HalfFloatType, format: RGBAFormat, depthBuffer: false }), m = new NodeMaterial();
  m.depthTest = false; m.depthWrite = false;
  m.fragmentNode = Fn(() => {
    const p: N = uv().mul(6.0).toVar(), s: N = vec3(0).toVar();
    Loop({ start: 0, end: 96, type: 'int', condition: '<' }, ({ i }: N) => { p.assign(vec3(p.y.add(sin(p.x.mul(1.7).add(float(i)))), p.x.sub(cos(p.y.mul(1.3))), 0).xy.mul(0.93)); s.addAssign(vec3(p, p.x.mul(p.y)).mul(0.01)); });
    return vec4(s.abs().min(1), 1);
  })();
  const quad = new QuadMesh(m);
  renderer.setRenderTarget(rt);
  quad.render(renderer); await gpuIdle(renderer);
  let best = Infinity;
  const began = performance.now();
  for (let i = 0; i < 6 && performance.now() - began < 1500; i++) {
    const t = performance.now();
    quad.render(renderer); quad.render(renderer);
    await gpuIdle(renderer);
    best = Math.min(best, (performance.now() - t) / 2);
  }
  renderer.setRenderTarget(null);
  rt.dispose(); m.dispose();
  return best;
}

/** Samples GPU time every few frames without ever waiting for it. */
export class GpuClock {
  private readonly timer: GPUTimer;
  private busy = false; private armed = false; private n = 0;
  private readonly done: (r: { delta: number } | null) => void;
  private readonly failed: () => void;
  supported = true;
  last = -1;
  constructor(renderer: WebGPURenderer, onTime: (ms: number) => void) {
    this.timer = new GPUTimer(renderer);
    this.done = (r) => { this.busy = false; if (r) { if (r.delta > 0) { this.last = r.delta; onTime(r.delta); } } else this.supported = false; };
    this.failed = () => { this.busy = false; this.supported = false; };
  }
  begin() { if (this.supported && !this.busy && this.n++ % 3 === 0) { this.timer.begin(); this.armed = true; } }
  end() { if (this.armed) { this.armed = false; this.busy = true; this.timer.end().then(this.done, this.failed); } }
}

export interface Sized { camera: PerspectiveCamera }
