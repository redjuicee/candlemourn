/** The Wake (docs/JOBS.md): it asks after two lights, wax makes rings, a ring asks and everything stands still, and it ends with her, or when she goes home. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync } from 'node:fs';
import { Ev } from '../../src/core/events.ts';
import { jobOpen } from '../../src/game/areas.ts';
import { Brain, Corpse, Elite, Fighter, Health, Transform } from '../../src/game/components.ts';
import { JobId } from '../../src/game/data/jobs.ts';
import { WAKE } from '../../src/game/data/jobs3.ts';
import { die } from '../../src/game/damage.ts';
import type { Game } from '../../src/game/game.ts';
import { MODEL_FILES, ModelId, modelsOfAll, Side } from '../../src/game/ids.ts';
import { JobNews } from '../../src/game/jobs/job.ts';
import { chooseAtWake, DRIPS, drips, wake, WakeNews } from '../../src/game/jobs/wake.ts';
import type { Simulation } from '../../src/game/run.ts';
import { newSave, readSave, toSave } from '../../src/game/save.ts';
import { sitUp, stubsOf } from '../../src/game/systems/jobs.ts';
import { choose, jobSim, run } from './jobs.test.ts';

const dead = (g: Game) => { const q = g.world.query(Brain, Fighter), out: number[] = []; for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (Fighter.side[e] === Side.Dead && !g.world.has(e, Corpse)) out.push(e); } return out; };
const begin = (save = newSave(0)): Simulation => { const sim = jobSim(JobId.Wake, 1, 3, save); assert.ok(choose(sim)); return sim; };
const wax = (g: Game) => { let n = 0; for (let i = 0; i < DRIPS; i++) n += drips.n[i]!; return n; };

test('it asks once two lights are out, wherever they were', () => {
  assert.equal(jobOpen([1, 0, 0, 0], JobId.Wake), false); assert.equal(jobOpen([2, 0, 0, 0], JobId.Wake), true); assert.equal(jobOpen([0, 1, 0, 1], JobId.Wake), true); assert.equal(jobOpen([], JobId.Wake), false);
});
test('whoever may come is loaded, and nobody who keeps a light', () => {
  const all = modelsOfAll(); for (const q of WAKE.guests) assert.ok(all.includes(q.model), String(q.model));
  for (const m of modelsOfAll(true)) assert.ok(existsSync(new URL(`../../public/assets/char/${MODEL_FILES[m]}.glb`, import.meta.url)), `${MODEL_FILES[m]}.glb is asked for and is not there: the Wake would not begin`);
  for (const m of [ModelId.Osmer, ModelId.Hester, ModelId.Harvey, ModelId.Allbright, ModelId.FerryDog]) assert.ok(!all.includes(m)); assert.ok(modelsOfAll(true).includes(ModelId.FerryDog));
});
test('whoever is finished leaves wax, and it comes to her when she is near; by a lit lantern it is worth twice', () => {
  const sim = begin(), { g } = sim; g.ps.godMode = true; run(sim, 6);
  const [e] = dead(g); assert.ok(e !== undefined);
  const l = g.level.arenaLamps[0]!; Transform.x[e!] = l.x + 1.5; Transform.z[e!] = l.z; l.lit = true; wake.till[0] = g.time + 60;
  die(g, e!, g.player, 0, 1); sim.step(1 / 60); assert.equal(wake.finished, 1); assert.equal(wax(g), 2);
  let at = 0; while (drips.n[at] === 0) at++;
  drips.x[at] = Transform.x[g.player]! + 2.5; drips.z[at] = Transform.z[g.player]!; run(sim, 1.2);
  assert.equal(drips.n[at], 0); assert.equal(wake.wax, 2);
});
test('without wax the candle burns down and the time stands still; whoever only walks round and round sits up for less than a minute', () => {
  const sim = begin(), { g } = sim, j = g.level.job!; g.ps.godMode = true; const from = j.seconds; run(sim, WAKE.burns.holds + 20, () => { for (let i = 0; i < DRIPS; i++) drips.n[i] = 0; });
  assert.ok(Math.abs(j.seconds - from - WAKE.burns.holds) < 0.1, `${j.seconds}`); assert.equal(wake.light, 0);
  const x = Transform.x[g.player]!, z = Transform.z[g.player]!; drips.n[0] = 2; drips.x[0] = x + 1; drips.z[0] = z; drips.from[0] = g.time - 1; drips.goes[0] = 0; run(sim, 1);
  assert.ok(wake.light > 4 && wake.light <= 2 * WAKE.burns.each); assert.ok(j.seconds > from + WAKE.burns.holds + 0.5);
});
test('a full ring asks, everything stands still, nothing counts in the first half second, and she has what she took', () => {
  const sim = begin(), { g } = sim, j = g.level.job!; g.ps.godMode = true; run(sim, 5);
  wake.wax = wake.need; sim.step(1 / 60); assert.ok(j.asks > 0); assert.equal(wake.rings, 1); assert.equal(wake.offered, 3); assert.equal(new Set(wake.kinds).size, 3);
  const had = g.run.order.length, time = g.time, at = dead(g).map((e) => Transform.x[e]!), seconds = j.seconds;
  for (let i = 0; i < 20; i++) { chooseAtWake(1); sim.step(1 / 60); } assert.ok(j.asks > 0, 'too soon'); assert.equal(g.run.order.length, had);
  run(sim, 5); assert.equal(g.time, time); assert.equal(j.seconds, seconds); assert.deepEqual(dead(g).map((e) => Transform.x[e]!), at);
  const kind = wake.kinds[1]!; Health.hp[g.player] = 50; chooseAtWake(1); sim.step(1 / 60);
  assert.equal(j.asks, 0); assert.equal(g.run.order.at(-1), kind); assert.ok(Health.hp[g.player]! > 50); run(sim, 0.5); assert.ok(g.time > time);
});
test('they come in a heavier crowd by the minute, never more than there may be; one with a name after three, a handful at six', () => {
  const sim = begin(), { g } = sim, j = g.level.job!, seen = new Set<number>(); g.ps.godMode = true;
  let most = 0; const crowned = () => dead(g).filter((e) => g.world.has(e, Elite) && Elite.trait[e]! > 0);
  const go = (minute: number, s: number) => { j.seconds = minute * 60; run(sim, s, () => { Health.hp[g.player] = Health.max[g.player]!; for (const e of dead(g)) seen.add(Brain.kind[e]!); most = Math.max(most, dead(g).length); }); };
  go(0, 20); const early = dead(g).length; assert.ok(early >= 4 && early <= 9, `${early}`); assert.equal(crowned().length, 0);
  go(3, 8); assert.ok(crowned().length >= 1); assert.ok(crowned().some((e) => Elite.name[e]! >= 0));
  for (const e of dead(g)) g.world.kill(e); go(6, 25); assert.ok(crowned().length >= 3, `${crowned().length}`);
  for (let k = 0; k < 6; k++) { for (const e of dead(g)) g.world.kill(e); go(9, 20); }
  assert.ok(most <= 60, `${most}`); for (const q of WAKE.guests) assert.ok(seen.has(q.model), `nobody of ${q.model}`);
});
test('when she goes out it is over and counts for as long as it was; the register keeps the best', () => {
  const s = newSave(0); s.candles = s.candles.map((_, i) => (i < 2 ? 1 : 0)); s.nightsDone = 2; s.night = 3; s.seed = 77;
  const sim = begin(s), { g } = sim, j = g.level.job!, news = g.events.reader(); let told = -1;
  j.seconds = 431.4; wake.rings = 9; Health.hp[g.player] = 0; g.ps.dead = true;
  run(sim, 5, () => { while (news.next()) if (g.events.type[news.i] === Ev.Job && g.events.c[news.i] === JobNews.Done) told = g.events.b[news.i]!; });
  assert.equal(told, 2); assert.equal(j.stage, 2); assert.equal(g.level.state, 'ended'); assert.equal(j.score, 431); assert.equal(j.stubs, 2); assert.equal(j.pennies, WAKE.pennies[2]); assert.equal(j.best, true); assert.equal(j.opened, false);
  const kept = toSave(g), { counts } = kept.register; assert.equal(kept.job, null); assert.equal(kept.seed, 77); assert.equal(counts['job.wake.best'], 431); assert.equal(counts['job.wake.minutes'], 7); assert.equal(counts['job.wake.rings'], 9); assert.equal(stubsOf(counts, JobId.Wake, 1), 2);
  assert.deepEqual(readSave(JSON.stringify(kept)), kept);
});
test('home early keeps what was reached; less than a minute pays nothing; it has one round', () => {
  const sim = begin(), { g } = sim, j = g.level.job!; j.seconds = 250; sitUp(g); assert.equal(j.stubs, 1); assert.equal(g.home.register.counts['job.wake.best'], 250); const had = g.ps.pennies; assert.ok(had > 0); sitUp(g); assert.equal(g.ps.pennies, had, 'only once');
  const short = begin(); short.g.level.job!.seconds = 20; sitUp(short.g); assert.equal(short.g.ps.pennies, 0); assert.equal(short.g.home.register.counts['job.wake.done'], undefined);
  const mid = begin(); run(mid, 3); const s = toSave(mid.g); assert.equal(s.job!.id, JobId.Wake); assert.equal(readSave(JSON.stringify({ ...s, job: { ...s.job!, round: 3 } }))!.job!.round, 1); assert.deepEqual(readSave(JSON.stringify(s)), s);
});
void WakeNews;
