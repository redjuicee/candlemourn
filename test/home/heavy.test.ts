/** Pennyweights on the scale (docs/NIGHTS.md, 10): what they do, what they pay, when there is one more to be had, and that a save keeps them. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { Health } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { DEEDS } from '../../src/game/data/deeds.ts';
import { TOP_ITEM_LEVEL, YEARS } from '../../src/game/data/home.ts';
import { HEAVY, HEAVY_IDS, ON_SCALE, WEIGHT } from '../../src/game/data/nights.ts';
import { bossHealth, bossPower, deadHealth, deadPower, deadSpeed, deeperFinds, denseFinds, heaviestHere, heavyBlow, lampShare, lessons, luckCherished, luckKept, offered, openWeights, pennyShare, staysFor } from '../../src/game/foes.ts';
import { ModelId, Rarity } from '../../src/game/ids.ts';
import { afterStrengthen, strengthened, strengthenItem, strengthenPrice } from '../../src/game/keepsakes.ts';
import { deeper, goingOn, nextNight, readSave, SAVE_VERSION, withClass, type Save } from '../../src/game/save.ts';
import { dropLoot } from '../../src/game/systems/loot.ts';
import { howMany, leadersFor } from '../../src/game/systems/elites.ts';
import { DOES, HEAVY_UI, weighs, weighsPay, weighsPlain } from '../../src/game/words/heavy.ts';
import { night, notice, savedNight } from './night.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${a} is not ${b}`);
/** Night `n` with `heavy` on the scale, and everything below that done. */
function weighed(n: number, heavy: number, most = heavy): Save { const s = savedNight(n); s.run.heavy = s.heavy = heavy; for (let i = 1; i < most; i++) s.register.counts[HEAVY_IDS[i]!] = 1; return s; }

test('what each pennyweight does to the dead, and what it pays', () => {
  const n = night(savedNight(6)), { g } = n, was = { hp: deadHealth(g, ModelId.TallowedA), hit: deadPower(g), boss: bossHealth(g), keeper: bossPower(g), pennies: pennyShare(g), finds: deeperFinds(g), many: howMany(g) };
  assert.deepEqual([deadSpeed(g), luckKept(g), luckCherished(g), lessons(g)], [1, 1, 1, 1]);
  for (let k = 0; k <= HEAVY.most; k++) {
    g.run.heavy = k;
    near(deadHealth(g, ModelId.TallowedA), was.hp * (1 + HEAVY.hp[k]!)); near(deadPower(g), was.hit * (1 + HEAVY.damage[k]!)); near(bossHealth(g), was.boss * (1 + HEAVY.boss[k]!)); near(bossPower(g), was.keeper * (1 + HEAVY.keeper[k]!));
    near(pennyShare(g), was.pennies * (1 + 0.2 * k)); near(lessons(g), 1 + 0.15 * k); assert.equal(deeperFinds(g), was.finds + k); assert.ok(k === 0 || (luckKept(g) > 1 && luckCherished(g) > 1));
    assert.equal(howMany(g), was.many + (k >= ON_SCALE.more ? 1 : 0)); assert.equal(leadersFor(g).length, howMany(g));
    assert.equal(deadSpeed(g), 1, 'nobody is any quicker'); assert.equal(staysFor(g), k >= ON_SCALE.errand ? WEIGHT.errand.floor : 1); assert.equal(lampShare(g), k >= ON_SCALE.known ? WEIGHT.known.lamps : 1); assert.equal(denseFinds(g), k >= HEAVY.coat);
    if (k > 0) for (const t of [HEAVY.hp, HEAVY.damage, HEAVY.boss, HEAVY.keeper]) assert.ok(t[k]! > t[k - 1]!);
  }
  assert.ok(g.home.trade.earned === 0); g.run.heavy = 5; n.leave(); n.run(0.2); const e = n.foes()[0]!; n.finish(e); n.run(0.1); near(g.home.trade.earned, YEARS.finished * 1.75);
});

test('no blow of theirs is made the end of her by the scale alone', () => {
  const n = night(weighed(6, 5)), { g, p } = n; n.leave(); n.run(0.2);
  const full = Health.max[p]!, e = n.foes()[0]!, armor = Health.armor[p]!;
  const by = 1 + HEAVY.damage[5]!;
  const hit = (plain: number) => { Health.hp[p] = full; Health.invuln[p] = 0; g.ps.dead = false; damage(g, p, e, plain * by, 0, 0, 0, 0); return (full - Health.hp[p]!) / full; };
  near(hit(full * 0.2), 0.2 * by * (1 - armor));
  for (const plain of [0.5, 0.7, 0.8]) { const lost = hit((full * plain) / (1 - armor)); assert.ok(lost <= HEAVY.blow + 1e-3, `${plain}: ${lost}`); }
  // What would have been the end of her without it still is, and without it nothing is spared.
  near(heavyBlow(g, by * full * 0.95, full, 0, false), full * 0.95); near(heavyBlow(g, (1 + HEAVY.keeper[5]!) * full * 0.95, full, 0, true), full * 0.95); g.run.heavy = 0; assert.equal(heavyBlow(g, 9 * full, full, 0, true), 9 * full);
});

