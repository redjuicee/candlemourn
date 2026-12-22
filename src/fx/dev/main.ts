/**
 * The effects room: a stone floor, some pillars and stand-in bodies, for looking at effects without
 * the rest of the game. Open /src/fx/dev/?play=lance with the dev server, add &gl for WebGL 2.
 * test pictures: node src/fx/dev/shots.mjs
 */
import { ACESFilmicToneMapping, BoxGeometry, CapsuleGeometry, Color, CylinderGeometry, DepthTexture, DirectionalLight, FloatType, HalfFloatType, HemisphereLight, Mesh, MeshStandardNodeMaterial, NoToneMapping, AgXToneMapping, PerspectiveCamera, PlaneGeometry, QuadMesh, NodeMaterial, RenderTarget, Scene, WebGPURenderer } from 'three/webgpu';
import { bumpMap, cameraFar, cameraNear, float, mix, perspectiveDepthToViewZ, positionWorld, renderOutput, screenUV, texture, uniform, vec2, vec4 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { GridLighting, LightFlag, LightGrid } from '../../engine/lights.ts';
import { QUALITY, type Tier } from '../../engine/quality.ts';
import type { View } from '../../engine/view.ts';
import { Corpse, Model, Transform } from '../../game/components.ts';
import { flatDungeon, flatNav } from '../../../test/harness.ts';
import { newGame } from '../../game/state.ts';
import { Simulation } from '../../game/run.ts';
import { fxPresenter, fxStats, setSceneDistance } from '../index.ts';
import { makeNoise } from '../textures.ts';
import { demos, Script } from './demos.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
const q = new URLSearchParams(location.search), W = Number(q.get('w') ?? innerWidth), H = Number(q.get('h') ?? innerHeight), tier = (q.get('tier') ?? 'high') as Tier;
const say = document.getElementById('say')!;
const canvas = document.getElementById('view') as HTMLCanvasElement;
const renderer = new WebGPURenderer({ canvas, antialias: false, forceWebGL: q.has('gl') });
const grid = new LightGrid();
(renderer as N).lighting = new GridLighting(grid);
renderer.setSize(W, H); renderer.toneMapping = NoToneMapping;
await renderer.init();

const scene = new Scene(), fxScene = new Scene(), camera = new PerspectiveCamera(24, W / H, 1, 80);
scene.background = new Color(0.002, 0.0025, 0.004);
scene.add(new HemisphereLight(0x5a6c8c, 0x0a0a0c, 0.35));
const moon = new DirectionalLight(0x8fa8d8, 0.25); moon.position.set(-6, 14, 5); scene.add(moon);

const noise = makeNoise();
const stone = new MeshStandardNodeMaterial();
const slab: N = positionWorld.xz.mul(0.5).fract().sub(0.5).abs(), joint: N = slab.x.max(slab.y).smoothstep(0.478, 0.497);
const g1: N = texture(noise, positionWorld.xz.mul(0.13)), g2: N = texture(noise, positionWorld.xz.add(positionWorld.yy).mul(0.6));
stone.colorNode = mix(float(0.1), float(0.045), g1.x).mul(g2.y.mul(0.6).add(0.7)).mul(joint.oneMinus().mul(0.75).add(0.25)).mul(vec4(1.05, 1, 0.92, 1).xyz);
stone.roughnessNode = mix(float(0.42), float(0.9), g2.x);
stone.normalNode = bumpMap(g2.y.add(joint.mul(-1.5)), float(0.6));
const floor = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), stone); floor.position.set(20, 0, 20); scene.add(floor);
const wall = new Mesh(new BoxGeometry(16, 4, 0.6), stone); wall.position.set(20, 2, 13.5); scene.add(wall);
for (const [x, z] of [[15.5, 15.5], [24.5, 15.5], [15, 23.5]] as const) { const p = new Mesh(new CylinderGeometry(0.42, 0.5, 4.6, 14), stone); p.position.set(x, 2.3, z); scene.add(p); }
for (let i = 0; i < 4; i++) { const s = new Mesh(new BoxGeometry(3, 0.17 * (i + 1), 0.5), stone); s.position.set(25.5, 0.085 * (i + 1), 21.6 - i * 0.5); scene.add(s); }

const bodyGeo = new CapsuleGeometry(0.3, 1, 4, 10).translate(0, 0.8, 0), dead = new MeshStandardNodeMaterial({ color: new Color(0.42, 0.36, 0.26), roughness: 0.55 }), dark = new MeshStandardNodeMaterial({ color: new Color(0.035, 0.035, 0.045), roughness: 0.8 });
const TALL = [1.03, 1, 0.94, 0.5, 1.08, 1.6, 1.8], bodies: Mesh[] = [];
for (let i = 0; i < 90; i++) { const m = new Mesh(bodyGeo, dead); m.visible = false; scene.add(m); bodies.push(m); }

