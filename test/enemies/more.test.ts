import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Health, Transform } from '../../src/game/components.ts';
import { APART, likeOf, MORE, MORE_IDS, MORE_OF, THIRD } from '../../src/game/data/more.ts';
import { spawnBoss } from '../../src/game/enemies/keepers.ts';
import { inShape } from '../../src/game/enemies/index.ts';
import { heavyNight, moreMind } from '../../src/game/enemies/more.ts';
import { CANDLE_IDS } from '../../src/game/register.ts';
import { AREA_KEYS, SkillId } from '../../src/game/ids.ts';
import { MORE_SAYS } from '../../src/game/words/more.ts';
import { fightBot } from './bot.ts';
import { arena, type Puppet } from './util.ts';

const HP = 192, only = process.env.MORE_ONLY;
const NAMES = ['Osmer', 'Hester', 'Harvey', 'Miss Allbright', 'Perrin Lowe'];
const box = (x: number, z: number) => x > 7.4 && x < 32.6 && z > 7.4 && z < 32.6, disc = (x: number, z: number) => Math.hypot(x - 20, z - 20) < 12.6;
/** How fast one walks there, the slowest of the six and what lies on the floor counted, and what is not the floor any more. */
const FLOORS = [{ pace: 4.9, free: box }, { pace: 4.05, free: box }, { pace: 4.9, free: disc }, { pace: 4.05, free: (x: number, z: number) => box(x, z) && Math.hypot(x - 20, z - 20) > 0.9 }, { pace: 4.05, free: disc }];

function meet(area: number, seed: number, candles: number, heavy: number): { a: Puppet; b: number } {
  const a = arena(seed); a.g.run.area = area; a.g.run.heavy = heavy;
  if (candles) a.g.home.register.counts[CANDLE_IDS[area]!] = candles;
  return { a, b: spawnBoss(a.g, 20, 11) };
}
function fight(area: number, seed: number, candles: number, heavy: number, dps = 90) {
  const { a } = meet(area, seed, candles, heavy), { g, p } = a, r = g.events.reader(), bot = fightBot(a, { dps, reaction: 0.3 }), begun: number[] = [], which: number[] = [];
  Health.max[p] = Health.hp[p] = HP;
  let time = 0, drunk = 0;
  while (time < 260 && g.level.state === 'playing' && !g.ps.dead) {
    bot(); a.sim.step(1 / 60); time += 1 / 60;
    if (Health.hp[p]! < HP * 0.4 && drunk < 3 + heavy && Health.hp[p]! > 0) { Health.hp[p] = Health.hp[p]! + HP * 0.45; drunk++; }
    while (r.next()) if (g.events.type[r.i] === Ev.More) { begun.push(g.time); which.push(g.events.c[r.i]!); }
  }
  return { state: g.level.state, time, begun, which };
}

test('two for each of them, words for each, and a look for each', () => {
  assert.equal(MORE_OF.length, AREA_KEYS.length); assert.equal(MORE_SAYS.length, MORE_IDS.length);
  assert.deepEqual(MORE_OF.flat().sort((a, b) => a - b), MORE_IDS.map((_, i) => i));
  for (const l of MORE_SAYS) { assert.ok(l.length >= 2); assert.equal(new Set(l).size, l.length); for (const s of l) assert.ok(s.length <= 56 && !s.includes('\u2014'), `${s.length}: ${s}`); }
  for (const id of MORE_IDS) { const m = MORE[id]; assert.ok(likeOf(m.skill) < SkillId.OsmerTrail && likeOf(m.skill) > 0, id); assert.ok(m.warn >= 1, id); }
  assert.equal(likeOf(SkillId.OsmerSweep), SkillId.OsmerSweep); assert.equal(new Set(MORE_IDS.map((id) => MORE[id].skill)).size, 10);
  assert.ok(MORE.across.next >= MORE.across.warn, 'one set of ways at a time: nine of them cannot be read');
});

