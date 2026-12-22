/** Every order of events round Osmer's end, her own, and a lamp: the night must always be able to go on. Plays the real systems in the real abbey. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Brain, Fighter, Health, Motion, Status, Transform } from '../../src/game/components.ts';
import { burn, damage } from '../../src/game/damage.ts';
import { STEP } from '../../src/game/game.ts';
import { Side } from '../../src/game/ids.ts';
import { addZone } from '../../src/game/systems/combat.ts';
import { LEVEL } from '../../src/game/systems/level.ts';
import type { Simulation } from '../../src/game/run.ts';
import { loadRig } from '../bot/rig.ts';

const rig = loadRig(), level = rig.dungeon(7);
const run = (s: Simulation, seconds: number) => { for (let i = 0; i < Math.round(seconds / STEP); i++) s.step(STEP); };
const put = (s: Simulation, x: number, z: number) => { const p = s.g.player, o = new Float32Array(2); s.g.nav.nearestFree(x, z, 0.5, o); Transform.x[p] = Transform.px[p] = o[0]!; Transform.z[p] = Transform.pz[p] = o[1]!; Motion.kx[p] = Motion.kz[p] = 0; };
const boss = (s: Simulation) => s.g.world.deref(s.g.level.boss);
const hurt = (s: Simulation, e: number, n = 1e6) => { Health.invuln[e] = Health.invuln[e] === Infinity ? Infinity : 0; damage(s.g, e, e === s.g.player ? boss(s) : s.g.player, n, 0, 0, 1, 0); };

/** In front of Osmer, in the phase asked for, he awake and she whole. */
function facing(phase: number): Simulation {
  const s = rig.make(7, level), { g } = s, d = level;
  run(s, 0.1);
  put(s, d.boss.x + 5, d.boss.z + 5); run(s, 0.6);
  assert.ok(boss(s) >= 0 && g.level.place === 'keeping');
  Health.invuln[g.player] = Infinity; run(s, 3);
  for (let k = 1; k < phase; k++) { hurt(s, boss(s)); run(s, 3.6); }
  assert.equal(g.level.bossPhase, phase);
  Health.invuln[g.player] = 0; Health.hp[g.player] = Health.max[g.player]!;
  return s;
}
/** The scene has begun, she is on her feet in it, and it can be brought to its end. */
function ends(s: Simulation, what: string) {
  const { g } = s;
  assert.equal(g.level.state, 'naming', what); assert.equal(g.ps.dead, false, `${what}: she is still out`);
  assert.ok(Health.hp[g.player]! > 0); assert.equal(Health.invuln[g.player], Infinity, `${what}: she can still be hurt`);
  hurt(s, g.player); assert.equal(g.ps.dead, false);
  g.commands.finishCandle(); run(s, 0.1); assert.equal(g.level.state, 'ended', what);
  g.commands.respawn(); run(s, 0.5); assert.equal(g.level.state, 'ended', `${what}: it goes on after the end`);
}

test('he and she fall within a few steps of each other, in either order, and Get up is pressed at any moment', () => {
  for (const gap of [-90, -8, -2, -1, 0, 1, 2, 30]) for (const press of [0, 1, 2, 60]) {
    const s = facing(3), { g } = s, b = boss(s), what = `she falls ${gap} steps after him, Get up ${press} steps later`;
    for (let i = -90; i < 200; i++) {
      if (i === 0) hurt(s, b);
      if (i === gap) hurt(s, g.player);
      if (i === gap + press) g.commands.respawn();
      // Once she is up at her lamp he is whole again: then the blow that was meant for him never came.
      s.step(STEP);
    }
    if (gap + press < 0) { assert.equal(g.level.state, 'playing', what); assert.equal(g.level.bossPhase, 0); assert.ok(Health.hp[b]! > 100 && Health.invuln[b] !== Infinity, what); } else ends(s, what);
  }
});

test('her fire finishes him while she is out', () => {
  const s = facing(3), { g } = s, b = boss(s), r = g.events.reader();
  Health.hp[b] = 12; burn(g, b, g.player, 10, 5); hurt(s, g.player); s.step(STEP);
  assert.ok(g.ps.dead); run(s, 3);
  let up = 0; while (r.next()) if (g.events.type[r.i] === Ev.PlayerRespawn) { up++; assert.ok(Math.hypot(g.events.x[r.i]! - level.boss.x, g.events.z[r.i]! - level.boss.z) < 12, 'she gets up where she lay'); }
  assert.equal(up, 1);
  ends(s, 'fire');
});

