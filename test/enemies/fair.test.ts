import assert from 'node:assert/strict';
import test from 'node:test';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { Ev, HitFlag } from '../../src/core/events.ts';
import { Health, Motion, Transform } from '../../src/game/components.ts';
import { inShape, spawnEnemy, wakePack } from '../../src/game/enemies/index.ts';
import { ENEMIES } from '../../src/game/data/enemies.ts';
import { ModelId, SkillId } from '../../src/game/ids.ts';
import { spawnOsmer } from '../../src/game/enemies/osmer.ts';
import { fightBot } from './bot.ts';
import { arena, horde, run, type Puppet } from './util.ts';

/** Watches every blow: each must have been on the floor, long enough, where the Mourner stood. */
function referee(a: Puppet) {
  const { g, p } = a, r = g.events.reader(), open: number[][] = [];
  const seen = { hits: 0, shapes: 0, bad: [] as string[] };
  // Called before each step, so positions are the ones the step will judge.
  return { seen, look(px: number, pz: number) {
    while (r.next()) {
      const i = r.i, e = g.events;
      if (e.type[i] === Ev.Telegraph) { seen.shapes++; if (e.w[i]! < 0.499) seen.bad.push(`skill ${e.b[i]} warned only ${e.w[i]}`); open.push([e.a[i]!, e.b[i]!, e.c[i]!, e.x[i]!, e.z[i]!, e.dx[i]!, e.dz[i]!, e.v[i]!, e.y[i]!, g.time + e.w[i]!]); }
      if (e.type[i] === Ev.TelegraphEnd) for (let k = open.length - 1; k >= 0; k--) if (open[k]![0] === e.a[i]) open.splice(k, 1);
      if (e.type[i] === Ev.Hit && e.a[i] === p && !(e.c[i]! & HitFlag.Burn)) {
        seen.hits++;
        if (!open.some((t) => Math.abs(t[9]! - g.time) < 0.03 && inShape(t[2]!, t[3]!, t[4]!, t[5]!, t[6]!, t[7]! + 0.01, t[8]! + (t[2] === 3 ? -0.01 : 0.01), px, pz))) seen.bad.push(`a hit for ${e.v[i]} at ${g.time.toFixed(2)} from nowhere`);
      }
    }
    for (let k = open.length - 1; k >= 0; k--) if (open[k]![9]! < g.time - 0.1) open.splice(k, 1);
  } };
}

test('every hit was on the floor at least half a second before, where it fell', () => {
  for (const seed of [1, 2]) {
    const a = arena(seed), { g, p } = a, ref = referee(a);
    horde(g, 14); for (let i = 0; i < 3; i++) { spawnEnemy(g, ModelId.Wickhound, 10 + i * 5, 5, 0, 1, 'idle', 3); spawnEnemy(g, ModelId.Chandler, 12 + i * 5, 11, 0, 1, 'idle', 3); }
    spawnEnemy(g, ModelId.Tollman, 20, 13, 0, 1, 'idle', 3);
    wakePack(g, 1, 20, 14);
    for (let i = 0; i < 60 * 60; i++) {
      const t = g.time; Motion.vx[p] = Math.cos(t * 0.8) * 2.5; Motion.vz[p] = Math.sin(t * 0.53) * 2.5;
      const x = Transform.x[p]!, z = Transform.z[p]!;
      a.sim.step(1 / 60); ref.look(x, z);
    }
    assert.deepEqual(ref.seen.bad, []); assert.ok(ref.seen.hits > 20, `${ref.seen.hits} hits`);
  }
});

test('and so was every one of Osmer\'s', () => {
  const a = arena(3), { g, p } = a, ref = referee(a), b = spawnOsmer(g, 20, 12);
  Health.max[b] = Health.hp[b] = 9000;
  let skills = 0;
  const r = g.events.reader(), bot = fightBot(a, { dps: 60, reaction: 9 });
  for (let i = 0; i < 60 * 240 && g.level.state === 'playing'; i++) {
    bot(); const x = Transform.x[p]!, z = Transform.z[p]!;
    a.sim.step(1 / 60); ref.look(x, z);
    while (r.next()) if (g.events.type[r.i] === Ev.Telegraph && g.events.b[r.i]! >= SkillId.OsmerSweep) skills |= 1 << (g.events.b[r.i]! - SkillId.OsmerSweep);
  }
  assert.deepEqual(ref.seen.bad, []); assert.ok(ref.seen.hits > 10);
  assert.equal(skills, 0b100111, 'sweeps, floor, reach and frenzy were all seen');
});

test('attack data keeps the half-second rule', () => {
  for (const s of ENEMIES) for (const a of [s.attack, s.attack2]) if (a.damage > 0) assert.ok(a.windup >= 0.5, s.name);
});

test('sixty of them cost under 1.5 ms a step and allocate nothing', () => {
  setFlagsFromString('--expose_gc'); const gc = runInNewContext('gc') as () => void;
  const a = arena(11), { g } = a;
  horde(g, 40, 20, 9, 16);
  for (let i = 0; i < 8; i++) { spawnEnemy(g, ModelId.Wickhound, 6 + i * 3.5, 4, 0, 1, 'idle', 1); spawnEnemy(g, ModelId.Chandler, 6 + i * 3.5, 36, Math.PI, 1, 'idle', 1); }
  for (let i = 0; i < 4; i++) spawnEnemy(g, ModelId.Tollman, 8 + i * 7, 12, 0, 1, 'idle', 1);
  wakePack(g, 1, 20, 14);
  const system = a.sim.systems[0]!, step = system.step.bind(system), n = 1800, times = new Float64Array(n);
  let k = -1;
  system.step = (game, dt) => { const t = performance.now(); step(game, dt); if (k >= 0 && k < n) times[k++] = performance.now() - t; };
  run(a, 15);
  gc(); gc(); const before = process.memoryUsage().heapUsed;
  k = 0; for (let i = 0; i < n; i++) { Motion.vx[a.p] = Math.sin(i * 0.02) * 3; a.sim.step(1 / 60); }
  gc(); gc(); const grown = process.memoryUsage().heapUsed - before;
  times.sort();
  const p95 = times[Math.floor(n * 0.95)]!;
  console.log(`  60 enemies: median ${times[n >> 1]!.toFixed(3)} ms, 95% ${p95.toFixed(3)} ms, worst ${times[n - 1]!.toFixed(2)} ms, heap ${(grown / 1024).toFixed(0)} KB after 30 s`);
  assert.ok(p95 < 1.5); assert.ok(grown < 200 * 1024);
});