test('a night is heavy by the scale from three on, or by two notices that weigh five together', () => {
  const { a: { g } } = meet(0, 1, 0, 2);
  assert.equal(heavyNight(g), false); g.run.heavy = 3; assert.equal(heavyNight(g), true); g.run.heavy = 0;
  g.run.notice = { area: 0, condition: 2, pay: 0, slot: -1, pennies: 0 }; assert.equal(heavyNight(g), false);
  g.run.notice = { ...g.run.notice, with: 0 }; assert.equal(heavyNight(g), true); g.run.notice = { ...g.run.notice, condition: 3 }; assert.equal(heavyNight(g), false);
});

for (let area = 0; area < 5; area++) {
  if (only && !only.includes(String(area))) continue;
  const [third, heavy] = MORE_OF[area]!;
  test(`${NAMES[area]}: not before the third candle or a heavy night, always then, and the fight is hardly longer`, () => {
    let before = 0, after = 0, both = 0, plain = 0, n = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const x = fight(area, seed, THIRD - 1, 0), y = fight(area, seed, THIRD, 0), h = fight(area, seed, THIRD, 3), w = fight(area, seed, 1, 3);
      assert.deepEqual(x.which, []); assert.ok(y.which.length >= 1 && y.which.every((k) => k === third), `seed ${seed}: ${y.which}`);
      assert.ok(h.which.includes(third) && h.which.includes(heavy), `seed ${seed}: ${h.which}`); assert.ok(w.which.length >= 1 && w.which.every((k) => k === heavy), `seed ${seed}: ${w.which}`);
      for (const f of [x, y, h, w]) { assert.equal(f.state, 'naming', `seed ${seed} after ${f.time.toFixed(0)} s, ${f.which}`); for (let i = 1; i < f.begun.length; i++) assert.ok(f.begun[i]! - f.begun[i - 1]! >= APART); }
      before += x.time; after += y.time; both += h.time; plain += w.time; n = Math.max(n, h.which.length);
    }
    console.log(`  ${NAMES[area]}: ${(before / 5).toFixed(0)} s the second time, ${(after / 5).toFixed(0)} s the third; with three on the scale ${(plain / 5).toFixed(0)} s, both ${(both / 5).toFixed(0)} s, at most ${n} of them`);
    assert.ok(after / before < 1.15, `${after / before}`); assert.ok(both / plain < 1.15, `${both / plain}`);
  });

  test(`${NAMES[area]}: one can always walk out of it, whatever else is on the floor`, () => {
    // As in again.test.ts: whenever something new is announced she thinks for 0.3 s, then walks. Where she can be untouched over all that is still to land must never be nowhere.
    const CELL = 0.3, N = Math.ceil(40 / CELL), STEP = 0.075, R = CELL * 1.2, F = FLOORS[area]!, groups = new Map<number, number>(), least = new Map<number, number>();
    for (let seed = 1; seed <= 4; seed++) {
      const { a, b } = meet(area, seed, THIRD, 3), { g, p } = a, r = g.events.reader(), bot = fightBot(a, { dps: 80, reaction: 0.3 });
      Health.max[p] = Health.hp[p] = 1e6;
      let due: { at: number; e: number[] }[] = [];
      for (let i = 0; i < 60 * 170 && g.level.state === 'playing'; i++) {
        bot(); a.sim.step(1 / 60);
        // The room of the tests is wider than their floors.
        if (!F.free(Transform.x[p]!, Transform.z[p]!)) { Transform.x[p] = Math.max(7.6, Math.min(32.4, Transform.x[p]!)); Transform.z[p] = Math.max(7.6, Math.min(32.4, Transform.z[p]!)); }
        const older = due.length > 0; let fresh = false;
        while (r.next()) {
          const k = r.i, e = g.events;
          if (e.type[k] === Ev.TelegraphEnd && e.a[k] === b) due = [];
          if (e.type[k] === Ev.Telegraph && e.a[k] === b) { fresh = true; assert.ok(e.w[k]! >= 0.7); due.push({ at: g.time + e.w[k]!, e: [e.c[k]!, e.x[k]!, e.z[k]!, e.dx[k]!, e.dz[k]!, e.v[k]!, e.y[k]!] }); }
        }
        due = due.filter((q) => q.at > g.time);
        const kind = moreMind.kind;
        if (!fresh || kind < 0 || g.time > moreMind.until) continue;
        groups.set(kind, (groups.get(kind) ?? 0) + 1);
        const bx = Transform.x[b]!, bz = Transform.z[b]!, end = Math.max(...due.map((q) => q.at)) + STEP, sx = Transform.x[p]!, sz = Transform.z[p]!;
        let here = new Set<number>(), reach = 0, bd = 1e9, first = 0;
        for (let Z = 0; Z < N; Z++) for (let X = 0; X < N; X++) if (F.free(X * CELL, Z * CELL)) { const d = Math.hypot(X * CELL - sx, Z * CELL - sz); if (d < bd) { bd = d; first = Z * N + X; } }
        here.add(first);
        for (let t = g.time; t < end && here.size; t += STEP) {
          if (older || t - g.time >= 0.3) reach += F.pace * STEP;
          while (reach >= R) {
            reach -= R;
            const more = new Set(here);
            for (const h of here) for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
              const X = (h % N) + ox, Z = Math.floor(h / N) + oz, x = X * CELL, z = Z * CELL;
              if (F.free(x, z) && Math.hypot(x - bx, z - bz) > 1.35) more.add(Z * N + X);
            }
            here = more;
          }
          for (const q of due) if (q.at > t && q.at <= t + STEP) { for (const h of here) if (inShape(q.e[0]!, q.e[1]!, q.e[2]!, q.e[3]!, q.e[4]!, q.e[5]!, q.e[6]!, (h % N) * CELL, Math.floor(h / N) * CELL)) here.delete(h); least.set(kind, Math.min(least.get(kind) ?? 1e9, here.size)); }
        }
        assert.ok(here.size > 0, `${MORE_IDS[kind]}, seed ${seed}, ${g.time.toFixed(1)} s, part ${g.level.bossPhase}: nowhere to be`);
      }
    }
    for (const k of [third, heavy]) { assert.ok((groups.get(k) ?? 0) >= 2, MORE_IDS[k]); console.log(`  ${MORE_IDS[k]}: ${groups.get(k)} times something new; at the tightest ${least.get(k)} places to be`); }
  });
}

