import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Anim, Brain, Health, Model, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { Moment, OSMER_MOMENTS } from '../../src/game/data/enemies.ts';
import { HARVEY_MOVES, HARVEY_STATS } from '../../src/game/data/harvey.ts';
import { HarveyIn, harveyMind, HarveyMode, spawnHarvey } from '../../src/game/enemies/harvey.ts';
import { inShape, spawnEnemy } from '../../src/game/enemies/index.ts';
import { AreaId, Clip, ModelId, SkillId, TelegraphShape } from '../../src/game/ids.ts';
import { KEEPERS, OSMER } from '../../src/game/text.ts';
import { candleOut, threeNow } from '../../src/game/systems/notices.ts';
import { THREE } from '../../src/game/words/harvey.ts';
import { fightBot, type BotOptions } from './bot.ts';
import { arena, run, type Puppet } from './util.ts';

const HP = 192;
function fight(seed: number, o: BotOptions | null, limit = 240) {
  const a = arena(seed), { g, p } = a, r = g.events.reader(); Health.max[p] = Health.hp[p] = HP;
  spawnHarvey(g, 20, 11);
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

test('he has something to say for every moment', () => {
  assert.deepEqual(Object.keys(KEEPERS[AreaId.Field]!.says), Object.keys(OSMER));
  for (const [m, lines] of Object.entries(KEEPERS[AreaId.Field]!.says)) assert.ok(lines.length >= 2, m);
});

test('somebody who dodges is through with him in 80 to 120 seconds, and has seen all of it', () => {
  let sum = 0; const out: string[] = [];
  for (let seed = 1; seed <= 5; seed++) {
    const { a, log } = fight(seed, { dps: 90, reaction: 0.3 });
    assert.equal(a.g.level.state, 'naming', `seed ${seed} after ${log.time.toFixed(0)} s, part ${a.g.level.bossPhase}`);
    assert.deepEqual(log.phases, [1, 2, 3]); assert.ok(log.most >= 3 && log.most <= HARVEY_MOVES.call.most, `${log.most} of them`);
    for (const m of [Moment.Enter, Moment.Phase2, Moment.Summon, Moment.Phase3, Moment.Ask, Moment.Named]) assert.ok(log.says.has(m), `said ${OSMER_MOMENTS[m]}`);
    for (const s of ['HarveyRow', 'HarveyCut', 'HarveyBack', 'HarveyCorn', 'HarveyThree', 'HarveyOver'] as const) assert.ok(log.skills.has(SkillId[s]), `seed ${seed}: ${s}`);
    sum += log.time; out.push(`${log.time.toFixed(0)} s, lost ${log.lost.toFixed(0)}`);
  }
  console.log(`  Harvey: ${out.join('; ')}`);
  assert.ok(sum / 5 > 80 && sum / 5 < 120, `mean ${sum / 5}`);
});

test('nothing he does, one after the other or together, needs the dodge step', () => {
  // Whenever something new is on the floor: she thinks for 0.3 s, then walks. Everywhere she can be without having been touched, over all that is
  // still to land. That must never be nowhere. The pace is that of the slowest of the five.
  const CELL = 0.3, N = Math.ceil(40 / CELL), STEP = 0.075, PACE = 5;
  let groups = 0, least = Infinity, worst = '';
  for (let seed = 1; seed <= 6; seed++) {
    const a = arena(seed), { g, p } = a, r = g.events.reader(), b = spawnHarvey(g, 20, 11), bot = fightBot(a, { dps: 60, reaction: 0.3 });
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
        if (older || t - g.time >= 0.3) reach += PACE * STEP;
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
        if (here.size > 0 && here.size < least && t + STEP >= end) { least = here.size; worst = `${g.time.toFixed(1)} part ${g.level.bossPhase} at ${(t - g.time).toFixed(2)}: ${due.map((q) => `${(q.at - g.time).toFixed(2)}/${q.e[0]}`).join(' ')}`; }
      }
      assert.ok(here.size > 0, `seed ${seed}, ${g.time.toFixed(1)} s, part ${g.level.bossPhase}: nowhere to be. ${due.map((q) => q.e.map((v) => v.toFixed(1)).join(' ')).join(' | ')}`);
    }
  }
  assert.ok(groups > 150); console.log(`  ${groups} times something new was on the floor; at the tightest there were ${least} places to be (${worst})`);
});

