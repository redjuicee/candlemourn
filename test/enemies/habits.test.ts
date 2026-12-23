import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Brain, Fighter, Health, Transform } from '../../src/game/components.ts';
import { HABITS } from '../../src/game/data/habits.ts';
import { rope, roped } from '../../src/game/enemies/habits.ts';
import { rows } from '../../src/game/enemies/snow.ts';
import { inShape, spawnEnemy, wake } from '../../src/game/enemies/index.ts';
import { ModelId, SkillId, TelegraphShape } from '../../src/game/ids.ts';
import { arena } from './util.ts';

// They are tested whether they are open yet or not.
HABITS.open = true;

/** Eight of one kind round her for a while on such a night. She goes to and fro. What was on the floor, and when each began. */
function crowd(model: number, night: number, seconds = 40, walks = true) {
  const a = arena(7), { g, p } = a, news = g.events.reader(), seen: { t: number; shape: number; warn: number; at: number }[] = []; g.home.night = night; g.ps.godMode = true;
  for (let i = 0; i < 9; i++) wake(g, spawnEnemy(g, model, 20 + Math.cos(i) * 5, 20 + Math.sin(i) * 5, 0, -1, 'idle', 1), 0);
  for (let i = 0; i < seconds * 60; i++) {
    if (walks) { const t = i / 60; Transform.x[p] = 20 + Math.sin(t * 0.5) * 3; Transform.z[p] = 20 + Math.cos(t * 0.35) * 3; }
    a.sim.step(1 / 60);
    while (news.next()) { const k = news.i, ev = g.events; if (ev.type[k] !== Ev.Telegraph) continue; const s = ev.b[k]!, shape = ev.c[k]!; if ((s === SkillId.TallowLunge && shape === TelegraphShape.Ring) || (s === SkillId.DrownedSlap && shape === TelegraphShape.Line)) seen.push({ t: g.time, shape, warn: ev.w[k]!, at: ev.v[k]! }); }
  }
  return seen;
}

test('a habit is taken up on the eighth night and not before, shown for a second and more, and one at a time', () => {
  for (const [model, H] of [[ModelId.TallowedB, HABITS.yoke], [ModelId.Drowned, HABITS.wring]] as const) {
    assert.equal(crowd(model, HABITS.from - 1).length, 0); const seen = crowd(model, HABITS.from);
    assert.ok(seen.length >= 3 && seen.length <= 22, `${model}: ${seen.length} in forty seconds`); assert.ok(seen.every((s) => s.warn >= 1));
    for (let i = 1; i < seen.length; i++) assert.ok(seen[i]!.t - seen[i - 1]!.t >= H.apart - 0.02, `${seen[i]!.t - seen[i - 1]!.t}`);
  }
  assert.equal(crowd(ModelId.TallowedA, 15).length, 0, 'only the one with the yoke');
});

test('under the yoke it is dry, beyond it too, and in between it is not', () => {
  const Y = HABITS.yoke, at = (d: number) => inShape(TelegraphShape.Ring, 20, 20, 0, 1, Y.outer, Y.inner, 20, 20 + d);
  assert.ok(!at(1.32), 'where one stands to strike him'); assert.ok(at(2.4)); assert.ok(!at(3.4));
  // From the middle of it to either side at a walk, with a quarter of a second to see it.
  assert.ok((Y.outer - Y.inner) / 2 / 4.05 + 0.25 < Y.warn);
  const W = HABITS.wring; assert.ok((W.half + 0.1) / 4.05 + 0.25 < W.warn);
});

