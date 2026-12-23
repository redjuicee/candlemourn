/** Who says what on the Long Way Home (ui/nights/longsay.ts): nothing twice in one road, and there is always somebody to say it for a while. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WALKERS } from '../../src/game/words/longway.ts';
import { LongSay, Occasion } from '../../src/ui/nights/longsay.ts';

test('nobody says anything twice in one road, and on the next they may again', () => {
  const s = new LongSay();
  for (const seed of [1, 7, 123456]) {
    s.begin(seed); const said = new Set<string>(); let n = 0;
    for (let round = 0; round < 6; round++) for (let who = 0; who < WALKERS.length; who++) for (const when of Object.values(Occasion)) { const could = s.has(who, when), l = s.line(who, when); assert.equal(l !== '', could); if (l) { assert.ok(!said.has(l), l); said.add(l); n++; } }
    assert.equal(n, WALKERS.reduce((a, w) => a + w.joins.length + w.other.length + w.own.length + w.bench.length + w.door.length, 0));
    const way = new Set<string>(); for (let i = 0; i < 40; i++) { const l = s.going(); if (l) { assert.ok(!way.has(l)); way.add(l); } } assert.equal(way.size, 12);
  }
  assert.equal(s.line(-1, Occasion.Own), ''); assert.equal(s.line(99, Occasion.Own), '');
});
