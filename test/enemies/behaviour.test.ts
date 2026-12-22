import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { angleDelta } from '../../src/core/math.ts';
import { Anim, Brain, Corpse, Health, Model, Motion, Status, Transform, Zone } from '../../src/game/components.ts';
import { damage, stun } from '../../src/game/damage.ts';
import { CHANDLER, CORPSE, CROWD, ENEMIES, LURE, TOLLMAN } from '../../src/game/data/enemies.ts';
import { EffectBit } from '../../src/game/data/items.ts';
import { Clip, ModelId, Side, SkillId } from '../../src/game/ids.ts';
import { spawnEnemy, wake, wakePack } from '../../src/game/enemies/index.ts';
import { S } from '../../src/game/enemies/mind.ts';
import { STEP } from '../../src/game/game.ts';
import { loadRig } from '../bot/rig.ts';
import { addZone, arena, dist, fired, horde, run } from './util.ts';

const put = (e: number, x: number, z: number) => { Transform.x[e] = x; Transform.z[e] = z; };
const awake = (e: number) => Brain.state[e]! >= S.Alert;

test('the dead mind their own business until your light comes near', () => {
  const a = arena(), { g } = a;
  const idle = spawnEnemy(g, ModelId.TallowedA, 20, 34, 0, -1, 'idle', 1), walker = spawnEnemy(g, ModelId.TallowedA, 5, 34, 0, -1, 'wander', 1), lying = spawnEnemy(g, ModelId.TallowedB, 20, 25, Math.PI, -1, 'lying', 1);
  let far = 0;
  run(a, 8, () => { far = Math.max(far, Math.abs(Transform.z[walker]! - 34)); });
  assert.ok(!awake(idle) && !awake(walker) && !awake(lying));
  assert.ok(far > 2 && far < 3.6, `the walker went ${far} m`);
  assert.equal(Anim.clip[lying], Clip.rise); assert.equal(Anim.time[lying], 0);
  put(a.p, 20, 22.5); run(a, 0.3);
  assert.equal(Brain.state[lying], S.Rise);
  run(a, 1.3); assert.ok(Brain.state[lying]! >= S.Hunt);
});

test('a dim lantern and a turned back let you closer', () => {
  const near = (lantern: number, rot: number, effects = 0) => {
    const a = arena(); a.g.ps.lanternRadius = lantern; a.g.ps.effects = effects;
    const e = spawnEnemy(a.g, ModelId.TallowedA, 20, 2, rot, -1, 'idle', 1);
    for (let z = 18; z > 2; z -= 0.02) { put(a.p, 20, z); a.sim.step(1 / 60); if (awake(e)) return z - 2; }
    return 0;
  };
  const bright = near(11, 0), dim = near(4, 0), behind = near(11, Math.PI);
  assert.ok(bright > dim + 4, `${bright} against ${dim}`); assert.ok(bright > behind + 3, `${bright} against ${behind}`);
  const soft = near(11, 0, EffectBit.softTread); assert.ok(soft > 1 && soft < bright * 0.75, `Night Hood: ${soft} against ${bright}`);
});

test('a pack hears together, nearest first, within about half a second', () => {
  const a = arena(), { g } = a, pack: number[] = [];
  for (let i = 0; i < 6; i++) pack.push(spawnEnemy(g, ModelId.TallowedA, 20 + i * 1.5, 34, 0, 3, 'idle', 1));
  const other = spawnEnemy(g, ModelId.TallowedA, 24, 36, 0, 4, 'idle', 1);
  damage(g, pack[0]!, a.p, 1, 0, 0, 0, 0);
  const order: number[] = [], when: number[] = [];
  run(a, 1, () => { while (a.events.next()) if (g.events.type[a.events.i] === Ev.Alert) { order.push(g.events.a[a.events.i]!); when.push(g.time); } });
  assert.deepEqual(order, pack); assert.ok(when.at(-1)! - when[0]! > 0.2 && when.at(-1)! - when[0]! < 0.7); assert.ok(!awake(other));
});

