/** Farthing comes home (systems/farthing.ts): when he is there, what he does, and what he never does. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Doorway, Fighter, Health, Loot, Model, Transform } from '../../src/game/components.ts';
import { BOWL, DOG, DogAsk, DogNews, FARTHING, LEARNS } from '../../src/game/data/farthing.ts';
import { spawnEnemy, wake } from '../../src/game/enemies/index.ts';
import { Mind } from '../../src/game/enemies/mind.ts';
import { Button } from '../../src/game/game.ts';
import { ModelId, Rarity, Side, SkillId } from '../../src/game/ids.ts';
import { Simulation } from '../../src/game/run.ts';
import { newSave, readSave, toSave, type Save } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { systems, jobSystems } from '../../src/game/systems.ts';
import { bodyOf, Do, farthing, isHers, mayPet, rolled } from '../../src/game/systems/farthing.ts';
import { dogAt } from '../../src/game/systems/dog.ts';
import { give } from '../../src/game/systems/kindness.ts';
import { Kind } from '../../src/game/data/nights.ts';
import { addZone } from '../../src/game/systems/combat.ts';
import { dropLoot } from '../../src/game/systems/loot.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';

let last: Simulation | null = null;
const kept = (counts: Record<string, number> = {}, night = 1): Save => { const s = newSave(0); s.candles = [1, 1, 1, 1]; s.night = night; s.nightsDone = night - 1; s.register.counts = { ...s.register.counts, ...counts }; s.pennies = 500; return s; };
function night(save: Save, area = 0, seed = 3): Simulation {
  last?.g.world.reset();
  const d = generate(seed, area), s = readSave(JSON.stringify(save))!, g = newGame(d, createLocalNav(d), seed, s); g.run.area = area;
  const sim = new Simulation(g, systems); sim.init(); last = sim; return sim;
}
const run = (sim: Simulation, seconds: number, each?: () => boolean | void) => { for (let i = 0; i < seconds * 60; i++) { sim.step(1 / 60); if (each?.()) return true; } return false; };
const far = (sim: Simulation) => { const e = bodyOf(sim.g), p = sim.g.player; return Math.hypot(Transform.x[e]! - Transform.x[p]!, Transform.z[e]! - Transform.z[p]!); };
/** Nobody but the two of them. */
const alone = (sim: Simulation) => { const { g } = sim, q = g.world.query(Fighter, Health); for (let i = q.count - 1; i >= 0; i--) if (q.ids[i] !== g.player) g.world.kill(q.ids[i]!); g.world.flush(); g.dungeon.packs!.length = 0; };
const put = (sim: Simulation, x: number, z: number) => { const p = sim.g.player; Transform.x[p] = Transform.px[p] = x; Transform.z[p] = Transform.pz[p] = z; };
function heard(sim: Simulation) { const r = sim.g.events.reader(); return (what: number) => { let n = 0; while (r.next()) if (sim.g.events.type[r.i] === Ev.Farthing && sim.g.events.c[r.i] === what) n++; return n; }; }

