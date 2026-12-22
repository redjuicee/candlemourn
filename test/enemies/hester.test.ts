import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Anim, Brain, Health, Model, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { Moment, OSMER_MOMENTS } from '../../src/game/data/enemies.ts';
import { HESTER_MOVES, HESTER_STATS } from '../../src/game/data/hester.ts';
import { hesterMind, HesterMode, spawnHester } from '../../src/game/enemies/hester.ts';
import { inShape, spawnEnemy } from '../../src/game/enemies/index.ts';
import { AreaId, Clip, ModelId, SkillId, TelegraphShape } from '../../src/game/ids.ts';
import { KEEPERS, OSMER } from '../../src/game/text.ts';
import { fightBot, type BotOptions } from './bot.ts';
import { arena, run } from './util.ts';

const HP = 192;
function fight(seed: number, o: BotOptions | null, limit = 240) {
  const a = arena(seed), { g, p } = a, r = g.events.reader(); Health.max[p] = Health.hp[p] = HP;
  spawnHester(g, 20, 11);
  if (!o) Transform.z[p] = 14;
  const bot = o ? fightBot(a, o) : null, log = { time: 0, lost: 0, drunk: 0, phases: [] as number[], says: new Set<number>(), most: 0, skills: new Set<number>() }, dead = g.world.query(Brain);
  while (log.time < limit && g.level.state === 'playing' && !g.ps.dead) {
    bot?.(); a.sim.step(1 / 60); log.time += 1 / 60; if (g.level.state === 'playing') log.most = Math.max(log.most, dead.count);
    if (o && Health.hp[p]! < HP * 0.4 && log.drunk < 3 && Health.hp[p]! > 0) { Health.hp[p] = Health.hp[p]! + HP * 0.45; log.drunk++; }
    while (r.next()) {
      const i = r.i, e = g.events;
      if (e.type[i] === Ev.BossPhase) log.phases.push(e.c[i]!);
      if (e.type[i] === Ev.Speak) log.says.add(e.c[i]!);
      if (e.type[i] === Ev.Telegraph) { log.skills.add(e.b[i]!); assert.ok(e.w[i]! >= 0.5, `${e.b[i]} announced ${e.w[i]}`); }
      if (e.type[i] === Ev.Hit && e.a[i] === p) log.lost += e.v[i]!;
    }
  }
  return { a, log };
}

test('she has something to say for every moment', () => {
  assert.deepEqual(Object.keys(KEEPERS[AreaId.Weir]!.says), Object.keys(OSMER));
  for (const [m, lines] of Object.entries(KEEPERS[AreaId.Weir]!.says)) assert.ok(lines.length >= 2, m);
});

test('somebody who dodges is through with her in 75 to 120 seconds, and has seen all of it', () => {
  let sum = 0; const out: string[] = [];
  for (let seed = 1; seed <= 5; seed++) {
    const { a, log } = fight(seed, { dps: 90, reaction: 0.3 });
    assert.equal(a.g.level.state, 'naming', `seed ${seed} after ${log.time.toFixed(0)} s, part ${a.g.level.bossPhase}`);
    assert.deepEqual(log.phases, [1, 2, 3]); assert.ok(log.most >= 3 && log.most <= HESTER_MOVES.call.most, `${log.most} of them`);
    for (const m of [Moment.Enter, Moment.Phase2, Moment.Summon, Moment.Phase3, Moment.Ask, Moment.Named]) assert.ok(log.says.has(m), `said ${OSMER_MOMENTS[m]}`);
    for (const s of ['HesterMow', 'HesterThrust', 'HesterKey', 'HesterWave', 'HesterWheel', 'HesterRush', 'HesterHands'] as const) assert.ok(log.skills.has(SkillId[s]), `seed ${seed}: ${s}`);
    sum += log.time; out.push(`${log.time.toFixed(0)} s, lost ${log.lost.toFixed(0)}`);
  }
  console.log(`  Hester: ${out.join('; ')}`);
  assert.ok(sum / 5 > 75 && sum / 5 < 120, `mean ${sum / 5}`);
});

