import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Corpse, Health, Loot, Motion, Projectile, Transform, Zone } from '../../src/game/components.ts';
import { burn, damage, die } from '../../src/game/damage.ts';
import { AFFIX_IDS, EFFECT, EffectBit, hasEffect } from '../../src/game/data/items.ts';
import { CENSER, DAWNFALL, PLAYER, VIGIL, WICKSTEP } from '../../src/game/data/skills.ts';
import { Button, STEP, type Game } from '../../src/game/game.ts';
import { ModelId, Rarity, Slot, SkillId } from '../../src/game/ids.ts';
import { CHANGES_SKILL, cherishedWith, dropLoot } from '../../src/game/systems/loot.ts';
import { refreshStats } from '../../src/game/player/state.ts';
import { FOUND } from '../../src/game/words/finds.ts';
import { CHERISHED, type EffectId } from '../../src/game/text.ts';
import { home } from '../home/util.ts';
import { arena, post, press, tap } from './arena.ts';

let last: Game | null = null;

function wear(g: Game, effect: EffectId) {
  const it = cherishedWith(g, effect);
  it.affixes = []; g.ps.equipped[it.slot] = it; refreshStats(g); g.ps.itemsVersion++;
  return it;
}
/** Something in each of the eight places. */
const wearAll = (g: Game) => { for (const c of ['lanceFork', 'danceFire', 'vigilTwin', 'dawnEcho', 'openHood', 'warmHands', 'sureFoot', 'secondCup'] as const) wear(g, c); };
const loot = (g: Game) => g.world.query(Transform, Loot);

test('a run through the 270 dead of the abbey drops about 14 with the chests: at least two cherished, four slots early, never the same twice', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const { s, g, p } = arena(1, seed, []);
    const names: string[] = [], rar: number[] = [], slots: number[] = []; let changing = 0; const r = g.events.reader();
    // As many of each as the level has, chests at a quarter, a half and three quarters.
    for (let k = 0; k < 270; k++) {
      const model = k > 70 && k % 34 === 0 ? ModelId.Tollman : k > 20 && k % 11 === 0 ? ModelId.Chandler : k > 70 && k % 5 === 0 ? ModelId.Wickhound : ModelId.TallowedA;
      const e = post(g, 30, 30, 1, model); die(g, e, p, 1, 0); g.world.remove(e, Corpse); s.step(STEP); g.world.kill(e);
      if (k === 60 || k === 130 || k === 220) dropLoot(g, 32, 32, g.ps.level, Rarity.Kept);
      while (r.next()) if (g.events.type[r.i] === Ev.LootDrop) { const it = g.ps.floorItems[Loot.item[g.events.a[r.i]!]!]!; names.push(it.name); if (it.effect && CHANGES_SKILL.has(it.effect as EffectId)) changing++; rar.push(it.rarity); slots.push(it.slot); if (names.length === 1) assert.ok(k < 5, `first after ${k + 1}`); }
    }
    assert.ok(names.length >= 12 && names.length <= 16, `${names.length} items`);
    assert.ok(rar.filter((x) => x === Rarity.Cherished).length >= 2);
    assert.ok(changing >= 2, `${changing} that change a skill`);
    assert.ok(rar[0]! >= Rarity.Kept && rar[1]! >= Rarity.Kept);
    assert.deepEqual([...new Set(slots.slice(0, 4))].sort(), [0, 1, 2, 3]);
    const cherished = names.filter((_, i) => rar[i] === Rarity.Cherished); assert.equal(new Set(cherished).size, cherished.length);
  }
});

test('walking over it puts it on when the slot is empty, and in the bag when it is not', () => {
  const { g, run } = arena(1, 7, []), power = g.ps.stats[0]!;
  dropLoot(g, 24, 20, 1, Rarity.Kept);
  assert.ok(g.ps.floorItems.some((i) => i)); const l = loot(g).ids[0]!;
  tap(g, Button.Move, Transform.x[l]!, Transform.z[l]!); run(1.5);
  const it = g.ps.equipped[Slot.Snuffer]!; assert.ok(it && it.slot === Slot.Snuffer);
  assert.ok(g.ps.stats[0]! > power); assert.equal(loot(g).count, 0); assert.equal(g.ps.itemsVersion, 1); assert.ok(g.ps.floorItems.every((i) => i === null));
  assert.ok(it.score > 0 && it.affixes.length >= 2 && it.line.length > 0); assert.ok(!it.affixes[0]!.text.includes('#'));
});