test('he is hers once the lamp of the School has been turned down, and not before', () => {
  assert.ok(!isHers([1, 1, 1, 0]) && !isHers([1, 1, 1]) && isHers([0, 0, 0, 1]));
  const s = kept(); s.candles = [1, 1, 1, 0];
  const none = night(s); run(none, 1); assert.equal(bodyOf(none.g), -1);
  const sim = night(kept()); run(sim, 1); const e = bodyOf(sim.g);
  assert.ok(e >= 0); assert.equal(Model.id[e], ModelId.FerryDog); assert.ok(!sim.g.world.has(e, Fighter), 'nobody can be after him, and nothing counts him');
});
test('on every later night he is asleep by the hearth, and his bowl stands there', () => {
  const sim = night(kept({}, 4)), h = sim.g.dungeon.home!; run(sim, 0.5); const e = bodyOf(sim.g), b = sim.g.world.deref(farthing.bowl);
  assert.ok(sim.g.home.inside && farthing.doing === Do.Sleep && farthing.bowl !== 0); assert.equal(Doorway.index[b], BOWL);
  assert.ok(Math.hypot(Transform.x[e]! - h.hearth.x, Transform.z[e]! - h.hearth.z) < 3.2);
  for (const [x, z] of [[Transform.x[e]!, Transform.z[e]!], [Transform.x[b]!, Transform.z[b]!]] as const) assert.ok(sim.g.nav.free(x, z, 0.12), 'nothing stands where he lies, nor where his bowl does');
  // In nobody's way: not the door, the people, the coats, the board or the book.
  for (const p of [h.door, h.mat, h.coats, ...h.stand.slice(1)]) assert.ok(Math.hypot(Transform.x[b]! - p.x, Transform.z[b]! - p.z) > 1.4 && Math.hypot(Transform.x[e]! - p.x, Transform.z[e]! - p.z) > 1);
  assert.equal(sim.g.home.register.counts[DOG.met], 1);
});
test('he keeps up with her, sits when she stands, and is never in her way', () => {
  const sim = night(kept()), { g } = sim, p = g.player; alone(sim); run(sim, 1);
  const s = g.dungeon.start, lamp = g.dungeon.lamps[0]!; let most = 0, got = 0;
  g.input.aimX = lamp.x + 2; g.input.aimZ = lamp.z + 2; g.input.pressed = Button.Move; g.input.held = Button.Move;
  run(sim, 14, () => { most = Math.max(most, far(sim)); got = Math.hypot(Transform.x[p]! - s.x, Transform.z[p]! - s.z); return got > 25; });
  assert.ok(got > 12, 'she got somewhere'); assert.ok(most < 8, `he was ${most.toFixed(1)} m behind`);
  g.input.held = 0; run(sim, 30, () => farthing.still > 4); assert.ok(farthing.doing === Do.Sit || farthing.doing === Do.Point, `sits or points, and was at ${farthing.doing}`);
  const x = Transform.x[p]!, z = Transform.z[p]!, e = bodyOf(g); Transform.x[e] = x; Transform.z[e] = z; run(sim, 0.5); assert.ok(Math.hypot(Transform.x[p]! - x, Transform.z[p]! - z) < 0.01, 'he does not push her');
});
test('he brings what lies far off: plain things at first, the kept ones once he has learned it, and never what she has put down', () => {
  for (const [learned, rarity, brings] of [[0, Rarity.Plain, true], [0, Rarity.Kept, false], [1, Rarity.Kept, true]] as const) {
    const sim = night(kept({ [DOG.learned]: learned })), { g } = sim; alone(sim); run(sim, 1);
    const l = dropLoot(g, Transform.x[g.player]!, Transform.z[g.player]!, 1, Rarity.Plain); Loot.rarity[l] = rarity;
    let ok = false; for (let a = 0; a < 40 && !ok; a++) { const x = Transform.x[g.player]! + Math.sin(a) * 9, z = Transform.z[g.player]! + Math.cos(a) * 9; if (g.nav.free(x, z, 0.4) && g.nav.lineClear(x, z, Transform.x[g.player]!, Transform.z[g.player]!, 0.3)) { Transform.x[l] = Transform.px[l] = x; Transform.z[l] = Transform.pz[l] = z; ok = true; } }
    assert.ok(ok); const bag = g.ps.bag.length + g.ps.equipped.filter((i) => i).length;
    const got = run(sim, 14, () => g.ps.bag.length + g.ps.equipped.filter((i) => i).length > bag);
    run(sim, 0.1); assert.equal(got, brings, `learned ${learned}, rarity ${rarity}`); assert.equal(g.home.register.counts[DOG.fetched] ?? 0, brings ? 1 : 0);
  }
  const sim = night(kept({ [DOG.learned]: 6 })), { g } = sim; alone(sim); run(sim, 1);
  const l = dropLoot(g, Transform.x[g.player]!, Transform.z[g.player]!, 1, Rarity.Kept); run(sim, 1); void l; assert.ok(g.ps.bag.length + g.ps.equipped.filter((i) => i).length > 0);
  if (!g.ps.bag.length) { g.commands.takeOff(g.ps.equipped.findIndex((i) => i)); run(sim, 0.1); }
  g.commands.drop(0); run(sim, 0.1); const at = dropLoot; void at; put(sim, Transform.x[g.player]!, Transform.z[g.player]!);
  const e = bodyOf(g), start = [Transform.x[g.player]!, Transform.z[g.player]!]; for (let a = 0; a < 40; a++) { const x = start[0]! + Math.sin(a) * 9, z = start[1]! + Math.cos(a) * 9; if (g.nav.free(x, z, 0.5)) { put(sim, x, z); break; } }
  void e; run(sim, 10); assert.equal(g.home.register.counts[DOG.fetched] ?? 0, 0);
});
test('a penny that has rolled off comes back with him', () => {
  const sim = night(kept()), { g } = sim; alone(sim); run(sim, 4); const was = g.ps.pennies;
  for (let a = 0; a < 40; a++) { const x = Transform.x[g.player]! + Math.sin(a) * 8, z = Transform.z[g.player]! + Math.cos(a) * 8; if (g.nav.free(x, z, 0.4)) { rolled.on[0] = 1; rolled.x[0] = x; rolled.z[0] = z; rolled.at[0] = 0; break; } }
  assert.ok(run(sim, 16, () => g.ps.pennies > was)); assert.equal(g.ps.pennies - was, FARTHING.worth); assert.equal(rolled.on[0], 0);
});
test('petted, he leans on her: three health the first time in a hall, nothing after, and a step of hers ends it', () => {
  const sim = night(kept()), { g } = sim, p = g.player; alone(sim); run(sim, 2.5); Health.hp[p] = 50; const news = heard(sim);
  assert.ok(mayPet(g)); g.commands.dog(DogAsk.Pet); run(sim, 2.2);
  assert.ok(farthing.lean > 0.9 && farthing.doing === Do.Pet); assert.equal(Math.round(Health.hp[p]!), 53); assert.equal(news(DogNews.Petted), 1);
  g.commands.dog(DogAsk.Pet); run(sim, 0.2); assert.equal(farthing.doing, Do.Roll, 'once more, and he rolls over');
  run(sim, 5); assert.equal(farthing.doing, Do.Sit); assert.ok(farthing.lean < 0.01);
  g.commands.dog(DogAsk.Pet); run(sim, 1.6); assert.equal(Math.round(Health.hp[p]!), 53); assert.equal(g.home.register.counts[DOG.petted], 2);
  g.input.aimX = Transform.x[p]! + 4; g.input.aimZ = Transform.z[p]! + 1; g.input.pressed = g.input.held = Button.Move; const x = Transform.x[p]!, z = Transform.z[p]!; run(sim, 0.5); assert.ok(Math.hypot(Transform.x[p]! - x, Transform.z[p]! - z) > 0.8, 'she goes at once');
  assert.ok(farthing.doing !== Do.Pet);
  // With the mouse: a click on him, held for a moment as hands do, and she stays where she is.
  g.input.held = 0; run(sim, 30, () => farthing.still > 2 && farthing.doing === Do.Sit && mayPet(g)); const e = bodyOf(g); g.input.aimX = Transform.x[e]!; g.input.aimZ = Transform.z[e]!; g.input.pressed = g.input.held = Button.Move;
  const px = Transform.x[p]!, pz = Transform.z[p]!; run(sim, 0.15); g.input.held = 0; run(sim, 1.6); assert.equal(farthing.doing, Do.Pet); assert.ok(farthing.lean > 0.5 && Math.hypot(Transform.x[p]! - px, Transform.z[p]! - pz) < 0.05);
  // The button goes down on him, stays down and is drawn away: she goes there. She used to stand until it was let go.
  g.input.pressed = g.input.held = 0; run(sim, 6); run(sim, 30, () => farthing.still > 2 && farthing.doing === Do.Sit && mayPet(g)); g.input.aimX = Transform.x[e]!; g.input.aimZ = Transform.z[e]!; g.input.pressed = g.input.held = Button.Move; sim.step(1 / 60); g.input.pressed = 0; run(sim, 1);
  const qx = Transform.x[p]!, qz = Transform.z[p]!; assert.equal(farthing.doing, Do.Pet); let a = 0; while (a < 6.2 && !g.nav.lineClear(qx, qz, qx + Math.sin(a) * 4, qz + Math.cos(a) * 4, 0.5)) a += 0.2; g.input.aimX = qx + Math.sin(a) * 4; g.input.aimZ = qz + Math.cos(a) * 4; run(sim, 1); assert.ok(Math.hypot(Transform.x[p]! - qx, Transform.z[p]! - qz) > 1.5);
});
test('in a fight he barks at one, who looks at him for two seconds; nobody can hurt him, and he hurts nobody', () => {
  for (const learned of [0, 2]) {
    const sim = night(kept({ [DOG.learned]: learned })), { g } = sim; alone(sim); run(sim, 1); g.ps.godMode = true;
    const who: number[] = []; for (let a = 0; who.length < 4 && a < 60; a++) { const x = Transform.x[g.player]! + Math.sin(a) * 5, z = Transform.z[g.player]! + Math.cos(a) * 5; if (g.nav.free(x, z, 0.5)) { const e = spawnEnemy(g, ModelId.TallowedA, x, z, 0, -1, 'idle', 1); who.push(e); wake(g, e); } }
    let barks = 0, looks = 0; const news = heard(sim); run(sim, 11, () => { const n = news(DogNews.Barks); if (n) { barks += n; looks = who.filter((e) => Mind.heeds[e]! > g.time).length; } });
    assert.equal(barks, 1); assert.equal(looks, learned ? 2 : 1); for (const e of who) if (g.world.isAlive(e)) assert.equal(Health.hp[e], Health.max[e]);
    assert.ok(!mayPet(g), 'not while anybody is awake');
  }
});
test('a big blow lays him down for a while; he gets up when she comes', () => {
  const sim = night(kept()), { g } = sim; alone(sim); run(sim, 1); const e = bodyOf(g), big = spawnEnemy(g, ModelId.Tollman, Transform.x[e]! + 1.5, Transform.z[e]!, 0, -1, 'idle', 1);
  g.events.emit(Ev.Impact, big, 0, 22, Transform.x[e], 0, Transform.z[e], 2); sim.step(1 / 60); assert.equal(farthing.doing, Do.Down); g.world.kill(big);
  run(sim, 9.5); assert.equal(farthing.doing, Do.Down); run(sim, 3); assert.ok(farthing.doing !== Do.Down); assert.ok(g.world.isAlive(e));
});
test('the bowl: he stays, costs nothing, and comes again when he is asked', () => {
  const sim = night(kept({}, 3)), { g } = sim; run(sim, 0.5); g.commands.dog(DogAsk.Bowl); run(sim, 0.1); assert.equal(g.home.register.counts[DOG.stays], 1); assert.ok(bodyOf(g) >= 0, 'he is still at the hearth');
  g.home.inside = false; put(sim, g.dungeon.start.x, g.dungeon.start.z); run(sim, 1); assert.equal(bodyOf(g), -1);
  g.home.inside = true; put(sim, g.dungeon.home!.mat.x, g.dungeon.home!.mat.z); run(sim, 1); assert.ok(bodyOf(g) >= 0 && farthing.doing === Do.Sleep); g.commands.dog(DogAsk.Bowl); run(sim, 0.1); assert.equal(g.home.register.counts[DOG.stays], 0);
  assert.equal(BOWL, 8);
});
test('he learns six things, one after another, and they are kept', () => {
  for (let k = 0; k < 6; k++) { const [n, f, p] = LEARNS[k]!; if (k) assert.ok(LEARNS[k - 1]!.every((v, i) => v < LEARNS[k]![i]!)); const sim = night(kept({ [DOG.learned]: k, [DOG.nights]: n, [DOG.fetched]: f, [DOG.petted]: p - 1 })), { g } = sim; alone(sim); run(sim, 2); assert.equal(g.home.register.counts[DOG.learned], k);
    g.home.register.counts[DOG.petted] = p; run(sim, 1.5); assert.equal(g.home.register.counts[DOG.learned], k + 1); assert.equal(readSave(JSON.stringify(toSave(g)))!.register.counts[DOG.learned], k + 1); }
});
test('Bess makes three scarves at two hundred pennies each, once he will wear one', () => {
  const shy = night(kept({ [DOG.learned]: 5 }, 3)); run(shy, 0.3); shy.g.commands.dog(DogAsk.Scarf); run(shy, 0.1); assert.equal(shy.g.ps.pennies, 500);
  const sim = night(kept({ [DOG.learned]: 6 }, 3)), { g } = sim; run(sim, 0.3); g.commands.dog(DogAsk.Scarf); run(sim, 0.1); g.commands.dog(DogAsk.Scarf + 1); run(sim, 0.1); g.commands.dog(DogAsk.Scarf + 2); run(sim, 0.1);
  assert.equal(g.ps.pennies, 100, 'the third is one too many'); assert.equal(g.home.register.counts[DOG.scarf], 2); g.commands.dog(DogAsk.Scarf); run(sim, 0.1); assert.equal(g.ps.pennies, 100); assert.equal(g.home.register.counts[DOG.scarf], 1);
});
test('he sits on her feet, and it mends her a little and no more', () => {
  const sim = night(kept({ [DOG.learned]: 4 })), { g } = sim; alone(sim); g.dungeon.chests.length = 0; run(sim, 1); Health.hp[g.player] = Health.max[g.player]! * 0.4; run(sim, 12); const hp = Health.hp[g.player]! / Health.max[g.player]!; assert.ok(hp > 0.43 && hp < 0.5, String(hp)); run(sim, 60); assert.ok(Health.hp[g.player]! / Health.max[g.player]! <= 0.601);
});
test('he goes along to a small job', () => {
  last?.g.world.reset(); const d = generate(3, 0, 1), s = readSave(JSON.stringify({ ...kept(), job: { id: 1, round: 1, seed: 3 } }))!, g = newGame(d, createLocalNav(d), 3, s), sim = new Simulation(g, jobSystems); sim.init(); last = sim; run(sim, 2);
  const e = bodyOf(g); assert.ok(e >= 0 && far(sim) < 4); assert.equal(Fighter.side[g.player], Side.Mourner);
});
test('when she has A Dog That Likes You as well, and nothing happens, the two of them go round and round her', () => {
  const sim = night(kept()), { g } = sim; alone(sim); assert.ok(give(g, Kind.dog)); const said = heard(sim);
  assert.ok(run(sim, 60, () => farthing.doing === Do.Play)); run(sim, 2.4); assert.equal(farthing.doing, Do.Play); assert.equal(said(DogNews.Plays), 1);
  const e = bodyOf(g), o = dogAt(g, 0); let near = 9, far = 0;
  run(sim, 2.5, () => { for (const q of [e, o]) { const d = Math.hypot(Transform.x[q]! - Transform.x[g.player]!, Transform.z[q]! - Transform.z[g.player]!); near = Math.min(near, d); far = Math.max(far, d); } });
  assert.ok(near > 0.8 && far < 5, `between ${near.toFixed(1)} and ${far.toFixed(1)} m of her`);
  run(sim, 6); assert.notEqual(farthing.doing, Do.Play, 'and then it is enough');
});
test('he does not run through what sticks or burns on the floor', () => {
  const least = (patch: boolean) => {
    const sim = night(kept()), { g } = sim, p = g.player; alone(sim); run(sim, 1);
    const x = Transform.x[p]!, z = Transform.z[p]!, e = bodyOf(g); let ax = 0, az = 0;
    for (let a = 0; a < 40; a++) { ax = Math.sin(a * 0.4); az = Math.cos(a * 0.4); if (g.nav.free(x + ax * 8, z + az * 8, 1.6) && g.nav.lineClear(x, z, x + ax * 8, z + az * 8, 1.6)) break; }
    Transform.x[e] = Transform.px[e] = x + ax * 8; Transform.z[e] = Transform.pz[e] = z + az * 8;
    const cx = x + ax * 4.4, cz = z + az * 4.4; if (patch) addZone(g, SkillId.WaxPuddle, Side.Dead, p, cx, cz, 1.2, 30, 0, 0, 1, 0);
    let d = 99; run(sim, 6, () => { d = Math.min(d, Math.hypot(Transform.x[e]! - cx, Transform.z[e]! - cz)); });
    assert.ok(far(sim) < 4, `he got to her, and is ${far(sim).toFixed(1)} m off`); return d;
  };
  const straight = least(false), round = least(true);
  assert.ok(straight < 0.9, `with nothing there he passes it at ${straight.toFixed(2)} m`); assert.ok(round > 1.1, `and else at ${round.toFixed(2)} m`);
});