test('one at first, and one more for each candle that was put out with the last of them on', () => {
  assert.equal(openWeights({}, [0, 0, 0]), 0); assert.equal(openWeights({}, [1, 0, 0]), 1); assert.equal(openWeights({ 'heavy.1': 1 }, [1, 0, 0]), 2);
  assert.equal(openWeights({ 'heavy.2': 1 }, [1, 0, 0]), 1, 'none is skipped'); assert.equal(openWeights(Object.fromEntries(HEAVY_IDS.map((k) => [k, 1])), [0, 3, 0]), HEAVY.most);
  const first = night(null).g; first.home.reading = true; first.commands.weigh(1); assert.equal(first.home.heavy, 0, 'not before the first candle');
  const n = night(savedNight(2)), { g } = n;
  g.commands.weigh(1); assert.equal(g.home.heavy, 0, 'only at the board'); g.home.reading = true;
  for (const bad of [2, -1, 0.5, NaN]) { g.commands.weigh(bad); assert.equal(g.home.heavy, 0); }
  g.commands.weigh(1); assert.equal(g.home.heavy, 1); assert.equal(g.run.heavy, 0, 'tonight stays what it is'); g.home.reading = false;
  assert.equal(nextNight(n.kept()).run.heavy, 1);
});

test('a candle put out with some on: the next is there, the deed is done, and tonight\'s go on down', () => {
  const n = night(weighed(3, 1)), { g } = n; assert.equal(g.run.heavy, 1); n.candle(); n.run(2);
  assert.equal(g.home.register.counts['heavy.1'], 1); assert.equal(openWeights(g.home.register.counts, g.home.candles), 2); assert.ok(g.home.register.deeds.includes('scale')); assert.equal(g.level.state, 'ended');
  g.commands.weigh(2); assert.equal(g.home.heavy, 2, 'on the last page too');
  const s = n.kept(); assert.equal(deeper(s, 0, 5, 0).run.heavy, 1, 'on down it stays what it was'); assert.equal(goingOn(s).run.heavy, 2); assert.equal(nextNight(s, notice('dogs')).run.heavy, 2);
  assert.deepEqual(DEEDS.filter((d) => d.row.id === 'scale').map((d) => [d.id, d.need, d.pay]), [['scale', 1, 100], ['scale.2', 3, 'point'], ['scale.3', 5, 'thing']]);
});

test('kept, each one\'s own, and never more than there are', () => {
  const s = weighed(7, 4), back = readSave(JSON.stringify(s))!; assert.deepEqual([back.v, back.run.heavy, back.heavy], [SAVE_VERSION, 4, 4]);
  const other = withClass(back, 2); assert.equal(other.heavy, 0); assert.equal(withClass(other, 0).heavy, 4); assert.equal(readSave(JSON.stringify(other))!.others[0]!.run.heavy, 4);
  for (const wrong of [99, -3, 'five', null]) { const w = JSON.parse(JSON.stringify(weighed(7, 2))) as { heavy: unknown; run: { heavy: unknown } }; w.heavy = w.run.heavy = wrong; const r = readSave(JSON.stringify(w))!; assert.ok(r.heavy >= 0 && r.heavy <= 2 && r.run.heavy <= 2, String(wrong)); }
  // What is found with all of them on is not cut down when it is read.
  const n = night(weighed(8, 5)); n.g.run.depth = 9; assert.ok(9 + deeperFinds(n.g) > 0); assert.ok(TOP_ITEM_LEVEL >= HEAVY.items * HEAVY.most + 5);
  const it = { b: 'berrit_ring', l: TOP_ITEM_LEVEL, a: [], s: 0, c: 0 }, r = readSave(JSON.stringify({ ...s, bag: [it] }))!; assert.equal(r.bag[0]!.l, TOP_ITEM_LEVEL);
});

test('older saves have nothing on the scale, and may put one on', () => {
  for (const v of [2, 3, 4, 5, 6, 7]) { const s = readSave(fs.readFileSync(new URL(`./old/v${v}.json`, import.meta.url), 'utf8'))!; assert.equal(s.v, SAVE_VERSION); assert.deepEqual([s.heavy, s.run.heavy, s.others[1]!.heavy, s.others[1]!.run.heavy], [v < 6 ? 0 : 1, 0, 0, 0]); assert.equal(openWeights(s.register.counts, s.candles), 1); }
});