test('clicking on it fetches it; wearing swaps; dropping leaves it until you have walked away', () => {
  const { s, g, p, run } = arena(1, 7, []);
  wearAll(g);
  dropLoot(g, 25, 20, 2, Rarity.Kept); const l = loot(g).ids[0]!;
  press(g, Button.Move, 25, 20, l); g.input.held = 0; run(1.5);
  assert.equal(g.ps.bag.length, 1); const it = g.ps.bag[0]!, worn = g.ps.equipped[it.slot]!;
  g.commands.equip(0); s.step(STEP);
  assert.equal(g.ps.equipped[it.slot], it); assert.equal(g.ps.bag[0], worn); assert.ok(!hasEffect(g.ps, EffectBit[worn.effect as EffectId]));
  g.commands.drop(0); s.step(STEP);
  assert.equal(g.ps.bag.length, 0); run(1); assert.equal(loot(g).count, 1, 'it stays on the floor');
  const at = loot(g).ids[0]!, x = Transform.x[at]!, z = Transform.z[at]!;
  tap(g, Button.Move, x + 4, z); run(1.2); tap(g, Button.Move, x, z); run(1.2);
  assert.equal(g.ps.bag.length, 1); assert.ok(p >= 0);
  g.commands.equip(7); g.commands.drop(9); s.step(STEP); assert.equal(g.ps.bag.length, 1);
});

test('a full bag leaves things where they are', () => {
  const { g, run } = arena(1, 7, []);
  wearAll(g);
  for (let i = 0; i < g.ps.bagMax; i++) g.ps.bag.push(cherishedWith(g, 'reapWave'));
  dropLoot(g, 20, 20, 1, Rarity.Plain); run(1); assert.equal(loot(g).count, 1); assert.equal(g.ps.bag.length, g.ps.bagMax);
});

test('worn affixes count: damage, health, armour, speed, Flame, light, cooldown', () => {
  const { g, p, run } = arena(1, 7, []), it = cherishedWith(g, 'lanceFork'), hp = Health.max[p]!;
  it.affixes = AFFIX_IDS.map((stat) => ({ stat, value: 20, text: '' })); g.ps.equipped[0] = it; refreshStats(g);
  assert.equal(Health.max[p], hp + 20); assert.ok(Math.abs(Health.armor[p]! - 0.2) < 1e-6); assert.equal(g.ps.flameMax, 120);
  assert.ok(g.ps.cooldownMax[SkillId.Vigil]! < VIGIL.cooldown * 0.81);
  tap(g, Button.Move, 36, 20); const x = Transform.x[p]!; run(1); assert.ok(Math.abs(Transform.x[p]! - x - PLAYER.speed * 1.2) < 0.01);
  g.ps.equipped[0] = null; refreshStats(g); assert.equal(Health.max[p], hp); assert.ok(Health.hp[p]! <= hp);
});

// --------------------------------------------------------------------------- the twelve cherished ones

test('Toasting Fork: the Lance splits at the first one it finishes', () => {
  const { g, run } = arena(1, 7, []); wear(g, 'lanceFork');
  post(g, 23, 20, 5); const left = post(g, 26, 21.2), right = post(g, 26, 18.8), ahead = post(g, 27, 20);
  tap(g, Button.Second, 30, 20); run(0.29); assert.equal(g.world.query(Transform, Projectile).count, 2); run(0.6);
  assert.ok(Health.hp[left]! < 1000 && Health.hp[right]! < 1000); assert.equal(Health.hp[ahead], 1000);
});

test("Dancing Shawl: the line of fire burns twice as long", () => {
  const { g, run } = arena(1, 7, []); wear(g, 'danceFire');
  tap(g, Button.Step, 30, 20); run(WICKSTEP.fireLife + 0.5); const q = g.world.query(Zone); assert.equal(q.count, 1); run(WICKSTEP.fireLife); assert.equal(q.count, 0);
});

test('Bean Hook: the third swing throws a wave', () => {
  const { g, run } = arena(1, 7, []); wear(g, 'reapWave'); const far = post(g, 27, 20);
  press(g, Button.Stand | Button.Move, 30, 20); run(1.1); assert.equal(Health.hp[far], 1000); run(0.9); assert.ok(Health.hp[far]! < 1000 - EFFECT.reapWave.damage * 0.8);
});

test("Last Orders: Snuff goes on to the next weak one", () => {
  const { g, run } = arena(3, 7, []); wear(g, 'snuffChain'); g.ps.flame = 60;
  const row = [21.7, 25, 28, 31].map((x) => post(g, x, 20, 1000)); for (const e of row.slice(0, 3)) Health.hp[e] = 200;
  tap(g, Button.W, 21.7, 20, row[0]!); run(1);
  for (const e of row.slice(0, 3)) assert.ok(g.world.has(e, Corpse)); assert.equal(Health.hp[row[3]!], 1000);
});

