import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Anim, Brain, Health, Model, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { Moment, OSMER_MOMENTS } from '../../src/game/data/enemies.ts';
import { LAST, PERRIN_MOVES as MV, PERRIN_STATS, ROUNDS } from '../../src/game/data/perrin.ts';
import { inShape } from '../../src/game/enemies/index.ts';
import { PerrinAct, perrinMind, PerrinMode, spawnPerrin } from '../../src/game/enemies/perrin.ts';
import { AreaId, CLASS_COUNT, Clip, ModelId, Side, SkillId } from '../../src/game/ids.ts';
import { lane } from '../../src/game/lane.ts';
import { KEEPERS, OSMER } from '../../src/game/text.ts';
import { PERRIN_AGAIN } from '../../src/game/words/perrin.ts';
import { AGAIN } from '../../src/game/data/again.ts';
import { CANDLE_IDS } from '../../src/game/register.ts';
import { fightBot, type BotOptions } from './bot.ts';
import { gridNav } from '../../src/engine/gridnav.ts';
import { spawnFighter } from '../../src/game/damage.ts';
import { createEnemySystem } from '../../src/game/enemies/index.ts';
import { bossSystems, spawnBoss } from '../../src/game/enemies/keepers.ts';
import { Simulation } from '../../src/game/run.ts';
import { newGame } from '../../src/game/state.ts';
import { createCorpseSystem } from '../../src/game/systems/corpses.ts';
import { movementSystem } from '../../src/game/systems/movement.ts';
import { generate } from '../../src/world/gen.ts';
import { arena, hooks, run, type Puppet } from './util.ts';

const SEEDS = Number(process.env.SEEDS ?? 6);
const HP = 192, X = 22.9, Z = 17.1;
/** `before`: how often he has signed already. While the place is not open its candle has no number of its own, and `met` looks at the abbey's. */
function meet(seed: number, before = 0) { const a = arena(seed); a.g.run.area = AreaId.Snow; if (before) a.g.home.register.counts[CANDLE_IDS[AreaId.Snow] ?? CANDLE_IDS[0]!] = before; return { a, b: spawnPerrin(a.g, X, Z) }; }
const middle = (e: number) => Math.hypot(Transform.x[e]! - 20, Transform.z[e]! - 20);
function fight(seed: number, o: BotOptions | null, limit = 260) {
  const { a, b } = meet(seed), { g, p } = a, r = g.events.reader(); Health.max[p] = Health.hp[p] = HP;
  const bot = o ? fightBot(a, { lamps: false, ...o }) : null, log = { time: 0, lost: 0, drunk: 0, phases: [] as number[], at: [] as number[], says: new Set<number>(), most: 0, last: 0, skills: new Set<number>(), white: 0, longest: 0, out: 0 }, dead = g.world.query(Brain);
  while (log.time < limit && g.level.state === 'playing' && !g.ps.dead) {
    bot?.(); a.sim.step(1 / 60); log.time += 1 / 60; log.most = Math.max(log.most, dead.count); log.last = dead.count; log.out = Math.max(log.out, middle(b));
    log.white = lane.white > 0.05 ? log.white + 1 / 60 : 0; log.longest = Math.max(log.longest, log.white);
    if (o && Health.hp[p]! < HP * 0.4 && log.drunk < 3 && Health.hp[p]! > 0) { Health.hp[p] = Health.hp[p]! + HP * 0.45; log.drunk++; }
    while (r.next()) {
      const i = r.i, e = g.events;
      if (e.type[i] === Ev.BossPhase) { log.phases.push(e.c[i]!); log.at.push(Math.round(log.time)); }
      if (e.type[i] === Ev.Speak) log.says.add(e.c[i]!);
      if (e.type[i] === Ev.Impact && e.a[i] === b) log.skills.add(e.c[i]!);
      if (e.type[i] === Ev.Telegraph && e.a[i] === b) assert.ok(e.w[i]! >= 0.94, `${e.b[i]} announced ${e.w[i]}`);
      if (e.type[i] === Ev.Hit && e.a[i] === p) log.lost += e.v[i]!;
    }
  }
  return { a, b, log };
}

