import test from 'node:test';
import assert from 'node:assert/strict';
import { carried, carriedSkip, carry, carrySkip, setDown } from '../../src/engine/carry.ts';

const place: { state: unknown; replaceState(s: unknown): void } = { state: null, replaceState(s) { this.state = structuredClone(s); } };
(globalThis as { history?: unknown }).history = place;

test('a night that storage refuses goes along with the tab', () => {
  place.state = { other: 1 };
  assert.equal(carried(null), null);
  assert.equal(carry('night two', null), true);
  assert.equal(carried(null), 'night two');
  assert.deepEqual((place.state as { other: number }).other, 1, 'what else stands there stays');
});
test('something newer in storage wins', () => {
  carry('mine', 'old'); assert.equal(carried('old'), 'mine'); assert.equal(carried('newer'), null); assert.equal(carried(null), null);
});
test('past the title once', () => {
  carry('x', null); assert.equal(carriedSkip(), false); carrySkip(); assert.equal(carriedSkip(), true); assert.equal(carriedSkip(), false); assert.equal(carried(null), 'x');
});
test('written down after all: nothing is carried', () => { carry('x', null); setDown(); assert.equal(carried(null), null); assert.deepEqual(place.state, { other: 1 }); });
test('rubbish and a page that may not touch its history', () => {
  place.state = { candlemourn: { text: 4 } }; assert.equal(carried(null), null); place.state = 'text'; assert.equal(carried(null), null); assert.equal(carriedSkip(), false);
  place.replaceState = () => { throw new Error('forbidden'); }; assert.equal(carry('x', null), false); setDown(); carrySkip();
});
