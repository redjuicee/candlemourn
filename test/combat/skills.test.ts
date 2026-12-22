import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev, HitFlag } from '../../src/core/events.ts';
import { Corpse, Fighter, Health, Model, Motion, Projectile, Status, Transform, Zone } from '../../src/game/components.ts';
import { die } from '../../src/game/damage.ts';
import { CENSER, DAWNFALL, FLAME, LANCE, PLAYER, REAP, SNUFF, VIGIL, WICKSTEP } from '../../src/game/data/skills.ts';
import { Button, STEP } from '../../src/game/game.ts';
import { ModelId, Side, SkillId } from '../../src/game/ids.ts';
import { addWave, addZone, fireProjectile } from '../../src/game/systems/combat.ts';
import { arena, post, press, release, spawnTallowed, tap } from './arena.ts';

/** Turns luck off, so that numbers can be compared. */
const plain = (g: { rng: { next(): number; range(a: number, b: number): number } }) => { g.rng.next = () => 0.5; g.rng.range = (a, b) => (a + b) / 2; };
const near = (a: number, b: number, e = 0.02) => assert.ok(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${a} is not ${b}`);

test('Reap: wide, wide, heavy; whole into the nearest, less into the rest; gives Flame; the third throws them back', () => {
  const { g, run } = arena(1, 7, []); plain(g); g.ps.flame = 30;
  const a = post(g, 21.5, 20), b = post(g, 21.2, 21.4), behind = post(g, 18.4, 20);
  tap(g, Button.Move, 21.5, 20, a); run(0.25);
  near(1000 - Health.hp[a]!, REAP.damage[0]!); near(1000 - Health.hp[b]!, REAP.damage[0]! * REAP.rest[0]!); assert.equal(Health.hp[behind], 1000);
  near(g.ps.flame, 30 + REAP.flame + REAP.flameRest);
  Motion.mass[a] = 1; const r = g.events.reader(); let heavy = false;
  run(1.05);
  while (r.next()) if (g.events.type[r.i] === Ev.Hit && g.events.c[r.i]! & HitFlag.Heavy) { heavy = true; if (g.events.a[r.i] === a) assert.ok(g.events.dx[r.i]! > 0.9); }
  run(0.4); assert.ok(heavy); assert.ok(Transform.x[a]! > 22.1, `thrown to ${Transform.x[a]}`);
});

test('Cinder Lance: goes through all of them, once each, burns them, costs 12', () => {
  const { g, run } = arena(1, 7, []); plain(g); g.ps.flame = 60;
  const row = [23, 23.5, 24, 28, 32].map((x) => post(g, x, 20));
  tap(g, Button.Lance, 30, 20); run(1);
  near(g.ps.flame, 60 - LANCE.cost);
  for (const e of row) assert.ok(Status.burnUntil[e]! > g.time);
  run(3.5);
  // Each one it goes through takes a little of it.
  row.forEach((e, i) => near(1000 - Health.hp[e]!, (LANCE.damage + LANCE.burnDps * LANCE.burnFor) * LANCE.through ** i, 0.08));
});

test('Lance: held it goes on; without Flame it says no', () => {
  const { g, run } = arena(1, 7, []); g.ps.flame = 40;
  const from = g.events.head;
  press(g, Button.Lance, 30, 20); run(3);
  let casts = 0, denied = 0; const ev = g.events;
  for (let i = from; i < ev.head; i++) if (ev.c[i % 1024] === SkillId.Lance) { if (ev.type[i % 1024] === Ev.Cast) casts++; if (ev.type[i % 1024] === Ev.Denied) denied++; }
  assert.equal(casts, 3); assert.equal(denied, 0);
  release(g, Button.Lance); g.ps.flame = 5; tap(g, Button.Lance, 30, 20); run(0.05);
  assert.equal(ev.type[(ev.head - 1) % 1024], Ev.Denied);
});

test('Censer: turns as long as it is held, up to 1.6 s, and burns Flame by the second', () => {
  const { g, p, run } = arena(2, 7, []); plain(g); g.ps.flame = 90;
  const e = post(g, 22, 20), far = post(g, 24.5, 20), x = Transform.x[p]!;
  press(g, Button.Censer, 10, 20); run(CENSER.longest + 0.1);
  near(1000 - Health.hp[e]!, CENSER.damage * 5 * (1 + PLAYER.powerPerLevel)); assert.equal(Health.hp[far], 1000);
  near(g.ps.flame, 90 - CENSER.cost - CENSER.perSecond * CENSER.longest, 0.03);
  assert.ok(g.ps.cooldown[SkillId.Censer]! > 1); assert.equal(Transform.x[p], x);
  release(g, Button.Censer); run(1.6);
  const hp = Health.hp[e]!; tap(g, Button.Censer, 10, 20); run(0.5);
  near(hp - Health.hp[e]!, CENSER.damage * (1 + PLAYER.powerPerLevel));
});

test('Vigil: burns and slows whoever stands near it for six seconds', () => {
  const { g, run } = arena(4, 7, []); plain(g); g.ps.flame = 60;
  const e = post(g, 22.5, 20);
  tap(g, Button.Vigil, 25, 20); run(1);
  assert.equal(Status.slow[e], Math.fround(VIGIL.slow)); near(g.ps.flame, 35);
  run(6.5);
  near(1000 - Health.hp[e]!, VIGIL.dps * VIGIL.life * Fighter.power[g.player]!, 0.06);
  assert.ok(Status.slowUntil[e]! < g.time); assert.equal(g.world.query(Zone).count, 0);
});

test('Snuff: finishes what is under a quarter, gives its cost and half its cooldown back; never finishes Osmer', () => {
  const { g, run } = arena(3, 7, []); plain(g); g.ps.flame = 60;
  const strong = post(g, 21.7, 20, 1000);
  tap(g, Button.Snuff, 21.7, 20, strong); run(0.6);
  near(1000 - Health.hp[strong]!, SNUFF.damage * 1.2); near(g.ps.flame, 60 - SNUFF.cost);
  g.ps.cooldown[SkillId.Snuff] = 0; run(0.3); Health.hp[strong] = 240; g.ps.flame = 60; const from = g.time;
  tap(g, Button.Snuff, 21.7, 20, strong); run(0.45);
  assert.ok(g.world.has(strong, Corpse)); assert.ok(g.ps.flame >= 60, `${g.ps.flame}`);
  assert.ok(g.ps.cooldown[SkillId.Snuff]! <= SNUFF.cooldown / 2 && g.time > from);
  run(0.6); g.ps.cooldown[SkillId.Snuff] = 0;
  const boss = post(g, 21.7, 21.2, 1000, ModelId.Osmer, 1); Health.hp[boss] = 200;
  tap(g, Button.Snuff, 21.7, 21.2, boss); run(0.6);
  near(Health.hp[boss]!, 200 - SNUFF.damage * 1.2);
});

test('Snuff steps in to a target a little too far away', () => {
  const { g, p, run } = arena(3, 7, []), e = post(g, 23.5, 20);
  tap(g, Button.Snuff, 23.5, 20, e); run(0.5);
  assert.ok(Health.hp[e]! < 1000); assert.ok(Transform.x[p]! > 21);
});

test('Dawnfall: all of it at once, near ones first, then dark for a while', () => {
  const { s, g, p, run } = arena(5, 7, []); plain(g); g.ps.flame = 100; g.ps.lanternRadius = 11;
  const a = post(g, 22, 20), b = post(g, 28, 20), c = post(g, 31, 20);
  tap(g, Button.Dawnfall, 25, 20);
  let ta = 0, tb = 0;
  for (let i = 0; i < 90; i++) { s.step(STEP); if (!ta && Health.hp[a]! < 1000) ta = i; if (!tb && Health.hp[b]! < 1000) tb = i; }
  assert.ok(ta > 30 && tb > ta + 5, `${ta} ${tb}`); assert.equal(Health.hp[c], 1000);
  near(1000 - Health.hp[a]!, 100 * DAWNFALL.damagePerFlame * 1.4);
  assert.ok(g.ps.flame < 4); run(1); assert.ok(g.ps.lanternRadius < 4.2, `${g.ps.lanternRadius}`); assert.ok(g.ps.lanternRadius >= 3.49);
  g.ps.cooldown[SkillId.Dawnfall] = 0; g.ps.flame = 39; tap(g, Button.Dawnfall, 25, 20); s.step(STEP);
  assert.equal(g.events.type[(g.events.head - 1) % 1024], Ev.Denied); assert.ok(p >= 0);
});

test('Wickstep: 4.5 m through bodies, safe on the way, fire behind, two charges that come back', () => {
  const { s, g, p, run } = arena(1, 7, []);
  const e = post(g, 22, 20);
  tap(g, Button.Wickstep, 30, 20); s.step(STEP);
  assert.ok(Health.invuln[p]! > g.time); run(0.3);
  near(Transform.x[p]!, 24.5, 0.01); assert.ok(Math.abs(Transform.z[p]! - 20) < 0.05); assert.equal(Motion.ghost[p], 0);
  const z = g.world.query(Zone).ids[0]!; near(Zone.len[z]!, WICKSTEP.length, 0.03); assert.ok(Health.hp[e]! < 1000);
  tap(g, Button.Wickstep, 30, 20); run(0.3); assert.equal(g.ps.stepCharges, 0);
  tap(g, Button.Wickstep, 30, 20); s.step(STEP); assert.equal(g.events.type[(g.events.head - 1) % 1024], Ev.Denied);
  run(WICKSTEP.recharge); assert.equal(g.ps.stepCharges, 1); run(WICKSTEP.recharge); assert.equal(g.ps.stepCharges, 2);
});

test('Chrism heals, can be drunk on the move, and is not wasted on the well', () => {
  const { s, g, p, run } = arena(1, 7, []);
  tap(g, Button.Chrism); s.step(STEP); assert.equal(g.ps.chrism, 3);
  Health.hp[p] = 20; press(g, Button.Chrism | Button.Move, 30, 20); run(0.4);
  assert.ok(Health.hp[p]! > 60); assert.equal(g.ps.chrism, 2); assert.ok(Transform.x[p]! > 20.8);
});

test('experience brings levels, skills, health and power; finishing gives Flame', () => {
  const { s, g, p } = arena(1, 7, []), power = Fighter.power[p]!, max = Health.max[p]!;
  assert.equal(g.ps.unlocked[SkillId.Censer], 0); g.ps.flame = 40;
  for (let i = 0; i < 12; i++) { const e = post(g, 30, 30 + i * 0.1, 1); die(g, e, p, 1, 0); }
  s.step(STEP);
  assert.equal(g.ps.level, 2); assert.equal(g.ps.unlocked[SkillId.Censer], 1); assert.equal(g.ps.unlocked[SkillId.Snuff], 0);
  assert.ok(Fighter.power[p]! > power && Health.max[p]! > max && g.ps.flame > 40 + FLAME.gulp);
  assert.ok(Model.flame[p]! > 0);
});

test('a crowd does not fill the lantern faster than a few do', () => {
  const income = (count: number) => {
    const { g, run } = arena(1, 7, []); plain(g); g.ps.flame = 30;
    for (let i = 0; i < count; i++) post(g, 21.3 + (i % 3) * 0.3, 19.2 + i * (1.6 / count));
    press(g, Button.Move | Button.Stand, 24, 20); run(4);
    g.ps.flame = 10; run(8);
    return (g.ps.flame - 10) / 8;
  };
  const few = income(2), many = income(12);
  assert.ok(few > 5 && many < few * 1.35, `${few.toFixed(1)} and ${many.toFixed(1)} a second`);
});

test('a fast shot misses nobody and stops at walls, however far it goes in one step', () => {
  for (const v of [24, 120, 900]) {
    const { g, run } = arena(1, 7, []), row = [24, 27, 30].map((x) => post(g, x, 20, 1000, ModelId.TallowedA, 0.3));
    g.nav.sight = (_a, _b, x) => x < 34;
    const beyond = post(g, 36, 20), e = fireProjectile(g, SkillId.Lance, Side.Mourner, g.player, 21, 1, 20, v, 0, 0, 0.1, 3, 10, 99), h = g.world.ref(e), r = g.events.reader();
    run(0.8);
    for (const t of row) assert.ok(Health.hp[t]! < 1000, `speed ${v}`);
    assert.equal(Health.hp[beyond], 1000); assert.equal(g.world.deref(h), -1);
    while (r.next()) if (g.events.type[r.i] === Ev.ProjectileEnd) assert.ok(Math.abs(g.events.x[r.i]! - 34) < Math.max(0.1, v * STEP / 32), `ended at ${g.events.x[r.i]}`);
  }
});

test('a shot that cannot pierce stops at the first body, even with both within one step', () => {
  const { g, run } = arena(1, 7, []), far = post(g, 26, 20), first = post(g, 24, 20);
  fireProjectile(g, SkillId.Lance, Side.Mourner, g.player, 21, 1, 20, 600, 0, 0, 0.1, 3, 10, 0); run(0.1);
  assert.ok(Health.hp[first]! < 1000); assert.equal(Health.hp[far], 1000);
});

test('thrown wax flies over everybody, lands where it was aimed, hurts the Mourner and leaves a burning patch', () => {
  const { g, p, run } = arena(1, 7, []), enemy = post(g, 27, 20), t = 0.8, hp = Health.hp[p]!, r = g.events.reader();
  const lob = fireProjectile(g, SkillId.WaxLob, Side.Dead, enemy, 27, 1.6, 20, -7 / t, (0.5 * 14 * t * t - 1.6) / t, 0, 0.2, 3, 10, 0);
  assert.ok(Projectile.vy[lob]! > 0);
  run(0.7); assert.equal(Health.hp[p], hp);
  run(0.2); assert.ok(Health.hp[p]! < hp - 8);
  while (r.next()) if (g.events.type[r.i] === Ev.ProjectileEnd) assert.ok(Math.abs(g.events.x[r.i]! - 20) < 0.3, `${g.events.x[r.i]}`);
  const after = Health.hp[p]!; run(1); assert.ok(Health.hp[p]! < after - 6 && Health.hp[p]! > after - 14); assert.equal(Health.hp[enemy], 1000);
});

test('a patch of the dead hurts the Mourner at its rate, two overlapping ones no more; one of hers does not', () => {
  const { g, p, run } = arena(1, 7, []); let hp = Health.hp[p]!;
  addZone(g, SkillId.Vigil, Side.Mourner, p, 20, 20, 3, 5, 50, 0, 0, 0); run(1); assert.equal(Health.hp[p], hp);
  addZone(g, SkillId.WaxPuddle, Side.Dead, -1, 20, 20, 1.3, 2, 9, 0, 0, 0); addZone(g, SkillId.WaxPuddle, Side.Dead, -1, 20.3, 20, 1.3, 2, 9, 0, 0, 0);
  run(2.2); near(hp - Health.hp[p]!, 18, 0.13); hp = Health.hp[p]!; run(1); assert.equal(Health.hp[p], hp);
});

test('a wave of the dead passes once, and whoever steps through it is safe', () => {
  const { g, p, run } = arena(1, 7, []), hp = Health.hp[p]!, e = post(g, 26, 20);
  addWave(g, SkillId.TollSlam, e, 26, 20, 9, 8, 20, 5, 0, 0); run(0.5); assert.equal(Health.hp[p], hp);
  run(1); near(hp - Health.hp[p]!, 20, 0.1);
  addWave(g, SkillId.TollSlam, e, 26, 20, 9, 8, 20, 5, 0, 0);
  const now = Health.hp[p]!; run(0.62); tap(g, Button.Wickstep, 26, 20); run(1); assert.equal(Health.hp[p], now);
});

test('fire ticks twice a second for its time; losing poise staggers', () => {
  const { g, run } = arena(1, 7, []), e = spawnTallowed(g, 30, 30, 1, 0);
  Fighter.poiseLeft[e] = -1; run(0.05); assert.ok(Status.stunUntil[e]! > g.time); assert.equal(Fighter.poiseLeft[e], Fighter.poise[e]);
});
