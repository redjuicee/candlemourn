import assert from 'node:assert/strict';
import test from 'node:test';
import { World } from '../src/core/ecs.ts';
import { EventBus, Ev } from '../src/core/events.ts';
import { Health, Transform, Motion } from '../src/game/components.ts';
import { damage, spawnFighter } from '../src/game/damage.ts';
import { flatSim } from './harness.ts';

test('queries follow components, and handles go stale when an id is reused', () => {
  const w = new World(), q = w.query(Transform, Health);
  const a = w.spawn(), b = w.spawn();
  w.add(a, Transform); assert.equal(q.count, 0);
  w.add(a, Health); w.add(b, Transform); w.add(b, Health); assert.equal(q.count, 2);
  Health.hp[a] = 5;
  const h = w.ref(a);
  w.kill(a); assert.equal(q.count, 2); w.flush(); assert.equal(q.count, 1); assert.equal(q.ids[0], b);
  const c = w.spawn(); assert.equal(c, a); assert.equal(w.deref(h), -1); assert.equal(Health.hp[c], 0);
  w.remove(b, Health); assert.equal(q.count, 0);
});

test('each event reader sees every event once', () => {
  const bus = new EventBus(), r1 = bus.reader();
  bus.emit(Ev.Hit); bus.emit(Ev.Death);
  let n = 0; while (r1.next()) n++;
  assert.equal(n, 2); assert.equal(r1.next(), false);
});

test('damage pushes, announces and finishes', () => {
  const s = flatSim([]); s.init();
  const g = s.g, e = spawnFighter(g, 1, 1, 10, 10, 0, 20, 0.4, 1), r = g.events.reader();
  damage(g, e, -1, 8, 0, 1, 0, 3); assert.equal(Health.hp[e], 12); assert.equal(Motion.kx[e], 3);
  damage(g, e, -1, 50, 0, 1, 0, 3);
  const seen: number[] = []; while (r.next()) seen.push(g.events.type[r.i]!);
  assert.deepEqual(seen, [Ev.Hit, Ev.Hit, Ev.Death]);
  assert.equal(damage(g, e, -1, 5, 0, 1, 0, 3), 0);
});