test('twenty Tallowed close in from every side and then stand still', () => {
  for (const seed of [1, 2, 3]) {
    const a = arena(seed), all = horde(a.g, 20);
    wakePack(a.g, 1, 20, 14);
    Motion.mass[a.p] = 1e6; Health.invuln[a.p] = Infinity;
    let first = 0;
    for (let i = 0; i < 900 && !first; i++) { a.sim.step(1 / 60); if (all.some((e) => dist(e, a.p) < 1.6)) first = a.g.time; }
    run(a, 7);
    // Averaged over a second and a half: the widest stretch of the horizon with nobody in it, and how many are in the inner ring.
    let gap = 0, inner = 0, n = 0, turns = 0;
    const lastX = new Map<number, number[]>();
    run(a, 1.5, () => {
      const at = all.map((e) => Math.atan2(Transform.x[e]! - Transform.x[a.p]!, Transform.z[e]! - Transform.z[a.p]!)).sort((x, y) => x - y);
      let w = 0; for (let i = 0; i < at.length; i++) w = Math.max(w, (at[(i + 1) % at.length]! - at[i]! + Math.PI * 2) % (Math.PI * 2));
      gap += w; n++; inner += all.filter((e) => dist(e, a.p) < 1.9).length;
      for (const e of all) {
        const p = lastX.get(e) ?? [Transform.x[e]!, Transform.z[e]!, 0, 0], vx = Transform.x[e]! - p[0]!, vz = Transform.z[e]! - p[1]!;
        // A jitter is a real step straight back on the one before.
        if (vx * p[2]! + vz * p[3]! < 0 && Math.hypot(vx, vz) > 0.006 && Math.hypot(p[2]!, p[3]!) > 0.006) turns++;
        lastX.set(e, [Transform.x[e]!, Transform.z[e]!, vx, vz]);
      }
    });
    assert.ok(first > 0 && gap / n < 1.35, `seed ${seed}: widest gap ${((gap / n) * 57.3).toFixed(0)} degrees`);
    assert.ok(inner / n >= 5, `seed ${seed}: ${inner / n} in the inner ring`);
    assert.ok(turns < 12, `seed ${seed}: ${turns} jerks among 20 bodies in 90 steps`);
  }
});

test('never more than four strike at once, and the others threaten', () => {
  const a = arena(5), all = horde(a.g, 30); wakePack(a.g, 1, 20, 14);
  let most = 0, threats = 0; const last = new Map<number, number>();
  run(a, 25, () => {
    most = Math.max(most, all.filter((e) => Brain.token[e]).length);
    if (a.g.time > 10) for (const e of all) { if (Anim.clip[e] === Clip.alert && last.get(e) !== Clip.alert) threats++; last.set(e, Anim.clip[e]!); }
  });
  assert.equal(most, CROWD.tokens); assert.ok(threats > 10, `${threats} threats`);
});

test('stagger and stun stop a blow and take its shape off the floor', () => {
  for (const how of ['poise', 'stun', 'kill'] as const) {
    const a = arena(), { g } = a, e = spawnEnemy(g, ModelId.TallowedA, 20, 18.4, 0, -1, 'idle', 1);
    const hp = Health.hp[a.p]!;
    let i = 0; while (Brain.state[e] !== S.Attack && i++ < 600) a.sim.step(1 / 60);
    assert.equal(Brain.state[e], S.Attack);
    while (a.events.next());
    run(a, 0.2);
    if (how === 'poise') damage(g, e, a.p, 20, 0, 0, -1, 2); else if (how === 'stun') stun(g, e, 1); else damage(g, e, a.p, 999, 0, 0, -1, 2);
    run(a, 0.35);
    let ended = 0; while (a.events.next()) if (g.events.type[a.events.i] === Ev.TelegraphEnd && g.events.a[a.events.i] === e) ended++;
    assert.equal(ended, 1, how); assert.equal(Health.hp[a.p], hp, how);
    if (how === 'stun') assert.equal(Brain.state[e], S.Stun);
  }
});

