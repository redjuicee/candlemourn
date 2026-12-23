/** The Weir, the Long Field and the Ferry School as they are heard: everything asked for is baked that night, every blow has its warning, every floor its step, and every recipe comes out clean. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Model, Transform } from '../../src/game/components.ts';
import { spawnEnemy, wake } from '../../src/game/enemies/index.ts';
import type { Game, System } from '../../src/game/game.ts';
import { AREA_PLACES, AreaId, modelsFor, ModelId, SkillId, TelegraphShape } from '../../src/game/ids.ts';
import { newGame } from '../../src/game/state.ts';
import { field } from '../../src/audio/kits/field.ts';
import { FIELD_SOUNDS } from '../../src/audio/kits/field.sounds.ts';
import { Ground, groundOf, type PlaceSounds } from '../../src/audio/kits/place.ts';
import { school } from '../../src/audio/kits/school.ts';
import { GATE_SOUNDS, ORCHARD_SOUNDS } from '../../src/audio/kits/jobs.sounds.ts';
import { JobId } from '../../src/game/data/jobs.ts';
import { SCHOOL_SOUNDS } from '../../src/audio/kits/school.sounds.ts';
import { SMALL_SOUNDS } from '../../src/audio/kits/small.sounds.ts';
import { weir } from '../../src/audio/kits/weir.ts';
import { WEIR_SOUNDS } from '../../src/audio/kits/weir.sounds.ts';
import type { Mixer } from '../../src/audio/mixer.ts';
import { jobs, needs, SOUND_NAMES } from '../../src/audio/sounds.ts';
import { generate } from '../../src/world/gen.ts';
import { Tile } from '../../src/world/types.ts';
import { flatNav } from '../harness.ts';
import { arena, run } from '../enemies/util.ts';

/** A mixer that only writes down what it is asked for, and minds when that was not baked. */
function listener(area: number) {
  const heard = new Map<string, number>(), night = { area, abbeys: false, cls: 0 };
  const note = (id: number) => { const n = SOUND_NAMES[id]; assert.ok(n, `sound ${id} exists`); assert.ok(needs(id, night), `${n} is baked for a night in area ${area}`); heard.set(n, (heard.get(n) ?? 0) + 1); return null; };
  const m = { x: 0, z: 0, ctx: { currentTime: 0 }, play: note, playAt: note, duck() {}, heed() {} };
  return { heard, m: m as unknown as Mixer, tick(t: number) { m.ctx.currentTime = t; } };
}
/** What audio/index.ts does with the events of one step, for as much as a place answers for. */
function tell(kit: PlaceSounds, g: Game, ear: ReturnType<typeof listener>, news: { next(): boolean; i: number }) {
  const ev = g.events; ear.tick(g.time);
  while (news.next()) {
    const i = news.i, a = ev.a[i]!, k = a >= 0 ? Model.id[a]! : -1;
    if (kit.event(ear.m, g, i)) continue;
    if (ev.type[i] === Ev.Telegraph) kit.warned(ear.m, a, k, ev.b[i]!, ev.c[i]!, ev.x[i]!, ev.z[i]!, ev.w[i]!, ev.v[i]!);
    else if (ev.type[i] === Ev.Impact) kit.impact(ear.m, a, ev.c[i]!, ev.x[i]!, ev.z[i]!, ev.v[i]!);
    else if (ev.type[i] === Ev.Step) kit.step(ear.m, g, a, k, a === g.player, ev.c[i]!, ev.x[i]!, ev.z[i]!);
  }
}

const KIT = [weir, weir, field, school] as const, STEPS = [[], ['footCobble', 'footWood', 'footWade', 'footWadeSoft', 'footLock'], ['footStubble', 'footEarth', 'footWood', 'footCorn', 'footMower', 'crowShift', 'footStrawSoft'], ['footCobble', 'footWood', 'footPlank', 'footWade', 'footMonitor', 'stepSlate', 'stepPaw', 'footAllbright']] as const;
test('every floor of the three places has a step of its own', () => {
  for (const area of [AreaId.Weir, AreaId.Field, AreaId.School]) for (const seed of [1, 2, 3]) {
    const d = generate(seed, area), g = newGame(d, flatNav(d), seed), ground = groundOf(g), kinds = new Set<number>(); let floor = 0, bare = 0;
    for (let i = 0; i < d.tile.length; i++) { const room = d.rooms.find((r) => r.id + 1 === d.roomOf[i]); if (d.tile[i] !== Tile.Floor || !room || !AREA_PLACES[area]!.includes(room.place)) continue; floor++; kinds.add(ground[i]!); if (ground[i] === Ground.None) bare++; }
    assert.ok(bare / floor < 0.05, `area ${area} seed ${seed}: ${bare} of ${floor} metres are nothing`); assert.ok(kinds.size >= (area === AreaId.School ? 2 : 3), `more than one kind of ground: ${[...kinds]}`);
    const kit = KIT[area]!, ear = listener(area); kit.begin(g);
    for (const [r, p] of d.rooms.map((q) => [q, q.place] as const)) if (AREA_PLACES[area]!.includes(p) && (g.level.place = p)) for (let k = 0; k < 40; k++) { const x = r.x + ((k * 7) % r.w) + 0.5, z = r.z + ((k * 3) % r.d) + 0.5; for (const model of [ModelId.Mourner, ModelId.Lockman, ModelId.Drowned, ModelId.Mower, ModelId.Crowman, ModelId.Gleaner, ModelId.Monitor, ModelId.Slate, ModelId.FerryDog, ModelId.Allbright]) kit.step(ear.m, g, 0, model, model === ModelId.Mourner, 0, x, z); }
    for (const n of STEPS[area]!) assert.ok(ear.heard.has(n), `${n} in area ${area}: ${[...ear.heard.keys()]}`);
  }
});