/** Every warning from him within so many seconds, and where he was then. */
function watch(a: Puppet, seconds: number, each: (skill: number, i: number) => void, step?: () => void) {
  const r = a.g.events.reader();
  run(a, seconds, () => { step?.(); while (r.next()) if (a.g.events.type[r.i] === Ev.Telegraph) each(a.g.events.b[r.i]!, r.i); });
}

test('the rows lie side by side, come one after the other, and what he has cut is not cut again', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const a = arena(seed), { g, p } = a; spawnHarvey(g, 20, 11); Health.hp[p] = Health.max[p] = 1e6; Transform.x[p] = 14 + seed * 2; Transform.z[p] = 17;
    const at: { when: number; q: number[] }[] = [];
    watch(a, 10, (s, i) => { const e = g.events; if (s === SkillId.HarveyRow && (at.length === 0 || g.time - at[0]!.when < 5)) { assert.ok(e.w[i]! >= 1); at.push({ when: g.time + e.w[i]!, q: [e.x[i]!, e.z[i]!, e.dx[i]!, e.dz[i]!, e.v[i]!, e.y[i]!] }); } });
    assert.ok(at.length >= 6, `seed ${seed}: ${at.length} pieces`);
    let twice = 0, once = 0;
    for (let x = 8; x < 32; x += 0.25) for (let z = 8; z < 32; z += 0.25) { let n = 0; for (const { q } of at) if (inShape(TelegraphShape.Line, q[0]!, q[1]!, q[2]!, q[3]!, q[4]!, q[5]!, x, z)) n++; if (n > 1) twice++; if (n > 0) once++; }
    assert.ok(once > 600 && twice < once * 0.08, `${twice} of ${once}`);
  }
});

test('in the evening he goes into the corn, stoops, and comes out of it from somewhere else, never through his row', () => {
  const a = arena(5), { g, p } = a, b = spawnHarvey(g, 20, 11); g.dungeon.row = { x: 20, z: 9, w: 14, d: 2 };
  g.world.kill(b); g.world.flush(); const e = spawnHarvey(g, 20, 11);
  Transform.z[p] = 16; Health.invuln[p] = Infinity; run(a, 3);
  damage(g, e, p, 1e5, 0, 0, 1, 0); run(a, 0.5); assert.equal(g.level.evening, 0); run(a, 1); assert.equal(g.level.evening, 1); assert.equal(g.level.cornTo, 1);
  let low = 0, lanes = 0, gone = 0; const bot = fightBot(a, { dps: 0, reaction: 0.3 });
  watch(a, 45, (s, i) => {
    if (s !== SkillId.HarveyCorn) return;
    const x = g.events.x[i]! - 20, z = g.events.z[i]! - 20;
    assert.ok(g.events.w[i]! >= 1);
    if (Math.hypot(x, z) > 11) lanes++;
  }, () => {
    bot();
    const x = Transform.x[e]! - 20, z = Transform.z[e]! - 20;
    if (harveyMind.act === 3 && harveyMind.stage === HarveyIn.Along) { gone++; if (Transform.y[e]! < -1.4) low++; assert.ok(Math.abs(Math.hypot(x, z) - 11.8) < 0.6); assert.ok(!(z < -9 && Math.abs(x) < 6), 'in his own row'); }
    if (harveyMind.mode === HarveyMode.Rest) assert.ok(Transform.y[e]! > -0.6 && Math.hypot(x, z) < 11);
  });
  assert.ok(lanes >= 3 && low > gone * 0.6, `${lanes} times, ${low} of ${gone} steps`);
});

