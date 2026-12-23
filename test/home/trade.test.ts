import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Rng } from '../../src/core/math.ts';
import { DEATH, growth, NIGHT, PENNIES, STRENGTHEN, TRADE } from '../../src/game/data/home.ts';
import { SLOT_AFFIXES, SLOT_STAT } from '../../src/game/data/items.ts';
import { Where, type Game, type Item } from '../../src/game/game.ts';
import { ModelId, NpcId, Rarity, Slot, UiSound } from '../../src/game/ids.ts';
import { goes, Mark } from '../../src/game/heap.ts';
import { BELONGINGS, buyPrice, changePrice, rollItem, sellPrice, strengthenPrice } from '../../src/game/keepsakes.ts';
import { readSave, toSave } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { shelfLevel } from '../../src/game/systems/trade.ts';
import { AFFIXES } from '../../src/game/text.ts';
import { everything, fillWorn, home, thing } from './util.ts';

/** The sounds of the interface since a reader was made. */
const sounds = (g: Game, r: ReturnType<Game['events']['reader']>) => { const out: number[] = []; while (r.next()) if (g.events.type[r.i] === Ev.Ui) out.push(g.events.c[r.i]!); return out; };

test('shelves: each merchant has one kept thing for each of their slots, new after a lamp, at the level of the night', () => {
  const { g, step } = home(), { shelf } = g.home;
  assert.deepEqual(shelf[NpcId.Bess]!.map((i) => i.slot), TRADE.shelf[NpcId.Bess]); assert.deepEqual(shelf[NpcId.Tobit]!.map((i) => i.slot), TRADE.shelf[NpcId.Tobit]);
  assert.equal(shelf[NpcId.Ida]!.length + shelf[NpcId.Maud]!.length, 0);
  assert.ok(shelf.flat().every((i) => i.rarity === Rarity.Kept && i.level === 1));
  const was = shelf[NpcId.Bess]!; g.ps.level = 5; g.level.lampsLit = 2; g.events.emit(Ev.BrazierLit, -1, -1, 1); step();
  assert.notEqual(g.home.shelf[NpcId.Bess], was); assert.ok(g.home.shelf.flat().every((i) => i.level === 6));
  const now = g.home.shelf[NpcId.Bess]; g.events.emit(Ev.BrazierLit, -1, -1, 4); step(); assert.equal(g.home.shelf[NpcId.Bess], now, 'an arena lamp is no lamp');
  g.home.night = 3; g.ps.level = 1; g.level.lampsLit = 0; assert.equal(shelfLevel(g), 9, 'what night 2 ended with'); g.ps.level = 6; g.level.lampsLit = 3; assert.equal(shelfLevel(g), 10);
});

test('buying and selling: at the counter, for money, with room, and always at a loss', () => {
  const { g, step } = home(), { ps } = g; fillWorn(g); ps.pennies = 1000;
  g.commands.buy(NpcId.Bess, 0); step(); assert.equal(ps.pennies, 1000, 'nobody is there');
  g.home.talking = NpcId.Tobit; g.commands.buy(NpcId.Bess, 0); step(); assert.equal(ps.bag.length, 0, 'wrong person');
  g.home.talking = NpcId.Bess; const it = g.home.shelf[NpcId.Bess]![0]!, price = buyPrice(it), v = ps.itemsVersion, sv = g.home.saveVersion;
  g.commands.buy(NpcId.Bess, 0); step();
  assert.equal(ps.bag[0], it); assert.equal(ps.pennies, 1000 - price); assert.equal(ps.itemsVersion, v + 1); assert.ok(g.home.saveVersion > sv); assert.equal(g.home.shelf[NpcId.Bess]!.length, 4);
  g.commands.sell(0); step(); assert.equal(ps.pennies, 1000 - price + sellPrice(it)); assert.ok(sellPrice(it) < price / 5); assert.equal(g.home.soldBack[0], it);
  g.commands.buyBack(0); step(); assert.equal(ps.pennies, 1000 - price); assert.equal(ps.bag[0], it); assert.equal(g.home.soldBack.length, 0);
  ps.pennies = buyPrice(g.home.shelf[NpcId.Bess]![0]!) - 1; g.commands.buy(NpcId.Bess, 0); step(); assert.equal(ps.bag.length, 1, 'a penny short');
  ps.pennies = 1e5; while (ps.bag.length < ps.bagMax) ps.bag.push(thing(g, 0)); g.commands.buy(NpcId.Bess, 0); step(); assert.equal(ps.pennies, 1e5, 'no room');
  for (let i = 0; i < TRADE.soldBack + 3; i++) g.commands.sell(0); step(); assert.equal(g.home.soldBack.length, TRADE.soldBack); assert.equal(g.home.soldFor.length, TRADE.soldBack); assert.equal(ps.bag.length, ps.bagMax - TRADE.soldBack - 3);
});

