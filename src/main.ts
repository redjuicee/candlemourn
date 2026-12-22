import { RenderTarget, Scene, UnsignedByteType } from 'three/webgpu';
import { clamp } from './core/math.ts';
import { Benchmark } from './engine/benchmark.ts';
import { CameraRig } from './engine/camera.ts';
import { Characters } from './engine/characters.ts';
import { CrowdLight } from './engine/crowdlight.ts';
import { DynamicResolution } from './engine/drs.ts';
import { Dungeon } from './engine/dungeon.ts';
import { Flames } from './engine/flames.ts';
import { Input } from './engine/input.ts';
import { loadLevel } from './engine/level.ts';
import { LightFlag, LightGrid } from './engine/lights.ts';
import { Overlay, type FrameStats } from './engine/overlay.ts';
import { Pipeline } from './engine/pipeline.ts';
import { QUALITY, tierFromProbe, type Tier } from './engine/quality.ts';
import { GpuClock, createRenderer, gpuIdle, gpuProbe, keyLight } from './engine/renderer.ts';
import { Sky } from './engine/sky.ts';
import { uniform } from './engine/tsl.ts';
import type { Presenter, View } from './engine/view.ts';
import { Fighter, Model, Transform } from './game/components.ts';
import { STEP } from './game/game.ts';
import { Simulation } from './game/run.ts';
import { newGame } from './game/state.ts';
import { systems } from './game/systems.ts';
import { presenters as extras } from './presenters.ts';

const url = new URLSearchParams(location.search);
const canvas = document.getElementById('view') as HTMLCanvasElement;
const bar = document.querySelector<HTMLElement>('#loading-bar i')!, note = document.getElementById('loading-text')!;
/** Shows progress and lets the browser paint it. */
const progress = (share: number, text: string) => { bar.style.width = `${share * 100}%`; note.textContent = text; return new Promise<void>((r) => setTimeout(r, 0)); };