test("Bedside Lamp: two candles, both burning", () => {
  const { g, run } = arena(4, 7, []); wear(g, 'vigilTwin'); g.ps.flame = 60;
  tap(g, Button.E, 30, 20); run(0.5); const q = g.world.query(Zone); assert.equal(q.count, 2); assert.ok(Math.abs(Transform.z[q.ids[0]!]! - Transform.z[q.ids[1]!]!) > 1.5);
});

test("Quince's Censer: drags them in", () => {
  const out = (with_: boolean) => { const { g, run } = arena(2, 7, []); if (with_) wear(g, 'censerPull'); g.ps.flame = 90; const e = post(g, 22.9, 20, 1000); Motion.mass[e] = 1; press(g, Button.Q, 30, 20); run(CENSER.longest); return Math.hypot(Transform.x[e]! - 20, Transform.z[e]! - 20); };
  assert.ok(out(false) > 3); assert.ok(out(true) < 2.2);
});

test("Sea Ring: Dawnfall breaks twice", () => {
  const { g, run } = arena(5, 7, []); wear(g, 'dawnEcho'); g.ps.flame = 100; g.rng.next = () => 0.5;
  const e = post(g, 23, 20); tap(g, Button.R, 30, 20); run(1); const once = 1000 - Health.hp[e]!; run(0.8); const twice = 1000 - Health.hp[e]!;
  assert.ok(Math.abs(once - 100 * DAWNFALL.damagePerFlame * 1.4) < 15); assert.ok(Math.abs(twice / once - 1 - EFFECT.dawnEcho.damage) < 0.05);
});

test('Thumb Ring: being hurt gives Flame', () => {
  const { s, g, p } = arena(1, 7, []); wear(g, 'flameOnHurt'); g.ps.flame = 30; damage(g, p, -1, 24, 0, 1, 0, 0); s.step(STEP); assert.ok(Math.abs(g.ps.flame - 52) < 0.5);
});

test('Spare Coat: faster above half Flame, not below', () => {
  const { g, p, run } = arena(1, 7, []); wear(g, 'lampwalk');
  const speed = (flame: number) => { g.ps.flame = flame; press(g, Button.Move, 36, 20); const x = Transform.x[p]!; run(0.5); return (Transform.x[p]! - x) / 0.5; };
  const fast = speed(80); Transform.x[p] = 20; const normal = speed(40);
  assert.ok(Math.abs(fast / normal - 1 - EFFECT.lampwalk.speed) < 0.02);
});

test("Berrit Oake's Ring: once for each lamp lit, a killing blow leaves her standing", () => {
  const { g, p, run } = arena(1, 7, []); wear(g, 'lastBreath'); g.level.lampsLit = 1;
  damage(g, p, -1, 999, 0, 1, 0, 0); assert.equal(g.ps.dead, false); assert.ok(Health.hp[p]! > 20);
  assert.equal(damage(g, p, -1, 999, 0, 1, 0, 0), 0); run(1.5);
  damage(g, p, -1, 999, 0, 1, 0, 0); assert.equal(g.ps.dead, true);
});

test('Goose Cloak and Kitchen Lamp are announced to the enemies, who do the rest', () => {
  const { g } = arena(1, 7, []); wear(g, 'houndsAfraid'); wear(g, 'slowWax');
  assert.ok(hasEffect(g.ps, EffectBit.houndsAfraid) && hasEffect(g.ps, EffectBit.slowWax));
  assert.equal(CHERISHED.length, Object.keys(EffectBit).length + FOUND.length + 5, 'and the five of the Sin-Eater, which are finds');
});

// --------------------------------------------------------------------------- the eight from the small places

test("Counter Gloves: pennies give a little Flame, and a heap no more than a handful", () => {
  last?.world.reset(); const { g, s } = home(3); last = g; wear(g, 'coinTrail'); g.ps.flame = 40;
  g.events.emit(Ev.Death, 5, -1, ModelId.TallowedA); s.step(STEP); assert.ok(Math.abs(g.ps.flame - 40 - 2 * EFFECT.coinTrail.each) < 0.01);
  g.events.emit(Ev.Death, 5, -1, ModelId.Tollman); s.step(STEP); assert.ok(Math.abs(g.ps.flame - 40 - 2 * EFFECT.coinTrail.each - EFFECT.coinTrail.most) < 0.01); g.world.reset();
});

test('Muddy Boots: nothing hurts for a moment longer after a Wickstep', () => {
  const safe = (on: boolean) => { const { g, p, run } = arena(1, 7, []); if (on) wear(g, 'sureFoot'); tap(g, Button.Step, 30, 20); run(0.5); return damage(g, p, -1, 20, 0, 1, 0, 0) === 0; };
  assert.equal(safe(false), false); assert.equal(safe(true), true);
});

