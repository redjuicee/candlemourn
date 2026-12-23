/** The map of the parish (src/ui/register/parish.ts): what it shows of a place, and that its words are fit to read. Run: node --test test/home/parish.test.ts */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PARISH, PARISH_AFTER, PARISH_PLACES, PARISH_UNSEEN } from '../../src/game/words/parish.ts';
import { parishMap, placeNow } from '../../src/ui/register/parish.ts';

const count = (s: string, what: RegExp) => (s.match(what) ?? []).length;
test('a place is an outline, then has a candle burning, then one burnt out with the times', () => {
  assert.deepEqual([0, 1, 2].map((a) => placeNow([0, 0, 0], a)), ['burning', 'shut', 'shut']); assert.equal(placeNow([9, 9, 0, 0], 3), 'shut');
  assert.deepEqual([0, 1, 2].map((a) => placeNow([3, 1, 0], a)), ['out', 'out', 'burning']);
  const first = parishMap([0, 0, 0]), later = parishMap([7, 1, 0]);
  assert.equal(count(first, /class="spot shut"/g), 3); assert.equal(count(first, /class="wick/g), 1); assert.equal(count(first, new RegExp(PARISH.shut, 'g')), 3);
  assert.equal(count(later, /class="spot shut"/g), 1); assert.equal(count(later, /class="wick out"/g), 2); assert.equal(count(later, /class="wick lit"/g), 1);
  assert.ok(first.includes('to keep the draught out.')); assert.ok(later.includes('The draught got in.'));
  assert.ok(later.includes('put out 7 times')); assert.ok(later.includes(PARISH.once)); assert.doesNotMatch(first + later, /undefined|NaN|#(?!nib|[0-9a-f]{6})/);
});
test('the fourth is a lamp: it hangs there lit, and is turned down', () => {
  const map = parishMap([7, 2, 1, 1]); assert.ok(map.includes(PARISH.lampOnce)); assert.ok(map.includes('Somebody')); assert.equal(count(map, /class="wick out"/g), 4); assert.ok(parishMap([7, 2, 1, 12]).includes('turned down 12 times'));
});
test('the fifth is a lane that nobody draws before there is a way there: hills till then, and a window once he is in', () => {
  const shut = parishMap([7, 2, 1, 0]), open = parishMap([7, 2, 1, 1, 1]); assert.doesNotMatch(shut, /The Round/); assert.ok(parishMap([7, 2, 1, 1, 0]).includes('The Round')); assert.equal(shut, parishMap([7, 2, 1, 0, 0]));
  assert.ok(open.includes('The Round')); assert.ok(open.includes(PARISH_AFTER[4]!.split(' ').slice(0, 4).join(' '))); assert.equal(count(open, /class="wick out"/g), 5); assert.equal(count(open, new RegExp(PARISH.lampOnce, 'g')), 2); assert.doesNotMatch(open, /undefined|NaN/);
});
test('five places nobody can go to yet are there from the first night', () => {
  const map = parishMap([0, 0, 0]); assert.equal(Object.keys(PARISH_UNSEEN).length, 5);
  for (const { name } of Object.values(PARISH_UNSEEN)) assert.ok(map.includes(name), name);
});
test('every tag that is opened is shut', () => { const m = parishMap([2, 1, 1]); for (const t of ['g', 'text', 'svg', 'filter', 'defs']) assert.equal(count(m, new RegExp(`<${t}[ >]`, 'g')), count(m, new RegExp(`</${t}>`, 'g')), t); });
test('the words are short and plain', () => {
  const all = [...Object.values(PARISH), ...PARISH_PLACES, ...PARISH_AFTER, ...Object.values(PARISH_UNSEEN).flatMap((u) => [u.name, u.line])];
  for (const s of all) { assert.ok(s.length <= 70, s); assert.doesNotMatch(s, /[\u2013\u2014]|\b(ancient|evil|darkness|cursed|soul|eternal)\b/i); }
});