async function boot() {
  const still = url.has('still'), benching = url.has('bench'), seed = Number(url.get('seed') ?? 0) || (benching ? 1 : Math.floor(Math.random() * 1e6) + 1);
  const lights = new LightGrid();
  await progress(0.05, 'Finding the matches');
  const { renderer, info } = await createRenderer(canvas, lights, url.has('webgl'));

  let probe = -1;
  const asked = url.get('tier') as Tier | null, saved = asked ?? (localStorage.getItem('candlemourn.tier') as Tier | null);
  const tier: Tier = saved && saved in QUALITY ? saved : info.software ? 'low' : tierFromProbe((probe = await gpuProbe(renderer)));
  const quality = QUALITY[tier];
  lights.setPerCell(quality.lightsPerCell); lights.dynamicBudget = quality.dynamicShadowLights;

  const scene = new Scene(), fxScene = new Scene(), time = uniform(0), sky = new Sky(), rig = new CameraRig(), camera = rig.camera;
  scene.matrixWorldAutoUpdate = true;
  keyLight(scene, sky, quality);
  const pipeline = new Pipeline(renderer, quality, lights, sky, time);
  const flames = new Flames(fxScene, time, (d, z) => pipeline.softDepth(d, z)), crowd = new Characters();
  const view: View = { renderer, quality, camera, scene, fxScene, lights, time, shake: (s, t) => rig.shake(s, t), focusX: 0, focusZ: 0, pipeline, crowd, rig, flames };

  await progress(0.15, 'Digging out the stairs');
  const { dungeon, nav } = await loadLevel(url.get('scene'), seed);
  const g = newGame(dungeon, nav, seed), sim = new Simulation(g, systems);

  await progress(0.25, 'Waking the wax');
  const halls = await Dungeon.load(view, sky, flames);
  await crowd.init(view, g);
  sim.init();
  halls.init(view, g);
  const presenters: Presenter[] = [halls, crowd, ...extras];
  for (const p of extras) await p.init(view, g);
  rig.snap(dungeon.start.x, dungeon.start.z);

  // ---- sizes ----------------------------------------------------------------------------------
  let inW = 0, inH = 0;
  const drs = new DynamicResolution(quality.minScale);
  if (url.has('scale')) { drs.enabled = false; drs.scale = clamp(Number(url.get('scale')), 0.25, 1); }
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.max(1, Math.round(innerWidth * dpr)), h = Math.max(1, Math.round(innerHeight * dpr));
    const k = Math.min(1, Math.sqrt(quality.maxPixels / (w * h)));
    renderer.setSize(w, h, false);
    inW = Math.max(2, Math.round(w * k)); inH = Math.max(2, Math.round(h * k));
    pipeline.resize(inW, inH, w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize();
  let sizeChanged = false;
  addEventListener('resize', () => { sizeChanged = true; });

  // ---- frame ----------------------------------------------------------------------------------
  const input = new Input(canvas), overlay = new Overlay(), bench = new Benchmark(), clock = new GpuClock(renderer, (ms) => drs.onGpuTime(ms));
  input.blocked = benching || still;
  input.onWheel = (d) => rig.zoom(d * 1.2);
  input.onKey = (code) => { if (code === 'F3') overlay.toggle(); };
  if (url.has('debug')) overlay.toggle(true);
  const glow = new CrowdLight(lights), lantern = lights.add(0, 1.2, 0, 24, 12, 4.4, 9, LightFlag.Dynamic | LightFlag.CharacterShadows | LightFlag.Flicker), hand = new Float32Array(3), wick = new Float32Array(3);
  const everyone = g.world.query(Fighter, Model);
  const stats: FrameStats = { ms: 16.7, cpu: 0, sim: 0, gpu: -1, calls: 0, triangles: 0, memory: 0, characters: 0, pieces: 0, lights: 0, entities: 0 };
  let last = 0, bank = 0, seconds = 0;

  const simulate = (dt: number) => {
    bank += Math.min(dt, 0.1) * g.hitStop;
    g.hitStop = Math.min(1, g.hitStop + dt * 9);
    let steps = 0;
    while (bank >= STEP && steps < 5) { if (benching) bench.drive(g); sim.step(STEP); bank -= STEP; steps++; }
    if (steps === 5) bank = 0;
  };
  /** Everything between the simulation and the GPU. */
  const present = (dt: number) => {
    const alpha = clamp(bank / STEP, 0, 1);
    seconds += dt; time.value = seconds;
    rig.frame(view, g, alpha, dt, seconds);
    halls.reach = rig.reach;
    flames.begin(); glow.begin();
    for (let i = 0; i < presenters.length; i++) presenters[i]!.frame(view, g, alpha, dt);
    // The Mourner's lantern, and the wicks of the dead.
    if (g.player >= 0) {
      if (!crowd.socket(g.player, 'lantern', hand)) { hand[0] = view.focusX; hand[1] = 1.1; hand[2] = view.focusZ; }
      lights.move(lantern, hand[0]!, Math.max(1.15, hand[1]! + 0.25), hand[2]!);
      lights.radius[lantern] = g.ps.lanternRadius; lights.level[lantern] = 0.35 + 0.65 * (g.ps.flame / g.ps.flameMax);
    }
    for (let i = 0; i < everyone.count; i++) {
      const e = everyone.ids[i]!;
      if (Model.flame[e]! > 0.02 && crowd.socket(e, 'flame', wick)) { flames.put(wick[0]!, wick[1]!, wick[2]!, 0.4 * Model.scale[e]!, Model.seed[e]!, Model.flame[e]!); glow.put(wick[0]!, wick[2]!, Model.flame[e]!, view.focusX, view.focusZ); }
    }
    flames.end(); glow.end(dt);
    lights.update(view.focusX, view.focusZ, seconds);
    pipeline.setScale(drs.scale);
  };
  const draw = () => { clock.begin(); pipeline.render(scene, fxScene, camera); clock.end(); };

  // ---- warm-up --------------------------------------------------------------------------------
  // Draw every material once, at full size, behind the loading screen: pipelines compile and
  // textures upload now instead of in the middle of a fight.
  await progress(0.6, 'Warming the wax');
  for (const t of halls.textures) renderer.initTexture(t);
  lights.update(dungeon.start.x, dungeon.start.z, 0);
  rig.frame(view, g, 0, 0, 0);
  const hidden = scene.children.filter((o) => !o.visible);
  halls.showAll();
  for (const o of hidden) o.visible = true;
  await renderer.compileAsync(scene, camera);
  await progress(0.85, 'Trimming the wicks');
  for (let i = 0; i < 2; i++) { present(0); halls.showAll(); for (const o of hidden) o.visible = true; pipeline.render(scene, fxScene, camera); await gpuIdle(renderer); }
  await progress(1, 'Opening the door');

  const frame = (now: number) => {
    const ms = last ? now - last : 16.7, began = performance.now();
    last = now;
    if (sizeChanged) { sizeChanged = false; resize(); }
    if (!input.blocked) input.frame(g, camera);
    simulate(ms / 1000);
    const simmed = performance.now();
    present(Math.min(ms / 1000, 0.1));
    draw();
    const s = stats, r = renderer.info;
    s.ms = ms; s.cpu = performance.now() - began; s.sim = simmed - began; s.gpu = clock.supported ? drs.gpuMs : -1;
    s.calls = r.render.drawCalls; s.triangles = r.render.triangles; s.memory = r.memory.total; s.characters = crowd.visible; s.pieces = halls.visible; s.lights = lights.visible; s.entities = g.world.live;
    drs.update(ms, s.cpu);
    bench.record(s, drs.scale);
    overlay.frame(s, drs, quality, info, inW, inH);
  };

  /** Headless Chromium does not show WebGPU canvases, so for pictures the frame is read back and drawn into a plain canvas on top. */
  const mirror = async () => {
    const w = canvas.width, h = canvas.height, rt = new RenderTarget(w, h, { type: UnsignedByteType, depthBuffer: false });
    pipeline.mirror = rt; pipeline.render(scene, fxScene, camera); pipeline.mirror = null;
    const px = (await renderer.readRenderTargetPixelsAsync(rt, 0, 0, w, h)) as Uint8Array, row = px.length / h;
    let c = document.getElementById('mirror') as HTMLCanvasElement | null;
    if (!c) { c = document.createElement('canvas'); c.id = 'mirror'; c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none'; canvas.after(c); }
    c.width = w; c.height = h;
    const x = c.getContext('2d')!, img = x.createImageData(w, h);
    for (let y = 0; y < h; y++) img.data.set(px.subarray(y * row, y * row + w * 4), y * w * 4);
    x.putImageData(img, 0, 0);
    rt.dispose();
  };

  const api = {
    info, tier, probe, stats, drs, g, view, pipeline, rig, lights, bench, crowd, T: Transform,
    ready: true,
    /** Main-thread cost and garbage of the parts of a frame, without letting the GPU get in the way. */
    simulateOnly(n: number) { const t = performance.now(); for (let i = 0; i < n; i++) { bench.drive(g); sim.step(STEP); } return (performance.now() - t) / n; },
    presentOnly(n: number) { const t = performance.now(); for (let i = 0; i < n; i++) present(STEP); return (performance.now() - t) / n; },
    async drawOnly(n: number) { let sum = 0; for (let i = 0; i < n; i++) { present(STEP); const t = performance.now(); pipeline.render(scene, fxScene, camera); sum += performance.now() - t; await gpuIdle(renderer); } return sum / n; },
    /** For pictures (?still): plays `s` seconds without drawing, then draws one frame. */
    async advance(s: number) {
      for (let t = 0; t < s; t += STEP) { if (benching) bench.drive(g); sim.step(STEP); bank = 0; present(STEP); }
      // Two frames: the shadow cascades of the first may still use the old camera.
      for (let i = 0; i < 2; i++) { present(0); pipeline.render(scene, fxScene, camera); await gpuIdle(renderer); }
      if (info.backend === 'WebGPU') await mirror();
    },
  };
  (window as unknown as { __cm: typeof api }).__cm = api;
  document.getElementById('loading')!.classList.add('done');
  if (still) { await api.advance(0.1); return; }
  await renderer.setAnimationLoop(frame);
}

boot().catch((e: unknown) => { console.error(e); note.textContent = `The candle would not light: ${e instanceof Error ? e.message : String(e)}`; (window as unknown as { __cmError: string }).__cmError = String(e instanceof Error ? e.stack : e); });