test("Hollis's Gloves: the third swing mends her for each one it hits", () => {
  const after = (n: number) => { const { g, p, run } = arena(1, 7, []); wear(g, 'warmHands'); for (let i = 0; i < n; i++) post(g, 21.5, 19 + i); Health.hp[p] = 50; press(g, Button.Stand | Button.Move, 30, 20); run(1); const early = Health.hp[p]!; run(0.6); return [early, Health.hp[p]! - 50]; };
  assert.deepEqual(after(0), [50, 0]); const [early, one] = after(1), three = after(3)[1]!; assert.equal(early, 50); assert.ok(one! > 1); assert.ok(Math.abs(three / one! - 3) < 0.01);
});

test("Barnaby Crewe's Boots: after a second of standing still the next blow lands twice, and only that one", () => {
  const hurt = (on: boolean, wait: number, button: number) => { const { g, run } = arena(3, 7, []); if (on) wear(g, 'lateGuest'); g.ps.flame = 100; g.rng.next = () => 0.5; const e = post(g, 21.6, 20, 1e5); tap(g, Button.Step, 10, 20); run(0.6); Transform.x[g.player] = 20; Transform.z[g.player] = 20; run(wait); tap(g, button, 21.6, 20, e); run(0.45 + 0.4); g.input.held = 0; return 1e5 - Health.hp[e]!; };
  for (const b of [Button.W, Button.Second]) { const once = hurt(false, 1.2, b); assert.ok(Math.abs(hurt(true, 0.2, b) / once - 1) < 0.2, 'too soon'); assert.ok(hurt(true, 1.2, b) / once > 1.5, `${hurt(true, 1.2, b)} against ${once}`); }
});

test('Spoon Brooch: Chrism fills some Flame as well', () => {
  const { g, p, run } = arena(1, 7, []); wear(g, 'secondCup'); g.ps.flame = 40; Health.hp[p] = 20; tap(g, Button.Drink); run(0.5); assert.ok(Math.abs(g.ps.flame - 40 - EFFECT.secondCup.flame) < 0.5);
});

test('Well Hood: the darker the lantern, the harder the blow', () => {
  const hurt = (flame: number) => { const { g, run } = arena(1, 7, []); wear(g, 'openHood'); g.rng.next = () => 0.5; const e = post(g, 21.4, 20); g.ps.flame = flame; tap(g, Button.Move, 21.4, 20, e); run(0.3); return 1000 - Health.hp[e]!; };
  assert.ok(Math.abs(hurt(40) / hurt(100) - 1 - EFFECT.openHood.most * 0.6) < 0.02);
});

test("Watch Pin: waiting goes faster while one of them burns near her", () => {
  const left = (burning: boolean, x: number) => { const { g, run } = arena(4, 7, []); wear(g, 'borrowedTime'); const e = post(g, x, 20, 1e5); run(0.1); g.ps.cooldown[SkillId.Vigil] = 10; if (burning) burn(g, e, g.player, 3, 9); run(2); return 10 - g.ps.cooldown[SkillId.Vigil]!; };
  assert.ok(Math.abs(left(false, 24) - 2) < 0.02); assert.ok(Math.abs(left(true, 24) - 2 * EFFECT.borrowedTime.speed) < 0.15); assert.ok(Math.abs(left(true, 35) - 2) < 0.02);
});

test('god mode: no hurt, no cost, no waiting', () => {
  const { g, p, run } = arena(5, 7, []); g.ps.godMode = true; g.ps.flame = 3;
  assert.equal(damage(g, p, -1, 50, 0, 1, 0, 0), 0);
  const from = g.events.head; tap(g, Button.R, 30, 20); run(1.3); tap(g, Button.R, 30, 20); run(1.3);
  let n = 0; for (let i = from; i < g.events.head; i++) if (g.events.type[i % 1024] === Ev.Cast) n++; assert.equal(n, 2);
});


test('while he is told the name she walks but does not strike', () => {
  const { g, p, run } = arena(6, 7, []), osmer = post(g, 22.5, 20, 500, ModelId.Osmer, 1), from = g.events.head;
  g.level.state = 'naming'; g.ps.flame = 100;
  tap(g, Button.Move, 22.5, 20, osmer); run(0.5); tap(g, Button.Second, 22.5, 20, osmer); run(0.5);
  for (let i = from; i < g.events.head; i++) assert.notEqual(g.events.type[i % 1024], Ev.Cast);
  assert.equal(Health.hp[osmer], 500); tap(g, Button.Move, 16, 20); run(1); assert.ok(Transform.x[p]! < 16.2);
});