const world = new RenderTarget(W, H, { type: HalfFloatType, depthTexture: new DepthTexture(W, H, FloatType) });
const effects = new RenderTarget(W, H, { type: HalfFloatType, depthBuffer: false }), both = new RenderTarget(W, H, { type: HalfFloatType, depthBuffer: false });
const near: N = uniform(camera.near), far: N = uniform(camera.far); void cameraNear; void cameraFar;
setSceneDistance(() => (perspectiveDepthToViewZ as N)((texture(world.depthTexture!, screenUV) as N).level(0).r, near, far).negate());
const joinMat = new NodeMaterial(), f: N = texture(effects.texture, screenUV), s: N = texture(world.texture, screenUV);
joinMat.fragmentNode = vec4(s.rgb.mul(f.a.oneMinus()).add(f.rgb), 1);
const join = new QuadMesh(joinMat), outMat = new NodeMaterial(), hdr: N = texture(both.texture, screenUV);
const vig: N = screenUV.sub(vec2(0.5)).length().smoothstep(0.35, 0.85).mul(0.45).oneMinus();
outMat.fragmentNode = renderOutput(vec4(hdr.rgb.add((bloom as N)(hdr, 0.32, 0.55, 0.9).rgb).mul(vig), 1), q.get('tm') === 'aces' ? ACESFilmicToneMapping : AgXToneMapping, renderer.outputColorSpace);
const out = new QuadMesh(outMat);
// Headless browsers here have WebGPU but no way to put it on a canvas, so pictures are read back from a target.
const offscreen = q.has('offscreen') ? new RenderTarget(W, H, { depthBuffer: false }) : null;

const dungeon = flatDungeon();
dungeon.lights.push({ x: 17, y: 2.15, z: 14, r: 3.4, g: 1.35, b: 0.4, radius: 9, kind: 'torch' }, { x: 23, y: 2.15, z: 14, r: 3.4, g: 1.35, b: 0.4, radius: 9, kind: 'torch' }, { x: 15.1, y: 1.3, z: 20, r: 4.5, g: 1.7, b: 0.5, radius: 9, kind: 'brazier' });
for (let i = 0; i < 5; i++) dungeon.lights.push({ x: 18.4 + i * 0.7, y: 0.32 + (i % 3) * 0.12, z: 14.2 + (i % 2) * 0.16, r: 0.5, g: 0.2, b: 0.06, radius: 3, kind: 'candle' });
const solid = new Uint8Array(40 * 40); for (let x = 12; x < 28; x++) solid[13 * 40 + x] = 1;
grid.setOccluders(solid, 40, 40, new Float32Array([15.5, 15.5, 0.45, 24.5, 15.5, 0.45, 15, 23.5, 0.45]));
for (const l of dungeon.lights) grid.add(l.x, l.y + 0.25, l.z + 0.25, l.r, l.g, l.b, l.radius, LightFlag.Flicker);
const lantern = grid.add(20, 1.4, 20, 3.4, 1.7, 0.7, 9, LightFlag.Dynamic);

const g = newGame(dungeon, flatNav(dungeon), 5), script = new Script();
const sim = new Simulation(g, [script]);
sim.init();
const view: View = { renderer, quality: QUALITY[tier], camera, scene, fxScene, lights: grid, time: uniform(0), shake() {}, focusX: 20, focusZ: 20 } as unknown as View;
const all = g.world.query(Model, Transform);
const zoom = Number(q.get('zoom') ?? 1);

let shown = 0;
async function draw(dt: number, alpha = 1) {
  const focus = script.focus;
  view.focusX = focus[0]!; view.focusZ = focus[1]!;
  const d = 25 / zoom, k = Math.cos((50 * Math.PI) / 180) * d * Math.SQRT1_2;
  camera.position.set(view.focusX + k, 0.8 + Math.sin((50 * Math.PI) / 180) * d, view.focusZ + k); camera.lookAt(view.focusX, 0.8, view.focusZ); camera.updateMatrixWorld();
  view.time.value += dt;
  let n = 0;
  for (let i = 0; i < all.count && n < bodies.length; i++) {
    const e = all.ids[i]!, m = bodies[n++]!, id = Model.id[e]!, fall = g.world.has(e, Corpse) ? Math.min(1, Corpse.t[e]! / 0.7) : 0;
    m.visible = Model.dissolve[e]! < 1; m.material = e === g.player ? dark : dead; m.position.set(Transform.x[e]!, 0.1 * fall, Transform.z[e]!); m.scale.set(id === 5 ? 1.9 : id === 6 ? 1.7 : 1, TALL[id]! * Model.scale[e]!, id === 5 ? 1.9 : id === 6 ? 1.7 : 1);
    m.rotation.set(fall * fall * 1.45, Transform.rot[e]!, 0, 'YXZ');
  }
  for (; n < bodies.length; n++) bodies[n]!.visible = false;
  if (g.player >= 0) { const k2 = 0.35 + 0.65 * (g.ps.flame / g.ps.flameMax); grid.move(lantern, Transform.x[g.player]!, 1.5, Transform.z[g.player]!); grid.level[lantern] = script.lantern * k2; }
  fxPresenter.frame(view, g, alpha, dt);
  grid.update(view.focusX, view.focusZ, view.time.value);
  (renderer.info as N).autoReset = false; renderer.info.reset();
  renderer.setRenderTarget(world); renderer.render(scene, camera);
  const before = renderer.info.render.drawCalls, tri = renderer.info.render.triangles;
  renderer.setRenderTarget(effects); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(fxScene, camera);
  const calls = renderer.info.render.drawCalls - before, tris = renderer.info.render.triangles - tri;
  renderer.setRenderTarget(both); join.render(renderer);
  renderer.setRenderTarget(offscreen); out.render(renderer);
  shown++;
  return { calls, tris };
}