test('hounds keep to the dark, come in to leap and go back out', () => {
  const a = arena(9), { g } = a, all: number[] = []; g.ps.lanternRadius = 7;
  for (let i = 0; i < 4; i++) all.push(spawnEnemy(g, ModelId.Wickhound, 12 + i * 4, 8, 0, 2, 'wander', 1));
  wakePack(g, 2, 20, 10); run(a, 3);
  let dark = 0, circling = 0, leaps = 0, baulks = 0, dim = 0; const last = new Map<number, number>();
  run(a, 40, () => { for (const e of all) {
    const st = Brain.state[e]!;
    if (st === S.Circle) { circling++; if (dist(e, a.p) > 7) { dark++; if (Model.flame[e]! < 0.5) dim++; } }
    if (st !== last.get(e)) { if (st === S.Attack) leaps++; if (st === S.Baulk) baulks++; last.set(e, st); }
  } });
  assert.ok(circling > 40 * 60 * 4 * 0.35, `circles ${circling} steps`); assert.ok(dark / circling > 0.85, `in the dark ${dark / circling}`);
  assert.ok(dim / dark > 0.7); assert.ok(leaps >= 12, `${leaps} leaps`); assert.ok(baulks >= 4, `${baulks} baulks`);
});

test('Chandlers keep their distance, throw wax that burns, and run when you come close', () => {
  const a = arena(4), { g } = a, e = spawnEnemy(g, ModelId.Chandler, 20, 12, 0, -1, 'idle', 1);
  fired.shots = fired.zones = 0;
  let sum = 0; run(a, 5); run(a, 15, () => { sum += dist(e, a.p) / 900; });
  assert.ok(sum > CHANDLER.near - 0.5 && sum < CHANDLER.far + 1.5, `stands ${sum} m off`);
  assert.ok(fired.shots >= 3 && fired.zones >= 3, `${fired.shots} lobs, ${fired.zones} puddles`);
  put(a.p, Transform.x[e]! + 1.5, Transform.z[e]! + 2);
  let fled = 0; run(a, 2, () => { fled = Math.max(fled, dist(e, a.p)); });
  assert.ok(fled > 5, `got ${fled} m away`);
});

test('the third slam sticks', () => {
  const a = arena(6), { g } = a, e = spawnEnemy(g, ModelId.Tollman, 20, 16, 0, -1, 'idle', 1);
  Motion.mass[a.p] = 1e6;
  let slams = 0, stuckAt = -1, free = 0;
  run(a, 40, () => {
    while (a.events.next()) if (g.events.type[a.events.i] === Ev.Telegraph && g.events.b[a.events.i] === SkillId.TollSlam && g.events.c[a.events.i] === 0 && stuckAt < 0) slams++;
    if (Brain.state[e] === S.Stuck && stuckAt < 0) { stuckAt = g.time; assert.ok(Health.armor[e]! < ENEMIES[ModelId.Tollman]!.armor); assert.equal(Anim.clip[e], Clip.stuck); }
    if (stuckAt > 0 && !free && Brain.state[e] !== S.Stuck) free = g.time;
  });
  assert.equal(slams, TOLLMAN.slams); assert.ok(Math.abs(free - stuckAt - TOLLMAN.stuck) < 0.05); assert.ok(Math.abs(Health.armor[e]! - ENEMIES[ModelId.Tollman]!.armor) < 1e-6 || Brain.state[e] === S.Stuck);
});

test('a planted candle draws the Tallowed off you', () => {
  const a = arena(8), { g } = a, all = horde(g, 8, 20, 12, 6); wakePack(g, 1, 20, 14); run(a, 2);
  addZone(g, SkillId.Vigil, Side.Mourner, a.p, 24, 14, 3, 6, 0, 0, 0, 0); run(a, 5);
  const there = all.filter((e) => Math.hypot(Transform.x[e]! - 24, Transform.z[e]! - 14) < LURE.stand + 2.5).length;
  assert.ok(there >= 6, `${there} of 8 went to it`);
  run(a, 6); assert.ok(all.filter((e) => dist(e, a.p) < 4).length >= 6, 'and come back to you when it is out');
  assert.equal(g.world.query(Zone).count, 0);
});