test('selling the plain things leaves the rest, and nothing worn can be sold', () => {
  const { g, step } = home(), { ps } = g; fillWorn(g); g.home.talking = NpcId.Tobit;
  for (const r of [Rarity.Plain, Rarity.Kept, Rarity.Plain, Rarity.Cherished]) ps.bag.push(thing(g, 1, r));
  const worn = ps.equipped.slice(), due = sellPrice(ps.bag[0]!) + sellPrice(ps.bag[2]!);
  g.commands.sellPlain(); step(); assert.deepEqual(ps.bag.map((i) => i.rarity), [Rarity.Kept, Rarity.Cherished]); assert.equal(ps.pennies, due);
  g.commands.sell(0); g.commands.sell(0); g.commands.sell(0); g.commands.sell(-1); step(); assert.equal(ps.bag.length, 0); assert.deepEqual(ps.equipped, worn);
});

test('the heap: what lies below a mark goes at one press and comes back at one more; what is tied, cherished or somebody\'s stays', () => {
  const { g, step } = home(), { ps } = g, c = g.commands; fillWorn(g); g.home.talking = NpcId.Bess; ps.pennies = 40;
  for (const r of [Rarity.Plain, Rarity.Kept, Rarity.Kept, Rarity.Cherished, Rarity.Plain]) ps.bag.push(thing(g, 1, r));
  ps.bag.push(rollItem(g.rng, BELONGINGS[1]!, Rarity.Kept, 1)); ps.equipped[1]!.score = 1e6;
  const [a, b, k, dear, p2, voss] = ps.bag as [Item, Item, Item, Item, Item, Item], all = ps.bag.slice();
  c.tie(Where.Bag, 2, k.uid); c.tie(Where.Worn, 3); step(); assert.ok(k.tied && ps.equipped[3]!.tied);
  c.sell(2, k.uid); c.drop(2, k.uid); step(); assert.ok(ps.bag.includes(k), 'a thread is a thread');
  assert.deepEqual([Mark.Plain, Mark.NoBetter, Mark.Kept].map((m) => ps.bag.filter((it) => goes(it, ps.equipped, ps.cls, m)).length), [2, 3, 3]);
  c.sellPlain(Mark.Kept); step(); assert.deepEqual(ps.bag, [k, dear, voss]); const sum = [a, b, p2].reduce((n, it) => n + sellPrice(it), 0); assert.equal(ps.pennies, 40 + sum);
  c.buyBackAll(3, sum + 1); c.buyBackAll(4); c.buyBackAll(0); step(); assert.equal(ps.bag.length, 3, 'only what was meant, for what was shown');
  ps.pennies = sum - 1; c.buyBackAll(3, sum); step(); assert.equal(ps.bag.length, 3, 'all of it or none');
  ps.pennies = sum; c.buyBackAll(3, sum); step(); assert.equal(ps.pennies, 0); assert.deepEqual(new Set(ps.bag), new Set(all)); assert.equal(g.home.soldBack.length, 0);
  const kept = readSave(JSON.stringify(toSave(g)))!; assert.equal(kept.bag.filter((it) => it.k === 1).length, 1); assert.equal(newGame(g.dungeon, g.nav, 1, kept).ps.bag.filter((it) => it.tied).length, 1, 'and it is still there tomorrow');
  c.tie(Where.Bag, 0, k.uid); step(); assert.ok(!k.tied); c.sell(0, k.uid); step(); assert.ok(!ps.bag.includes(k));
  // Something better than what is worn is not below that mark.
  ps.equipped[1]!.score = 1; assert.ok(!goes(b, ps.equipped, ps.cls, Mark.NoBetter));
});

