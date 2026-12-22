import assert from 'node:assert/strict';
import test from 'node:test';
import { Rng } from '../../src/core/math.ts';
import { Health } from '../../src/game/components.ts';
import { PENNIES, TOP_ITEM_LEVEL } from '../../src/game/data/home.ts';
import { Where, type Item } from '../../src/game/game.ts';
import { NpcId, Rarity } from '../../src/game/ids.ts';
import { mostOf } from '../../src/game/keepsakes.ts';
import { nextNight, readSave, toSave, type Save } from '../../src/game/save.ts';
import { everything, fillWorn, home, thing } from './util.ts';

/** A game with a bit of everything in it. */
function rich(seed: number) {
  const h = home(seed), { g, step } = h, { ps } = g; fillWorn(g); ps.pennies = 50_000; ps.equipped[6] = null;
  for (let i = 0; i < 12; i++) ps.bag.push(thing(g, i % 8, i % 3, 1 + (i % 8))); for (let i = 0; i < 9; i++) ps.stash.push(thing(g, i % 8, 2, 8));
  g.home.talking = NpcId.Maud; for (let i = 0; i < 6; i++) { g.commands.strengthen(Where.Bag, i); g.commands.change(Where.Bag, i, 1); } g.commands.strengthen(Where.Worn, 0); step();
  g.home.talking = NpcId.Tobit; g.commands.sell(2); g.commands.sell(5); g.commands.buy(NpcId.Tobit, 1); step();
  g.home.night = 4; g.home.nightsDone = 3; g.home.best = 432.1; g.home.told = 4; g.home.bundle = { x: 3, z: 3, items: [thing(g, 1)] };
  return h;
}

/** Everything about a thing but its number, which is a new one each time the page is opened. */
const plain = ({ uid: _, ...it }: Item) => it;
test('there and back: every thing, every number, every word', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { g } = rich(seed), before = { all: everything(g).map(plain), pennies: g.ps.pennies, soldFor: g.home.soldFor.slice() }, text = JSON.stringify(toSave(g)), save = readSave(text)!;
    assert.deepEqual(JSON.parse(JSON.stringify(save)), JSON.parse(text)); assert.ok(text.length < 12_000, `${text.length}`);
    const { g: h } = home(seed + 50, save, 0); h.home.bundle && assert.ok(h.home.bundle.items.length);
    const { night, nightsDone, best, told, soldFor } = h.home; assert.deepEqual([night, nightsDone, best, told, soldFor], [4, 3, 432.1, 4, before.soldFor]); assert.equal(h.ps.pennies, before.pennies);
    // The empty place for boots takes nothing by itself: the bundle at the first stair holds a shroud.
    assert.deepEqual(everything(h).map(plain).sort(by), before.all.sort(by)); assert.equal(Health.hp[h.player], Health.max[h.player]);
  }
});
const by = (a: object, b: object) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1);

test('the next night: one on, new shelves, everything else the same; the same night keeps its shelves', () => {
  const { g } = rich(2), s = toSave(g), n = nextNight(s); assert.equal(n.night, 5); assert.deepEqual([n.seed, n.tonight.chests, n.tonight.found], [0, [], 0]); assert.deepEqual({ ...n, seed: s.seed, tonight: s.tonight, night: 4, shelf: s.shelf }, s);
  const again = home(9, readSave(JSON.stringify(s))).g, was = JSON.stringify(s.shelf); assert.equal(JSON.stringify(toSave(again).shelf), was);
  const later = home(9, readSave(JSON.stringify(n))).g; assert.equal(later.home.night, 5); assert.equal(later.home.shelf.flat().length, 8); assert.ok(later.home.shelf.flat().every((i) => i.level === 11));
});

