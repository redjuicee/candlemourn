import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Anim, Brain, Health, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { Moment, OSMER_LAMPS, OSMER_MOMENTS, OSMER_STATS } from '../../src/game/data/enemies.ts';
import { inShape, spawnEnemy } from '../../src/game/enemies/index.ts';
import { spawnOsmer } from '../../src/game/enemies/osmer.ts';
import { Clip, ModelId } from '../../src/game/ids.ts';
import { OSMER } from '../../src/game/text.ts';
import { fightBot, type BotOptions } from './bot.ts';
import { arena, run } from './util.ts';

const HP = 192;
function fight(seed: number, o: BotOptions | null, limit = 240) {
  const a = arena(seed), { g, p } = a, r = g.events.reader(); Health.max[p] = Health.hp[p] = HP;
  spawnOsmer(g, 20, 11);
  if (!o) { Transform.z[p] = 14; }
  const bot = o ? fightBot(a, o) : null, log = { time: 0, lost: 0, drunk: 0, phases: [] as number[], says: new Set<number>(), out: 0, relit: 0 };
  while (log.time < limit && g.level.state === 'playing' && !g.ps.dead) {
    bot?.(); a.sim.step(1 / 60); log.time += 1 / 60;
    // Three drinks, like the real thing.
    if (o && Health.hp[p]! < HP * 0.4 && log.drunk < 3 && Health.hp[p]! > 0) { Health.hp[p] = Health.hp[p]! + HP * 0.45; log.drunk++; }
    while (r.next()) {
      const i = r.i, e = g.events;
      if (e.type[i] === Ev.BossPhase) log.phases.push(e.c[i]!);
      if (e.type[i] === Ev.Speak) log.says.add(e.c[i]!);
      if (e.type[i] === Ev.BrazierOut) log.out++;
      if (e.type[i] === Ev.BrazierLit) log.relit++;
      if (e.type[i] === Ev.Hit && e.a[i] === p) log.lost += e.v[i]!;
    }
  }
  return { a, log };
}

test('his moments are named in the order the words are written', () => { assert.deepEqual([...OSMER_MOMENTS], Object.keys(OSMER)); assert.equal(Moment.End, OSMER_MOMENTS.length - 1); });

test('somebody who dodges beats him in about a minute and a half', () => {
  let sum = 0; const out: string[] = [];
  for (let seed = 1; seed <= 6; seed++) {
    // What the test players of test/bot do to him with the whole game behind them when nothing keeps them off.
    const { a, log } = fight(seed, { dps: 90, reaction: 0.3 });
    assert.equal(a.g.level.state, 'naming', `seed ${seed} after ${log.time.toFixed(0)} s, phase ${a.g.level.bossPhase}`);
    assert.deepEqual(log.phases, [1, 2, 3]); assert.ok(log.out >= 4 && log.relit >= 4);
    for (const m of [Moment.Enter, Moment.Phase2, Moment.LampRelit, Moment.Summon, Moment.Phase3, Moment.Ask, Moment.Named]) assert.ok(log.says.has(m), `said ${OSMER_MOMENTS[m]}`);
    sum += log.time; out.push(`${log.time.toFixed(0)} s, lost ${log.lost.toFixed(0)}`);
  }
  console.log(`  Osmer: ${out.join('; ')}`);
  assert.ok(sum / 6 > 70 && sum / 6 < 125, `mean ${sum / 6}`);
});

