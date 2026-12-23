/** What is said on the Long Way Home (words/longway.ts): twelve who are walked, enough lines for each, nobody's namesake, and every list as long as what it goes by. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FINISHED } from '../../src/game/text.ts';
import * as W from '../../src/game/words/longway.ts';

const every = (v: unknown, out: string[] = []): string[] => { if (typeof v === 'string') out.push(v); else if (v && typeof v === 'object') for (const x of Object.values(v)) every(x, out); return out; };

test('twelve walkers, each with something to say at every turn of the road', () => {
  assert.equal(W.WALKERS.length, 12);
  for (const w of W.WALKERS) {
    assert.deepEqual([w.joins.length, w.other.length, w.own.length, w.bench.length, w.door.length], [2, 3, 2, 2, 2], w.name);
    for (const l of [...w.joins, ...w.other, ...w.own, ...w.bench, ...w.door]) assert.ok(l.length <= 72, `${l.length}: ${l}`);
    assert.ok(w.line.startsWith('who ') && w.line.length <= 72, w.line); assert.ok(!/\d/.test(w.gift), 'no number in a gift');
  }
  const all = W.WALKERS.flatMap((w) => [...w.joins, ...w.other, ...w.own, ...w.bench, ...w.door]); assert.equal(new Set(all).size, all.length, 'no line twice');
});
test('none of them is anybody who has been finished', () => {
  const named = new Set(FINISHED.map((f) => f.name)); for (const w of W.WALKERS) assert.ok(!named.has(w.name), w.name);
});
test('three narrow places, four scenes, three at the last gate, an end for none to five, an arm for each kind', () => {
  assert.deepEqual([W.NARROWS.length, W.SCENES.length, W.LASTS.length, W.ENDS.length, Object.keys(W.ARMS).length], [3, 4, 3, 6, 8]);
  for (const a of Object.values(W.ARMS)) assert.ok(a.word.length <= 22 && a.line.length <= 54, a.word);
});
test('plain letters only', () => { for (const s of every(W)) assert.doesNotMatch(s, /[\u2013\u2014\u2018\u2019]/, s); });
