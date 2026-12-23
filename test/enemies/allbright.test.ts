import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Anim, Brain, Health, Model, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { ALLBRIGHT_MOVES as MV, ALLBRIGHT_STATS, squareAlong, squareAside, SQUARES } from '../../src/game/data/allbright.ts';
import { Moment, OSMER_MOMENTS } from '../../src/game/data/enemies.ts';
import { AllbrightAct, allbrightMind, AllbrightMode, spawnAllbright } from '../../src/game/enemies/allbright.ts';
import { inShape } from '../../src/game/enemies/index.ts';
import { AreaId, CLASS_COUNT, Clip, ModelId, SkillId, TelegraphShape } from '../../src/game/ids.ts';
import { CANDLE_IDS } from '../../src/game/register.ts';
import { KEEPERS, OSMER } from '../../src/game/text.ts';
import { fightBot, type BotOptions } from './bot.ts';
import { arena, run, type Puppet } from './util.ts';

const SEEDS = Number(process.env.SEEDS ?? 6);
const HP = 192, X = 22.9, Z = 17.1;
function meet(seed: number, before = 0) { const a = arena(seed); a.g.run.area = AreaId.School; if (before) a.g.home.register.counts[CANDLE_IDS[AreaId.School]!] = before; post(a); return { a, b: spawnAllbright(a.g, X, Z) }; }
/** The flat room has no lamp in the middle of it. Nobody stands where the post is. */
function post(a: Puppet) {
  const { g, p, sim } = a, free = g.nav.free, step = sim.step.bind(sim);
  g.nav.free = (x, z, r) => free(x, z, r) && Math.hypot(x - 20, z - 20) > 0.5 + r;
  sim.step = (dt) => { step(dt); const x = Transform.x[p]! - 20, z = Transform.z[p]! - 20, d = Math.hypot(x, z); if (d < 0.9 && d > 0) { Transform.x[p] = 20 + x / d * 0.9; Transform.z[p] = 20 + z / d * 0.9; } };
}
function fight(seed: number, o: BotOptions | null, limit = 240) {
  const { a } = meet(seed), { g, p } = a, r = g.events.reader(); Health.max[p] = Health.hp[p] = HP;
  const bot = o ? fightBot(a, { lamps: false, ...o }) : null, log = { time: 0, lost: 0, drunk: 0, by: {} as Record<number, number>, phases: [] as number[], at: [] as number[], says: new Set<number>(), most: 0, last: 0, skills: new Set<number>() }, dead = g.world.query(Brain);
  while (log.time < limit && g.level.state === 'playing' && !g.ps.dead) {
    bot?.(); a.sim.step(1 / 60); log.time += 1 / 60; if (g.level.state === 'playing') { log.most = Math.max(log.most, dead.count); log.last = dead.count; }
    if (o && Health.hp[p]! < HP * 0.4 && log.drunk < 3 && Health.hp[p]! > 0) { Health.hp[p] = Health.hp[p]! + HP * 0.45; log.drunk++; }
    while (r.next()) {
      const i = r.i, e = g.events;
      if (e.type[i] === Ev.BossPhase) { log.phases.push(e.c[i]!); log.at.push(Math.round(log.time)); }
      if (e.type[i] === Ev.Speak) log.says.add(e.c[i]!);
      if (e.type[i] === Ev.Telegraph) { log.skills.add(e.b[i]!); assert.ok(e.w[i]! >= (e.b[i]! === SkillId.SlateHand ? 0.5 : 0.89), `${e.b[i]} announced ${e.w[i]}`); }
      if (e.type[i] === Ev.Hit && e.a[i] === p) log.lost += e.v[i]!;
    }
  }
  return { a, log };
}

