import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Health, Transform } from '../../src/game/components.ts';
import { AGAIN } from '../../src/game/data/again.ts';
import { spawnBoss } from '../../src/game/enemies/keepers.ts';
import { inShape } from '../../src/game/enemies/index.ts';
import { osmerMind } from '../../src/game/enemies/osmer.ts';
import { CANDLE_IDS } from '../../src/game/register.ts';
import { AREA_KEYS, SkillId, TelegraphShape } from '../../src/game/ids.ts';
import { AGAIN_SAYS } from '../../src/game/words/again.ts';
import { fightBot } from './bot.ts';
import { arena, type Puppet } from './util.ts';

const HP = 192;
/** One of the three moves: whose it is, how it is known from what else is on the floor, how fast one walks there by part, and what is not the floor any more. */
interface Case { name: string; area: number; mine(skill: number, shape: number, warn: number): boolean; pace(part: number): number; free(x: number, z: number): boolean }
const inside = (x: number, z: number) => x > 7.4 && x < 32.6 && z > 7.4 && z < 32.6;
/** The room of the tests is wider than their floors: whoever has strayed off one starts at its edge. */
const onto = (v: number) => Math.max(7.8, Math.min(32.1, v));
const CASES: Case[] = [
  { name: 'Osmer', area: 0, mine: (s, k) => s === SkillId.OsmerFloor && k === TelegraphShape.Arc, pace: () => 5.4, free: inside },
  // Fourteen pieces are one wave. Two cross when twice as many are announced together. In the water one wades.
  { name: 'Hester', area: 1, mine: (s, _k, w) => s === SkillId.HesterWave && w >= AGAIN.hester.warn - 0.01, pace: (part) => (part === 3 ? 5.4 : 4.05), free: inside },
  // The pace is that of the slowest of the five.
  { name: 'Harvey', area: 2, mine: (s) => s === SkillId.HarveyWalk, pace: () => 5, free: (x, z) => Math.hypot(x - 20, z - 20) < 13.5 },
];

function meet(c: Case, seed: number, candles: number): { a: Puppet; b: number } {
  const a = arena(seed); a.g.run.area = c.area;
  if (candles) a.g.home.register.counts[CANDLE_IDS[c.area]!] = candles;
  return { a, b: spawnBoss(a.g, 20, 11) };
}
/** A whole fight: how long, when the move began, and all that was announced. */
function fight(c: Case, seed: number, candles: number) {
  const { a, b } = meet(c, seed, candles), { g, p } = a, r = g.events.reader(), bot = fightBot(a, { dps: 90, reaction: 0.3 }), begun: number[] = [];
  Health.max[p] = Health.hp[p] = HP;
  let time = 0, drunk = 0, told = 0, last = -9;
  while (time < 240 && g.level.state === 'playing' && !g.ps.dead) {
    bot(); a.sim.step(1 / 60); time += 1 / 60;
    if (Health.hp[p]! < HP * 0.4 && drunk < 3 && Health.hp[p]! > 0) { Health.hp[p] = Health.hp[p]! + HP * 0.45; drunk++; }
    while (r.next()) {
      const i = r.i, e = g.events;
      if (e.type[i] !== Ev.Telegraph || e.a[i] !== b) continue;
      told = (told * 31 + e.b[i]! * 7 + e.x[i]! + e.z[i]! * 3 + e.w[i]!) % 1e6;
      if (g.level.bossPhase < 2 || !c.mine(e.b[i]!, e.c[i]!, e.w[i]!)) continue;
      assert.ok(e.w[i]! >= 0.8, `announced ${e.w[i]}`);
      if (g.time - last > 5) begun.push(g.time);
      last = g.time;
    }
  }
  return { state: g.level.state, time, begun, told };
}

test('three lines each for somebody they have met, short enough to read in a fight', () => {
  assert.equal(AGAIN_SAYS.length, AREA_KEYS.length);
  for (const l of AGAIN_SAYS.flat()) assert.ok(l.length <= 56 && !l.includes('\u2014'), `${l.length}: ${l}`);
  for (const l of AGAIN_SAYS) assert.equal(new Set(l).size, 3);
});