test('strengthening: every step shows on every line, costs what it says, slows down after five, and stops at fifteen', () => {
  for (let slot = 0; slot < 8; slot++) for (const level of [1, 8, 15]) {
    const { g, step } = home(slot + 1), { ps } = g, it = thing(g, slot, Rarity.Kept, level); ps.equipped[slot] = it; ps.pennies = 5000; g.home.talking = NpcId.Maud;
    const first = it.first.slice(); let spent = 0;
    for (let n = 0; n < STRENGTHEN.well; n++) {
      const was = it.affixes.map((a) => a.value), price = strengthenPrice(it); spent += price;
      g.commands.strengthen(Where.Worn, slot); step();
      it.affixes.forEach((a, i) => { assert.ok(a.value >= was[i]!, `${a.stat} ${was[i]} -> ${a.value}`); assert.equal(a.text, AFFIXES[a.stat as keyof typeof AFFIXES].stat.replace('#', String(a.value))); assert.ok(!/\d\.\d\d/.test(a.text)); });
      assert.ok(it.affixes.some((a, i) => a.value > was[i]!), 'something to see for the money');
      assert.equal(ps.pennies, 5000 - spent);
    }
    assert.equal(it.steps, 5); assert.deepEqual(it.first, first); assert.ok(it.affixes.every((a, i) => Math.abs(a.value / first[i]! - 1.4) < 0.1)); assert.equal(ps.pennies, 5000 - spent); ps.pennies = 100;
    // Too dear for this purse; with a fuller one it goes on, slower and dearer, to fifteen.
    g.commands.strengthen(Where.Worn, slot); step(); assert.equal(ps.pennies, 100); assert.equal(it.steps, 5);
    ps.pennies = 900_000; let last = 0;
    for (let n = STRENGTHEN.well; n < STRENGTHEN.steps; n++) { const price = strengthenPrice(it), had = ps.pennies; assert.ok(price > last); last = price; g.commands.strengthen(Where.Worn, slot); step(); assert.equal(ps.pennies, had - price); }
    assert.equal(it.steps, 15); assert.ok(it.affixes.every((a, i) => Math.abs(a.value / first[i]! - 1.9) < 0.12)); assert.equal(strengthenPrice(it), 0);
    const had = ps.pennies; g.commands.strengthen(Where.Worn, slot); step(); assert.equal(ps.pennies, had); assert.equal(it.steps, 15);
  }
  const { g } = home(); assert.deepEqual([0, 1, 2, 3, 4].map((steps) => strengthenPrice({ ...thing(g, Slot.Snuffer), steps })), [130, 208, 333, 532, 852]);
});

test('strengthening what she wears is felt at once; on the shelf or in the cupboard it is refused', () => {
  const { g, step } = home(), { ps } = g; fillWorn(g); ps.pennies = 1e5; g.home.talking = NpcId.Maud; step(); ps.stash.push(thing(g, 0));
  const was = ps.stats[0]!; g.commands.strengthen(Where.Worn, Slot.Snuffer); step(); assert.ok(ps.stats[0]! > was);
  const left = ps.pennies; for (const w of [Where.Stash, Where.Shelf, Where.SoldBack]) { g.commands.strengthen(w, 0); g.commands.change(w, 0, 1); } g.commands.strengthen(Where.Bag, 0); g.commands.strengthen(Where.Worn, 8); step(); assert.equal(ps.pennies, left);
});

test('changing a line: another one of the slot, the same steps, its name follows, and the first line stays', () => {
  const { g, step } = home(3), { ps } = g; g.home.talking = NpcId.Maud;
  for (let slot = 0; slot < 8; slot++) for (const r of [Rarity.Kept, Rarity.Cherished]) {
    const it = thing(g, slot, r, 4); ps.bag = [it]; ps.pennies = 1e5;
    g.commands.strengthen(Where.Bag, 0); step();
    for (let n = 0; n < 4; n++) {
      const old = it.affixes[1]!.stat, name = it.name, price = changePrice(it), had = ps.pennies, own = it.affixes[0]!.value;
      g.commands.change(Where.Bag, 0, 1); step();
      assert.equal(ps.pennies, had - price); assert.notEqual(it.affixes[1]!.stat, old); assert.ok(SLOT_AFFIXES[slot]!.includes(it.affixes[1]!.stat as never)); assert.equal(new Set(it.affixes.map((a) => a.stat)).size, it.affixes.length);
      assert.equal(it.affixes[0]!.value, own); assert.equal(it.changed, n + 1); assert.equal(it.affixes[1]!.text, AFFIXES[it.affixes[1]!.stat as keyof typeof AFFIXES].stat.replace('#', String(it.affixes[1]!.value)));
      if (r === Rarity.Kept) { assert.notEqual(it.name, name); assert.ok(it.name.startsWith(AFFIXES[it.affixes[1]!.stat as keyof typeof AFFIXES].before)); } else { assert.equal(it.name, name); assert.ok(it.effect); }
      assert.ok(changePrice(it) > price);
    }
    const had = ps.pennies; g.commands.change(Where.Bag, 0, 0); g.commands.change(Where.Bag, 0, 5); g.commands.change(Where.Bag, 0, 0.5); step(); assert.equal(ps.pennies, had); assert.equal(it.affixes[0]!.stat, SLOT_STAT[slot]);
  }
  ps.bag = [thing(g, 0, Rarity.Plain)]; const had = ps.pennies; g.commands.change(Where.Bag, 0, 1); step(); assert.equal(ps.pennies, had, 'a plain thing has no such line');
});