test('she has something to say for every moment, and it is a lamp', () => {
  const k = KEEPERS[AreaId.School]!;
  assert.deepEqual(Object.keys(k.says), Object.keys(OSMER));
  for (const [m, lines] of Object.entries(k.says)) assert.ok(lines.length >= 2, m);
  assert.equal(k.first.length, CLASS_COUNT); assert.equal(k.tells.length, 3);
  assert.ok(!/candle/i.test(JSON.stringify(k)), 'there are three candles, and this is not one');
});

test('somebody who dodges is through with her in 90 to 135 seconds, and has seen all of it', () => {
  let sum = 0; const out: string[] = [];
  for (let seed = 1; seed <= 6; seed++) {
    const { a, log } = fight(seed, { dps: 90, reaction: 0.3 });
    out.push(`${log.time.toFixed(0)} s (${log.at.join(' ')}), lost ${log.lost.toFixed(0)}, ${log.most}`);
    assert.equal(a.g.level.state, 'naming', `seed ${seed} after ${log.time.toFixed(0)} s, part ${a.g.level.bossPhase}: ${out.join('; ')}`);
    assert.deepEqual(log.phases, [1, 2, 3]); assert.ok(log.most >= 3 && log.most <= MV.beam.most, `${log.most} of them`); assert.equal(log.last, 0, 'nobody is left behind the light');
    for (const m of [Moment.Enter, Moment.Phase2, Moment.LampsOut, Moment.Phase3, Moment.Named]) assert.ok(log.says.has(m), `said ${OSMER_MOMENTS[m]}`);
    for (const s of ['AllbrightLines', 'AllbrightPoint', 'AllbrightPage', 'AllbrightBeam', 'AllbrightSwing', 'AllbrightCall'] as const) assert.ok(log.skills.has(SkillId[s]), `seed ${seed}: ${s}`);
    assert.ok(!log.skills.has(SkillId.AllbrightAgain));
    sum += log.time;
  }
  console.log(`  Miss Allbright: ${out.join('; ')}`);
  assert.ok(sum / 6 > 90 && sum / 6 < 135, `mean ${sum / 6}`);
});