for (const c of CASES) {
  test(`${c.name}: never at a first meeting, always at a second, and the fight is as long as it was`, () => {
    let first = 0, second = 0, most = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const x = fight(c, seed, 0), y = fight(c, seed, 1);
      assert.equal(x.begun.length, 0); assert.ok(y.begun.length >= 1, `seed ${seed}: not once`);
      assert.equal(x.state, 'naming'); assert.equal(y.state, 'naming', `seed ${seed} after ${y.time.toFixed(0)} s`);
      for (let i = 1; i < y.begun.length; i++) assert.ok(y.begun[i]! - y.begun[i - 1]! >= 20);
      first += x.time; second += y.time; most = Math.max(most, y.begun.length);
    }
    console.log(`  ${c.name}: ${(first / 6).toFixed(0)} s the first time, ${(second / 6).toFixed(0)} s the second, at most ${most} times`);
    assert.ok(Math.abs(second / first - 1) < 0.15, `${second / first}`);
  });

  test(`${c.name}: one can always walk out of it, whatever else is on the floor`, () => {
    // As in hester.test.ts: whenever something new is announced she thinks for 0.3 s, then walks. Where she can be untouched over all that is still to land must never be nowhere.
    const CELL = 0.3, N = Math.ceil(40 / CELL), STEP = 0.075, R = CELL * 1.2;
    let groups = 0, least = Infinity;
    for (let seed = 1; seed <= 5; seed++) {
      const { a, b } = meet(c, seed, 1), { g, p } = a, r = g.events.reader(), bot = fightBot(a, { dps: 45, reaction: 0.3 });
      Health.max[p] = Health.hp[p] = 1e6;
      let due: { at: number; mine: boolean; e: number[] }[] = [];
      for (let i = 0; i < 60 * 200 && g.level.state === 'playing'; i++) {
        bot(); a.sim.step(1 / 60);
        const older = due.length > 0; let fresh = false;
        while (r.next()) {
          const k = r.i, e = g.events;
          if (e.type[k] === Ev.TelegraphEnd && e.a[k] === b) due = [];
          if (e.type[k] === Ev.Telegraph && e.a[k] === b) { fresh = true; due.push({ at: g.time + e.w[k]!, mine: g.level.bossPhase >= 2 && c.mine(e.b[k]!, e.c[k]!, e.w[k]!), e: [e.c[k]!, e.x[k]!, e.z[k]!, e.dx[k]!, e.dz[k]!, e.v[k]!, e.y[k]!] }); }
        }
        due = due.filter((q) => q.at > g.time);
        if (!fresh || !due.some((q) => q.mine)) continue;
        groups++;
        const bx = Transform.x[b]!, bz = Transform.z[b]!, end = Math.max(...due.map((q) => q.at)) + STEP;
        let here = new Set([Math.round(onto(Transform.z[p]!) / CELL) * N + Math.round(onto(Transform.x[p]!) / CELL)]), reach = 0;
        for (let t = g.time; t < end && here.size; t += STEP) {
          if (older || t - g.time >= 0.3) reach += c.pace(g.level.bossPhase) * STEP;
          while (reach >= R) {
            reach -= R;
            const more = new Set(here);
            for (const h of here) for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
              const X = (h % N) + ox, Z = Math.floor(h / N) + oz, x = X * CELL, z = Z * CELL;
              if (c.free(x, z) && Math.hypot(x - bx, z - bz) > 1.35) more.add(Z * N + X);
            }
            here = more;
          }
          for (const q of due) if (q.at > t && q.at <= t + STEP) for (const h of here) if (inShape(q.e[0]!, q.e[1]!, q.e[2]!, q.e[3]!, q.e[4]!, q.e[5]!, q.e[6]!, (h % N) * CELL, Math.floor(h / N) * CELL)) here.delete(h);
          if (here.size > 0 && due.some((q) => q.at > t && q.at <= t + STEP)) least = Math.min(least, here.size);
        }
        assert.ok(here.size > 0, `seed ${seed}, ${g.time.toFixed(1)} s, part ${g.level.bossPhase}: nowhere to be`);
      }
    }
    assert.ok(groups >= 5); console.log(`  ${c.name}: ${groups} times something new was on the floor; at the tightest there were ${least} places to be`);
  });
}

test('Osmer: the gaps of a closing ring go round, all one way, and each ring is within the last', () => {
  const m = AGAIN.osmer, { a } = meet(CASES[0]!, 3, 2), { g, p } = a, r = g.events.reader(), bot = fightBot(a, { dps: 60, reaction: 0.3 }), rings: { at: number; out: number; rot: number; half: number }[] = [];
  Health.max[p] = Health.hp[p] = 1e6;
  for (let i = 0; i < 60 * 120 && rings.length < m.count * 2; i++) { bot(); a.sim.step(1 / 60); while (r.next()) { const e = g.events, k = r.i; if (e.type[k] === Ev.TelegraphEnd) rings.length = 0; if (e.type[k] === Ev.Telegraph && CASES[0]!.mine(e.b[k]!, e.c[k]!, 0)) rings.push({ at: g.time + e.w[k]!, out: e.v[k]!, rot: Math.atan2(e.dx[k]!, e.dz[k]!), half: e.y[k]! }); } }
  assert.equal(rings.length, m.count * 2);
  for (let i = 2; i < rings.length; i++) { const x = rings[i]!, w = rings[i - 2]!; assert.ok(x.out < w.out && x.at > w.at + 0.8); assert.ok(Math.abs(Math.sin(x.rot - w.rot) - osmerMind.way * Math.sin(m.turn)) < 1e-3); assert.ok(x.half < Math.PI / 2); }
});