/** Everything one of them puts on the floor, once, with her standing still at (x, z). */
function once(area: number, kind: number, x: number, z: number, seconds: number, walk?: (t: number, p: number) => void) {
  const { a, b } = meet(area, 5, THIRD, 3), { g, p } = a, r = g.events.reader(), out: { from: number; at: number; e: number[] }[] = [];
  Health.max[p] = Health.hp[p] = 1e6;
  for (let i = 0; i < 60 * 240; i++) {
    if (moreMind.kind === kind) break;
    // First up to whoever it is, or nothing begins.
    if (g.level.bossPhase === 0) { Transform.x[p] = 20; Transform.z[p] = 17; } else { Transform.x[p] = x; Transform.z[p] = z; walk?.(i / 60, p); }
    if (g.level.bossPhase === 1 && i > 60 * 6 && !(MORE[MORE_IDS[kind]!].parts as readonly number[]).includes(1)) Health.hp[b] = Health.max[b]! * 0.5;
    if (g.level.bossPhase === 2 && i > 60 * 30) Health.hp[b] = Health.max[b]! * 0.3;
    while (r.next()); a.sim.step(1 / 60);
  }
  assert.equal(moreMind.kind, kind);
  for (let i = 0; i < seconds * 60; i++) {
    while (r.next()) { const e = g.events, k = r.i; if (e.type[k] === Ev.Telegraph && e.b[k] === MORE[MORE_IDS[kind]!].skill) out.push({ from: g.time, at: g.time + e.w[k]!, e: [e.c[k]!, e.x[k]!, e.z[k]!, e.dx[k]!, e.dz[k]!, e.v[k]!, e.y[k]!] }); }
    a.sim.step(1 / 60);
  }
  return out;
}
const hits = (q: { e: number[] }, x: number, z: number) => inShape(q.e[0]!, q.e[1]!, q.e[2]!, q.e[3]!, q.e[4]!, q.e[5]!, q.e[6]!, x, z);