test('he has something to say for every moment, and it is a lamp', () => {
  const k = KEEPERS[AreaId.Snow]!;
  assert.deepEqual(Object.keys(k.says), Object.keys(OSMER));
  for (const [m, lines] of Object.entries(k.says)) assert.ok(lines.length >= 2, m);
  assert.equal(k.first.length, CLASS_COUNT); assert.equal(k.tells.length, 3);
  assert.ok(!/candle|christmas/i.test(JSON.stringify(k)));
  assert.equal(new Set(PERRIN_AGAIN).size, 3); for (const l of PERRIN_AGAIN) assert.ok(l.length <= 56 && !l.includes('\u2014'), l);
});

test('somebody who dodges is through with him in 90 to 135 seconds, and has seen all of it', () => {
  let sum = 0; const out: string[] = [];
  for (let seed = 1; seed <= 6; seed++) {
    const { a, log } = fight(seed, { dps: 90, reaction: 0.3 });
    out.push(`${log.time.toFixed(0)} s (${log.at.join(' ')}), lost ${log.lost.toFixed(0)}, ${log.most}, white ${log.longest.toFixed(1)}`);
    assert.equal(a.g.level.state, 'naming', `seed ${seed} after ${log.time.toFixed(0)} s, part ${a.g.level.bossPhase}: ${out.join('; ')}`);
    assert.deepEqual(log.phases, [1, 2, 3]); assert.ok(log.most >= 2 && log.most <= MV.knock.most, `${log.most} of them`); assert.equal(log.last, 0, 'nobody is up any more');
    assert.ok(log.longest > 6 && log.longest <= 14.1, `white for ${log.longest}`); assert.ok(log.out < 11, `${log.out} from the middle`);
    for (const m of [Moment.Enter, Moment.Summon, Moment.Phase2, Moment.LampsOut, Moment.Phase3, Moment.Named]) assert.ok(log.says.has(m), `said ${OSMER_MOMENTS[m]}`);
    for (const s of ['PerrinLetters', 'PerrinKnock', 'PerrinDrift', 'PerrinStick', 'PerrinLast'] as const) assert.ok(log.skills.has(SkillId[s]), `seed ${seed}: ${s}`);
    assert.ok(!log.skills.has(SkillId.PerrinGates));
    sum += log.time;
  }
  console.log(`  Perrin Lowe: ${out.join('; ')}`);
  assert.ok(sum / 6 > 90 && sum / 6 < 135, `mean ${sum / 6}`);
});

test('nothing he does, one after the other or together, needs the dodge step, at wading pace', () => {
  // As in harvey.test.ts: whenever something new is on the floor she thinks for 0.3 s, then walks. Where she can be untouched over all that is still to land must never be nowhere.
  const CELL = 0.3, N = Math.ceil(40 / CELL), STEP = 0.075, PACE = 4.05;
  let groups = 0, slept = 0, least = Infinity, worst = '', names = 0;
  const bad: string[] = [];
  for (let seed = 1; seed <= SEEDS; seed++) {
    const { a, b } = meet(seed, seed % 2), { g, p } = a, r = g.events.reader(), bot = fightBot(a, { dps: 50, reaction: 0.3, lamps: false });
    Health.max[p] = Health.hp[p] = 1e6;
    let due: { at: number; from: number; s: number; e: number[] }[] = [];
    for (let i = 0; i < 60 * 240 && g.level.state === 'playing'; i++) {
      bot(); a.sim.step(1 / 60);
      const older = due.length > 0; let fresh = false;
      while (r.next()) {
        const k = r.i, e = g.events;
        if (e.type[k] === Ev.TelegraphEnd && e.a[k] === b) due = [];
        if (e.type[k] === Ev.Telegraph && e.a[k] === b) { fresh = true; if (e.b[k] === SkillId.PerrinGates) names++; due.push({ at: g.time + e.w[k]!, from: g.time, s: e.b[k]!, e: [e.c[k]!, e.x[k]!, e.z[k]!, e.dx[k]!, e.dz[k]!, e.v[k]!, e.y[k]!] }); }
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
            if (Math.hypot(x - 20, z - 20) < ROUNDS.half - 0.4 && Math.hypot(x - bx, z - bz) > 1.15) more.add(Z * N + X);
          }
          here = more;
        }
        for (const q of due) if (q.at > t && q.at <= t + STEP) for (const c of here) if (inShape(q.e[0]!, q.e[1]!, q.e[2]!, q.e[3]!, q.e[4]!, q.e[5]!, q.e[6]!, (c % N) * CELL, Math.floor(c / N) * CELL)) here.delete(c);
        if (here.size > 0 && here.size < least && t + STEP >= end) { least = here.size; worst = `${g.time.toFixed(1)} part ${g.level.bossPhase} at ${(t - g.time).toFixed(2)}: ${due.map((q) => `${(q.at - g.time).toFixed(2)}/${q.s}`).join(' ')}`; }
      }
      if (here.size === 0) bad.push(`seed ${seed}, ${g.time.toFixed(1)} s, part ${g.level.bossPhase}, act ${perrinMind.act}, at ${(px - 20).toFixed(1)} ${(pz - 20).toFixed(1)}: ${due.map((q) => `${(q.at - g.time).toFixed(2)}/${q.s}`).join(' ')}`);
    }
  }
  console.log(`  ${groups} times something new was on the floor (${names} names); at the tightest there were ${least} places to be (${worst}); ${slept} times she had slept`); assert.ok(slept < groups * 0.02, `${slept} of ${groups}`);
  assert.equal(bad.length, 0, `nowhere to be ${bad.length} times\n${bad.slice(0, 12).join('\n')}`); assert.ok(groups > 200); assert.ok(names > 0);
});