test('nothing she does, one after the other or together, needs the dodge step, at wading pace', () => {
  // As in harvey.test.ts: whenever something new is on the floor she thinks for 0.3 s, then walks. Where she can be untouched over all that is still to land must never be nowhere.
  const CELL = 0.3, N = Math.ceil(40 / CELL), STEP = 0.075, PACE = 4.05;
  let groups = 0, slept = 0, least = Infinity, worst = '';
  const bad: string[] = [];
  for (let seed = 1; seed <= SEEDS; seed++) {
    const { a, b } = meet(seed, seed % 2), { g, p } = a, r = g.events.reader(), bot = fightBot(a, { dps: 50, reaction: 0.3, lamps: false });
    Health.max[p] = Health.hp[p] = 1e6;
    let due: { at: number; from: number; s: number; e: number[] }[] = [];
    for (let i = 0; i < 60 * 220 && g.level.state === 'playing'; i++) {
      bot(); a.sim.step(1 / 60);
      const older = due.length > 0; let fresh = false;
      while (r.next()) {
        const k = r.i, e = g.events;
        if (e.type[k] === Ev.TelegraphEnd && e.a[k] === b) due = [];
        if (e.type[k] === Ev.Telegraph && e.a[k] === b) { fresh = true; due.push({ at: g.time + e.w[k]!, from: g.time, s: e.b[k]!, e: [e.c[k]!, e.x[k]!, e.z[k]!, e.dx[k]!, e.dz[k]!, e.v[k]!, e.y[k]!] }); }
      }
      due = due.filter((q) => q.at > g.time);
      if (!fresh) continue;
      groups++;
      const px = Transform.x[p]!, pz = Transform.z[p]!;
      // The test's own player has let something come down on her that had been there to see for long enough: that was not the new one's doing.
      if (due.some((q) => q.at - g.time < 0.3 && g.time - q.from > 0.7 && inShape(q.e[0]!, q.e[1]!, q.e[2]!, q.e[3]!, q.e[4]!, q.e[5]!, q.e[6]!, px, pz))) { slept++; continue; }
      const bx = Transform.x[b]!, bz = Transform.z[b]!, end = Math.max(...due.map((q) => q.at)) + STEP;
      let here = new Set([Math.round(pz / CELL) * N + Math.round(px / CELL)]), reach = 0;
      for (let t = g.time; t < end && here.size; t += STEP) {
        if (older || t - g.time >= 0.3) reach += PACE * STEP;
        while (reach >= CELL * 1.2) {
          reach -= CELL * 1.2;
          const more = new Set(here);
          for (const c of here) for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
            const X = (c % N) + ox, Z = Math.floor(c / N) + oz, x = X * CELL, z = Z * CELL;
            if (x > 7.5 && x < 32.5 && z > 7.5 && z < 32.5 && Math.hypot(x - bx, z - bz) > 1.15 && Math.hypot(x - 20, z - 20) > 0.9) more.add(Z * N + X);
          }
          here = more;
        }
        for (const q of due) if (q.at > t && q.at <= t + STEP) for (const c of here) if (inShape(q.e[0]!, q.e[1]!, q.e[2]!, q.e[3]!, q.e[4]!, q.e[5]!, q.e[6]!, (c % N) * CELL, Math.floor(c / N) * CELL)) here.delete(c);
        if (here.size > 0 && here.size < least && t + STEP >= end) { least = here.size; worst = `${g.time.toFixed(1)} part ${g.level.bossPhase} at ${(t - g.time).toFixed(2)}: ${due.map((q) => `${(q.at - g.time).toFixed(2)}/${q.s}`).join(' ')}`; }
      }
      if (here.size === 0) bad.push(`seed ${seed}, ${g.time.toFixed(1)} s, part ${g.level.bossPhase}, act ${allbrightMind.act}, at ${(px - 20).toFixed(1)} ${(pz - 20).toFixed(1)}: ${due.map((q) => `${(q.at - g.time).toFixed(2)}/${q.s}`).join(' ')}`);
    }
  }
  console.log(`  ${groups} times something new was on the floor; at the tightest there were ${least} places to be (${worst}); ${slept} times she had slept`); assert.ok(slept < groups * 0.02);
  assert.equal(bad.length, 0, `nowhere to be ${bad.length} times\n${bad.slice(0, 12).join('\n')}`); assert.ok(groups > 200);
});

/** Every warning from her within so many seconds. */
function watch(a: Puppet, seconds: number, each: (skill: number, i: number) => void, step?: () => void) {
  const r = a.g.events.reader();
  run(a, seconds, () => { step?.(); while (r.next()) if (a.g.events.type[r.i] === Ev.Telegraph) each(a.g.events.b[r.i]!, r.i); });
}

test('a page is ruled from its head to its foot, 2 to 4 metres apart, the pages get fuller, and at the foot of each she can be hit', () => {
  const { a, b } = meet(4), { g, p } = a; Health.hp[p] = Health.max[p] = 1e6; Transform.x[p] = 23; Transform.z[p] = 22;
  const pages: number[][] = [], others: number[] = [], open: number[] = []; let last = -9;
  watch(a, 60, (s, i) => {
    const e = g.events;
    if (s === SkillId.AllbrightLines) { assert.ok(e.w[i]! >= 0.9); if (g.time - last > 2) { pages.push([]); others.push(0); } last = g.time; pages[pages.length - 1]!.push(e.z[i]!); }
    else others[others.length - 1]!++;
  }, () => { if (allbrightMind.mode === AllbrightMode.Rest && Anim.clip[b] === Clip.snuffout) { assert.ok(Health.armor[b]! < -0.1); open[pages.length - 1] = (open[pages.length - 1] ?? 0) + 1; } });
  assert.ok(pages.length >= 3, `${pages.length} pages`);
  for (const z of pages) for (let i = 1; i < 7; i++) { const d = z[i]! - z[i - 1]!; assert.ok(d >= 2 && d <= 4, `${d}`); }
  assert.equal(pages[0]!.length, 7); assert.ok(pages[2]!.length > 10, `${pages[2]!.length}`); assert.ok(open.slice(0, 2).every((n) => n > 120), open.join(' '));
});

