import { longRoad, NIGHT, pastEasy } from '../../src/game/data/home.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Fighter, Health, Transform } from '../../src/game/components.ts';
import { die } from '../../src/game/damage.ts';
import { hpAt, OSMER_STATS } from '../../src/game/data/enemies.ts';
import { spawnEnemy } from '../../src/game/enemies/index.ts';
import { spawnOsmer } from '../../src/game/enemies/osmer.ts';
import type { Game } from '../../src/game/game.ts';
import { ModelId, Rarity } from '../../src/game/ids.ts';
import { dropLoot } from '../../src/game/systems/loot.ts';
import { everything, fillWorn, home, thing } from './util.ts';

const bundles = (g: Game, r: ReturnType<Game['events']['reader']>) => { const out: number[][] = []; while (r.next()) if (g.events.type[r.i] === Ev.Bundle) out.push([g.events.c[r.i]!, g.events.v[r.i]!]); return out; };
const up = (g: Game) => { g.ps.dead = false; Health.hp[g.player] = Health.max[g.player]!; };

test('what is loose falls in one bundle, waits, and comes back by walking onto it', () => {
  const { g, p, step, go } = home(), { ps } = g, r = g.events.reader(); fillWorn(g); ps.pennies = 77; ps.stash = [thing(g, 0)]; const things = [thing(g, 0), thing(g, 1), thing(g, 4, Rarity.Cherished)]; ps.bag = things.slice(); const worn = ps.equipped.slice();
  go(12, 14); die(g, p, -1, 1, 0); step(); step(30);
  assert.equal(ps.bag.length, 0); assert.deepEqual(ps.equipped, worn); assert.equal(ps.pennies, 77); assert.equal(ps.stash.length, 1);
  assert.deepEqual(g.home.bundle!.items, things); assert.ok(Math.hypot(g.home.bundle!.x - 12, g.home.bundle!.z - 14) < 0.5);
  up(g); go(30, 30); step(20); assert.ok(g.home.bundle); go(12.5, 14.5); step(2);
  assert.equal(g.home.bundle, null); assert.deepEqual(ps.bag, things); assert.deepEqual(bundles(g, r), [[0, 3], [1, 3]]);
});

test('going out again before that loses it for good, whether or not she carries anything new', () => {
  for (const again of [0, 2]) {
    const { g, p, step, go } = home(), { ps } = g, r = g.events.reader(); fillWorn(g); ps.bag = [thing(g, 0)]; go(10, 10); die(g, p, -1, 1, 0); step();
    up(g); go(30, 30); step(5); for (let i = 0; i < again; i++) ps.bag.push(thing(g, 2)); die(g, p, -1, 1, 0); step();
    assert.equal(g.home.bundle?.items.length ?? 0, again); assert.deepEqual(bundles(g, r), again ? [[0, 1], [2, 1], [0, 2]] : [[0, 1], [2, 1]]);
  }
});

test('nothing loose, no bundle; a full bag takes what fits and the rest waits', () => {
  const { g, p, step, go } = home(), { ps } = g; fillWorn(g); die(g, p, -1, 1, 0); step(); assert.equal(g.home.bundle, null); up(g);
  for (let i = 0; i < 5; i++) ps.bag.push(thing(g, 1)); go(10, 10); die(g, p, -1, 1, 0); step(); up(g); go(30, 30);
  while (ps.bag.length < ps.bagMax - 2) ps.bag.push(thing(g, 1)); go(10, 10); const n = everything(g).length; step(); assert.equal(g.home.bundle!.items.length, 3); assert.equal(ps.bag.length, 20); const v = ps.itemsVersion; step(10); assert.equal(ps.itemsVersion, v, 'standing there says nothing more');
  ps.equipped[1] = null; step(); assert.equal(g.home.bundle!.items.length, 2); assert.equal(everything(g).length, n - 1);
});

test('in the Keeping it lies outside the last door', () => {
  const { g, p, step, go } = home(), c = g.dungeon.chrism; g.ps.bag = [thing(g, 0)]; g.level.place = 'keeping'; go(20, 12); die(g, p, -1, 1, 0); step();
  assert.ok(Math.hypot(g.home.bundle!.x - c.x, g.home.bundle!.z - c.z) < 2);
});

test('later nights: more health, harder blows, better things', () => {
  for (const night of [1, 5, 8, 30]) {
    const { g } = home(), k = Math.min(night, 8) - 1, on = longRoad(night), L = NIGHT.long, late = Math.max(0, Math.min(night, 8) - 3); assert.equal(pastEasy(night), late); assert.equal(pastEasy(3), 0); g.home.night = night;
    const e = spawnEnemy(g, ModelId.Tollman, 10, 10, 0, -1, 'idle', 1); assert.ok(Math.abs(Health.max[e]! - hpAt(ModelId.Tollman, 1) * (1 + NIGHT.hp * k) * (1 + L.hp * on)) < 0.01); assert.equal(Health.hp[e], Health.max[e]); assert.ok(Math.abs(Fighter.power[e]! - (1 + NIGHT.damage * k) * (1 + NIGHT.later.damage * late) * (1 + L.damage * on)) < 1e-5);
    const o = spawnOsmer(g, 20, 10); assert.ok(Math.abs(Health.max[o]! - OSMER_STATS.hp * (1 + NIGHT.osmerHp * k) * (1 + L.boss * on)) < 0.01); assert.ok(Math.abs(Fighter.power[o]! - (1 + NIGHT.osmerDamage * k) * (1 + NIGHT.later.keeper * late) * (1 + L.damage * on)) < 1e-5); 
    dropLoot(g, 20, 20, 8, Rarity.Kept); assert.equal(g.ps.floorItems.find((i) => i)!.level, 8 + k);
  }
  assert.ok(Transform.x.length > 0);
});