test('she falls as he changes phase, or as one blow would have carried him past it; he starts again and can be beaten', () => {
  for (const phase of [1, 2]) for (const gap of [-2, -1, 0, 1, 2, 40]) {
    const s = facing(phase), { g } = s, b = boss(s), what = `phase ${phase}, gap ${gap}`;
    for (let i = -3; i < 60; i++) { if (i === 0) hurt(s, b); if (i === gap) hurt(s, g.player); s.step(STEP); }
    assert.ok(g.ps.dead && g.level.state === 'dead', what);
    run(s, 2); g.commands.respawn(); run(s, 0.5);
    assert.equal(g.level.state, 'playing', what); assert.equal(g.level.bossPhase, 0, what); assert.equal(Health.hp[b], Health.max[b]);
    assert.ok(g.level.arenaLamps.every((l) => l.lit), what); assert.equal(g.level.gatesOpen[1], 1, what);
    put(s, level.boss.x + 5, level.boss.z + 5); Health.invuln[g.player] = Infinity; run(s, 4);
    for (let k = 0; k < 3; k++) { assert.equal(g.level.bossPhase, k + 1, what); hurt(s, b); run(s, 3.6); }
    ends(s, what);
  }
});

test('what she left burning beside him does not start the fight without her', () => {
  const s = facing(1), { g } = s, b = boss(s);
  burn(g, b, g.player, 20, 6); addZone(g, 5, Side.Mourner, g.player, level.boss.x, level.boss.z, 4, 6, 30, 0, 0, 0);
  hurt(s, g.player); run(s, 0.5); g.commands.respawn();
  for (let i = 0; i < 600; i++) { s.step(STEP); if (i > 3) assert.equal(g.level.bossPhase, 0, `after ${i} steps`); }
  assert.equal(Health.hp[b], Health.max[b]); assert.ok(!(Status.burnUntil[b]! > g.time));
});

test('she falls round the moment a lamp catches: it is lit or it is not, and either way it can be', () => {
  for (const gap of [-2, -1, 0, 1, 2, 66]) {
    const s = rig.make(7, level), { g } = s, l = level.lamps[0]!, gate = g.level.lamps[0]!;
    run(s, 0.1); put(s, l.x, l.z + 1.6);
    const at = Math.round(LEVEL.light / STEP);
    for (let i = 0; i < at + 90; i++) { if (i !== at + gap) Health.hp[g.player] = Math.max(Health.hp[g.player]!, 50); if (i === at + gap) hurt(s, g.player); s.step(STEP); }
    assert.ok(g.ps.dead); g.commands.respawn(); run(s, 0.1);
    assert.equal(g.level.state, 'playing'); assert.equal(Health.hp[g.player], Health.max[g.player]);
    assert.equal(g.level.lampsLit, gate.lit ? 1 : 0);
    const near = Math.hypot(Transform.x[g.player]! - l.x, Transform.z[g.player]! - l.z) < 3;
    assert.equal(near, gate.lit, 'at the lamp if it burns, at the door if not');
    Health.invuln[g.player] = Infinity;
    for (const q of level.lamps) { put(s, q.x, q.z + 1.6); run(s, 1.4); }
    assert.equal(g.level.lampsLit, 3); assert.equal(g.level.gatesOpen[0], 1);
  }
});

test('a lamp makes her whole, and standing a while beside one that burns mends her when nobody is awake', () => {
  const s = rig.make(7, level), { g } = s, p = g.player, l = level.lamps[0]!;
  run(s, 0.1); put(s, l.x, l.z + 1.6); Health.invuln[p] = Infinity; Health.hp[p] = 5; run(s, 1.4);
  assert.ok(g.level.lamps[0]!.lit); assert.equal(Health.hp[p], Health.max[p]);
  // Among those it woke nothing mends.
  Health.hp[p] = 30; run(s, 4); assert.equal(Health.hp[p], 30);
  const q = g.world.query(Fighter, Health);
  for (let k = 0; k < 40; k++) { for (let i = 0; i < q.count; i++) if (q.ids[i] !== p && g.world.has(q.ids[i]!, Brain)) hurt(s, q.ids[i]!); run(s, 0.2); }
  put(s, l.x, l.z + 1.6); Health.hp[p] = 30; Health.hurtAt[p] = g.time; run(s, 1.5); assert.equal(Health.hp[p], 30, 'not straight after a blow');
  run(s, 3); assert.ok(Health.hp[p]! > 50 && Health.hp[p]! < Health.max[p]!, `${Health.hp[p]}`);
  run(s, 14); assert.equal(Health.hp[p], Health.max[p]);
  Health.hp[p] = 30; put(s, l.x, l.z + 8); run(s, 5); assert.equal(Health.hp[p], 30, 'only beside the lamp');
});