test('a save that was written in by hand buys little', () => {
  const s = toSave(rich(3).g) as Save & Record<string, unknown>, cheat = JSON.parse(JSON.stringify(s)) as Save;
  cheat.pennies = 1e300; cheat.night = -4; cheat.told = 1e9; cheat.nightsDone = 1e9; cheat.bag = Array.from({ length: 150 }, () => ({ b: 'curtain_ring', l: 900, a: [['critical', 1e6], ['damage', 1e6], ['damage', 5], ['armour', 40], ['fire', 1e6], ['health', 9]] as [string, number][], s: 99, c: -3 }));
  cheat.shelf = [[], [], cheat.bag, [s.stash[0]!]]; cheat.worn = [s.worn[1]!, null];
  const r = readSave(JSON.stringify(cheat))!; assert.deepEqual([r.pennies, r.night, r.told, r.nightsDone, r.bag.length], [PENNIES.most, 1, 99, 1, 20]);
  const it = r.bag[0]!; assert.deepEqual(it.a, [['critical', mostOf('critical', 3, TOP_ITEM_LEVEL)], ['damage', mostOf('damage', 3, TOP_ITEM_LEVEL)], ['fire', mostOf('fire', 3, TOP_ITEM_LEVEL)]]); assert.deepEqual([it.l, it.s, it.c], [TOP_ITEM_LEVEL, 5, 0]);
  assert.ok(r.shelf.every((q) => q.length === 0), 'no rings with Bess, nothing cherished with Tobit'); assert.ok(r.worn.every((q) => q === null), 'a shroud is no snuffer');
  const soldFor = JSON.parse(JSON.stringify(s)) as Save; soldFor.soldFor = [0, -5]; assert.ok(readSave(JSON.stringify(soldFor))!.soldFor.every((n) => n > 0));
});

test('what nobody knows any more is left out, and the rest is kept', () => {
  const s = JSON.parse(JSON.stringify(toSave(rich(4).g))); const n = s.bag.length; s.bag[1].b = 'the_crown_of_nobody'; s.bag[3] = null; s.bag[4] = 'x'; s.stash = 7; s.brandNew = { a: 1 }; delete s.soldFor; s.best = 'fast';
  const r = readSave(JSON.stringify(s))!; assert.equal(r.bag.length, n - 3); assert.equal(r.stash.length, 0); assert.ok(!('brandNew' in r)); assert.equal(r.best, 0); home(1, r);
});

test('no text at all, and any rubbish, gives null or a save that plays; it never throws', () => {
  for (const t of [null, undefined, '', 'null', '7', '[]', '{}', '{"v":0}', '{"v":"1"}', '{', '"candle"', '{"v":null}']) assert.equal(readSave(t), null);
  assert.ok(readSave('{"v":1}')); assert.ok(readSave('{"v":9}'));
  const good = JSON.stringify(toSave(rich(5).g)), rng = new Rng(77), bits = ['null', '-1', '1e999', '"x"', '[]', '{}', 'true', '0.5', '99999999999', '"__proto__"', '[[[]]]']; let read = 0, played = 0;
  const poison = (v: unknown): unknown => (rng.chance(0.04) ? JSON.parse(bits[rng.int(0, bits.length)]!) : Array.isArray(v) ? v.map(poison) : typeof v === 'object' && v ? Object.fromEntries(Object.entries(v).map(([k, q]) => [k, k === 'v' ? 1 : poison(q)])) : v);
  for (let n = 0; n < 4000; n++) {
    let t: string;
    if (n % 2) t = JSON.stringify(poison(JSON.parse(good)));
    else { t = good; for (let k = rng.int(1, 6); k > 0; k--) { const at = rng.int(0, t.length), len = rng.int(0, 12); t = t.slice(0, at) + (rng.chance(0.5) ? bits[rng.int(0, bits.length)]! : String.fromCharCode(rng.int(32, 126))) + t.slice(at + len); } }
    const s = readSave(t); if (!s) continue; read++;
    // Read once, it is clean: reading it again changes nothing.
    const once = JSON.stringify(s); assert.equal(JSON.stringify(readSave(once)), once); assert.ok(!/null,"b"|NaN/.test(once));
    if (n % 20 === 1) { const { g, step } = home(n, s); step(3); played++; for (const it of everything(g)) assert.ok(it.score > 0 && it.score < 400 && it.affixes.every((a) => a.value > 0 && Number.isFinite(a.value) && !a.text.includes('#')) && it.rarity <= Rarity.Cherished, JSON.stringify(it)); assert.ok(g.ps.pennies >= 0 && g.ps.pennies <= PENNIES.most && Number.isInteger(g.ps.pennies)); }
  }
  assert.ok(read > 2000 && played > 100, `${read} ${played}`);
});