await fxPresenter.init(view, g);
if (q.has('only')) { const keep = q.get('only')!.split(','); for (const r of [scene, fxScene]) for (const m of [...r.children]) if (m.name.startsWith('fx ') && !keep.includes(m.name.slice(3))) r.remove(m); }
// &layers counts how often each pixel is painted instead of painting it.
if (q.has('layers')) for (const m of fxScene.children) ((m as Mesh).material as N).fragmentNode = vec4(1, 0, 0, 0);
let info = await draw(1 / 60);
const step = 1 / 60;
const api = {
  demos: Object.keys(demos), stats: () => ({ ...info, flames: fxStats.flames, floor: fxStats.floor, arcs: fxStats.arcs, lights: grid.visible, frames: shown }),
  backend: () => ((renderer.backend as N).isWebGPUBackend ? 'webgpu' : 'webgl2'),
  start(name: string) { script.restart(sim, g, demos[name]!); fxPresenter.reset!(view, g); g.level.state = 'playing'; },
  /** Runs `seconds` of game at 60 Hz, updating effects each step but drawing only the last frame. */
  async advance(seconds: number) {
    const n = Math.max(1, Math.round(seconds * 60));
    for (let i = 0; i < n - 1; i++) { sim.step(step); fxPresenter.frame(view, g, 1, step); view.time.value += step; }
    sim.step(step); info = await draw(step);
  },
  /** The last frame as RGBA bytes in base64. */
  async picture() {
    const px = new Uint8Array((await renderer.readRenderTargetPixelsAsync(offscreen!, 0, 0, W, H)).buffer), c = new OffscreenCanvas(W, H), cx = c.getContext('2d')!, img = cx.createImageData(W, H), flip = api.backend() === 'webgl2';
    for (let y = 0; y < H; y++) img.data.set(px.subarray((flip ? H - 1 - y : y) * W * 4, ((flip ? H - 1 - y : y) + 1) * W * 4), y * W * 4);
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
    cx.putImageData(img, 0, 0);
    const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let t = '';
    for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192));
    return btoa(t);
  },
  /** Counts broken (NaN or infinite) numbers in the effects image. One is enough to blank a real screen once bloom spreads it. */
  async broken() {
    const px = await renderer.readRenderTargetPixelsAsync(effects, 0, 0, W, H) as unknown as Uint16Array; let bad = 0, peak = 0;
    for (let i = 0; i < px.length; i++) { const e = (px[i]! >> 10) & 31; if (e === 31 || (px[i]! & 0x8000 && px[i]! !== 0x8000)) bad++; else if (e > peak) peak = e; }
    return { bad, peak: 2 ** (peak - 14), texels: px.length / 4 };
  },
  /** Mean and worst number of effect layers per pixel, with &layers. */
  async layers() {
    const px = await renderer.readRenderTargetPixelsAsync(effects, 0, 0, W, H) as unknown as Uint16Array; let sum = 0, most = 0;
    for (let i = 0; i < px.length; i += 4) { const h = px[i]!, e = h >> 10, v = e === 0 ? 0 : 2 ** (e - 15) * (1 + (h & 1023) / 1024); sum += v; if (v > most) most = v; }
    return { mean: +(sum / (px.length / 4)).toFixed(2), most };
  },
  /** Bytes the presenter leaves for the collector per frame, once warm. Needs --js-flags=--expose-gc. */
  garbage(n: number) {
    const gc = (globalThis as N).gc as () => void, mem = () => (performance as N).memory.usedJSHeapSize as number;
    const reader = g.events; void reader;
    for (let i = 0; i < 120; i++) fxPresenter.frame(view, g, 1, step);
    gc(); const a = mem(); for (let i = 0; i < n; i++) fxPresenter.frame(view, g, 1, step);
    return (mem() - a) / n;
  },
  /** CPU milliseconds of one fxPresenter.frame, averaged. */
  cpu(n: number) { const t = performance.now(); for (let i = 0; i < n; i++) { sim.step(step); fxPresenter.frame(view, g, 1, step); } return (performance.now() - t) / n; },
};
(window as N).fx = api;
const play = q.get('play');
if (play) {
  api.start(play);
  let last = performance.now(), acc = 0;
  const loop = async (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; acc += dt;
    while (acc >= step) { sim.step(step); acc -= step; }
    if (script.time > script.length) api.start(play);
    info = await draw(dt, 1);
    say.textContent = `${play} ${script.time.toFixed(1)}s ${api.backend()} draws ${info.calls} flames ${fxStats.flames}\n${api.demos.join(' ')}`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
(window as N).ready = true;