test('after the yoke has gone round he is dizzy, and somebody knocked about in the middle of it has put it down', () => {
  const a = arena(3), { g, p } = a; g.home.night = 12; g.ps.godMode = true; const e = spawnEnemy(g, ModelId.TallowedB, 20, 17.8, 0, -1, 'idle', 1); wake(g, e, 0); Transform.x[p] = 20; Transform.z[p] = 20;
  const news = g.events.reader(); let began = -1, next = -1;
  for (let i = 0; i < 60 * 60 && next < 0; i++) {
    const d = Math.hypot(Transform.x[p]! - Transform.x[e]!, Transform.z[p]! - Transform.z[e]!); if (began < 0 && d < 1.9) { Transform.x[p] = Transform.x[e]! + 2.2; Transform.z[p] = Transform.z[e]!; }
    a.sim.step(1 / 60);
    while (news.next()) { const ev = g.events; if (ev.type[news.i] === Ev.Telegraph && ev.a[news.i] === e) { if (began < 0) { if (ev.c[news.i] === TelegraphShape.Ring) began = g.time; } else next = g.time; } }
  }
  assert.ok(began > 0, 'he swings'); assert.ok(next < 0 || next - began >= HABITS.yoke.warn + HABITS.yoke.dizzy, `the next blow after ${next - began}`); assert.ok(Brain.combo[e] === 0 || next < 0); assert.ok(Health.hp[e]! > 0);
});

test('an apronful leaves dry where she stood, and comes down round it; and never before its night', () => {
  const A = HABITS.apron, a = arena(5), { g, p } = a, news = g.events.reader(); g.home.night = HABITS.from; g.ps.godMode = true;
  let n = 0, clods = 0, last = -99, dry = 0, snatched = 0;
  wake(g, spawnEnemy(g, ModelId.Gleaner, 18, 19, 0, -1, 'idle', 1), 0);
  const e = spawnEnemy(g, ModelId.Gleaner, 20, 14, 0, -1, 'idle', 1), o = spawnEnemy(g, ModelId.Gleaner, 25, 16, 0, -1, 'idle', 1); wake(g, e, 0); wake(g, o, 0);
  for (let i = 0; i < 60 * 90; i++) {
    // She keeps away from them, or they would only snatch.
    Transform.x[p] = 20; Transform.z[p] = 20; Transform.x[e] = 20; Transform.z[e] = 15; Transform.x[o] = 24; Transform.z[o] = 17;
    a.sim.step(1 / 60);
    while (news.next()) { const k = news.i, ev = g.events; if (ev.type[k] === Ev.Telegraph && ev.b[k] === SkillId.GleanerSnatch && g.time - last < A.warn - 0.02) snatched++; if (ev.type[k] !== Ev.Telegraph || ev.b[k] !== SkillId.GleanerClod) continue; if (ev.c[k] !== TelegraphShape.Ring) { clods++; continue; } n++; assert.ok(g.time - last >= A.apart, 'one at a time'); last = g.time; assert.ok(ev.w[k]! >= 1); if (!inShape(TelegraphShape.Ring, ev.x[k]!, ev.z[k]!, 0, 1, ev.v[k]!, ev.y[k]!, 20, 20)) dry++; }
  }
  assert.equal(snatched, 0, 'whoever is to keep her feet is not snatched at');
  assert.ok(n >= 3 && clods > n, `${n} aprons, ${clods} clods`); assert.equal(dry, n);
  // Whoever goes can be out of it, at a walk and a quarter of a second late.
  assert.ok(A.outer / 4.05 + 0.25 < A.warn);
});

