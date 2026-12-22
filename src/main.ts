import { RenderTarget, Scene, UnsignedByteType } from 'three/webgpu';
import { clamp } from './core/math.ts';
import { Benchmark, benchPlan, cardName, refreshRate } from './engine/benchmark.ts';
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
import { QUALITY, remembered, tierFromProbe, tooMuch, type Tier } from './engine/quality.ts';
import { GpuClock } from './engine/gpuclock.ts';
import { createRenderer, gpuIdle, gpuProbe, keyLight } from './engine/renderer.ts';
import { Sky } from './engine/sky.ts';
import { uniform } from './engine/tsl.ts';
import { CONTRACT } from './engine/verdict.ts';
import type { Presenter, View } from './engine/view.ts';
import * as components from './game/components.ts';
import { spawnEnemy, wake } from './game/enemies/index.ts';
import { spawnOsmer } from './game/enemies/osmer.ts';
import { STEP } from './game/game.ts';
import { Simulation } from './game/run.ts';
import { newGame } from './game/state.ts';
import { arenaSystems, systems } from './game/systems.ts';
import { heavyFight } from './game/systems/heavy.ts';
import { dropLoot } from './game/systems/loot.ts';
import { audioPresenter } from './audio/index.ts';
import { fxOptions, fxPresenter, setBoneSource, setSceneDistance, setWicks } from './fx/index.ts';
import { onSetting, openTitle, settings, shell, uiPresenter } from './ui/index.ts';
import { Ev, type EventReader } from './core/events.ts';

const { Fighter, Model, Transform } = components;

const url = new URLSearchParams(location.search);
const canvas = document.getElementById('view') as HTMLCanvasElement;
const title = openTitle();
/** Shows progress and lets the browser paint it. */
const progress = (share: number, text: string) => { title.progress(share, text); return new Promise<void>((r) => setTimeout(r, 0)); };