test('they lose you, go home and take up the chore again', () => {
  const a = arena(2), { g } = a, all = horde(g, 5, 20, 8, 6); wakePack(g, 1, 20, 14); run(a, 5);
  const blind = g.nav.sight, spied = g.nav.spies, clear = g.nav.lineClear, flow = g.nav.flow;
  g.nav.sight = g.nav.spies = () => false; g.nav.lineClear = (x0, z0, x1, z1, r) => clear(x0, z0, x1, z1, r) && Math.hypot(x1 - Transform.x[a.p]!, z1 - Transform.z[a.p]!) > 0.1; g.nav.flow = (x, z, out) => { flow(x, z, out); out[0] = out[1] = 0; return 20; };
  run(a, 26);
  for (const e of all) { assert.ok(Brain.state[e]! < S.Alert, `state ${Brain.state[e]}`); assert.ok(Math.hypot(Transform.x[e]! - Brain.homeX[e]!, Transform.z[e]! - Brain.homeZ[e]!) < 0.8); assert.ok(Math.abs(angleDelta(Transform.rot[e]!, 0)) < 0.2); }
  g.nav.sight = blind; g.nav.spies = spied;
});

test('they leave a fallen Mourner alone', () => {
  const a = arena(2), { g } = a, all = horde(g, 5, 20, 12, 6); wakePack(g, 1, 20, 14); run(a, 6);
  g.ps.dead = true; run(a, 25);
  assert.ok(all.every((e) => Brain.state[e]! < S.Alert));
});

test('finished bodies go dark, lie, dissolve and are removed', () => {
  const a = arena(), { g } = a, e = spawnEnemy(g, ModelId.TallowedA, 20, 30, 0, -1, 'idle', 1), h = g.world.ref(e);
  damage(g, e, a.p, 999, 0, 0, 1, 2); run(a, 1);
  assert.equal(Model.flame[e], 0); assert.equal(Model.dissolve[e], 0); assert.ok(!g.world.has(e, Brain));
  run(a, 1.9); assert.ok(Model.dissolve[e]! > 0.3 && Model.dissolve[e]! < 1); assert.ok(g.world.has(e, Corpse));
  run(a, CORPSE.dissolve); assert.equal(g.world.deref(h), -1);
});

test('burning ones burn, slowed ones are slow, and nobody minds an empty room', () => {
  const a = arena(), { g } = a, all = horde(g, 4, 20, 6, 6); wakePack(g, 1, 20, 14); run(a, 1.5);
  const z = Transform.z[all[0]!]!; run(a, 1); const quick = Transform.z[all[0]!]! - z;
  Status.slow[all[0]!] = 0.4; Status.slowUntil[all[0]!] = g.time + 1; const z1 = Transform.z[all[0]!]!; run(a, 1);
  assert.ok(Transform.z[all[0]!]! - z1 < quick * 0.6);
  const empty = arena(); run(empty, 1);
});

test('a Tollman with a bier between him and her walks round it, however near she is', () => {
  const rig = loadRig();
  // Where he used to stop: near enough to strike, and no straight way to her.
  for (const [seed, x, z, px, pz] of [[23, 58.1, 100.7, 55.1, 86.5], [24, 88.2, 63.9, 81.8, 63.2]] as const) {
    const d = { ...rig.dungeon(seed), packs: [] }, s = rig.make(seed, d), { g } = s, p = g.player;
    s.step(STEP); Transform.x[p] = px; Transform.z[p] = pz; Health.invuln[p] = Infinity;
    const e = spawnEnemy(g, ModelId.Tollman, x, z, 0, -1, 'idle', 1); s.step(STEP); wake(g, e);
    let steps = 0; while (Brain.state[e] !== S.Attack && steps < 60 * 30) { s.step(STEP); steps++; }
    assert.ok(steps < 60 * 25, `seed ${seed}: he stands at ${Transform.x[e]!.toFixed(1)}, ${Transform.z[e]!.toFixed(1)} and does nothing`);
  }
});
