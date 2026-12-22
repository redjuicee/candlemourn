import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Fighter, Health } from '../../src/game/components.ts';
import { Knack, KNACK, KNACK_COLUMN, KNACK_COUNT, KNACK_MOST } from '../../src/game/data/trade.ts';
import { SITTING } from '../../src/game/data/nights.ts';
import { CLASS_COUNT, NpcId, Slot } from '../../src/game/ids.ts';
import { buyPrice, haggle } from '../../src/game/keepsakes.ts';
import { deeper, newSave, readSave, toSave } from '../../src/game/save.ts';
import { earn } from '../../src/game/register.ts';
import { pay } from '../../src/game/systems/trade.ts';
import { canLearn, forgetAll, forgetPrice, knacksOf, learn, points, stubPlaces, yearOf, years } from '../../src/game/trade.ts';
import { home, thing } from './util.ts';

const FULL = 41_000;

test('years: one for about every night at first, forty after about ninety, and on', () => {
  assert.equal(yearOf(0), 1); assert.equal(yearOf(399), 1); assert.equal(yearOf(400), 2);
  const at = (nights: number) => yearOf(nights * 470);
  assert.ok(at(5) >= 5 && at(90) >= 40 && at(80) < 40, `${at(5)} ${at(80)} ${at(90)}`);
  const { g } = home();
  for (const earned of [0, 1, 400, 5000, 39_999, 60_000, 1e6]) { g.home.trade.earned = earned; const y = years(g); assert.ok(y.into >= 0 && y.into < y.need, JSON.stringify([earned, y])); }
  g.home.trade.earned = FULL; const forty = years(g); assert.ok(forty.year >= 40); const all = points(g).all;
  g.home.trade.earned += forty.need * 5; assert.equal(years(g).year, forty.year + 5); assert.equal(points(g).all, all + 1, 'every fifth year after the fortieth');
});
test('a new year is told once, and points come with it and from the register', () => {
  const { g } = home(), r = g.events.reader(), told: number[] = [];
  earn(g, 300); earn(g, 99); earn(g, 1); earn(g, 5); while (r.next()) if (g.events.type[r.i] === Ev.Year) told.push(g.events.c[r.i]!);
  assert.deepEqual(told, [2]); assert.deepEqual(points(g), { all: 2, spent: 0, free: 2 });
  g.home.register.counts['points'] = 3; assert.equal(points(g).free, 5);
});
test('pages: fourteen for each class, with words that fit and numbers in them', () => {
  for (let c = 0; c < CLASS_COUNT; c++) {
    const page = knacksOf(c); assert.equal(page.length, KNACK_COUNT); assert.equal(new Set(page.map((k) => k.id)).size, 14);
    for (const k of page) for (let n = 0; n <= k.most; n++) { const l = k.line(n); assert.ok(l.length <= 64 && !/[—–]|undefined|NaN/.test(l), l); }
  }
  assert.ok(KNACK_MOST.reduce((a, b) => a + b) > 40, 'not everything at forty');
});
test('learning: one point each, a column when it opens, no more steps than there are, and it is felt at once', () => {
  const { g, step } = home(), p = g.player, hp = Health.max[p]!, power = Fighter.power[p]!;
  assert.ok(learn(g, Knack.sleeves)); assert.ok(!learn(g, Knack.sleeves), 'nothing left to spend');
  assert.ok(Math.abs(Fighter.power[p]! / power - 1 - KNACK.sleeves.damage) < 1e-6);
  g.home.trade.earned = FULL;
  assert.ok(!canLearn(g, Knack.calluses) && !canLearn(g, Knack.pocket) && !canLearn(g, -1) && !canLearn(g, 14) && !canLearn(g, 0.5));
  for (let k = 0; k < 5; k++) g.commands.learn(Knack.porridge); step();
  assert.equal(g.home.trade.knacks[Knack.porridge], 5); assert.equal(Health.max[p], Math.round(hp * (1 + 5 * KNACK.porridge.health))); assert.equal(Health.hp[p], Health.max[p]);
  assert.ok(!learn(g, Knack.porridge)); assert.ok(canLearn(g, Knack.calluses) && !canLearn(g, Knack.ear));
  for (let i = 0; i < 4; i++) { learn(g, Knack.calluses); learn(g, Knack.sleeves); }
  const swallows = g.ps.chrism; assert.ok(learn(g, Knack.ear)); assert.equal(g.ps.chrism, swallows + 1);
});
test('Maud takes them all back for pennies, and nobody else does', () => {
  const { g, step } = home(), hp = Health.max[g.player]!; g.home.trade.earned = FULL; for (let i = 0; i < 5; i++) learn(g, Knack.porridge);
  assert.equal(forgetPrice(g), 200); g.ps.pennies = 199; g.home.talking = NpcId.Maud; assert.ok(!forgetAll(g));
  g.ps.pennies = 250; g.home.talking = NpcId.Bess; assert.ok(!forgetAll(g)); g.home.talking = NpcId.Maud; g.commands.forgetAll(); step();
  assert.equal(g.ps.pennies, 50); assert.equal(points(g).spent, 0); assert.equal(Health.max[g.player], hp); assert.ok(!forgetAll(g));
});
test('a straight face, and one in the pocket', () => {
  const { g } = home(); g.home.trade.earned = FULL; const it = thing(g, Slot.Snuffer), was = buyPrice(it);
  for (let i = 0; i < 3; i++) learn(g, Knack.face);
  assert.equal(buyPrice(it), Math.max(1, Math.ceil(it.score * 5 * (1 - 0.15)))); assert.ok(buyPrice(it) < was);
  const had = g.ps.pennies; pay(g, 100, 0, 0); assert.equal(g.ps.pennies - had, 124);
  for (let i = 0; i < 5; i++) { learn(g, Knack.sleeves); learn(g, Knack.porridge); } learn(g, Knack.flask);
  assert.ok(learn(g, Knack.pocket)); const s = toSave(g); assert.equal(deeper(s, 0, 6, 0).run.stubs, SITTING.stubs + 1);
  assert.equal(stubPlaces(g), SITTING.stubs + 1); g.run.stubs = 1; assert.equal(stubPlaces(g), 4, 'the ones that have gone are still drawn');
  assert.equal(readSave(JSON.stringify(deeper(s, 0, 6, 0)))!.run.stubs, SITTING.stubs + 1);
  haggle.off = 0;
});
test('the save keeps them, each for their own, and drops a page nobody can have paid for', () => {
  const { g } = home(); g.home.trade.earned = 3000; for (let i = 0; i < 4; i++) learn(g, Knack.sleeves); const s = toSave(g), back = readSave(JSON.stringify(s))!;
  assert.deepEqual(back.trade.knacks.slice(0, 2), [4, 0]);
  const cheat = structuredClone(s); cheat.trade.knacks = new Array(16).fill(9); assert.ok(readSave(JSON.stringify(cheat))!.trade.knacks.every((n) => n === 0));
  cheat.trade.knacks = [0, 0, 0, 0, 0, 0, 0, 1]; assert.ok(readSave(JSON.stringify(cheat))!.trade.knacks.every((n) => n === 0), 'the third column was shut');
  const old = JSON.parse(JSON.stringify(newSave(0))); old.v = 2; delete old.trade; delete old.register; assert.deepEqual(readSave(JSON.stringify(old))!.trade.earned, 0);
  assert.ok(KNACK_COLUMN.every((c) => c <= 2));
});
