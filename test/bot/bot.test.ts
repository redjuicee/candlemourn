/** Tests the test player itself, in the pretend level. Whether the real game keeps its promises is `node test/bot/run.ts`. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Bar, CLASS_KEYS } from '../../src/game/ids.ts';
import { auditLevel } from './audit.ts';
import { gridNav } from './field.ts';
import { classNamed, HABITS, said } from './kits.ts';
import { playRun } from './play.ts';
import { loadRig } from './rig.ts';
import { standinDungeon } from './standin.ts';

const rig = loadRig(true);

test('finishes the pretend level with every kind of player, and measures it', () => {
  for (const who of ['careless', 'average', 'good']) {
    const r = playRun(rig, 3, who);
    assert.equal(r.ending, 'finished', `${who}: ${r.ending} ${r.why}`);
    assert.ok(r.boss.phases.every((s) => s > 1), 'saw all three phases');
    assert.ok(Math.abs(Object.values(r.time).reduce((s, v) => s + v, 0) - r.seconds) < 0.1, 'every second belongs to a place');
    assert.ok(r.casts['Reap']! > 20 && r.kills > 40);
    assert.equal(r.unannounced, 0);
  }
});

test('the same seed gives the same run, also after other runs in the same process', () => {
  const a = playRun(rig, 5, 'average'); playRun(rig, 6, 'careless');
  assert.deepEqual(playRun(rig, 5, 'average'), a);
});

test('a better player is hurt less', () => {
  const hurt = (who: string) => { let s = 0, t = 0; for (let seed = 1; seed <= 12; seed++) { const r = playRun(rig, seed, who); s += Object.values(r.takenBy).reduce((x, v) => x + v, 0); t += r.seconds; } return s / t; };
  const careless = hurt('careless'), average = hurt('average'), good = hurt('good');
  assert.ok(careless > average * 1.2 && average >= good * 0.95, `${careless.toFixed(2)} ${average.toFixed(2)} ${good.toFixed(2)} a second`);
});

test('the audit finds a walled-off lamp and a spawn inside a wall', () => {
  const d = standinDungeon(1);
  assert.deepEqual(auditLevel(d, gridNav(d)).faults, []);
  for (let z = 36; z < 40; z++) d.blocked[z * d.w + 32] = 1;
  Object.assign(d.spawns[0]!, { x: 41, z: 60 }); for (let i = 40; i < 43; i++) for (let j = 59; j < 62; j++) d.blocked[j * d.w + i] = 1;
  const f = auditLevel(d, gridNav(d)).faults;
  assert.ok(f.some((s) => s.includes('lamp 1')) && f.some((s) => s.includes('something solid')), f.join('\n'));
});

test('a level that cannot be finished is reported, not waited for', () => {
  const d = standinDungeon(1);
  for (let z = 36; z < 40; z++) d.blocked[z * d.w + 32] = 1;
  const r = playRun(rig, 1, 'average', undefined, d);
  assert.equal(r.ending, 'no way forward'); assert.match(r.why, /lamp0/); assert.ok(r.seconds < 400);
});

test('the simple paths lead round a wall and stay off it', () => {
  const d = standinDungeon(1), nav = gridNav(d), out = new Float32Array(2);
  nav.setGoal(6, 38);
  let x = 44, z = 80;
  for (let i = 0; i < 400 && Math.hypot(x - 6, z - 38) > 1; i++) { assert.ok(nav.flow(x, z, out) >= 0); x += out[0]! * 0.5; z += out[1]! * 0.5; }
  assert.ok(Math.hypot(x - 6, z - 38) <= 1);
  nav.requestPath(0, 44, 80, 6, 38, 0.4);
  const p = nav.path(0); assert.ok(p.count > 1 && p.count < 30);
  assert.equal(nav.lineClear(p.points[0]!, p.points[1]!, p.points[2]!, p.points[3]!, 0.3), true);
});

test('there are habits for every class, each place on the bar once for either way, and an unknown name is said to be unknown', () => {
  CLASS_KEYS.forEach((name, cls) => {
    const h = HABITS[cls]!;
    assert.equal(classNamed(name), cls); assert.equal(h.cls, cls); assert.equal(said(cls).bar.length, 8);
    assert.deepEqual(h.uses.filter((u) => !u.way).map((u) => u.at).sort(), [Bar.Second, Bar.Q, Bar.W, Bar.E, Bar.R], name);
    // And at most one more for each place, for the other way of doing it.
    const other = h.uses.filter((u) => u.way).map((u) => u.at); assert.equal(new Set(other).size, other.length, name);
    assert.ok(h.near <= h.wide);
  });
  assert.throws(() => classNamed('nobody'), /mourner/);
});