test('nothing she does, one after the other or together, needs the dodge step', () => {
  // Whenever something new is on the floor: she thinks for 0.3 s, then walks. Everywhere she can be without having been touched, over all that is
  // still to land. That must never be nowhere. The pace is that of wading until the water has gone.
  const CELL = 0.3, N = Math.ceil(40 / CELL), STEP = 0.075;
  let groups = 0, least = Infinity;
  for (let seed = 1; seed <= 4; seed++) {
    const a = arena(seed), { g, p } = a, r = g.events.reader(), b = spawnHester(g, 20, 11), bot = fightBot(a, { dps: 60, reaction: 0.3 });
    Health.max[p] = Health.hp[p] = 1e6;
    let due: { at: number; e: number[] }[] = [];
    for (let i = 0; i < 60 * 200 && g.level.state === 'playing'; i++) {
      bot(); a.sim.step(1 / 60);
      const older = due.length > 0; let fresh = false;
      while (r.next()) {
        const k = r.i, e = g.events;
        if (e.type[k] === Ev.TelegraphEnd && e.a[k] === b) due = [];
        if (e.type[k] === Ev.Telegraph && e.a[k] === b) { fresh = true; due.push({ at: g.time + e.w[k]!, e: [e.c[k]!, e.x[k]!, e.z[k]!, e.dx[k]!, e.dz[k]!, e.v[k]!, e.y[k]!] }); }
      }
      due = due.filter((q) => q.at > g.time);
      if (!fresh) continue;
      groups++;
      const px = Transform.x[p]!, pz = Transform.z[p]!, bx = Transform.x[b]!, bz = Transform.z[b]!, end = Math.max(...due.map((q) => q.at)) + STEP;
      // Earliest time she can be in each cell; a cell is lost again when something lands on it.
      let here = new Set([Math.round(pz / CELL) * N + Math.round(px / CELL)]), reach = 0;
      for (let t = g.time; t < end && here.size; t += STEP) {
        if (older || t - g.time >= 0.3) reach += (g.level.bossPhase === 3 ? 5.4 : 4.05) * STEP;
        while (reach >= CELL * 1.2) {
          reach -= CELL * 1.2;
          const more = new Set(here);
          for (const c of here) for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
            const X = (c % N) + ox, Z = Math.floor(c / N) + oz, x = X * CELL, z = Z * CELL;
            if (x > 7.5 && x < 32.5 && z > 7.5 && z < 32.5 && Math.hypot(x - bx, z - bz) > 1.35) more.add(Z * N + X);
          }
          here = more;
        }
        for (const q of due) if (q.at > t && q.at <= t + STEP) for (const c of here) if (inShape(q.e[0]!, q.e[1]!, q.e[2]!, q.e[3]!, q.e[4]!, q.e[5]!, q.e[6]!, (c % N) * CELL, Math.floor(c / N) * CELL)) here.delete(c);
        if (here.size > 0) least = Math.min(least, here.size);
      }
      assert.ok(here.size > 0, `seed ${seed}, ${g.time.toFixed(1)} s, part ${g.level.bossPhase}: nowhere to be. ${due.map((q) => q.e.map((v) => v.toFixed(1)).join(' ')).join(' | ')}`);
    }
  }
  assert.ok(groups > 150); console.log(`  ${groups} times something new was on the floor; at the tightest there were ${least} places to be`);
});

test('the way through the water is shown in time, and is dry to the end', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const a = arena(seed), { g, p } = a, r = g.events.reader(); spawnHester(g, 20, 11); Health.hp[p] = Health.max[p] = 1e6; Transform.x[p] = 14 + seed * 2; Transform.z[p] = 16;
    let seen = 0; const rows: number[][] = [];
    for (let i = 0; i < 60 * 22 && seen === 0; i++) { a.sim.step(1 / 60); while (r.next()) { const e = g.events, k = r.i; if (e.type[k] === Ev.Telegraph && e.b[k] === SkillId.HesterWave) { seen++; assert.ok(e.w[k]! >= 0.9); rows.push([e.x[k]!, e.z[k]!, e.dx[k]!, e.dz[k]!, e.v[k]!, e.y[k]!]); } } }
    assert.equal(seen, HESTER_MOVES.wave.rows * 2);
    let dry = 0;
    for (let x = 8; x < 32; x += 0.1) { let wet = false; for (let z = 8; z < 32 && !wet; z += 0.5) wet = rows.some((q) => inShape(TelegraphShape.Line, q[0]!, q[1]!, q[2]!, q[3]!, q[4]!, q[5]!, x, z)); if (!wet) dry += 0.1; }
    assert.ok(Math.abs(dry - HESTER_MOVES.wave.gap * 2) < 0.3, `${dry}`);
  }
});