/** Takes him to part `n`. */
function part(a: Puppet, b: number, n: number) { Health.invuln[a.p] = Infinity; run(a, 3); for (let i = 1; i < n; i++) { damage(a.g, b, a.p, 1e5, 0, 0, 1, 0); run(a, 2.4); } assert.equal(a.g.level.bossPhase, n); }

test('letters lie in lines with room to stand between them, and are read out from him outwards', () => {
  const { a, b } = meet(4), { g, p } = a, r = g.events.reader(); Health.invuln[p] = Infinity; const at: { x: number; z: number; w: number; t: number }[] = [];
  run(a, 14, () => { Transform.x[p] = 20; Transform.z[p] = 20; while (r.next()) { const e = g.events, i = r.i; if (e.type[i] === Ev.Telegraph && e.b[i] === SkillId.PerrinLetters && perrinMind.act === PerrinAct.Letters && (at.length === 0 || at[0]!.t === g.time)) at.push({ x: e.x[i]! + e.dx[i]! * MV.letters.half, z: e.z[i]! + e.dz[i]! * MV.letters.half, w: e.w[i]!, t: g.time }); } });
  assert.ok(at.length >= 12, `${at.length}`);
  for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(at[i]!.x - at[j]!.x, at[i]!.z - at[j]!.z) > MV.letters.half * 2 + 1, 'room for one between two');
  assert.ok(new Set(at.map((l) => l.w.toFixed(2))).size >= 3, 'one row after the other'); assert.ok(b >= 0);
});

test('after every round he reads the next address, and in the second part he loses the lane: that is when to hit him', () => {
  const { a, b } = meet(3), { g } = a; let read = 0, lost = 0; Health.invuln[a.p] = Infinity;
  run(a, 30, () => { if (perrinMind.mode === PerrinMode.Rest) { read++; assert.equal(Anim.clip[b], Clip.kneel); assert.ok(Health.armor[b]! < -0.2); } });
  assert.ok(read > 60 * 2.6, `${read}`);
  part(a, b, 2); let white = 0, prints = 0, twice = 0, was = 0, since = 99;
  const bot = fightBot(a, { dps: 0, reaction: 0.3, lamps: false });
  run(a, 70, () => {
    bot(); if (lane.white > 0.05) { white += 1 / 60; if (was === 0) { twice++; assert.ok(since > 6, `white again after ${since}`); } assert.ok(white < 14.1); since = 0; } else { white = 0; since += 1 / 60; } was = white;
    if (lane.white > 0.9) prints = Math.max(prints, Array.from({ length: 28 }, (_, i) => lane.prints[i * 4 + 3]!).filter((t) => g.time - t < 8).length);
    if (perrinMind.mode === PerrinMode.Rest && Anim.clip[b] === Clip.circle) { lost++; assert.ok(Health.armor[b]! <= -0.4); }
  });
  assert.ok(twice >= 2 && prints >= 12, `${twice} times, ${prints} prints`); assert.ok(lost > 60 * 3.4 * 2, `${lost}`);
});