test('the light of a lamp stays dry, and there is one at a time', () => {
  const l = once(0, 1, 22, 21, 8);
  const times = [...new Set(l.map((q) => q.at.toFixed(2)))]; assert.equal(times.length, MORE.lamps.calls);
  for (const t of times) {
    const mine = l.filter((q) => q.at.toFixed(2) === t); let dry = 0;
    for (let x = 8; x <= 32; x += 0.25) for (let z = 8; z <= 32; z += 0.25) if (!mine.some((q) => hits(q, x, z))) dry++;
    const area = dry * 0.0625, side = MORE.lamps.half * 2; assert.ok(Math.abs(area - side * side) < 3, `${area} m2 dry`);
  }
});
test('in behind the boat it is dry, and nowhere else', () => {
  const l = once(1, 2, 23, 20, 6), first = l.slice(0, MORE.boat.rows), wash = l.slice(MORE.boat.rows); assert.equal(wash.length, MORE.boat.rows * 2);
  for (let x = 8; x <= 32; x += 0.5) for (let z = 8; z <= 32; z += 0.5) { const boat = first.some((q) => hits(q, x, z)), wet = wash.some((q) => hits(q, x, z)); assert.ok(boat || wet, `${x} ${z}`); assert.ok(boat !== wet || Math.abs(Math.abs(x - 23) - MORE.boat.half) < 0.3, `${x} ${z}`); }
  // Out of its way, and time to come back.
  assert.ok(Math.min(...wash.map((q) => q.at)) - Math.min(...first.map((q) => q.at)) > 1);
});
test('all of the field is cut, once, and what is cut stays cut', () => {
  const l = once(2, 4, 24, 22, 9);
  for (let x = 9; x <= 31; x += 0.5) for (let z = 9; z <= 31; z += 0.5) if (Math.hypot(x - 20, z - 20) < 12.4) { const n = l.filter((q) => hits(q, x, z)).length; assert.ok(n >= 1 && n <= 2, `${x} ${z}: ${n}`); }
  for (let i = 1; i < l.length; i++) assert.ok(l[i]!.at > l[i - 1]!.at);
});
test('grandmother\'s footsteps: never two at once, a ring leaves her where she stands, and there is always one of each', () => {
  const l = once(3, 7, 24, 24, 9); assert.equal(l.length, MORE.statues.count);
  for (let i = 1; i < l.length; i++) assert.ok(l[i]!.from >= l[i - 1]!.at);
  for (const q of l) assert.equal(hits(q, 24, 24), q.e[0] !== 3);
  assert.ok(l.some((q) => q.e[0] === 3) && l.some((q) => q.e[0] !== 3));
});
test('Perrin Lowe goes by her tracks, the oldest first', () => {
  const l = once(4, 9, 20, 20, 3.5, (t, p) => { Transform.x[p] = 20 + Math.sin(t * 0.8) * 5; Transform.z[p] = 20 + Math.cos(t * 0.8) * 5; }), run = l.filter((q) => q.from === l[0]!.from);
  assert.equal(run.length, MORE.tracks.most);
  for (let i = 1; i < run.length; i++) { assert.ok(run[i]!.at > run[i - 1]!.at); assert.ok(Math.hypot(run[i]!.e[1]! - run[i - 1]!.e[1]!, run[i]!.e[2]! - run[i - 1]!.e[2]!) < 3.2); }
});
test('taken out by its row, a move is not done', () => {
  const row = MORE.trail as { on: boolean }; row.on = false;
  try { assert.deepEqual(fight(0, 2, THIRD, 0).which, []); } finally { row.on = true; }
});