test('nothing he does needs the dodge step', () => {
  // From wherever she stands when a shape appears, safe floor is within a walk: 5.4 m/s, after 0.3 s of thinking.
  let shapes = 0, worst = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const a = arena(seed), { g, p } = a, r = g.events.reader(); Health.hp[p] = 1e6;
    const b = spawnOsmer(g, 20, 11), bot = fightBot(a, { dps: 50, reaction: 0.3 });
    for (let i = 0; i < 60 * 200 && g.level.state === 'playing'; i++) {
      bot(); a.sim.step(1 / 60);
      const now: number[] = []; while (r.next()) if (g.events.type[r.i] === Ev.Telegraph && g.events.a[r.i] === b) now.push(r.i);
      for (const k of now) {
        const e = g.events, w = e.w[k]!, together = now.filter((j) => Math.abs(e.w[j]! - w) < 0.3);
        const safe = (x: number, z: number) => together.every((j) => !inShape(e.c[j]!, e.x[j]!, e.z[j]!, e.dx[j]!, e.dz[j]!, e.v[j]!, e.y[j]!, x, z));
        const x = Transform.x[p]!, z = Transform.z[p]!;
        let need = safe(x, z) ? 0 : 99;
        for (let d = 0.1; d < 8 && need === 99; d += 0.1) for (let t = 0; t < 32; t++) {
          const ux = Math.sin((t / 32) * Math.PI * 2), uz = Math.cos((t / 32) * Math.PI * 2);
          if (!safe(x + ux * d, z + uz * d)) continue;
          const along = Math.max(0, Math.min(d, (Transform.x[b]! - x) * ux + (Transform.z[b]! - z) * uz));
          if (along > 0.05 && Math.hypot(x + ux * along - Transform.x[b]!, z + uz * along - Transform.z[b]!) < 1.4) continue;
          need = d; break;
        }
        shapes++; worst = Math.max(worst, need / ((w - 0.3) * 5.4));
      }
    }
  }
  assert.ok(shapes > 300); assert.ok(worst <= 1, `worst case takes ${(worst * 100).toFixed(0)}% of the time there is`);
  console.log(`  ${shapes} shapes, tightest leaves ${((1 - worst) * 100).toFixed(0)}% to spare without the dodge`);
});

test('standing still loses, and he starts again when she comes back', () => {
  const { a, log } = fight(1, null), { g, p } = a, b = g.world.deref(g.level.boss);
  assert.ok(g.ps.dead && log.time < 60, `after ${log.time}`);
  Health.hp[b] = 100; g.level.arenaLamps[2]!.lit = false;
  run(a, 3); g.ps.dead = false; Health.hp[p] = HP; Transform.x[p] = 35; Transform.z[p] = 36; run(a, 1);
  assert.equal(Health.hp[b], OSMER_STATS.hp); assert.equal(g.level.bossPhase, 0); assert.ok(g.level.arenaLamps.every((l) => l.lit));
  Transform.x[p] = 20; Transform.z[p] = 17; run(a, 0.2); assert.equal(g.level.bossPhase, 1);
});

test('the dark makes him hard and the lamps make him soft', () => {
  const a = arena(2), { g, p } = a, b = spawnOsmer(g, 20, 11); Transform.z[p] = 16; Health.invuln[p] = Infinity;
  run(a, 3); damage(g, b, p, OSMER_STATS.hp * 0.45, 0, 0, 1, 0); run(a, 3.2);
  assert.equal(g.level.bossPhase, 2); assert.ok(g.level.arenaLamps.every((l) => !l.lit)); run(a, 0.1);
  assert.ok(Math.abs(Health.armor[b]! - OSMER_LAMPS.armor[0]!) < 1e-5);
  for (let i = 0; i < 4; i++) { const l = g.level.arenaLamps[i]!; let n = 0; while (!l.lit && n++ < 200) { Transform.x[p] = l.x + 1; Transform.z[p] = l.z; a.sim.step(1 / 60); } assert.ok(n < 100); assert.ok(Math.abs(Health.armor[b]! - OSMER_LAMPS.armor[i + 1]!) < 1e-5); }
  assert.equal(Anim.clip[b], Clip.kneel);
});

test('he kneels, is told, and when the candle is out they all sit down', () => {
  const a = arena(2), { g, p } = a, b = spawnOsmer(g, 20, 11), left = spawnEnemy(g, ModelId.TallowedA, 30, 30, 0, -1, 'idle', 1), asleep = spawnEnemy(g, ModelId.Tollman, 6, 34, 0, -1, 'idle', 1);
  Transform.z[p] = 16; Health.invuln[p] = Infinity; run(a, 3);
  // Not even one enormous blow skips a phase.
  for (let i = 0; i < 3; i++) { damage(g, b, p, 1e5, 0, 0, 1, 0); run(a, 3.5); assert.equal(g.level.state, i < 2 ? 'playing' : 'naming'); }
  assert.equal(Anim.clip[b], Clip.kneel); run(a, 12); assert.equal(g.level.state, 'naming');
  const helpers = g.world.query(Brain); assert.ok(helpers.count >= 2);
  g.commands.finishCandle(); run(a, 3.5);
  assert.equal(g.level.state, 'ended'); assert.equal(Anim.clip[left], Clip.sit); assert.equal(Anim.clip[asleep], Clip.sit);
  for (let i = 0; i < helpers.count; i++) assert.equal(Anim.clip[helpers.ids[i]!], Clip.sit);
});