test('the light goes round one way like the hand of a clock, stops, and comes back the other way; those who get up do so behind it', () => {
  const { a, b } = meet(5), { g, p } = a, l = g.level.lamp; Health.invuln[p] = Infinity; Transform.z[p] = 24; run(a, 3);
  damage(g, b, p, 1e5, 0, 0, 1, 0); assert.equal(l.beam, 0);
  const seen = new Set<number>(), q = g.world.query(Brain); let was = 0, turns = 0, way = 0, still = 0, cranked = 0, most = 0;
  run(a, 60, () => {
    if (l.way !== 0) { if (way !== 0 && l.way !== way) { turns++; assert.ok(still > 60, `${still}`); } if (way === l.way && still === 0) assert.ok(Math.abs(l.angle - was - l.way * MV.beam.speed / 60) < 1e-6); way = l.way; still = 0; } else if (way !== 0) still++;
    was = l.angle; most = Math.max(most, q.count); if (allbrightMind.act === AllbrightAct.Crank && Anim.clip[b] === Clip.circle) cranked++;
    for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (seen.has(e)) continue; seen.add(e); const at = Math.atan2(Transform.x[e]! - 20, Transform.z[e]! - 20), behind = Math.atan2(Math.sin(l.angle - at), Math.cos(l.angle - at)) * l.way; assert.ok(behind > 0.2 && behind < 1.2, `${behind}`); assert.equal(Model.id[e], ModelId.Slate); }
  });
  assert.ok(turns >= 2 && cranked > 120, `${turns} turns, ${cranked}`); assert.ok(seen.size >= 4 && most <= MV.beam.most);
});

test('the light only grazes: whoever stands still for a whole turn loses a little, and more than once', () => {
  const { a, b } = meet(6), { g, p } = a, r = g.events.reader(); Health.hp[p] = Health.max[p] = 1e6; run(a, 3); damage(g, b, p, 1e5, 0, 0, 1, 0);
  let n = 0, worst = 0; run(a, 40, () => { Transform.x[p] = 20; Transform.z[p] = 29; while (r.next()) if (g.events.type[r.i] === Ev.Hit && g.events.a[r.i] === p && g.events.v[r.i]! < 15 && g.events.v[r.i]! > 5) { n++; worst = Math.max(worst, g.events.v[r.i]!); } });
  assert.ok(n >= 2 && worst < HP * 0.1, `${n}, ${worst}`);
});

test('in the last part she has the lamp in her hand, and listens at the rail: that is when to hit her', () => {
  const { a, b } = meet(3), { g, p } = a; Health.invuln[p] = Infinity; run(a, 3);
  for (let i = 0; i < 2; i++) { damage(g, b, p, 1e5, 0, 0, 1, 0); run(a, 6); }
  assert.equal(g.level.lamp.held, true); assert.equal(g.level.lamp.beam, 0);
  let heard = 0; const bot = fightBot(a, { dps: 0, reaction: 0.3, lamps: false });
  run(a, 40, () => { bot(); if (allbrightMind.mode === AllbrightMode.Rest) { heard++; assert.equal(Anim.clip[b], Clip.stuck); assert.ok(Health.armor[b]! < -0.3); assert.ok(Math.hypot(Transform.x[b]! - 20, Transform.z[b]! - 20) > 7.5); } });
  assert.ok(heard > 180 * 3, `${heard}`);
});