test('the cupboard: only with Ida, only while there is room at the other end', () => {
  const { g, step } = home(), { ps } = g; fillWorn(g); const a = thing(g, 0), b = thing(g, 1); ps.bag = [a, b];
  g.commands.stashPut(0); step(); assert.equal(ps.stash.length, 0); g.home.talking = NpcId.Ida;
  g.commands.stashPut(0); step(); assert.deepEqual([ps.bag, ps.stash], [[b], [a]]);
  g.commands.stashTake(0); step(); assert.deepEqual([ps.bag, ps.stash], [[b, a], []]);
  while (ps.stash.length < ps.stashMax) ps.stash.push(thing(g, 2)); g.commands.stashPut(0); step(); assert.equal(ps.bag.length, 2);
  while (ps.bag.length < ps.bagMax) ps.bag.push(thing(g, 3)); g.commands.stashTake(0); step(); assert.equal(ps.stash.length, ps.stashMax);
  g.commands.sort(Where.Bag); g.commands.sort(Where.Stash); step(); for (const l of [ps.bag, ps.stash]) for (let i = 1; i < l.length; i++) assert.ok(l[i]!.slot > l[i - 1]!.slot || (l[i]!.slot === l[i - 1]!.slot && l[i]!.score <= l[i - 1]!.score));
});

test('taking off: into the bag if there is room, and the numbers follow', () => {
  const { g, step } = home(), { ps } = g; fillWorn(g); step(); ps.stats.fill(0);
  const it = ps.equipped[Slot.Boots]!; g.commands.takeOff(Slot.Boots); step(); assert.equal(ps.equipped[Slot.Boots], null); assert.equal(ps.bag[0], it); assert.ok(ps.stats[0]! > 0);
  g.commands.takeOff(Slot.Boots); g.commands.takeOff(99); step(); assert.equal(ps.bag.length, 1);
  while (ps.bag.length < ps.bagMax) ps.bag.push(thing(g, 3)); g.commands.takeOff(0); step(); assert.ok(ps.equipped[0]);
});

test('a refusal makes one sound and changes nothing; out cold, nothing works', () => {
  const { g, step } = home(), { ps, commands: c } = g; fillWorn(g); ps.pennies = 5000; ps.bag = [thing(g, 0)]; g.home.talking = NpcId.Tobit; const r = g.events.reader();
  c.buy(NpcId.Tobit, 77); step(); assert.deepEqual(sounds(g, r), [UiSound.Error]);
  for (const bad of [NaN, Infinity, -1, 0.5, 1e9]) { c.buy(bad, bad); c.sell(bad); c.buyBack(bad); c.takeOff(bad); c.strengthen(bad as Where, bad); step(); }
  assert.equal(ps.pennies, 5000); assert.equal(ps.bag.length, 1); sounds(g, r);
  ps.dead = true; const v = ps.itemsVersion;
  c.sell(0); c.buy(NpcId.Tobit, 0); c.takeOff(0); c.sellPlain(); c.sort(Where.Bag); c.equip(0); c.drop(0); step();
  assert.equal(ps.itemsVersion, v); assert.equal(ps.bag.length, 1); assert.ok(sounds(g, r).every((s) => s === UiSound.Error));
});