async function boot() {
  const still = url.has('still'), benching = url.has('bench'), quick = still || benching, seed = Number(url.get('seed') ?? 0) || (benching ? 1 : Math.floor(Math.random() * 1e6) + 1);
  /** The arena has no level to play: a room and a crowd of 60 that never runs out. */
  const arena = url.get('scene') === 'arena' || (benching && !url.has('scene'));
  const lights = new LightGrid();
  const plan = benchPlan(url);
  // The level is laid out by a worker, so it can start before anything is ready to draw it.
  const laying = loadLevel(arena ? 'arena' : url.get('scene'), seed);
  laying.catch(() => {});
  await progress(0.05, 'Finding the matches');
  const { renderer, info } = await createRenderer(canvas, lights, url.has('webgl'));

  let probe = -1;
  const asked = (plan?.tier ?? url.get('tier') ?? settings.quality) as string;
  const chosen = asked in QUALITY, tier: Tier = chosen ? (asked as Tier) : info.software ? 'low' : remembered(info.name, tierFromProbe((probe = await gpuProbe(renderer))));
  const quality = QUALITY[tier];
  lights.setPerCell(quality.lightsPerCell); lights.dynamicBudget = quality.dynamicShadowLights;

  const scene = new Scene(), fxScene = new Scene(), time = uniform(0), sky = new Sky(), rig = new CameraRig(), camera = rig.camera;
  scene.matrixWorldAutoUpdate = true;
  keyLight(scene, sky, quality);
  const pipeline = new Pipeline(renderer, quality, lights, sky, time);
  const flames = new Flames(fxScene, time, (d, z) => pipeline.softDepth(d, z)), crowd = new Characters(sky);
  const view: View = { renderer, quality, camera, scene, fxScene, lights, time, shake: (s, t) => rig.shake(s, t), focusX: 0, focusZ: 0, pipeline, crowd, rig, flames };

  await progress(0.15, 'Digging out the stairs');
  const { dungeon, nav } = await laying;
  const g = newGame(dungeon, nav, seed), sim = new Simulation(g, arena ? arenaSystems([heavyFight(Number(url.get('crowd') ?? 60))]) : systems);

  await progress(0.25, 'Waking the wax');
  // Sounds are made by workers, which can go on while the rest loads. They need nothing but the game.
  const sound = quick ? Promise.resolve() : Promise.resolve(audioPresenter.init(view, g)).catch((e: unknown) => { console.warn('no sound', e); });
  const halls = await Dungeon.load(view, sky, flames);
  await crowd.init(view, g);
  sim.init();
  halls.init(view, g);
  // Effects hide behind the world through the pipeline's depth, and sit on the real bones.
  setSceneDistance(() => pipeline.sceneDistance());
  const BONES = ['flame', 'lantern', 'weapon'];
  setBoneSource((e, bone, out) => crowd.socket(e, BONES[bone]!, out));
  setWicks(new Float32Array(5), 0);
  fxOptions.numbers = false; fxOptions.headLights = 0;
  shell.lootItem = (i) => g.ps.floorItems[i];
  g.commands.restart = () => location.reload();
  const extras: Presenter[] = quick && !url.has('ui') ? [fxPresenter] : [fxPresenter, uiPresenter];
  const presenters: Presenter[] = quick ? [halls, crowd, ...extras] : [halls, crowd, ...extras, audioPresenter];
  await progress(0.35, 'Tuning the wicks');
  for (const p of extras) await p.init(view, g);
  rig.snap(dungeon.start.x, dungeon.start.z);

  // ---- sizes ----------------------------------------------------------------------------------
  let inW = 0, inH = 0;
  const drs = new DynamicResolution(quality.minScale);
  drs.enabled = settings.dynamicRes;
  if (plan) drs.enabled = true;
  if (url.has('scale')) { drs.enabled = false; drs.scale = clamp(Number(url.get('scale')), 0.25, 1); }
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.max(1, Math.round(innerWidth * dpr)), h = Math.max(1, Math.round(innerHeight * dpr));
    // The speed test always draws the size the contract speaks of, whatever the window.
    const k = plan ? Math.sqrt(Math.min(quality.maxPixels, CONTRACT.pixels) / (w * h)) : Math.min(1, Math.sqrt(quality.maxPixels / (w * h)));
    renderer.setSize(w, h, false);
    inW = Math.max(2, Math.round(w * k)); inH = Math.max(2, Math.round(h * k));
    pipeline.resize(inW, inH, w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize();
  let sizeChanged = false;
  addEventListener('resize', () => { sizeChanged = true; });

  // ---- frame ----------------------------------------------------------------------------------
  const input = new Input(canvas), overlay = new Overlay(), bench = new Benchmark(), clock = new GpuClock(renderer, (ms, scale) => drs.onGpuTime(ms, scale));
  if (benching) clock.every = 1;
  input.blocked = quick;
  input.onWheel = (d) => rig.zoom(d * 1.2);
  input.onKey = (code) => { if (code === 'F3') overlay.toggle(); };
  if (url.has('debug') || settings.frameGraph) overlay.toggle(true);
  onSetting((k) => {
    if (k === 'dynamicRes') { drs.enabled = settings.dynamicRes; if (!drs.enabled) drs.scale = 1; }
    else if (k === 'frameGraph') overlay.toggle(settings.frameGraph);
  });
  const news: EventReader = g.events.reader();
  const glow = new CrowdLight(lights), lantern = lights.add(0, 1.2, 0, 60, 28, 9, 9, LightFlag.Dynamic | LightFlag.CharacterShadows | LightFlag.Flicker), hand = new Float32Array(3), wick = new Float32Array(3);
  lights.soft[lantern] = 4; lights.carried = lantern;
  const everyone = g.world.query(Fighter, Model);
  const stats: FrameStats = { ms: 16.7, cpu: 0, sim: 0, gpu: -1, calls: 0, triangles: 0, memory: 0, characters: 0, pieces: 0, lights: 0, entities: 0 };
  let last = 0, bank = 0, seconds = 0;

  const simulate = (dt: number) => {
    if (shell.paused) return;
    bank += Math.min(dt, 0.1);
    let steps = 0;
    while (bank >= STEP && steps < 5) { if (benching) bench.drive(g); sim.step(STEP); bank -= STEP; steps++; }
    if (steps === 5) bank = 0;
  };
  /** Everything between the simulation and the GPU. */
  const present = (dt: number) => {
    const alpha = clamp(bank / STEP, 0, 1);
    seconds += dt; time.value = seconds;
    while (news.next()) if (g.events.type[news.i] === Ev.Shake) rig.shake(g.events.v[news.i]! * settings.shake, g.events.w[news.i]! || 0.25);
    rig.frame(view, g, alpha, dt, seconds);
    halls.reach = rig.reach;
    flames.begin(); glow.begin();
    for (let i = 0; i < presenters.length; i++) presenters[i]!.frame(view, g, alpha, dt);
    // The Mourner's lantern, and the wicks of the dead.
    if (g.player >= 0) {
      if (!crowd.socket(g.player, 'lantern', hand)) { hand[0] = view.focusX; hand[1] = 1.1; hand[2] = view.focusZ; }
      // The light sits above the lantern and a little towards the camera: it falls on the Mourner's face and far across the floor.
      lights.move(lantern, hand[0]! + 0.3, Math.max(1.9, hand[1]! + 1), hand[2]! + 0.3);
      lights.radius[lantern] = 2.5 + g.ps.lanternRadius * 1.35; lights.level[lantern] = 0.35 + 0.65 * (g.ps.flame / g.ps.flameMax);
    }
    for (let i = 0; i < everyone.count; i++) {
      const e = everyone.ids[i]!;
      if (Model.flame[e]! > 0.02 && crowd.socket(e, 'flame', wick) && e !== g.player) { glow.put(wick[0]!, wick[2]!, Model.flame[e]!, view.focusX, view.focusZ); }
    }
    flames.end(); glow.end(dt);
    lights.update(view.focusX, view.focusZ, seconds);
    pipeline.setScale(drs.scale);
  };
  const draw = () => { clock.begin(drs.scale); pipeline.render(scene, fxScene, camera); clock.end(); };

  // ---- warm-up --------------------------------------------------------------------------------
  // Draw every material once, at full size, behind the loading screen: pipelines compile and
  // textures upload now instead of in the middle of a fight.
  await progress(0.6, 'Warming the wax');
  for (const t of halls.textures) renderer.initTexture(t);
  lights.update(dungeon.start.x, dungeon.start.z, 0);
  rig.frame(view, g, 0, 0, 0);
  // `present` hides whatever is not on screen, so this has to come after it each time.
  const showAll = () => { halls.showAll(); for (const o of scene.children) o.visible = true; for (const o of fxScene.children) o.visible = true; };
  showAll();
  // A pipeline belongs to the format it draws into, so compile for the targets the frame really uses.
  renderer.setRenderTarget(pipeline.sceneBuf.rt); await renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(pipeline.fxBuf.rt); await renderer.compileAsync(fxScene, camera);
  renderer.setRenderTarget(null);
  await progress(0.85, 'Trimming the wicks');
  for (let i = 0; i < 2; i++) { present(0); showAll(); pipeline.render(scene, fxScene, camera); await gpuIdle(renderer); }
  // A slow computer goes in without sound, which then starts when it is ready.
  await progress(0.95, 'Tuning the bells');
  await Promise.race([sound, new Promise<void>((r) => setTimeout(r, 4000))]);
  await progress(1, 'Opening the door');

  let answers = 0, drowning = 0;
  const frame = (now: number) => {
    const ms = last ? now - last : 16.7, began = performance.now();
    last = now;
    if (sizeChanged) { sizeChanged = false; resize(); }
    if (!quick) { input.blocked = shell.blocked || shell.paused; input.offUi = shell.overPanel; input.frame(g, camera); }
    simulate(ms / 1000);
    const simmed = performance.now();
    present(Math.min(ms / 1000, 0.1));
    draw();
    const s = stats, r = renderer.info;
    s.ms = ms; s.cpu = performance.now() - began; s.sim = simmed - began; s.gpu = clock.supported ? clock.last : -1;
    s.calls = r.render.drawCalls; s.triangles = r.render.triangles; s.memory = r.memory.total; s.characters = crowd.visible; s.pieces = halls.visible; s.lights = lights.visible; s.entities = g.world.live;
    drs.update(ms, s.cpu);
    // Late for ten seconds at the lowest scale, and not because of the main thread: this tier is too much for this card.
    if (!chosen && tier !== 'low' && drowning >= 0) { if (drs.scale > quality.minScale + 0.01 || ms < 20 || ms > 250 || s.cpu > 12) drowning = Math.max(0, drowning - ms / 2000); else if ((drowning += ms / 1000) > 10) { drowning = -1; tooMuch(info.name, tier); } }
    if (bench.running) { bench.record(s, drs.scale, clock.answers > answers ? clock.last : -1, sim.countEnemies(), g); answers = clock.answers; }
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

  const about = (adapter: string, hz: number) => ({ tier, adapter, backend: info.backend, software: info.software, width: canvas.width, height: canvas.height, inW, inH, hz });
  const api = {
    about, info, tier, probe, stats, drs, g, view, pipeline, sky, rig, lights, bench, crowd, T: Transform,
    ready: !still, spawnEnemy, spawnOsmer, dropLoot, wake,
    /** One step by hand, with the script of the speed test playing if asked, and a frame drawn if asked. */
    async tick(scripted: boolean, drawn: boolean) {
      if (scripted) bench.drive(g);
      sim.step(STEP); bank = 0; present(STEP);
      if (drawn) { pipeline.render(scene, fxScene, camera); await gpuIdle(renderer); }
    },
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
  (window as unknown as { candlemourn: object }).candlemourn = { g, view, components, stats, drs };
  // The door stands open behind the title: one ordinary frame of the first stair.
  if (quick) title.close(); else { present(0); draw(); await title.ready(); }
  if (still) { await api.advance(0.1); api.ready = true; return; }
  if (plan) {
    const adapter = cardName(info), hz = await refreshRate();
    bench.page(plan, g, () => about(adapter, hz), () => { void renderer.setAnimationLoop(null); });
  }
  await renderer.setAnimationLoop(frame);
}

boot().catch((e: unknown) => { console.error(e); title.fail(`The candle would not light: ${e instanceof Error ? e.message : String(e)}`); (window as unknown as { __cmError: string }).__cmError = String(e instanceof Error ? e.stack : e); });