test('the squares are a hopscotch, and whoever stands on the one she calls is not touched', () => {
  for (let i = 1; i <= 10; i++) for (let j = 1; j < i; j++) assert.ok(Math.max(Math.abs(squareAlong(i) - squareAlong(j)), Math.abs(squareAside(i) - squareAside(j))) > SQUARES.size - 1e-6, `${i} on ${j}`);
  let calls = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const { a, b } = meet(seed, 2), { g, p } = a, c = g.level.lamp.course, bot = fightBot(a, { dps: 0, reaction: 0.3, lamps: false }); Health.hp[p] = Health.max[p] = 1e6; run(a, 3); damage(g, b, p, 1e5, 0, 0, 1, 0);
    const numbers: number[] = []; let was = 0;
    watch(a, 45, (s, i) => {
      if (s !== SkillId.AllbrightAgain) return;
      const e = g.events, x = c.x + c.ux * squareAlong(c.called) + c.uz * squareAside(c.called), z = c.z + c.uz * squareAlong(c.called) - c.ux * squareAside(c.called);
      assert.ok(!inShape(e.c[i]!, e.x[i]!, e.z[i]!, e.dx[i]!, e.dz[i]!, e.v[i]!, e.y[i]!, x, z), `${c.called}`); assert.equal(e.c[i], TelegraphShape.Line);
    }, () => { bot(); if (c.calls !== was) { was = c.calls; if (was) numbers.push(c.called); } });
    assert.ok(numbers.length >= 3 && numbers[2] === 10, numbers.join(' ')); calls += numbers.length;
  }
  assert.ok(calls >= 12);
});

test('standing still loses, and she starts again when somebody comes back', () => {
  const { a, log } = fight(1, null), { g, p } = a, b = g.world.deref(g.level.boss);
  assert.ok(g.ps.dead && log.time < 60, `after ${log.time}`);
  Health.hp[b] = 100;
  run(a, 3); g.ps.dead = false; Health.hp[p] = HP; Transform.x[p] = 36; Transform.z[p] = 36; run(a, 1);
  assert.equal(Health.hp[b], ALLBRIGHT_STATS.hp); assert.equal(g.level.bossPhase, 0); assert.equal(g.level.lamp.held, false);
  Transform.x[p] = 20; Transform.z[p] = 17; run(a, 0.2); assert.equal(g.level.bossPhase, 1);
});

test('she keeps the lamp until she is told; then it goes down, the register is closed, and ten windows come on', () => {
  const { a, b } = meet(2), { g, p } = a, l = g.level.lamp;
  Health.invuln[p] = Infinity; run(a, 3);
  for (let i = 0; i < 3; i++) { damage(g, b, p, 1e5, 0, 0, 1, 0); run(a, 0.1); assert.equal(g.level.bossPhase, Math.min(3, i + 2)); run(a, 5); assert.equal(g.level.state, i < 2 ? 'playing' : 'naming'); }
  run(a, 12); assert.equal(g.level.state, 'naming'); assert.ok(Model.flame[b]! > 0.5); assert.equal(l.lit, 1); assert.equal(l.held, true); assert.equal(l.windows, 0);
  assert.ok(Math.hypot(Transform.x[b]! - 20.8, Transform.z[b]! - 20) < 0.6 && Math.abs(Math.sin(Transform.rot[b]!) + 1) < 0.01, 'by the post, facing all nine');
  const nine = g.world.query(Brain); assert.equal(nine.count, 9);
  g.commands.finishCandle(); run(a, 1.2); assert.equal(Anim.clip[b], Clip.kneel); assert.equal(l.held, false); assert.ok(l.lit < 1); assert.equal(l.windows, 0);
  let was = l.windows; run(a, 9, () => { assert.ok(l.windows === was || l.windows === was + 1); was = l.windows; });
  assert.equal(g.level.state, 'ended'); assert.equal(Anim.clip[b], Clip.sit); assert.equal(Model.flame[b], 0); assert.equal(l.lit, 0); assert.equal(l.windows, 10);
  for (let i = 0; i < 9; i++) assert.equal(Anim.clip[nine.ids[i]!], Clip.sit);
});