test('a fight at the Weir: the dead are heard by what they do, and nothing is asked for that was not baked', () => {
  const crowd: System = { name: 'crowd', init(g) { weir.begin(g); for (let i = 0; i < 9; i++) { const e = spawnEnemy(g, [ModelId.Drowned, ModelId.Drowned, ModelId.Eelwife, ModelId.Lockman][i % 4]!, 20 + Math.cos(i) * 6, 20 + Math.sin(i) * 6, 0, -1, 'idle', 1); if (e >= 0) wake(g, e, 0); } }, step() {} };
  const a = arena(5, [], [crowd]), ear = listener(AreaId.Weir), news = a.g.events.reader();
  a.g.ps.level = 5; run(a, 24, (g) => { tell(weir, g, ear, news); });
  for (const n of ['slapWet', 'armsOpen', 'netWhirl', 'netFly']) assert.ok(ear.heard.has(n), `${n} was heard; there were ${[...ear.heard.keys()].join(', ')}`);
  assert.ok(ear.heard.has('hookSweep') || ear.heard.has('hookDraw'), 'the hook was announced');
});

test('a fight at the school: they stop when she looks round, the bell is announced and rung, and nothing is asked for that was not baked', () => {
  const crowd: System = { name: 'crowd', init(g) { school.begin(g); for (let i = 0; i < 8; i++) { const e = spawnEnemy(g, [ModelId.Slate, ModelId.Slate, ModelId.Slate, ModelId.Monitor][i % 4]!, 20 + Math.cos(i) * 7, 20 + Math.sin(i) * 7, 0, -1, 'idle', 1); if (e >= 0) wake(g, e, 0); } }, step() {} };
  const a = arena(5, [], [crowd]), ear = listener(AreaId.School), news = a.g.events.reader(), stage = { mixer: ear.m, bed() {}, music: { lamps: 0 } };
  a.g.ps.level = 5; let turn = 0;
  run(a, 24, (g) => { tell(school, g, ear, news); school.frame(stage as never, g, 1 / 60); if (++turn % 90 === 0 && g.player >= 0) Transform.rot[g.player] = Transform.rot[g.player]! + Math.PI; });
  for (const n of ['stopSlate', 'handOut', 'bellUp', 'bellRing']) assert.ok(ear.heard.has(n), `${n} was heard; there were ${[...ear.heard.keys()].join(', ')}`);
  // The rope, the dog, and being out.
  for (const [type, c, v] of [[Ev.Rope, 0, 5], [Ev.Out, 0, 0], [Ev.Fetched, 0, 0], [Ev.Fetched, 1, 0], [Ev.Fetched, 2, 0], [Ev.Fetched, 3, 0]] as const) { const before = [...ear.heard.values()].reduce((x, y) => x + y, 0); a.g.events.emit(type, a.g.player, 0, c, 20, 0, 20, v); tell(school, a.g, ear, news); assert.ok([...ear.heard.values()].reduce((x, y) => x + y, 0) > before, `event ${type}, ${c} is heard`); }
  // Her lamp: the crank for as long as it goes round, the beam once each time before it gets to her, and the pawl when it stops.
  const l = a.g.level.lamp; Object.assign(l, { lit: 1, held: false, way: 1, angle: 0, x: Transform.x[a.g.player]!, z: Transform.z[a.g.player]! - 8 }); ear.heard.clear();
  for (let t = 0; t < 30; t += 0.05) { ear.tick(800 + t); l.angle += 0.42 * 0.05; school.frame(stage as never, a.g, 0.05); }
  assert.equal(ear.heard.get('beamOver'), 2); assert.ok((ear.heard.get('crank') ?? 0) > 15 && !ear.heard.has('crankBack')); l.way = 0; school.frame(stage as never, a.g, 0.05); assert.ok(ear.heard.has('crankBack'));
  // The end: nine windows and the ferry house.
  ear.heard.delete('window'); a.g.level.state = 'ended'; a.g.level.seconds = 100; for (let t = 0; t < 12; t += 0.05) { ear.tick(900 + t); school.frame(stage as never, a.g, 0.05); }
  assert.equal(ear.heard.get('window'), 10);
});

