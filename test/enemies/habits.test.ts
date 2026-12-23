import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Brain, Health, Transform } from '../../src/game/components.ts';
import { HABITS } from '../../src/game/data/habits.ts';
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
