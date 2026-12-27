import { EVERY, roomySeed, ROOMY } from './game/data/extras.ts';
import { forced, placeOf } from './game/askedafter.ts';
import { ASKED } from './game/data/asked.ts';
import { Matrix4, RenderTarget, Scene, UnsignedByteType } from 'three/webgpu';
import { clamp } from './core/math.ts';
import { arrived, expected, ForPlayer } from './engine/arrive.ts';
import { placeAround } from './engine/around.ts';
import { Benchmark, benchPlan, cardName, refreshRate } from './engine/benchmark.ts';
import { NUDGE, nudgeOf } from './engine/bodies.ts';
import { CameraRig } from './engine/camera.ts';
import { Characters } from './engine/characters.ts';
import { CrowdLight } from './engine/crowdlight.ts';
import { setSolid } from './engine/cheap.ts';
import { DynamicResolution } from './engine/drs.ts';
import { Dungeon } from './engine/dungeon.ts';
import { fetchAhead, prepareAhead } from './engine/files.ts';
import { atBench, buy, chooseArm } from './game/jobs/longway.ts';
import { chooseAtWake, wake as candle } from './game/jobs/wake.ts';
import { Flames } from './engine/flames.ts';
import { Input } from './engine/input.ts';
import { pad, rumble } from './engine/pad.ts';
import { moments } from './engine/moments.ts';
import { photo } from './engine/photo.ts';
import { Mood } from './engine/mood.ts';
import { asksWho, forgetEverything, Keeper, load, skipsTitle } from './engine/keep.ts';
import { loadLevel } from './engine/level.ts';
import { wantsMended } from './world/furnish.ts';
import { asMended, roomOf } from './game/mending.ts';
import { LightFlag, LightGrid } from './engine/lights.ts';
import { Overlay, type FrameStats } from './engine/overlay.ts';
import { Motes } from './engine/motes.ts';
import { PassMeter } from './engine/passmeter.ts';
import { Pipeline } from './engine/pipeline.ts';
import { EASY, EASY_CROWD, EASY_FOR, hasRoom, QUALITY, remembered, tierFromProbe, tooMuch, lostCard, type Tier } from './engine/quality.ts';
import { GpuClock } from './engine/gpuclock.ts';
import { createRenderer, gpuIdle, gpuProbe, keyLight } from './engine/renderer.ts';
import { Sky } from './engine/sky.ts';
import { TURNS } from './engine/temporal.ts';
import { SCHOOL_SKY } from './engine/dawn_school.ts';
import { jobMoon, jobSky } from './engine/jobsky.ts';
import { trouble } from './engine/trouble.ts';
import { uniform } from './engine/tsl.ts';
import { CONTRACT } from './engine/verdict.ts';
import type { Presenter, View } from './engine/view.ts';
import * as components from './game/components.ts';
import { spawnEnemy, wake } from './game/enemies/index.ts';
import { spawnOsmer } from './game/enemies/osmer.ts';
import { HABITS } from './game/data/habits.ts';
import { DISH } from './engine/ground.ts';
import { moreMind } from './game/enemies/more.ts';
import { spawnHester } from './game/enemies/hester.ts';
import { boss } from './game/enemies/keepers.ts';
import { STEP } from './game/game.ts';
import { Simulation } from './game/run.ts';
import { modelsWith, PLACE_KEYS, type ModelId, AreaId, CLASS_KEYS, SkillId } from './game/ids.ts';
import { WHO } from './game/text.ts';
import { isDone, newSave, readSave, withClass, type Save } from './game/save.ts';
import { readyOpening, tellOpening, told } from './ui/story/story.ts';
import { newGame } from './game/state.ts';
import { nextArea } from './game/areas.ts';
import { leafOn } from './game/almanack.ts';
import { today } from './engine/today.ts';
import { LEAF } from './game/data/almanack.ts';
import { arenaSystems, jobFight, jobSystems, systems } from './game/systems.ts';
import { road } from './game/jobs/road.ts';
import { notice } from './game/notice/state.ts';
import { hall as burning } from './game/notice/hall.ts';
import { HALL_EDGE } from './world/hallnet.ts';
import { ROAD_EDGE } from './world/roadnet.ts';
import { fromAll, jobArea, JobId, JOB_KEYS } from './game/data/jobs.ts';
import { crown } from './game/systems/elites.ts';
import { HEAVY } from './game/data/nights.ts';
import { deadAt, fightIn, heavyFight, oddNight } from './game/systems/heavy.ts';
import { draught } from './game/draught.ts';
import { farthing, isHers } from './game/systems/farthing.ts';
import { along, offersCompany } from './game/along.ts';
import { damage } from './game/damage.ts';
import { things } from './game/systems/happenings.ts';
import { give, offer } from './game/systems/kindness.ts';
import { dropLoot } from './game/systems/loot.ts';
import { giveWays, waysNamed } from './game/ways.ts';
import { audioParts, audioPresenter } from './audio/index.ts';
import { fetchJob } from './fx/jobs.ts';
import { fxOptions, fxPresenter, setBoneSource, setSceneDistance, setWicks } from './fx/index.ts';
import { setTrails } from './fx/trails.ts';
import { leftOff } from './ui/left.ts';
import { walker } from './ui/walk.ts';
import { askWho, onSetting, openTitle, paintRest, settings, shell, uiPresenter } from './ui/index.ts';
import { Ev, type EventReader } from './core/events.ts';
import { settle, sky as overhead } from './game/weather.ts';
import { Condition } from './game/data/nights.ts';