test('no blow of theirs comes without its warning', () => {
  const at = (kit: PlaceSounds, area: number, model: number, name: string, k: number, shape: number, lands: number, size: number) => {
    const ear = listener(area); ear.tick(100); assert.ok(kit.warned(ear.m, -1, model, k, shape, 0, 0, lands, size), `${name} is known`); assert.ok(ear.heard.size > 0, `${name} is announced`);
  };
  for (const [name, k] of Object.entries(SkillId)) {
    if (/^(Drowned|NetThrow|Hook|Hester)/.test(name)) at(weir, AreaId.Weir, ModelId.Hester, name, k, name === 'HesterKey' ? TelegraphShape.Arc : TelegraphShape.Line, 1.25, 3);
    // Theirs may still be on their way (SkillId); whatever there is has to be known.
    if (/^(Gleaner|Crowman|Mower|Harvey)/.test(name)) { const night = { area: 2, abbeys: false, cls: 0 }; assert.ok(needs(SOUND_NAMES.indexOf('scytheOne'), night)); field.begin({ dungeon: {}, level: { felled: 0 } } as unknown as Game); at(field, AreaId.Field, ModelId.Harvey, name, k, TelegraphShape.Line, 1.25, 3); }
    if (/^(Monitor|Slate|Allbright)/.test(name) && name !== 'MonitorBell' && name !== 'AllbrightBeam') at(school, AreaId.School, ModelId.Allbright, name, k, TelegraphShape.Line, 1.25, 3); // his arm going up is an event of its own, and the beam is heard coming (below)
  }
});

test('nothing is baked for a place where it is never heard', () => {
  const names = (area: number) => new Set(SOUND_NAMES.filter((_, i) => needs(i, { area, abbeys: modelsFor(area).includes(ModelId.TallowedA), cls: 0 })));
  assert.ok(!names(AreaId.Abbey).has('hookSweep') && !names(AreaId.Abbey).has('scytheOne') && names(AreaId.Abbey).has('osmerFloor')); assert.ok(names(AreaId.School).has('ropeRing') && names(AreaId.School).has('footCobble') && !names(AreaId.School).has('hookSweep') && !names(AreaId.Weir).has('ropeRing')); assert.ok(names(AreaId.Weir).has('hookSweep') && !names(AreaId.Weir).has('scytheOne') && !names(AreaId.Weir).has('osmerFloor'));
  for (const n of [...Object.keys(ORCHARD_SOUNDS), ...Object.keys(GATE_SOUNDS)]) for (const area of [0, 1, 2, 3]) assert.ok(!(names(area) as Set<string>).has(n), `${n} only on its job`);
  for (const n of Object.keys(SMALL_SOUNDS)) for (const area of [0, 1, 2, 3]) assert.ok((names(area) as Set<string>).has(n), `${n} everywhere`);
});

test('every new recipe comes out clean: something to hear, no more than there is room for, silent at both ends', () => {
  const mine = new Set([...Object.keys(WEIR_SOUNDS), ...Object.keys(FIELD_SOUNDS), ...Object.keys(SCHOOL_SOUNDS), ...Object.keys(SMALL_SOUNDS), ...Object.keys(ORCHARD_SOUNDS), ...Object.keys(GATE_SOUNDS), '@bed', '@glass', '@reed', '@drone', '@harm']), done = new Set<string>();
  for (const [area, on] of [[1, 0], [2, 0], [3, 0], [2, JobId.Orchard], [1, JobId.Gate]] as const) for (const job of jobs(22050, { area, abbeys: false, cls: 0, job: on }, mine)) {
    const b = job(); if (!mine.has(b.name) || done.has(b.name + b.take)) continue; done.add(b.name + b.take);
    let peak = 0, sum = 0; for (const v of b.data) { peak = Math.max(peak, Math.abs(v)); sum += v; }
    assert.ok(peak > 0.005 && peak <= 0.951, `${b.name} ${b.take} peaks at ${peak}`); assert.ok(Math.abs(sum / b.data.length) < 0.004, `${b.name} ${b.take} leans to one side`);
    if (b.name !== '@bed') assert.ok(Math.abs(b.data[0]!) < 0.003 && Math.abs(b.data.at(-1)!) < 0.003, `${b.name} ${b.take} starts or ends with a click`);
  }
  for (const n of mine) assert.ok(done.has(`${n}0`), `${n} was baked`);
});
