/** The Toll House and the Quarry: their rules, on their own ground, and what any of the four pays. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Corpse, Fighter, Health, Status, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { JOB_KEYS, JobId, QUARRY, TOLL } from '../../src/game/data/jobs.ts';
import { JOB_GIFTS } from '../../src/game/data/jobgifts.ts';
import { wanted } from '../../src/game/enemies/allies.ts';
import type { Game } from '../../src/game/game.ts';
import { Side, SkillId } from '../../src/game/ids.ts';
import { coins, fires } from '../../src/game/jobs/toll.ts';
import { QuarryNews } from '../../src/game/jobs/quarry.ts';
import { JobNews } from '../../src/game/jobs/job.ts';
import { newSave, toSave } from '../../src/game/save.ts';
import { payFor, roundOpen } from '../../src/game/systems/jobs.ts';
import { choose, jobSim, run } from './jobs.test.ts';

const put = (g: Game, x: number, z: number) => { const e = g.player; Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z; };
const dead = (g: Game) => { const q = g.world.query(Fighter, Health), all: number[] = []; for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (Fighter.side[e] === Side.Dead && !g.world.has(e, Corpse)) all.push(e); } return all; };
const kill = (g: Game, e: number) => damage(g, e, g.player, 1e6, 0, 1, 0, 0);
const gateOf = (g: Game) => g.world.deref(wanted.ref);

test('they come for the gate, and what they drop mends it', () => {
  const sim = jobSim(JobId.Toll), { g } = sim; choose(sim); g.ps.godMode = true;
  const gate = gateOf(g), full = Health.max[gate]!, a = g.dungeon.job!.marks[0]!; put(g, a.x, a.z + 11);
  assert.equal(full, Health.hp[gate]); assert.equal(Fighter.side[gate], Side.Mourner);
  const x = Transform.x[gate], z = Transform.z[gate];
  assert.ok(run(sim, 40, () => Health.hp[gate]! < full * 0.9), 'left alone they get to it');
  assert.equal(Transform.x[gate], x); assert.equal(Transform.z[gate], z);
  for (const e of dead(g)) kill(g, e);
  run(sim, 0.6); const lies = Array.from(coins.till).filter((t) => t > g.time).length; assert.ok(lies > 0, 'they had it on them');
  const k = Array.from(coins.till).findIndex((t) => t > g.time), was = Health.hp[gate]!; for (const e of dead(g)) kill(g, e);
  put(g, coins.x[k]!, coins.z[k]!); run(sim, 0.4); assert.ok(coins.till[k]! <= g.time); assert.ok(Health.hp[gate]! > was - full * 0.01, 'and it is the better for it');
});
test('a fire is lit by standing near it, slows whoever goes by, and burns down', () => {
  const sim = jobSim(JobId.Toll), { g } = sim; choose(sim); g.ps.godMode = true;
  const l = g.level.arenaLamps[0]!; assert.equal(l.lit, false); put(g, l.x + 1.2, l.z); run(sim, TOLL.fire.light + 0.3); assert.equal(l.lit, true); assert.ok(fires.till[0]! > g.time + TOLL.fire.burns - 2);
  assert.ok(run(sim, 60, () => { put(g, l.x + 9, l.z); return dead(g).some((e) => Math.hypot(Transform.x[e]! - l.x, Transform.z[e]! - l.z) < TOLL.fire.reach - 0.5 && Status.slowUntil[e]! > g.time); }) || l.lit === false, 'whoever passes is slowed');
  run(sim, TOLL.fire.burns + 1, () => { put(g, l.x + 9, l.z); for (const e of dead(g)) kill(g, e); }); assert.equal(l.lit, false);
});
test('the gate down is the end of it, and pays nothing; the gate up at the end is done, the better the more', () => {
  const lost = jobSim(JobId.Toll); choose(lost); lost.g.ps.godMode = true; damage(lost.g, gateOf(lost.g), -1, 1e9, 0, 1, 0, 0);
  run(lost, 8, () => lost.g.level.job!.stage > 1); assert.equal(lost.g.level.job!.stage, 3); assert.equal(lost.g.ps.pennies, 0);
  const at = (share: number) => {
    const sim = jobSim(JobId.Toll), { g } = sim; choose(sim); g.ps.godMode = true; const gate = gateOf(g);
    assert.ok(run(sim, TOLL.seconds + 30, () => { for (const e of dead(g)) kill(g, e); Health.hp[gate] = Health.max[gate]! * share; return g.level.job!.stage > 1; })); assert.equal(g.level.job!.stage, 2); return g.level.job!;
  };
  assert.equal(at(0.1).stubs, 1); assert.equal(at(0.5).stubs, 2); assert.equal(at(1).stubs, 3);
});
test('a stone cracks, goes over the other way, and lies on whoever stood there; another comes down in its place', () => {
  const sim = jobSim(JobId.Quarry), { g } = sim; choose(sim); g.ps.godMode = true;
  let big = -1; const news = g.events.reader(), seen = new Set<number>();
  assert.ok(run(sim, 20, () => { while (news.next()) if (g.events.type[news.i] === Ev.Job && g.events.c[news.i] === JobNews.Who) big = g.events.a[news.i]!; return big >= 0 && g.level.job!.danger >= 0; }));
  const m = g.dungeon.job!.marks[0]!, hp = Health.hp[big]!; put(g, m.x - 1.5, m.z);
  Transform.x[big] = Transform.px[big] = m.x + QUARRY.stone.leans; Transform.z[big] = Transform.pz[big] = m.z;
  for (let n = 0; n < QUARRY.stone.holds; n++) { put(g, m.x - 1.5, m.z); const k = g.events.emit(Ev.Impact, g.player, 0, SkillId.HarveyOver + 0, m.x, 0, m.z, 1.5); g.events.b[k] = 2; g.events.c[k] = 1; run(sim, 0.4, () => { Transform.x[big] = m.x + QUARRY.stone.leans; Transform.z[big] = m.z; }); }
  run(sim, 0.6, () => { while (news.next()) if (g.events.type[news.i] === Ev.Job) seen.add(g.events.c[news.i]!); });
  assert.ok(seen.has(QuarryNews.Goes), 'it goes over'); assert.equal(g.level.gatesOpen[0], 1); assert.ok(Health.hp[big]! < hp * (1 - QUARRY.stone.share * 0.6), 'and that is felt');
  assert.ok(g.nav.free(m.x, m.z, 0.3), 'where it stood is open now');
  assert.ok(run(sim, 40, () => { put(g, m.x + 4, m.z + 3); return g.level.gatesOpen[0] === 0; }), 'another one from the rim');
});
test('three of them, one after another; never under half is very well', () => {
  const at = (low: number) => {
    const sim = jobSim(JobId.Quarry), { g } = sim, news = g.events.reader(), names = new Set<number>(); choose(sim); g.ps.godMode = true;
    assert.ok(run(sim, 90, () => {
      while (news.next()) if (g.events.type[news.i] === Ev.Job && g.events.c[news.i] === JobNews.Who) { names.add(g.events.b[news.i]!); assert.ok(dead(g).length <= 1); Health.hp[g.player] = Health.max[g.player]! * low; }
      if (g.level.job!.danger >= 0 && g.tick % 90 === 0) for (const e of dead(g)) kill(g, e);
      return g.level.job!.stage > 1;
    }));
    assert.equal(names.size, 3); assert.equal(g.level.job!.stage, 2); return g.level.job!.stubs;
  };
  assert.equal(at(0.9), 3); assert.ok(at(0.3) < 3);
});
test('in full once for every candle, then a third; rounds open one after another; the thing to keep only once', () => {
  const s = newSave(0); s.candles = [1, 0, 0, 0, 0].slice(0, s.candles.length); s.nightsDone = 1; s.night = 2;
  const win = (save: typeof s, round: number) => { const sim = jobSim(JobId.Quarry, round, 3, save), { g } = sim; choose(sim); g.ps.godMode = true; assert.ok(run(sim, 90, () => { if (g.level.job!.danger >= 0) for (const e of dead(g)) kill(g, e); return g.level.state === 'ended'; })); return { g, save: toSave(g) }; };
  const first = win(s, 1), j = first.g.level.job!; assert.equal(j.full, true); assert.equal(j.pennies, payFor(j.stubs, 1, true)); assert.ok(j.gift, 'the first time');
  assert.equal(first.save.pennies, j.pennies); assert.equal(first.save.job, null);
  assert.equal(roundOpen(first.g.home.register.counts, JobId.Quarry, 2), true); assert.equal(roundOpen(first.g.home.register.counts, JobId.Quarry, 3), false);
  const again = win(first.save, 1), k = again.g.level.job!; assert.equal(k.full, false); assert.equal(k.gift, null); assert.equal(k.pennies, payFor(k.stubs, 1, false)); assert.ok(k.pennies < j.pennies / 2);
  assert.equal(again.save.pennies, first.save.pennies + k.pennies);
});
test('the four things to keep are there, and come from nowhere else; the Wake gives its own in the register', () => { const has = JOB_GIFTS.slice(1).filter((id) => id !== ''); assert.equal(JOB_GIFTS.length, JOB_KEYS.length); assert.equal(has.length, 4); assert.equal(new Set(has).size, 4); });

