import assert from 'node:assert/strict';
import test from 'node:test';
import v8 from 'node:v8';
import vm from 'node:vm';
import { Fighter, Health, Transform } from '../../src/game/components.ts';
import { STEP } from '../../src/game/game.ts';
import { fighters } from '../../src/game/spatial.ts';
import { playerSystem } from '../../src/game/player/player.ts';
import { combatSystem } from '../../src/game/systems/combat.ts';
import { lootSystem } from '../../src/game/systems/loot.ts';
import { statusSystem } from '../../src/game/systems/status.ts';
import { cherishedWith } from '../../src/game/systems/loot.ts';
import { refreshStats } from '../../src/game/player/state.ts';
import { arena, spawnTallowed } from './arena.ts';
import { Bot } from './bot.ts';
import { fight } from './tune.ts';

test('twenty Tallowed at level 2: a fight of some length, won by decent play, with Flame going up and down', () => {
  let seconds = 0, dead = 0; const flame: number[] = [];
  for (let i = 0; i < 6; i++) { const r = fight(2, 20, 100 + i); seconds += r.seconds / 6; dead += +r.dead; flame.push(...r.bot.flame); assert.ok(r.dead || r.left === 0); }
  flame.sort((a, b) => a - b);
  const q = (x: number) => flame[Math.floor(flame.length * x)]!;
  console.log(`twenty Tallowed: ${seconds.toFixed(1)} s, lost ${dead}/6, Flame 10/50/90%: ${q(0.1).toFixed(0)} ${q(0.5).toFixed(0)} ${q(0.9).toFixed(0)}`);
  assert.ok(seconds > 11 && seconds < 35); assert.ok(dead <= 1); assert.ok(q(0.1) < 50 && q(0.9) < 95 && q(0.9) - q(0.1) > 15);
});

test('a minute among sixty: under 1 ms a step for these systems, and the heap does not grow', () => {
  const { s, g, p } = arena(6, 3), bot = new Bot(g, {});
  for (const e of ['reapWave', 'danceFire', 'censerPull', 'dawnEcho'] as const) { const it = cherishedWith(g, e); g.ps.equipped[it.slot] = it; }
  refreshStats(g);
  bot.stats.flame.push = () => 0;
  const ours = new Set([playerSystem, combatSystem, statusSystem, lootSystem]), cost = new Float64Array(3600), dt = STEP;
  let at = 0;
  // Times only the systems under test; everything else runs as usual.
  for (const sys of s.systems) if (ours.has(sys)) { const step = sys.step; (sys as { step: typeof step }).step = (a, b) => { const t = performance.now(); step.call(sys, a, b); cost[at] = cost[at]! + performance.now() - t; }; }
  v8.setFlagsFromString('--expose-gc'); const gc = vm.runInNewContext('gc') as () => void;
  const refill = () => { const n = s.countEnemies(); for (let i = n; i < 60; i++) { const a = g.rng.range(0, 6.28), d = g.rng.range(5, 12); spawnTallowed(g, Math.min(37, Math.max(3, Transform.x[p]! + Math.sin(a) * d)), Math.min(37, Math.max(3, Transform.z[p]! + Math.cos(a) * d)), 6); } Health.hp[p] = Health.max[p]!; };
  const minute = (n: number) => { for (let i = 0; i < n; i++) { if (i % 30 === 0) refill(); g.ps.flame = Math.max(g.ps.flame, 30); bot.think(); s.step(dt); if (at < 3599) at++; } };
  minute(3000); gc(); const before = process.memoryUsage().heapUsed; at = 0; cost.fill(0);
  minute(3600); const wild = process.memoryUsage().heapUsed; gc(); const after = process.memoryUsage().heapUsed;
  const c = cost.subarray(0, at).slice().sort();
  console.log(`60 enemies, 60 s: p50 ${c[Math.floor(c.length * 0.5)]!.toFixed(3)} ms, p95 ${c[Math.floor(c.length * 0.95)]!.toFixed(3)} ms, heap ${((after - before) / 1024).toFixed(0)} KB after collection, ${((wild - before) / 1024).toFixed(0)} KB before it, ${bot.stats.kills} finished`);
  assert.equal(g.ps.dead, false);
  assert.ok(c[Math.floor(c.length * 0.95)]! < 1); assert.ok(after - before < 256 * 1024, `${after - before}`);
  assert.ok(fighters.near(20, 20, 40) > 0 && Fighter.level[p] === 6);
});