test('in the last part the gate puts him back every time, and he sits down with a pencil', () => {
  const { a, b } = meet(5), { g, p } = a; part(a, b, 3); const r = g.events.reader(), bot = fightBot(a, { dps: 0, reaction: 0.3, lamps: false }); let back = 0, sat = 0, near = 0, most = 0;
  const q = g.world.query(Brain);
  run(a, 60, () => {
    bot(); while (r.next()) if (g.events.type[r.i] === Ev.Impact && g.events.c[r.i] === SkillId.PerrinLast) { back++; near = middle(b); assert.ok(near > 8, `${near}`); }
    if (perrinMind.mode === PerrinMode.Rest) { sat++; const left = perrinMind.until - g.time; if (Math.abs(left - MV.sit.gets) > 0.05) assert.equal(Anim.clip[b], left > MV.sit.gets ? Clip.sit : Clip.rise); assert.ok(middle(b) < near - 3, `${middle(b)}`); }
    if (g.time > 14) most = Math.max(most, q.count);
  });
  assert.ok(back >= 3 && sat > 60 * 3.4 * 3, `${back}, ${sat}`); assert.equal(most, 0); assert.ok(p >= 0);
});

test('the names on the doors: only for somebody he has met, two that face each other, then all but the next to hers', () => {
  let read = 0; const m = AGAIN.perrin;
  for (let seed = 1; seed <= 3; seed++) {
    const { a, b } = meet(seed, 2), { g, p } = a, bot = fightBot(a, { dps: 0, reaction: 0.3, lamps: false }); part(a, b, 2);
    const bits: number[] = []; let was = 0;
    run(a, 60, () => { bot(); if (lane.from !== was && lane.till > g.time) { was = lane.from; bits.push([0, 1, 2, 3, 4, 5].filter((i) => lane.called & (1 << i)).length); if (lane.safe >= 0) { const a1 = Math.atan2(Transform.x[p]! - 20, Transform.z[p]! - 20), a2 = Math.atan2(lane.gates[lane.safe * 2]! - 20, lane.gates[lane.safe * 2 + 1]! - 20); assert.ok(Math.abs(Math.atan2(Math.sin(a1 - a2), Math.cos(a1 - a2))) < 1.6); } } });
    assert.ok(bits.length >= m.calls + 1, bits.join(' ')); assert.deepEqual(bits.slice(0, m.calls + 1), [2, 2, 2, 5]); read += bits.length;
  }
  assert.ok(read >= 12);
});

test('standing still loses, and he starts again when somebody comes back', () => {
  const { a, log } = fight(1, null), { g, p } = a, b = g.world.deref(g.level.boss);
  assert.ok(g.ps.dead && log.time < 60, `after ${log.time}`);
  Health.hp[b] = 100;
  run(a, 3); g.ps.dead = false; Health.hp[p] = HP; Transform.x[p] = 36; Transform.z[p] = 36; run(a, 1);
  assert.equal(Health.hp[b], PERRIN_STATS.hp); assert.equal(g.level.bossPhase, 0); assert.equal(lane.white, 0); assert.equal(lane.lamp, 1);
  Transform.x[p] = 20; Transform.z[p] = 17; run(a, 0.2); assert.equal(g.level.bossPhase, 1);
});

