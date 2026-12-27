import { ColorManagement, DirectionalLight, HalfFloatType, NoToneMapping, NodeMaterial, PCFShadowMap, QuadMesh, RenderTarget, RGBAFormat, ShadowNode, UnsignedShortType, WebGPURenderer, type Scene } from 'three/webgpu';
import * as TSL from 'three/tsl';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { Fn, Loop, cos, float, positionWorld, sin, uv, vec3, vec4 } from './tsl.ts';
import { GridLighting, type LightGrid } from './lights.ts';
import { lean } from './lean.ts';
import { moreProbing, type Quality } from './quality.ts';
import type { Sky } from './sky.ts';
import { softShadow } from './post/soft.ts';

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
  lean(renderer);
  const b = renderer.backend as N;
  let name = 'unknown';
  if (b.isWebGLBackend) { const gl = b.gl as WebGL2RenderingContext, ext = gl.getExtension('WEBGL_debug_renderer_info'); name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); }
  else { const i = b.device?.adapterInfo; if (i) name = [i.vendor, i.architecture, i.device, i.description].filter(Boolean).join(' '); }
  return { renderer, info: { backend: b.isWebGLBackend ? 'WebGL 2' : 'WebGPU', name, software: /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name) } };
}

// The map of the key light holds 89 metres in 16 bits, steps of 1.4 mm where the bias is 5 cm: half the memory of three.js's 32, and half of what is written and read.
{
  const P = (ShadowNode as N)?.prototype, make = P?.setupRenderTarget;
  if (make) P.setupRenderTarget = function (this: unknown, shadow: N, builder: N) { const made = make.call(this, shadow, builder); made.depthTexture.type = UnsignedShortType; return made; };
}

/** The one shadow-casting key light: moonlight through the holes of the vault, with cascades. */
export function keyLight(scene: Scene, sky: Sky, q: Quality, lights: LightGrid): DirectionalLight {
  const key = new DirectionalLight(0xffffff, 1), d = sky.direction.value;
  sky.key = key;
  key.position.copy(d).multiplyScalar(30); key.target.position.set(0, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(q.shadowSize, q.shadowSize);
  key.shadow.camera.near = 1; key.shadow.camera.far = 90;
  key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 1.6;
  if (sky.own) { key.shadow.bias = -0.0014; key.shadow.normalBias = 0.055; } // a lower light: boards would throw shadows on themselves
  const filter = q.softShadows ? softShadow : (TSL as N).BasicShadowFilter;
  // In the abbey nine floors in ten lie outside of every pool of light. There the shadow is not asked for: one reading of the sky's sheet instead of five of the map.
  (key.shadow as N).filterNode = !sky.vault || !q.softShadows ? filter : (TSL as N).Fn(({ depthTexture, shadowCoord, shadow, depthLayer }: N) => {
    const s: N = (TSL as N).float(1).toVar();
    (TSL as N).If(sky.opening(positionWorld).greaterThan(0.004), () => { s.assign(filter({ depthTexture, shadowCoord, shadow, depthLayer })); });
    return s;
  });
  // The lens is long and the far plane close, so the cascades split what is actually on screen.
  key.shadow.shadowNode = new CSMShadowNode(key, { cascades: q.cascades, maxFar: 34, mode: 'custom', lightMargin: 24, customSplitsCallback: (n: number, _near: number, _far: number, out: number[]) => { if (n === 1) out.push(1); else out.push(0.64, 1); } } as N) as N;
  (key as N).colorNode = sky.irradianceAt(positionWorld);
  scene.add(key, key.target);
  // And everything that is neither moon nor lamp (around.ts).
  scene.add(sky.around.light(sky, lights, q));
  return key;
}

/** Waits until the GPU has finished everything submitted so far. */
export async function gpuIdle(renderer: WebGPURenderer) {
  const b = renderer.backend as N;
  if (b.isWebGLBackend) {
    // Reading one pixel of what was drawn last is the only wait WebGL has that is exact to the microsecond;
    // a fence can only be asked from a timer, which is milliseconds late. The read has to be in the target's
    // own number format: anything else is refused, and a refused read does not wait at all.
    const gl = b.gl as WebGL2RenderingContext, read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null, drawn = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, drawn);
    while (gl.getError() !== gl.NO_ERROR && !gl.isContextLost()) { /* an old error is not ours */ }
    const type = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE) as number, format = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT) as number;
    gl.readPixels(0, 0, 1, 1, format, type, type === gl.FLOAT ? new Float32Array(4) : type === gl.HALF_FLOAT ? new Uint16Array(4) : type === gl.UNSIGNED_BYTE ? new Uint8Array(4) : new Uint32Array(4));
    // Should a driver refuse even that, wait the slow way: the time comes out long, never short.
    if (gl.getError() !== gl.NO_ERROR) { const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (sync && !gl.isContextLost() && gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise((r) => setTimeout(r, 0)); gl.deleteSync(sync); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read);
  }
  else await b.device.queue.onSubmittedWorkDone();
}

/**
 * Times a fixed fill-heavy shader at 1280x720 and returns milliseconds per pass, best of several.
 *
 * A laptop's card lies idle at a fifth of its speed and takes a tenth of a second or two of steady work to wake. Asked six times and no more, the card the contract names would be
 * taken for one that needs the simplest picture. So a slow answer is not believed until it has stopped getting better: a fast card is through in a few milliseconds, a slow one is
 * asked for a third of a second, and nobody for more than a second and a half.
 */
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
  for (let i = 0, same = 0; i < 400; i++) {
    const t = performance.now();
    quad.render(renderer); quad.render(renderer);
    await gpuIdle(renderer);
    const now = performance.now(), ms = (now - t) / 2;
    same = ms < best * 0.95 ? 0 : same + 1; best = Math.min(best, ms);
    if (!moreProbing(i + 1, same, best, now - began)) break;
  }
  renderer.setRenderTarget(null);
  rt.dispose(); m.dispose();
  return best;
}