test('two candles in a row without going out: the board offers one more, once', () => {
  const n = night(savedNight(3)), { g } = n; assert.equal(offered(g), 0);
  n.candle(); assert.equal(offered(g), 0, 'one is luck'); const again = night(nextNight(n.kept())); again.candle(); again.run(1); assert.equal(offered(again.g), 1);
  assert.equal(offered(night(again.kept()).g), 1, 'the save knows'); const a = again.g;
  a.commands.weigh(1); assert.deepEqual([a.home.heavy, offered(a)], [1, 0], 'taken'); a.home.register.counts['sure.mourner'] = 2; assert.equal(offered(a), 0, 'no second one yet'); a.home.heavy = 0; assert.equal(offered(a), 1); a.commands.readOffer(); assert.equal(offered(a), 0, 'said once');
  const out = night(savedNight(3)); out.g.home.register.counts['sure.mourner'] = 1; out.leave(); out.run(0.1); out.fall(); out.run(0.1); assert.equal(out.g.home.register.counts['sure.mourner'], 0);
});

test('three or more: what is cherished comes one coat ahead, and stays so', () => {
  const n = night(weighed(6, 3)), { g } = n; n.leave(); n.run(0.1); g.ps.floorItems.fill(null); dropLoot(g, n.d.start.x, n.d.start.z, 5, Rarity.Cherished);
  const it = g.ps.floorItems.find((q) => q !== null)!; assert.ok(it.heavy && it.steps === 0); assert.equal(it.affixes[0]!.value, strengthened(it.first[0]!, 1));
  const price = strengthenPrice(it); assert.equal(price, strengthenPrice({ ...it, heavy: false }), 'Maud asks what she always asks'); assert.equal(afterStrengthen(it)[0]!.value, strengthened(it.first[0]!, 2)); strengthenItem(it); assert.equal(it.affixes[0]!.value, strengthened(it.first[0]!, 2));
  g.ps.bag.push(it); const back = night(n.kept()).g.ps.bag.at(-1)!; assert.deepEqual([back.heavy, back.steps, back.affixes[0]!.value], [true, 1, it.affixes[0]!.value]);
  const s = JSON.parse(JSON.stringify(n.kept())) as { bag: { b: string; h?: number }[] }; s.bag = [{ ...s.bag[0]!, b: 'rain_hood', h: 1 }]; assert.equal(readSave(JSON.stringify(s))!.bag[0]!.h, undefined, 'nothing else can be');
  const two = night(weighed(6, 2)); two.leave(); two.run(0.1); two.g.ps.floorItems.fill(null); dropLoot(two.g, two.d.start.x, two.d.start.z, 5, Rarity.Cherished); assert.equal(two.g.ps.floorItems.find((q) => q !== null)!.heavy, false);
});

test('the most there ever was, by place and class', () => {
  const n = night(weighed(3, 2)), { g } = n; assert.equal(heaviestHere(g), 0); n.candle(); assert.equal(heaviestHere(g), 2); assert.equal(g.home.register.counts['heaviest.abbey.mourner'], 2);
  g.run.heavy = 1; n.candle(); assert.equal(heaviestHere(g), 2, 'less does not count'); g.run.area = 1; assert.equal(heaviestHere(g), 0);
});

test('a line for every one of them, and the plain numbers', () => {
  assert.equal(HEAVY_UI.names.length, HEAVY.most + 1); assert.equal(HEAVY_UI.shut.length, HEAVY.most); assert.equal(HEAVY_UI.putOn.length, HEAVY.most + 1); assert.equal(DOES.length, HEAVY.most + 1);
  for (const l of DOES.slice(1)) assert.ok(l.length > 20 && l.length <= 88 && l.endsWith('.') && !l.includes('\u2014'), `${l.length}: ${l}`);
  assert.equal(weighs(1), DOES[1]); for (let k = 1; k <= HEAVY.most; k++) { assert.ok(weighs(HEAVY.most).includes(DOES[k]!)); assert.ok(weighsPlain(k).includes(`${Math.round(HEAVY.hp[k]! * 100)}%`) && weighsPlain(k).includes(`${Math.round(HEAVY.damage[k]! * 100)}%`)); assert.equal(weighsPay(k).includes('coat'), k >= HEAVY.coat); }
  assert.ok(weighsPay(5).startsWith('For you: 100% more pennies, 75% more years, better finds'));
});