test('at the end he goes up to the gate and stays there; then the lamp goes down, the windows go out one after another, and it stops snowing', () => {
  const { a, b } = meet(2), { g } = a; part(a, b, 3); damage(g, b, a.p, 1e5, 0, 0, 1, 0); run(a, 0.1); assert.equal(g.level.state, 'naming');
  run(a, 12); assert.equal(g.level.state, 'naming'); assert.equal(lane.snowing, 1); assert.equal(lane.lamp, 1); assert.equal(lane.letter, 2); assert.equal(g.world.query(Brain).count, 0);
  assert.ok(Math.hypot(Transform.x[b]! - lane.stepX, Transform.z[b]! - lane.stepZ) < 2.5, 'on the step');
  g.commands.finishCandle(); run(a, 1.5); assert.equal(g.level.state, 'ended'); assert.equal(Anim.clip[b], Clip.sit); assert.ok(lane.lamp < 1 && lane.snowing === 1 && lane.dark === 0);
  let was = 0; run(a, 9, () => { assert.ok(lane.dark === was || lane.dark === was + 1); was = lane.dark; });
  assert.equal(lane.dark, LAST.count); assert.equal(lane.lamp, 0); assert.equal(lane.step, 1, 'and the step is clear of snow'); assert.ok(Math.hypot(lane.seatX - Transform.x[b]!, lane.seatZ - Transform.z[b]!) < 0.2); assert.equal(lane.snowing, 0); assert.equal(Anim.clip[b], Clip.death); assert.equal(Model.flame[b], 0);
});

test('in the last lane as it is laid out: he comes to his gates, up to the step before the house, and to his end', () => {
  for (const seed of [3, 8]) {
    arena(seed); // clean arrays
    const d = generate(seed, AreaId.Snow), sim = new Simulation(newGame(d, gridNav(d), seed), [createEnemySystem(hooks), ...bossSystems(hooks), movementSystem, createCorpseSystem()]), g = sim.g; g.run.area = AreaId.Snow;
    const p = g.player = spawnFighter(g, ModelId.Mourner, Side.Mourner, d.boss.x, d.boss.z + 3, 0, HP * 6, 0.4, 1.2); sim.init(); assert.equal(d.gates5!.length, 6);
    const b = spawnBoss(g, d.boss.x, d.boss.z), a: Puppet = { sim, g, p, events: g.events.reader() }, bot = fightBot(a, { dps: 90, reaction: 0.3, lamps: false }), gates = new Set<number>(); assert.equal(Model.id[b], ModelId.Perrin);
    let time = 0, step = Infinity;
    for (; time < 260 && g.level.state === 'playing' && !g.ps.dead; time += 1 / 60) {
      bot(); sim.step(1 / 60);
      for (let i = 0; i < 6; i++) if (Math.hypot(Transform.x[b]! - lane.gates[i * 2]!, Transform.z[b]! - lane.gates[i * 2 + 1]!) < 3.4) gates.add(i);
      step = Math.min(step, Math.hypot(Transform.x[b]! - lane.stepX, Transform.z[b]! - lane.stepZ));
    }
    console.log(`  seed ${seed}: ${time.toFixed(0)} s, ${gates.size} gates, ${step.toFixed(1)} m from the step, lamp ${Math.hypot(lane.windowX - lane.stepX, lane.windowZ - lane.stepZ).toFixed(1)} m behind it`);
    assert.equal(g.level.state, 'naming', `${time}`); assert.ok(gates.size >= 3, `${gates.size}`); assert.ok(step < 2.6, `${step}`);
    run(a, 8); assert.ok(Math.hypot(Transform.x[b]! - lane.stepX, Transform.z[b]! - lane.stepZ) < 2.6);
    const h = Math.hypot(lane.windowX - lane.stepX, lane.windowZ - lane.stepZ); assert.ok(h > 2 && h < 6, `${h}`);
  }
});

test('her letter is in his hands when it is given to him, and not before', () => {
  const { a, b } = meet(3), { g } = a; part(a, b, 3); damage(g, b, a.p, 1e5, 0, 0, 1, 0); run(a, 0.1);
  g.commands.told!(0, false); run(a, 14); assert.equal(lane.letter, 1); assert.equal(Anim.clip[b], Clip.idle, 'he looks at the window'); assert.equal(lane.step, 1);
  g.commands.told!(2, false); run(a, 1); assert.equal(lane.letter, 1);
  g.commands.told!(3, true); run(a, 1); assert.equal(lane.letter, 2); assert.equal(Anim.clip[b], Clip.snuffout); assert.equal(g.level.state, 'naming');
});
