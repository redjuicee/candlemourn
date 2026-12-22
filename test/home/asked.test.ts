/** Presses that come twice, too late, or several in one step: they mean the thing they were made on, and nothing else. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Rng } from '../../src/core/math.ts';
import { TRADE } from '../../src/game/data/home.ts';
import { Where, type Game } from '../../src/game/game.ts';
import { NpcId } from '../../src/game/ids.ts';
import { buyPrice, sellPrice, strengthenPrice } from '../../src/game/keepsakes.ts';
import { everything, fillWorn, home, thing } from './util.ts';

const stocked = (seed: number, n = 8) => { const h = home(seed), { ps } = h.g; fillWorn(h.g); ps.pennies = 5000; for (let i = 0; i < n; i++) ps.bag.push(thing(h.g, i % 8, i % 3)); return h; };

test('pressed twice on one thing: it goes once, and the one behind it stays', () => {
  const { g, step } = stocked(1), { ps, commands: c } = g, was = ps.bag.slice();
  g.home.talking = NpcId.Bess; const x = was[2]!;
  c.sell(2, x.uid); c.sell(2, x.uid); step(); c.sell(2, x.uid); step();
  assert.deepEqual(ps.bag, was.filter((i) => i !== x)); assert.equal(ps.pennies, 5000 + sellPrice(x));
  const y = g.home.shelf[NpcId.Bess]![0]!; c.buy(NpcId.Bess, 0, y.uid, buyPrice(y)); c.buy(NpcId.Bess, 0, y.uid, buyPrice(y)); step();
  assert.equal(ps.pennies, 5000 + sellPrice(x) - buyPrice(y)); assert.equal(ps.bag.filter((i) => i === y).length, 1);
  c.buyBack(0, x.uid, g.home.soldFor[0]); c.buyBack(0, x.uid, g.home.soldFor[0]); step(); assert.ok(ps.bag.includes(x)); assert.equal(g.home.soldBack.length, 0);
  g.home.talking = NpcId.Ida; const z = ps.bag[0]!; c.stashPut(0, z.uid); c.stashPut(0, z.uid); step(); assert.deepEqual(ps.stash, [z]);
  g.home.talking = NpcId.Maud; const w = ps.equipped[0]!, price = strengthenPrice(w), purse = ps.pennies;
  c.strengthen(Where.Worn, 0, w.uid, price); c.strengthen(Where.Worn, 0, w.uid, price); step(); assert.equal(w.steps, 1, 'the second press saw another price'); assert.equal(ps.pennies, purse - price);
  c.drop(0, z.uid); step(); assert.ok(ps.floorItems.every((i) => i === null), 'what is in the cupboard is not in the bag');
});

test('several in one step are done in the order they were pressed, each on the thing it was pressed on', () => {
  const { g, step } = stocked(2, 4), { ps, commands: c } = g, [a, b, d, e] = ps.bag as [typeof ps.bag[0], typeof ps.bag[0], typeof ps.bag[0], typeof ps.bag[0]];
  ps.equipped[a.slot] = null; c.equip(0, a.uid); c.drop(1, b.uid); c.drop(3, e.uid); step();
  assert.equal(ps.equipped[a.slot], a); assert.deepEqual(ps.bag, [d]); assert.ok(ps.floorItems.includes(b) && ps.floorItems.includes(e));
});

/** Every number once, whatever happens. */
const once = (g: Game, at: string) => {
  const all = everything(g).map((i) => i.uid); assert.equal(new Set(all).size, all.length, at);
  const { soldBack, soldFor } = g.home; assert.equal(soldBack.length, soldFor.length, at); assert.ok(soldBack.length <= TRADE.soldBack);
  return new Set(all);
};
test('any commands at all, many in a step, with numbers old and new: every thing is in one place, and sold things keep their price', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const { g, step, go } = stocked(seed), { ps, commands: c } = g, rng = new Rng(seed * 7919), paid = new Map<number, number>(), seen: number[] = [];
    for (let n = 0; n < 1200; n++) {
      const before = once(g, `${seed}/${n}`); g.home.talking = rng.int(0, 5);
      for (const u of before) if (seen.length < 400 && rng.chance(0.1)) seen.push(u);
      const sold = new Map(everything(g).map((i) => [i.uid, sellPrice(i)]));
      for (let k = rng.int(1, 6); k > 0; k--) {
        const lists = [ps.bag, ps.equipped, ps.stash, g.home.shelf[g.home.talking]!, g.home.soldBack], pick = (w: number) => { const l = lists[w]!, i = rng.int(0, l.length + 1); return [i, rng.chance(0.2) ? seen[rng.int(0, seen.length)] ?? 0 : l[i]?.uid ?? 0] as const; };
        const [i, u] = pick(0), [w, wu] = pick(1), [s, su] = pick(2), [h, hu] = pick(3), [q, qu] = pick(4), where = rng.int(0, 5) as Where, p = rng.chance(0.3) ? rng.int(0, 200) : undefined;
        switch (rng.int(0, 12)) {
          case 0: case 1: c.sell(i, u); break; case 2: c.equip(i, u); break; case 3: if (rng.chance(0.2)) c.drop(i, u); break; case 4: c.stashPut(i, u); break; case 5: c.stashTake(s, su); break; case 6: c.takeOff(w, wu); break;
          case 7: c.buy(g.home.talking, h, hu, p); break; case 8: c.buyBack(q, qu, p); break; case 9: c.strengthen(where, i, u, p); break; case 10: c.change(where, w, 1, wu, p); break; default: c.sort(where);
        }
      }
      // She walks about, so that what she put down is picked up again; and now and then she goes out.
      go(5 + rng.int(0, 5), 5 + rng.int(0, 5)); step();
      const after = once(g, `${seed}/${n}`);
      for (const u of after) assert.ok(before.has(u), 'nothing is new');
      g.home.soldBack.forEach((it, k) => { const was = paid.get(it.uid) ?? sold.get(it.uid)!; assert.equal(g.home.soldFor[k], was, 'the price stays with the thing'); paid.set(it.uid, was); });
      for (const u of paid.keys()) if (!g.home.soldBack.some((it) => it.uid === u)) paid.delete(u);
    }
  }
});