test('the key stuck in the floor and her hands in the water are when to hit her', () => {
  const a = arena(3), { g, p } = a, b = spawnHester(g, 20, 11); Transform.z[p] = 15; Health.invuln[p] = Infinity;
  let guarded = 0, open = 0;
  for (let i = 0; i < 60 * 40; i++) { a.sim.step(1 / 60); if (hesterMind.mode === HesterMode.Rest) open = Math.max(open, -Health.armor[b]!); else if (hesterMind.mode === HesterMode.Breath) guarded = Math.max(guarded, Health.armor[b]!); }
  assert.ok(guarded > 0.1 && open > 0.05);
});

test('standing still loses, and she starts again when somebody comes back', () => {
  const { a, log } = fight(1, null), { g, p } = a, b = g.world.deref(g.level.boss);
  assert.ok(g.ps.dead && log.time < 60, `after ${log.time}`);
  Health.hp[b] = 100;
  run(a, 3); g.ps.dead = false; Health.hp[p] = HP; Transform.x[p] = 35; Transform.z[p] = 36; run(a, 1);
  assert.equal(Health.hp[b], HESTER_STATS.hp); assert.equal(g.level.bossPhase, 0);
  Transform.x[p] = 20; Transform.z[p] = 17; run(a, 0.2); assert.equal(g.level.bossPhase, 1);
});

test('she lets go of the key, kneels, is told, and when the last sluice is open she and all of them sit down', () => {
  const a = arena(2), { g, p } = a, b = spawnHester(g, 20, 11), left = spawnEnemy(g, ModelId.TallowedA, 30, 30, 0, -1, 'idle', 1);
  Transform.z[p] = 16; Health.invuln[p] = Infinity; run(a, 3);
  // Not even one enormous blow skips a part.
  const clips: number[] = [];
  for (let i = 0; i < 3; i++) { damage(g, b, p, 1e5, 0, 0, 1, 0); run(a, 0.1); clips.push(Anim.clip[b]!); run(a, 3.4); assert.equal(g.level.state, i < 2 ? 'playing' : 'naming'); }
  assert.deepEqual(clips, [Clip.snuffout, Clip.rise, Clip.kneel]);
  run(a, 12); assert.equal(g.level.state, 'naming'); assert.ok(Model.flame[b]! > 0.5);
  const helpers = g.world.query(Brain); assert.ok(helpers.count >= 2);
  g.commands.finishCandle(); run(a, 3.5);
  assert.equal(g.level.state, 'ended'); assert.equal(Anim.clip[b], Clip.sit); assert.equal(Anim.clip[left], Clip.sit); assert.equal(Model.flame[b], 0);
  for (let i = 0; i < helpers.count; i++) assert.equal(Anim.clip[helpers.ids[i]!], Clip.sit);
});

test('without the key she only does what can be done without it', () => {
  const a = arena(4), { g, p } = a, b = spawnHester(g, 20, 11), bare = new Set<number>([Clip.rise, Clip.circle, Clip.run, Clip.frenzy]);
  Transform.z[p] = 16; Health.invuln[p] = Infinity; run(a, 3);
  for (let i = 0; i < 2; i++) { damage(g, b, p, 1e5, 0, 0, 1, 0); run(a, 3); }
  const bot = fightBot(a, { dps: 5, reaction: 0.3 });
  run(a, 25, () => { bot(); assert.ok(bare.has(Anim.clip[b]!), `clip ${Anim.clip[b]}`); });
});