const { Fighter, Health, Model, Motion, Transform } = components;

const url = new URLSearchParams(location.search);
const canvas = document.getElementById('view') as HTMLCanvasElement;
const title = openTitle();
/** Shows progress and lets the browser paint it. */
const progress = (share: number, text: string) => { title.progress(share, text); return new Promise<void>((r) => setTimeout(r, 0)); };

/** For pictures: &dog=0 to 6 brings Farthing, who has learned so many things; with all six he wears the second scarf. */
function withDog(s: Save, dog: string | null): Save { if (dog !== null) { const n = clamp(Math.floor(Number(dog) || 0), 0, 6); s.candles = s.candles.map(() => 1); Object.assign(s.register.counts, { 'dog.learned': n, 'dog.met': 1, 'dog.nights': n * 2, 'dog.fetched': n * 14, 'dog.petted': n * 3, ...(n > 5 ? { 'dog.scarf': 2, 'dog.scarves': 12 } : {}) }); } return s; }

async function boot() {
  // First, because a row of speed tests writes into `url` whose turn it is.
  const plan = benchPlan(url), still = url.has('still'), benching = url.has('bench'), quick = still || benching, bare = still && !benching;
  if (url.has('habits')) HABITS.open = url.get('habits') !== '0';
  if (url.has('dish')) DISH.on = url.get('dish') !== '0';
  /** The arena has no level to play: a room and a crowd of 60 that never runs out. */
  const arena = url.get('scene') === 'arena' || (benching && !url.has('scene'));
  // A night is kept only when somebody plays it: not for pictures, not for the speed test, not in the arena.
  // Until it is finished it is the same abbey each time.
  const keeps = !quick && !arena, had = keeps ? load(url.has('fresh')) : null, first = keeps && !url.has('class') && asksWho(had);
  // Any of the five can be asked for by number or name: ?class=ringer.
  const wanted = url.get('class') ?? '', named = (CLASS_KEYS as readonly string[]).indexOf(wanted), asClass = named >= 0 ? named : Number(wanted) || 0;
  const kept = keeps && url.has('class') ? withClass(had ?? newSave(0), asClass) : had, fixed = Number(url.get('seed') ?? 0) || (benching ? 1 : kept?.seed || 0);
  // Tonight's place is in the save. ?area=weir or ?area=field asks for one, to look at or to play.
  // Somebody who was asked after, by number, 0 to 14, in the place where they are: ?asked=3.
  if (/^\d+$/.test(url.get('asked') ?? '')) forced.who = clamp(Number(url.get('asked')), 0, ASKED.length - 1);
  const place = forced.who >= 0 ? placeOf(forced.who) : (PLACE_KEYS as readonly string[]).indexOf(url.get('area') ?? '');
  // ?notice goes to the Night of the Notice. A small job is in the save too; ?job=toll goes straight there, and &round=3 to a heavier one.
  const work = url.has('notice') ? JobId.Notice : JOB_KEYS.indexOf((url.get('job') || '-') as 'toll'), job = work > 0 ? { id: work, round: clamp(Number(url.get('round')) || 1, 1, 3), seed: 0 } : kept?.job ?? null, jobSeed = job ? job.seed || Number(url.get('seed') ?? 0) || Math.floor(Math.random() * 1e6) + 1 : 0, area = job ? (job.id === JobId.Home && place >= 0 ? place : jobArea(job.id, jobSeed, kept?.candles)) : place >= 0 ? place : kept?.run.area ?? 0;
  // From the third night in a place on there may be a room that was not there before (data/extras.ts); it goes by the seed. ?seed=3&rooms has them at once.
  const seed = fixed ? fixed + (url.has('rooms') && fixed < ROOMY ? ROOMY + EVERY : 0) : roomySeed(Math.floor(Math.random() * 1e6) + 1, kept?.candles[area] ?? 0);
  // The speed test in one of the other places happens in a hall of it: ?bench=heavy&area=weir, and &at=towpath for another hall; in the abbey only with &at=.
  const hall = benching && (area > 0 || job !== null || url.has('at')) && !url.has('scene');
  const lights = new LightGrid();
  // Pictures and tests can ask for a later night: ?still&night=3. And for the Late House as it is when some or all of it has been seen to: &house=all, &house=half, &house=cat,table.2.
  const withJob = <T extends object | null>(s: T): T => (s && job ? { ...s, job } : s), late = quick ? Number(url.get('night')) || 1 : 1;
  const asIf = quick && url.has('house') ? asMended(url.get('house')!) : null, early = quick ? readSave(JSON.stringify({ v: 2, cls: asClass, night: late, nightsDone: late - 1, ...(asIf ? { register: asIf.register } : {}) })) : null;
  if (early && asIf?.candles) early.candles = asIf.candles;
  if (early) withDog(early, url.get('dog'));
  const begun = withJob(quick ? early : kept ?? (asClass > 0 || job ? newSave(asClass) : null));
  // Tonight's weather, before anything asks what to make. A picture or a speed test has the place's own face unless it asks: &weather=1 or 2.
  const board = begun?.run.notice, changes = (c: number | undefined) => c === Condition.noMoon || c === Condition.fog;
  settle(seed, area, { candles: begun?.candles ?? [], done: begun !== null && isDone(begun), busy: quick || arena || job !== null || changes(board?.condition) || changes(board?.with) }, /^[012]$/.test(url.get('weather') ?? '') && !job ? Number(url.get('weather')) : -1);
  // The level is laid out by a worker, so it can start before anything is ready to draw it.
  const laying = loadLevel(arena && !hall ? 'arena' : url.get('scene'), job ? jobSeed : seed, area, job?.id, roomOf(begun ?? newSave(0)));
  laying.catch(() => {});
  const jobArt = fetchJob(job?.id ?? 0); jobArt.catch(() => {});
  await progress(0.05, 'Finding the matches');
  const { renderer, info } = await createRenderer(canvas, lights, url.has('webgl'));
  // The driver was updated, the laptop switched cards, or the card ran out of memory. Nothing drawn before survives that.
  renderer.onDeviceLost = (why: unknown) => {
    console.error('graphics device lost', why);
    void renderer.setAnimationLoop(null); shell.paused = true;
    trouble(`Your graphics card stopped answering, so the picture went out. The night starts again from the first stair.${lostCard(info.name, picked) ? ' It was the second time, so the picture will be simpler from now on.' : ''}`);
  };
  /** The tier that the card was given, if nobody chose it: known a little later, and the card may be lost before. */
  let picked: Tier | null = null;

  let probe = -1;
  const asked = (plan?.tier ?? url.get('tier') ?? settings.quality) as string;
  const chosen = asked in QUALITY, tier: Tier = chosen ? (asked as Tier) : info.software ? 'low' : remembered(info.name, tierFromProbe((probe = await gpuProbe(renderer))));
  // The speed test tells what the card was measured at when a tier is picked for it, so that the lines can be set by real cards.
  if (plan && probe < 0 && !info.software) probe = await gpuProbe(renderer);
  const quality = QUALITY[tier];
  if (!chosen) picked = tier;
  lights.setPerCell(quality.lightsPerCell); lights.dynamicBudget = quality.dynamicShadowLights;

  const scene = new Scene(), fxScene = new Scene(), time = uniform(0), sky = new Sky(job?.id === JobId.Home ? ROAD_EDGE : job?.id === JobId.Notice ? HALL_EDGE : undefined), rig = new CameraRig(), camera = rig.camera;
  scene.matrixWorldAutoUpdate = true;
  if (area === AreaId.Field) sky.evening(jobMoon(job?.id ?? 0));
  sky.river = area === AreaId.Weir; sky.vault = area === AreaId.Abbey || sky.river;
  if (area === AreaId.School && !job) { sky.vault = true; sky.own = SCHOOL_SKY; }
  if (area === AreaId.Snow) sky.moonlit();
  const jobs = jobSky(job?.id ?? 0, area as AreaId); if (jobs) { sky.vault = true; sky.own = jobs; }
  setSolid(quality); keyLight(scene, sky, quality, lights);
  const pipeline = new Pipeline(renderer, quality, lights, sky, time);
  const flames = new Flames(fxScene, time, (d, z) => pipeline.softDepth(d, z)), crowd = new Characters(sky);
  const view: View = { renderer, quality, camera, scene, fxScene, lights, time, shake: (s, t) => rig.shake(s, t), focusX: 0, focusZ: 0, pipeline, crowd, rig, flames };

  await progress(0.15, job ? 'Going out to earn a penny' : ['Digging out the stairs', 'Going down to the river', 'Going out to the Long Field', 'Crossing by the ferry', 'Going up the lane'][area]!);
  const { dungeon, nav } = await laying;
  if (hall) fightIn(dungeon, url.get('at'));
  // 76 alive keep 62 inside the picture on average: the contract speaks of 60 on the screen, not of 60 somewhere.
  const g = newGame(dungeon, nav, seed, begun), sim = new Simulation(g, arena ? (hall && job ? jobFight : arenaSystems)([heavyFight(Number(url.get('crowd') ?? (benching ? 76 : 60)), 5, benching ? 7.5 : 9.5), ...(url.has('odd') ? [oddNight(url.get('odd') === 'few')] : [])]) : job ? jobSystems : systems);

  g.run.area = area;
  // Skills done the other way, all opened: &ways=right,q,w,e,r.
  if (quick && url.has('ways')) { giveWays(g); g.home.ways = waysNamed(url.get('ways')!); }
  // One of the others along: &with=ringer.
  if (quick && url.has('with')) { const w = (CLASS_KEYS as readonly string[]).indexOf(url.get('with')!); if (w !== g.ps.cls) g.run.with = w; }
  // And with something on the scale: &heavy=5.
  if (quick) g.run.heavy = Math.max(0, Math.min(HEAVY.most, Math.floor(Number(url.get('heavy')) || 0)));

  await progress(0.25, 'Waking the wax');
  // Sounds are made by workers, which can go on while the rest loads. They need nothing but the game.
  // The speed test has the sound and the interface too: a player's main thread carries both.
  const sound = bare ? Promise.resolve() : Promise.resolve(audioPresenter.init(view, g)).catch((e: unknown) => { console.warn('no sound', e); });
  // On a slow line, say how much has come so far.
  const waited = performance.now(), count = setInterval(() => {
    const all = expected() / 1e6, here = arrived() / 1e6;
    if (all > 1 && performance.now() - waited > 1500) title.progress(0.25 + 0.1 * (here / all), here < all ? `Carrying it all down the stairs, ${here.toFixed(0)} of ${all.toFixed(0)} MB` : 'Waking the wax');
  }, 400);
  // Whoever is not on the first stair comes behind the title, unless there is none.
  crowd.behind = !quick && !fromAll(g.run.job, g.run.area);
  const [halls] = await Promise.all([Dungeon.load(view, sky, flames, area, wantsMended(dungeon)), crowd.init(view, g), sky.around.load(placeAround(area, job?.id ?? 0), !!dungeon.home, quick)]).finally(() => clearInterval(count));
  sim.init();
  halls.init(view, g);
  // Effects hide behind the world through the pipeline's depth, and sit on the real bones.
  setSceneDistance(() => pipeline.sceneDistance()); setTrails(pipeline);
  const motes = (sky.vault || sky.rays) && quality.motes > 0 ? new Motes(view, sky) : null;
  const BONES = ['flame', 'lantern', 'weapon'];
  setBoneSource((e, bone, out) => crowd.socket(e, BONES[bone]!, out) || (bone === 1 && crowd.socket(e, 'lamp', out)));
  setWicks(new Float32Array(5), 0);
  fxOptions.numbers = false; fxOptions.headLights = 0;
  shell.lootItem = (i) => g.ps.floorItems[i];
  g.commands.restart = g.commands.nextNight = g.commands.toJob = () => location.reload();
  const keeper = keeps ? new Keeper(g) : null;
  prepareAhead(area, isHers(g.home.candles));
  /** Where the next night may be: what hangs on her nail, or the next stair once this candle is out. Its files come while she reads. */
  let ahead = area;
  let leafed = -1;
  const lookAhead = () => {
    if (leafed < 0 && g.home.picked === LEAF) leafed = leafOn(today(), g.home.candles).area; // alloc-ok: once in a night, when she says she will take the almanack's
    const picked = g.home.picked >= 0 ? g.home.board[g.home.picked] : null, next = picked ? picked.area : g.home.picked === LEAF ? leafed : g.level.state === 'ended' ? nextArea(g) : area;
    if (next !== ahead) { ahead = next; if (next !== area) fetchAhead(next); }
  };
  if (keeper) { shell.forget = forgetEverything; shell.becomes = (cls) => keeper.becomes(cls); }
  const extras: Presenter[] = bare && !url.has('ui') ? [fxPresenter] : [fxPresenter, uiPresenter];
  const presenters: Presenter[] = bare ? [halls, crowd, ...extras] : [halls, crowd, ...extras, audioPresenter];
  await progress(0.35, 'Tuning the wicks');
  await jobArt;
  for (const p of extras) await p.init(view, g);
  walker.listen();
  // For a picture or a count everything is there from the start. A player goes in first, and the rest comes behind.
  if (quick) { const now = async () => {}; await Promise.all([halls.settle(), halls.sharpen(), halls.tint(now), crowd.finish(view, now), fxPresenter.finish(view, now), extras.includes(uiPresenter) && paintRest(g)]); }
  rig.snap(Transform.x[g.player] ?? dungeon.start.x, Transform.z[g.player] ?? dungeon.start.z);

  // ---- sizes ----------------------------------------------------------------------------------
  let inW = 0, inH = 0, spread = 1;
  const drs = new DynamicResolution(pipeline.ladder.close(quality.minScale));
  drs.enabled = settings.dynamicRes; drs.easyMs = EASY[tier];
  if (plan) drs.enabled = true;
  // For pictures: &scale=0.6 is the size, &rung=5 how much has gone from the ladder.
  if (url.has('scale') || url.has('rung')) { drs.enabled = false; pipeline.ladder.hold(clamp(Number(url.get('scale') ?? 1), 0.25, 1), Math.max(0, Number(url.get('rung')) || 0)); }
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2), most = 8192 / Math.max(innerWidth * dpr, innerHeight * dpr, 8192), w = Math.max(16, Math.round(innerWidth * dpr * most)), h = Math.max(16, Math.round(innerHeight * dpr * most));
    // The speed test always draws the size the contract speaks of, whatever the window.
    const k = plan ? Math.sqrt(Math.min(quality.maxPixels, CONTRACT.pixels) / (w * h)) : Math.min(1, Math.sqrt(quality.maxPixels / (w * h)));
    renderer.setSize(w, h, false);
    // A window much taller or wider than usual still shows enough floor on every side to see a blow coming.
    const shape = w / h;
    camera.fov = 2 * Math.atan(Math.tan((16 * Math.PI) / 180) * clamp(1.25 / shape, 1, 1.9)) * (180 / Math.PI);
    spread = Math.max(1, shape / 1.9, clamp(1.25 / shape, 1, 1.9));
    inW = Math.max(2, Math.round(w * k)); inH = Math.max(2, Math.round(h * k));
    pipeline.resize(inW, inH, w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  resize();
  // New targets cost tens of milliseconds, so while an edge is being dragged they are made a few times a second and not every frame.
  let resizeAt = 0, resized = 0;
  const reshape = () => { const now = performance.now(); resizeAt = Math.max(1, Math.min(now + 90, Math.max(now, resized + 300))); };
  addEventListener('resize', reshape);
  // Moving to a screen with another scaling changes the pixels without changing the window.
  const watchPixels = () => { matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { reshape(); watchPixels(); }, { once: true }); };
  watchPixels();

  // ---- frame ----------------------------------------------------------------------------------
  const input = new Input(canvas), overlay = new Overlay(), bench = new Benchmark(), clock = new GpuClock(renderer, (ms, scale) => drs.onGpuTime(ms, scale));
  if (benching) clock.every = 1;
  /** Every pass by its time on the card, under the result of ?bench=heavy, with ?cost anywhere else, and as `__cm.meter` (engine/passmeter.ts). &cost=0: without. */
  const meter = url.get('cost') !== '0' && (url.has('cost') || (plan?.mode === 'heavy' && !still && info.backend === 'WebGPU')) ? new PassMeter(renderer, (t) => (t === pipeline.sceneBuf.rt ? 'scene' : t === pipeline.fxBuf.rt ? 'effects' : t?.texture.name || 'another')) : null;
  input.blocked = quick;
  input.onWheel = (d) => rig.zoom(d * 1.2);
  shell.photo = () => { if (!shell.page && !shell.paused && !g.ps.dead) { photo.enter(rig); shell.paused = true; } };
  input.onAct = (what) => shell.act?.(what) ?? false;
  input.onKey = (code) => { if (code === 'F3') overlay.toggle(); };
  if (url.has('debug') || settings.frameGraph) overlay.toggle(true);
  pipeline.streaks = settings.motionBlur; pipeline.eye.off = still;
  onSetting((k) => {
    if (k === 'motionBlur') pipeline.streaks = settings.motionBlur;
    if (k === 'dynamicRes') { drs.enabled = settings.dynamicRes; if (!drs.enabled) drs.scale = 1; }
    else if (k === 'frameGraph') overlay.toggle(settings.frameGraph);
  });
  const news: EventReader = g.events.reader(), mood = new Mood(); { const d = Number(url.get('dawn') ?? NaN); if (quick && d >= 0 && d <= 1) { mood.dawn = d; mood.held = true; } }
  /** Her lantern's light; what she carries changes it a little (engine/worn.ts). */
  const LAMP = [60, 28, 9] as const;
  const glow = new CrowdLight(lights), lantern = lights.add(0, 1.2, 0, LAMP[0], LAMP[1], LAMP[2], 9, LightFlag.Dynamic | LightFlag.CharacterShadows | LightFlag.Flicker), hand = new Float32Array(3);
  lights.soft[lantern] = 4; lights.carried = lantern;
  const everyone = g.world.query(Fighter, Model);
  const stats: FrameStats = { ms: 16.7, cpu: 0, sim: 0, gpu: -1, calls: 0, triangles: 0, memory: 0, characters: 0, pieces: 0, lights: 0, entities: 0 };
  // The loop's own numbers live in an array: a fraction in a variable that functions share is a new heap object at every change.
  const T_LAST = 0, T_BANK = 1, T_SECONDS = 2, clockwork = new Float64Array(3);

  const simulate = (dt: number) => {
    // Whoever stands there and is still on the way (engine/characters.ts): nothing moves until they are here.
    if (shell.paused || crowd.lacks(g)) return;
    // The speed test keeps its pace, or its seconds would not be those of the last one.
    let bank = clockwork[T_BANK]! + (benching ? Math.min(dt, 0.1) : moments.clock(Math.min(dt, 0.1))), steps = 0;
    while (bank >= STEP && steps < 5) { if (benching) bench.drive(g); sim.step(STEP); bank -= STEP; steps++; }
    clockwork[T_BANK] = steps === 5 ? 0 : bank;
  };
  /** How many of the living dead stand inside the picture, by the camera of this frame. `foes`: without whoever walks with her. */
  const eye = new Matrix4(), inPicture = (foes = false) => {
    const m = eye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
    let n = 0;
    for (let i = 0; i < everyone.count; i++) {
      const e = everyone.ids[i]!, x = Transform.x[e]!, z = Transform.z[e]!;
      if (e === g.player || Model.hidden[e] || Health.hp[e]! <= 0 || (foes && Fighter.side[e] === Fighter.side[g.player])) continue;
      const w = m[3]! * x + m[7]! + m[11]! * z + m[15]!;
      if (Math.abs(m[0]! * x + m[4]! + m[8]! * z + m[12]!) < w && Math.abs(m[1]! * x + m[5]! + m[9]! * z + m[13]!) < w) n++;
    }
    return n;
  };
  /** Everything between the simulation and the GPU. */
  const present = (dt: number) => {
    const alpha = clamp(clockwork[T_BANK]! / STEP, 0, 1), seconds = (clockwork[T_SECONDS] = clockwork[T_SECONDS]! + dt);
    time.value = seconds;
    while (news.next()) {
      const i = news.i, ev = g.events, type = ev.type[i]!;
      if (type === Ev.Shake) rig.shake(ev.v[i]! * settings.shake, ev.w[i]! || 0.25);
      else if (type === Ev.Hit && ev.b[i] === g.player && ev.a[i] !== g.player) { rig.nudge(ev.dx[i]!, ev.dz[i]!, nudgeOf(ev.c[i]!) * settings.shake); if (pad.used) shakeHands(0.1, 0.35, 60); }
      else if (type === Ev.Hit && pad.used && ev.a[i] === g.player) shakeHands(0.35 + 2 * ev.v[i]! / Math.max(1, Health.max[g.player]!), 0.3, 160);
      else if (type === Ev.Death && ev.b[i] === g.player && ev.a[i] !== g.player) rig.nudge(ev.dx[i]!, ev.dz[i]!, NUDGE.last * settings.shake);
    }
    if (!shell.paused) moments.frame(g, dt, settings.reducedFlashes || settings.shake === 0);
    mood.before(g, rig, dt, settings.reducedFlashes); mood.lift = moments.lift;
    rig.frame(view, g, alpha, dt, seconds);
    halls.reach = rig.reach * spread;
    flames.begin(); glow.begin(view.focusX, view.focusZ);
    for (let i = 0; i < presenters.length; i++) presenters[i]!.frame(view, g, alpha, dt);
    // The lantern of whoever is out, and the wicks of the dead.
    if (g.player >= 0) {
      if (!crowd.socket(g.player, 'lantern', hand)) { hand[0] = view.focusX; hand[1] = 1.1; hand[2] = view.focusZ; }
      // The light sits above the lantern and a little towards the camera: it falls on the Mourner's face and far across the floor.
      lights.move(lantern, hand[0]! + 0.3, Math.max(1.9, hand[1]! + 1), hand[2]! + 0.3);
      { const { r, g: green, b } = crowd.lamp.value; lights.r[lantern] = LAMP[0] * r; lights.g[lantern] = LAMP[1] * green; lights.b[lantern] = LAMP[2] * b; }
      lights.radius[lantern] = 2.5 + g.ps.lanternRadius * 1.35; lights.level[lantern] = (0.35 + 0.65 * (g.ps.flame / g.ps.flameMax)) * mood.lantern * (g.home.inside ? 1 : 1 - 0.8 * draught.k);
    }
    for (let i = 0; i < everyone.count; i++) {
      const e = everyone.ids[i]!;
      if (Model.flame[e]! > 0.02 && e !== g.player && crowd.socket(e, 'flame', glow.at)) glow.put(e);
    }
    flames.end(); glow.end(dt);
    mood.after(pipeline, sky, rig, settings.reducedFlashes);
    motes?.frame(view.focusX, view.focusZ, !g.home.inside);
    lights.update(view.focusX, view.focusZ, seconds);
    const room = photo.on ? 1 : drs.scale; pipeline.room = room; pipeline.ladder.frame(room, dt, photo.on || drs.asking); pipeline.setScale(pipeline.ladder.size);
  };
  /** In the hands what the picture does: as strong as the shaking is set to, and not at all when it is switched off. */
  const shakeHands = (heavy: number, light: number, ms: number) => { if (settings.rumble) rumble(heavy * settings.shake, light * settings.shake, ms); };
  const draw = () => { clock.begin(drs.scale); meter?.begin(); pipeline.render(scene, fxScene, camera); meter?.end(); clock.end(); };

  // ---- warm-up --------------------------------------------------------------------------------
  // Draw every material once, at full size, behind the loading screen: pipelines compile and
  // textures upload now instead of in the middle of a fight.
  const bared = still && url.has('show') ? await import('./engine/laidbare.ts') : null; if (bared && url.get('show') !== 'layers') bared.layBare(url.get('show')!, scene, pipeline, renderer);
  await progress(0.6, keeps && !had ? 'Warming the wax. The first time takes longest.' : 'Warming the wax');
  for (const t of halls.textures) renderer.initTexture(t);
  lights.update(dungeon.start.x, dungeon.start.z, 0);
  rig.frame(view, g, 0, 0, 0);
  // `present` hides whatever is not on screen, so this has to come after it each time.
  const showAll = () => { halls.showAll(); crowd.showAll(); for (const o of scene.children) o.visible = true; for (const o of fxScene.children) o.visible = true; for (const o of pipeline.moving.children) o.visible = true; };
  showAll();
  // A pipeline belongs to the format it draws into, so compile for the targets the frame really uses.
  // What `compileAsync` makes has a depth buffer or none as the window has (three 0.188), not as the target has: without this the largest
  // pipelines came out wrong, were never used, and were all made a second time by the first picture, where nothing else can go on meanwhile.
  renderer.depth = true;
  renderer.setRenderTarget(pipeline.sceneBuf.rt); renderer.setMRT(pipeline.tells); await renderer.compileAsync(scene, camera); renderer.setMRT(null);
  renderer.setRenderTarget(pipeline.waysTarget); await renderer.compileAsync(pipeline.moving, camera);
  renderer.depth = false;
  renderer.setRenderTarget(pipeline.fxBuf.rt); await renderer.compileAsync(fxScene, camera);
  renderer.setRenderTarget(null);
  await progress(0.85, 'Trimming the wicks');
  for (let i = 0; i < 2; i++) { present(0); showAll(); pipeline.render(scene, fxScene, camera); await gpuIdle(renderer); }
  // A slow computer goes in without sound, which then starts when it is ready.
  await progress(0.95, 'Tuning the bells');
  // The mix itself has to stand first: building it costs too much for the middle of a night.
  if (!bare) await Promise.race([audioParts.built, new Promise<void>((r) => setTimeout(r, 15000))]);
  // Somebody still has to press the button, and that takes about as long as the last sounds do.
  await Promise.race([sound, new Promise<void>((r) => setTimeout(r, quick ? 4000 : 800))]);
  await progress(1, 'Opening the door');

  let answers = 0, written = false;
  const frame = (now: number) => {
    const last = clockwork[T_LAST]!, ms = last ? now - last : 16.7, began = performance.now();
    clockwork[T_LAST] = now;
    if (resizeAt > 0 && began >= resizeAt) { resizeAt = 0; resized = began; resize(); }
    if (!quick) { input.blocked = shell.blocked || shell.paused || (pad.used && shell.page); input.offUi = shell.overPanel; input.paged = shell.page; if (pad.used) walker.asked(now); input.frame(g, camera, now); }
    simulate(ms / 1000);
    if (keeper) { keeper.frame(now); lookAhead(); }
    const simmed = performance.now();
    present(photo.on ? 0 : Math.min(ms / 1000, 0.1));
    pipeline.eyes.still = photo.on;
    draw(); photo.drawn(canvas);
    const s = stats, r = renderer.info;
    s.ms = ms; s.cpu = performance.now() - began; s.sim = simmed - began; s.gpu = clock.supported ? clock.last : -1;
    s.calls = r.render.drawCalls; s.triangles = r.render.triangles; s.memory = r.memory.total; s.characters = crowd.visible; s.pieces = halls.visible; s.lights = lights.visible; s.entities = g.world.live;
    if (photo.on) return;
    drs.update(ms, s.cpu);
    // Ten seconds of a load the lowest scale can't hold: this tier is too much for this card.
    if (!chosen && !written && tier !== 'low' && drs.drowned > 10) { written = true; tooMuch(info.name, tier); }
    // And three minutes of fights that cost it next to nothing: it can have a better one the next time.
    drs.busy = crowd.visible > EASY_CROWD; if (!chosen && drs.easy > EASY_FOR) { drs.easyMs = drs.easy = 0; hasRoom(info.name, tier); }
    if (bench.running) { bench.record(s, pipeline.ladder.size, clock.answers > answers ? clock.last : -1, sim.countBodies(), inPicture(), g); answers = clock.answers; }
    overlay.frame(s, pipeline.ladder, quality, info, inW, inH);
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

  /** Whether the sound really runs. A browser may keep it asleep until somebody presses something. */
  const sounding = () => audioParts.stage?.mixer.ctx.state === 'running';
  const about = (adapter: string, hz: number) => ({ place: PLACE_KEYS[area]!, who: CLASS_KEYS[g.ps.cls]!, sound: sounding(), probe, tier, adapter, backend: info.backend, software: info.software, width: canvas.width, height: canvas.height, inW, inH, hz });
  const api = {
    about, info, tier, probe, stats, meter, drs, g, view, pipeline, sky, mood, rig, lights, bench, crowd, T: Transform, H: Health,
    ready: !still, weather: overhead, slam: SkillId.TollSlam, inPicture, dead: deadAt(area), keeper: () => boss(g), more: moreMind, spawnEnemy, presenters, spawnOsmer, spawnHester, dropLoot, wake, crown, give, offer, aside: things, moments, farthing, along, damage, candle, chooseAtWake, road, hall: burning, notice, F: components.Fighter, longway: { chooseArm, atBench, buy },
    /** One step by hand, with the script of the speed test playing if asked, and a frame drawn if asked. */
    async tick(scripted: boolean, drawn: boolean) {
      if (scripted) bench.drive(g);
      sim.step(STEP); clockwork[T_BANK] = 0; present(STEP);
      if (drawn) { pipeline.eyes.still = false; pipeline.render(scene, fxScene, camera); await gpuIdle(renderer); }
    },
    /** The window has another size and nothing runs that would notice: for bench/places.mjs. */
    resize,
    /** One step alone, for bench/spikes.mjs. */
    stepOnly() { sim.step(STEP); clockwork[T_BANK] = 0; },
    /** Main-thread cost and garbage of the parts of a frame, without letting the GPU get in the way. */
    simulateOnly(n: number) { const t = performance.now(); for (let i = 0; i < n; i++) { bench.drive(g); sim.step(STEP); } return (performance.now() - t) / n; },
    /** A whole frame but for the drawing: one step of the fight, then everything that shows, writes and sounds it. */
    /** `between`: pictures fall between two steps, as they do on any screen, and not on them, where every fraction of a step is a round nought. */
    playOnly(n: number, between = false) { const t = performance.now(); for (let i = 0; i < n; i++) { bench.drive(g); sim.step(STEP); if (between) clockwork[T_BANK] = STEP * ((i * 0.381966) % 1); present(STEP); } clockwork[T_BANK] = 0; return (performance.now() - t) / n; },
    presentOnly(n: number) { const t = performance.now(); for (let i = 0; i < n; i++) present(STEP); return (performance.now() - t) / n; },
    async drawOnly(n: number) { let sum = 0; for (let i = 0; i < n; i++) { present(STEP); const t = performance.now(); pipeline.render(scene, fxScene, camera); sum += performance.now() - t; await gpuIdle(renderer); } return sum / n; },
    /** For pictures (?still): plays `s` seconds without drawing, then draws the same moment until nothing of it changes any more: 16 times, or as often as asked (?turns=4 is quicker and rougher). */
    async advance(s: number, turns = clamp(Number(url.get('turns') ?? TURNS), 2, TURNS)) {
      for (let t = 0; t < s; t += STEP) { if (benching) bench.drive(g); sim.step(STEP); clockwork[T_BANK] = 0; present(STEP); }
      // At least two frames: the shadow cascades of the first may still use the old camera.
      pipeline.eyes.still = true; pipeline.eyes.cut();
      for (let i = 0; i < turns; i++) { present(0); pipeline.render(scene, fxScene, camera); await gpuIdle(renderer); }
      if (info.backend === 'WebGPU') await mirror();
    },
  };
  (window as unknown as { __cm: typeof api }).__cm = api; if (bared) Object.assign(api, { layers: bared.layersOf(renderer, (halls as unknown as { surfaces: Parameters<typeof bared.layersOf>[1] }).surfaces) });
  (window as unknown as { candlemourn: object }).candlemourn = { g, view, components, stats, drs };
  if (benching) window.dispatchEvent(new Event('pointerdown'));
  /** Set once she has gone in: until then nothing is in anybody's way. */
  let out = false;
  /** A moment in which a frame may be long: behind the title, at home, with a page up, or while none of the dead is in the picture. Or when everything waits for it. After half a minute without one it is done all the same, then a piece every four seconds, or somebody who always has one of them about would never get the rest. */
  let patience = 30000;
  const calm = async () => {
    for (const from = performance.now(); out && !(g.home.inside || shell.paused || shell.page || inPicture(true) === 0 || crowd.lacks(g));) { if (performance.now() - from > patience) { patience = 4000; return; } await new Promise<void>((r) => setTimeout(r, 200)); }
    patience = 30000;
  };
  /** Draws whoever has just come once, out of sight, so that nothing is made later: the frame after it is the one that is seen. */
  const once = async (who: readonly ModelId[]) => { await calm(); present(0); crowd.showThese(who); pipeline.render(scene, fxScene, camera); present(0); draw(); await gpuIdle(renderer); };
  /** One of the six who was not played: only when somebody is picked, or looked at for a while. */
  const bring = async (cls: number) => { if (crowd.has(cls)) return; await crowd.hero(view, cls); await once(modelsWith(cls)); void behind.then(() => crowd.finish(view, calm)); };
  /** All that comes behind the open door. Never rejects. */
  let behind: Promise<void> = Promise.resolve();
  // Somebody at the long table says yes: their body comes while the page is up, and is drawn once behind it.
  shell.fetches = async (cls) => { crowd.along = cls; await bring(cls); };
  // And before that, while she stands about at home and somebody might be asked: one body after another, each in a moment in which nothing goes on.
  let coming = false;
  const quietly = setInterval(() => {
    if (still || benching || g.run.with >= 0) { clearInterval(quietly); return; }
    if (coming || !g.home.inside || g.home.passing > 0 || document.hidden || !offersCompany(g) || Motion.vx[g.player]! ** 2 + Motion.vz[g.player]! ** 2 > 0.1) return;
    const cls = CLASS_KEYS.findIndex((_, c) => c !== g.ps.cls && !crowd.has(c));
    if (cls < 0) { clearInterval(quietly); return; }
    coming = true; crowd.guests = true; bring(cls).catch(() => { /* asked for once more when they are wanted */ }).finally(() => { coming = false; crowd.guests = false; });
  }, 700);
  // The door stands open behind the title: one ordinary frame of the first stair.
  if (quick) title.close(); else {
    present(0); draw();
    // Behind the title, one thing after the other, what is needed soonest first (engine/files.ts): the stone as a picture shows it, which is there before anybody goes in; the
    // dead of the next rooms; then the finer half of whoever and whatever stands here already; then the house, the guests and who keeps the candle; then the pictures of the pages.
    const stone = halls.settle();
    const come = async (who: ModelId[]) => {
      for (let go = 0; who.length; go++) try { return await crowd.rest(view, who, () => once(who)); } catch (e) { if (go === 3) { trouble(e instanceof ForPlayer ? e.message : 'Part of the game did not arrive. Check your connection, then try again.'); throw e; } await new Promise<void>((r) => setTimeout(r, 3000)); }
    };
    behind = (async () => {
      await stone; if (first) void paintRest(g, true);
      const [soon, later] = crowd.behind ? crowd.later(g) : [[], []];
      await come(soon!); await crowd.finish(view, calm); await fxPresenter.finish(view, calm); await halls.tint(calm); await come(later!);
      await halls.sharpen(true); await paintRest(g);
    })().catch((e: unknown) => console.warn('not everything came behind the door', e));
    // Whoever is looked at on the page of the six for a moment is sent for; whoever is picked is waited for.
    let eyed = 0; shell.eyes = (cls) => { clearTimeout(eyed); if (!out) eyed = setTimeout(() => { bring(cls).catch(() => { /* asked for once more when they are picked */ }); }, 500) as unknown as number; };
    // The very first time, how it began: five pages (ui/story), the first of which is drawn while the title is up.
    const tells = first && !told(); if (tells) readyOpening();
    const ask = skipsTitle() ? title.close() : (await title.ready(keeps && !first ? WHO.other : '', had && !first ? leftOff(g) : '')) || first;
    // From here on this tab is the one that keeps the night, so whoever is picked now can be written down.
    if ((keeper?.enter() ?? true) && ask) { if (!first) void paintRest(g, true); if (tells) await tellOpening(); await askWho(g); }
    crowd.only = g.ps.cls; await stone; await bring(g.ps.cls); clearTimeout(eyed); shell.eyes = null; out = true;
  }
  if (still) { await api.advance(0.1, 2); api.ready = true; return; }
  if (plan) {
    const adapter = cardName(info), hz = await refreshRate();
    bench.page(plan, g, () => about(adapter, hz), () => { void renderer.setAnimationLoop(null); }, { clear: () => { meter?.clear(); pipeline.ladder.clear(); }, text: () => `${pipeline.ladder.text()}${meter ? `\n\n${meter.text()}` : ''}` });
  }
  walker.running = true;
  await renderer.setAnimationLoop(frame);
}

boot().catch((e: unknown) => {
  console.error(e);
  if (e instanceof ForPlayer) { title.fail(e.message); trouble(e.message); } else void title.broke();
  (window as unknown as { __cmError: string }).__cmError = String(e instanceof Error ? e.stack : e);
});