test('whatever is asked for, in any order, no thing and no penny appears or goes missing', () => {
  let forgotten = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { g, step } = home(seed), { ps, commands: c } = g, rng = new Rng(seed * 99); fillWorn(g); ps.pennies = 3000; for (let i = 0; i < 12; i++) ps.bag.push(thing(g, i % 8, i % 3));
    for (let n = 0; n < 1500; n++) {
      if (ps.bag.length === 0) { const it = ps.stash.pop(); if (it) ps.bag.push(it); }
      const before = new Set(everything(g)), purse = ps.pennies, i = rng.int(-1, 34), k = rng.int(0, 12), list = everything(g);
      g.home.talking = rng.int(0, 5) as NpcId;
      const who = g.home.talking, shelf = g.home.shelf[who]![i], back = g.home.soldBack[i], cost = g.home.soldFor[i], mine = ps.bag[i], where = rng.int(0, 5) as Where, table = where === Where.Bag ? ps.bag[i] : where === Where.Worn ? ps.equipped[i] : undefined, step1 = table ? strengthenPrice(table) : 0, step2 = table ? changePrice(table) : 0, steps = table?.steps, changed = table?.changed, plain = ps.bag.filter((q) => q.rarity === Rarity.Plain).reduce((s, q) => s + sellPrice(q), 0);
      if (k === 0) c.buy(who, i); else if (k === 1) c.buyBack(i); else if (k === 2) c.sell(i); else if (k === 3 && n % 40 === 3) c.sellPlain(); else if (k === 4) c.strengthen(where, i); else if (k === 5) c.change(where, i, rng.int(0, 4)); else if (k === 6) c.stashPut(i); else if (k === 7) c.stashTake(i); else if (k === 8) c.sort(where); else if (k === 9) c.takeOff(i); else if (k === 10) c.equip(i); else ps.pennies += 0;
      step();
      const after = everything(g), gone = [...before].filter((q) => !after.includes(q)), diff = ps.pennies - purse;
      assert.equal(new Set(after).size, after.length, 'nothing is in two places'); assert.ok(after.every((q) => before.has(q)), 'nothing is new'); assert.equal(after.length, list.length - gone.length);
      forgotten += gone.length; if (gone.length) assert.ok(k === 2 || k === 3, 'only the seventh thing sold is forgotten');
      const may = k === 0 && shelf ? [-buyPrice(shelf)] : k === 1 && back ? [-cost!] : k === 2 && mine ? [sellPrice(mine)] : k === 3 ? [plain] : k === 4 && table && table.steps === steps! + 1 ? [-step1] : k === 5 && table && table.changed === changed! + 1 ? [-step2] : [];
      assert.ok(diff === 0 || may.includes(diff), `${k}: ${diff}`); assert.ok(ps.pennies >= 0 && ps.bag.length <= ps.bagMax && ps.stash.length <= ps.stashMax);
      if (k === 4 && table && table.steps > steps!) assert.equal(diff, -step1);
    }
  }
  // The test above sells more than is kept, so forgetting is covered there whatever the dice do here.
});

test('pennies: from the dead, a chest and Osmer; told once each; never past the most', () => {
  const { g, step } = home(), { ps } = g, r = g.events.reader();
  g.events.emit(Ev.Death, 5, g.player, ModelId.Tollman, 3, 0, 4); g.events.emit(Ev.Death, g.player, 5, ModelId.Mourner); g.events.emit(Ev.ChestOpen, g.player, -1, 0, 1, 0, 1); g.events.emit(Ev.BossDead, 6, -1, 0, 9, 0, 9); g.level.seconds = 400; step();
  assert.equal(ps.pennies, 20 + PENNIES.chest + PENNIES.osmer); assert.equal(g.home.nightsDone, 1); assert.equal(g.home.best, 400);
  const got: number[] = []; while (r.next()) if (g.events.type[r.i] === Ev.Pennies) got.push(g.events.v[r.i]!); assert.deepEqual(got, [20, 25, 150]);
  ps.pennies = PENNIES.most - 3; g.events.emit(Ev.Death, 5, g.player, ModelId.Tollman); step(); assert.equal(ps.pennies, PENNIES.most);
  g.home.talking = NpcId.Tobit; ps.bag = [thing(g, 0)]; g.commands.sell(0); step(); assert.equal(ps.pennies, PENNIES.most); g.commands.buyBack(0); step(); assert.equal(ps.pennies, PENNIES.most);
});

test('nights grow up to the eighth', () => { assert.deepEqual([1, 2, 5, 8, 9, 400].map(growth), [0, 1, 4, 7, 7, 7]); assert.equal(NIGHT.last, 8); assert.equal(DEATH.loose, 'drop'); });

test('an evening of hers counts as told once it has been heard, never ahead of the night', () => {
  const { g, step } = home(); g.home.night = 2; const was = g.home.saveVersion;
  g.commands.heard(); step(); assert.equal(g.home.told, 0, 'nobody is there'); g.home.talking = NpcId.Ida;
  g.commands.heard(); step(); assert.equal(g.home.told, 1); assert.ok(g.home.saveVersion > was);
  g.commands.heard(); step(); g.commands.heard(); step(); assert.equal(g.home.told, 2);
});