/** Six Slates round her on such a night. What the rope did; `strike`: somebody hits one of the two as soon as they have it. */
function slates(night: number, seconds: number, strike = false) {
  const a = arena(9), { g, p } = a, news = g.events.reader(), seen: { t: number; long: number }[] = []; g.home.night = night; g.ps.godMode = true; let taken = 0, landed = 0, tripped = 0;
  for (let i = 0; i < 6; i++) wake(g, spawnEnemy(g, ModelId.Slate, 20 + Math.cos(i * 1.047) * 4, 20 + Math.sin(i * 1.047) * 4, 0, -1, 'idle', 1), 0);
  for (let i = 0; i < seconds * 60; i++) {
    // Whoever stands about is at arm's length of all of them at once; so she goes, as one does.
    Transform.x[p] = 20 + Math.sin(i / 70) * 4; Transform.z[p] = 20 + Math.cos(i / 53) * 4; Transform.rot[p] = Math.floor(i / 90) * 1.7;
    a.sim.step(1 / 60);
    while (news.next()) { const k = news.i, ev = g.events; if (ev.type[k] === Ev.Telegraph && ev.b[k] === SkillId.SlateHand && ev.c[k] === TelegraphShape.Line) { seen.push({ t: g.time, long: ev.v[k]! }); assert.ok(ev.w[k]! >= 1); } if (ev.type[k] === Ev.Impact && ev.c[k] === SkillId.SlateHand && ev.b[k] === TelegraphShape.Line) landed++; }
    if (rope.a !== 0 && rope.tripped) tripped = 1;
    if (strike && rope.pulled && roped(g) && g.time - rope.from > 0.3) { const b = g.world.deref(rope.b); Fighter.poiseLeft[b] = -9; taken++; a.sim.step(1 / 60); a.sim.step(1 / 60); assert.ok(!roped(g), 'both let go'); }
  }
  return { seen, landed, taken, tripped };
}
test('two Slates across from each other pull a rope tight, one rope at a time, and let go when either is knocked about', () => {
  assert.equal(slates(HABITS.from - 1, 30).seen.length, 0); const { seen, landed } = slates(HABITS.from, 60);
  assert.ok(seen.length >= 2 && seen.length <= 9, `${seen.length} in a minute`); assert.ok(landed >= seen.length - 1);
  for (let i = 0; i < seen.length; i++) { assert.ok(seen[i]!.long <= HABITS.rope.long); if (i) assert.ok(seen[i]!.t - seen[i - 1]!.t >= HABITS.rope.apart); }
  const hit = slates(HABITS.from, 60, true); assert.ok(hit.taken > 0); assert.equal(hit.landed, 0, 'nothing comes of a rope that nobody holds');
  const R = HABITS.rope; assert.ok((R.half + 0.1) / 4.05 + 0.25 < R.warn);
});

test('a full row makes way in the middle, and what it leaves free is free', () => {
  const A = HABITS.after;
  for (const night of [HABITS.from - 1, HABITS.from]) {
    const a = arena(4), { g, p } = a, news = g.events.reader(); g.home.night = night; g.ps.godMode = true; let ways = 0, sweeps = 0, sides = 0;
    for (let i = 0; i < 3; i++) wake(g, spawnEnemy(g, ModelId.Neighbour, 19.2 + i * 0.8, 15, 0, -1, 'idle', 1), 0);
    for (let i = 0; i < 60 * 60; i++) {
      Transform.x[p] = 20; Transform.z[p] = 20; a.sim.step(1 / 60);
      while (news.next()) { const k = news.i, ev = g.events; if (ev.type[k] !== Ev.Telegraph || ev.b[k] !== SkillId.NeighbourSweep) continue; if (ev.v[k] !== Math.fround(A.reach)) { sweeps++; continue; } sides++; const row = g.world.deref(rows.who[1]!); assert.ok(!inShape(TelegraphShape.Line, ev.x[k]!, ev.z[k]!, ev.dx[k]!, ev.dz[k]!, ev.v[k]!, ev.y[k]!, Transform.x[row]! + ev.dx[k]! * 1.4, Transform.z[row]! + ev.dz[k]! * 1.4), 'before the middle one it is free'); assert.ok(ev.w[k]! >= 1); ways++; }
    }
    if (night < HABITS.from) assert.equal(ways, 0); else { assert.ok(ways >= 4, `${ways / 2} times`); assert.equal(sides % 2, 0); } assert.ok(sweeps > 0);
  }
  // From the worst of it, the middle of a side, into the free lane at a walk.
  assert.ok(((A.wide - A.gap) / 2 + 0.1) / 4.05 + 0.25 < A.warn);
});