test('out of breath, and with the point in the ground, is when to hit him', () => {
  const a = arena(3), { g, p } = a, b = spawnHarvey(g, 20, 11); Transform.z[p] = 15; Health.invuln[p] = Infinity;
  let guarded = 0, open = 0, stuck = 0;
  const look = () => { if (harveyMind.mode === HarveyMode.Rest) open = Math.max(open, -Health.armor[b]!); else if (harveyMind.mode === HarveyMode.Breath) guarded = Math.max(guarded, Health.armor[b]!); };
  run(a, 20, look); assert.ok(guarded > 0.1 && open > 0.1);
  for (let i = 0; i < 2; i++) { damage(g, b, p, 1e5, 0, 0, 1, 0); run(a, 3.2); }
  assert.equal(g.level.cornTo, 0);
  run(a, 25, () => { if (Anim.clip[b] === Clip.stuck) { stuck++; assert.ok(Health.armor[b]! < -0.3); } });
  assert.ok(stuck > 120, `${stuck}`);
});

test('standing still loses, and he starts again when somebody comes back', () => {
  const { a, log } = fight(1, null), { g, p } = a, b = g.world.deref(g.level.boss);
  assert.ok(g.ps.dead && log.time < 60, `after ${log.time}`);
  Health.hp[b] = 100; g.level.evening = 1;
  run(a, 3); g.ps.dead = false; Health.hp[p] = HP; Transform.x[p] = 35; Transform.z[p] = 36; run(a, 1);
  assert.equal(Health.hp[b], HARVEY_STATS.hp); assert.equal(g.level.bossPhase, 0); assert.equal(g.level.evening, 0); assert.equal(g.level.cornTo, 0);
  Transform.x[p] = 20; Transform.z[p] = 17; run(a, 0.2); assert.equal(g.level.bossPhase, 1);
});

test('he keeps the scythe until he is told; then he puts it down, sits, the row falls by itself and the sun goes', () => {
  const a = arena(2), { g, p } = a, b = spawnHarvey(g, 20, 11), left = spawnEnemy(g, ModelId.TallowedA, 30, 30, 0, -1, 'idle', 1);
  Transform.z[p] = 16; Health.invuln[p] = Infinity; run(a, 3);
  // Not even one enormous blow skips a part.
  const clips: number[] = [];
  for (let i = 0; i < 3; i++) { damage(g, b, p, 1e5, 0, 0, 1, 0); run(a, 0.1); clips.push(Anim.clip[b]!); run(a, 3.4); assert.equal(g.level.state, i < 2 ? 'playing' : 'naming'); }
  assert.deepEqual(clips, [Clip.snuffout, Clip.rise, Clip.speak]);
  run(a, 12); assert.equal(g.level.state, 'naming'); assert.ok(Model.flame[b]! > 0.5); assert.equal(g.level.rowDown, false); assert.equal(g.level.evening, 1);
  const helpers = g.world.query(Brain); assert.ok(helpers.count >= 2);
  g.commands.finishCandle(); run(a, 1); assert.equal(Anim.clip[b], Clip.kneel); run(a, 2.5);
  assert.equal(g.level.state, 'ended'); assert.equal(Anim.clip[b], Clip.sit); assert.equal(Anim.clip[left], Clip.sit); assert.equal(Model.flame[b], 0);
  assert.equal(g.level.rowDown, true); assert.equal(g.level.evening, 2); assert.equal(Transform.y[b], 0);
  for (let i = 0; i < helpers.count; i++) assert.equal(Anim.clip[helpers.ids[i]!], Clip.sit);
});

test('the page for all three comes once', () => {
  const a = arena(1), { g } = a;
  g.home.candles = [2, 1, 0]; assert.equal(threeNow(g), false);
  g.run.area = AreaId.Weir; candleOut(g); assert.equal(threeNow(g), false);
  g.run.area = AreaId.Field; candleOut(g); assert.equal(threeNow(g), true);
  candleOut(g); assert.equal(threeNow(g), false);
  const words = [THREE.title, ...THREE.lines].join(' ').split(' ').length; assert.ok(words <= 90, `${words}`);
  for (const l of THREE.lines) assert.ok(l.length <= 70 && !/[\u2013\u2014]/.test(l), l);
});
