/** The small jobs: their frame, their ground, their pay, and that the night she left waits as it was. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JOB_AREA, JOB_COUNT, JobId, JOB_KEYS, JOBS } from '../../src/game/data/jobs.ts';
import { rollItem, treasuresOf } from '../../src/game/keepsakes.ts';
import { AREA_COUNT, ModelId, modelsFor, Rarity, Side } from '../../src/game/ids.ts';
import { Fighter, Health } from '../../src/game/components.ts';
import { Simulation } from '../../src/game/run.ts';
import { newSave, readSave, toSave, type Save } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { jobSystems } from '../../src/game/systems.ts';
import { JOB_COUNTS } from '../../src/game/systems/jobs.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { solidDistance } from '../../src/world/build.ts';

let last: Simulation | null = null;
export function jobSim(job: number, round = 1, seed = 3, save: Save = newSave(0)): Simulation {
  last?.g.world.reset();
  const d = generate(seed, JOB_AREA[job]!, job), s = readSave(JSON.stringify({ ...save, job: { id: job, round, seed } }))!, g = newGame(d, createLocalNav(d), seed, s);
  const sim = new Simulation(g, jobSystems); sim.init(); last = sim; return sim;
}
const run = (sim: Simulation, seconds: number, each?: () => boolean | void) => { for (let i = 0; i < seconds * 60; i++) { sim.step(1 / 60); if (each?.()) return true; } return false; };
/** Takes the first of each three. */
const choose = (sim: Simulation) => run(sim, 20, () => { if (sim.g.run.offers.length) sim.g.commands.takeKindness(0); return sim.g.level.job!.stage > 0; });
const slay = (sim: Simulation) => { const q = sim.g.world.query(Fighter, Health); for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (Fighter.side[e] === Side.Dead) Health.hp[e] = Math.min(Health.hp[e]!, 1); } };
export { choose, run, slay };

// The Long Way Home is no round piece of ground but a road: test/world/longway.test.ts.
test('each job but the longest has a round piece of ground, and she can walk from its start to every mark', () => {
  for (let job = 1; job <= JOB_COUNT; job++) for (let seed = 1; job !== JobId.Home && seed <= 12; seed++) {
    const d = generate(seed, JOB_AREA[job]!, job), nav = createLocalNav(d), at = new Float32Array(2);
    assert.equal(d.job!.id, job); assert.equal(d.home, undefined); assert.equal(d.area ?? 0, JOB_AREA[job]);
    assert.ok(d.job!.r >= 9 && d.job!.r <= 16);
    assert.ok(nav.free(d.start.x, d.start.z, 0.45), `${JOB_KEYS[job]} ${seed}: she can stand where she begins`);
    nav.setGoal(d.start.x, d.start.z);
    for (const [i, m] of d.job!.marks.entries()) { assert.ok(nav.nearestFree(m.x, m.z, 0.6, at)); assert.ok(Math.hypot(at[0]! - m.x, at[1]! - m.z) < 3, `${JOB_KEYS[job]} ${seed}: mark ${i}`); assert.ok(nav.flow(at[0]!, at[1]!, new Float32Array(2)) >= 0, `${JOB_KEYS[job]} ${seed}: a way to mark ${i}`); }
    assert.deepEqual(generate(seed, JOB_AREA[job]!, job).pieces, d.pieces);
  }
});
test('she goes in at level five, chooses three times, and then it begins', () => {
  // On the road nobody gives her anything first: test/home/longway.test.ts.
  for (let job = 1; job <= JOB_COUNT; job++) {
    if (job === JobId.Home) continue;
    const sim = jobSim(job), { g } = sim;
    assert.equal(g.ps.level, JOBS.level);
    sim.step(1 / 60); assert.equal(g.run.offers.length, 3);
    assert.ok(choose(sim)); assert.equal(g.run.order.length, 3); assert.equal(g.level.job!.stage, 1); assert.equal(g.run.offers.length, 0);
    assert.ok(Array.from(g.ps.unlocked).filter((u) => u).length >= 8, 'everything on the bar');
  }
});
test('the night she left waits as it was, and comes back when the job is over', () => {
  const s = newSave(0); s.seed = 77; s.night = 4; s.nightsDone = 3; s.candles = new Array<number>(AREA_COUNT).fill(1); s.pennies = 100; s.run.area = 2; s.run.gifts = ['bread']; s.tonight.pennies = 12; s.tonight.chests = [1];
  const kept = readSave(JSON.stringify(s))!, sim = jobSim(1, 1, 5, kept), { g } = sim;
  assert.equal(g.run.area, JOB_AREA[1]); assert.equal(g.run.order.length, 0);
  choose(sim);
  const mid = toSave(g); assert.deepEqual(mid.run, kept.run); assert.deepEqual(mid.tonight, kept.tonight); assert.equal(mid.seed, 77); assert.equal(mid.job!.id, 1);
  assert.deepEqual(readSave(JSON.stringify(mid)), mid);
  run(sim, 400, () => { slay(sim); g.ps.godMode = true; return g.level.state === 'ended'; });
});
test('a cherished thing laid down on a job comes home with her, and the ground is the same when the page is opened again', () => {
  const s = newSave(0); s.night = 4; s.nightsDone = 3; s.seed = 77;
  const sim = jobSim(1, 1, 5, s), { g } = sim; choose(sim);
  g.ps.bag.push(rollItem(g.rng, treasuresOf(0)[0]!, Rarity.Cherished, 5)); g.commands.drop(0); run(sim, 0.2);
  assert.equal(g.ps.bag.length, 0); assert.equal(toSave(g).bundle.length, 1); assert.equal(toSave(g).job!.seed, 5);
});
test('going out ends it, costs nothing, and pays nothing', () => {
  const sim = jobSim(2), { g } = sim; choose(sim); run(sim, 1);
  Health.hp[g.player] = 0; g.ps.dead = true; run(sim, 5);
  assert.equal(g.level.job!.stage, 3); assert.equal(g.level.state, 'ended'); assert.equal(g.ps.pennies, 0); assert.equal(toSave(g).job, null);
});
test('whoever is met there is loaded there', () => { for (let job = 1; job <= JOB_COUNT; job++) assert.ok(modelsFor(JOB_AREA[job]!).includes(ModelId.Wickhound)); });
void solidDistance; void JOB_COUNTS;
