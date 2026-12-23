/** Those who are walked home, and what goes over the narrow places, as they are drawn (fx/places/walkerart.ts): all twelve are there, whole, and light enough. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { barrelGeometry, LIGHTS, sheepGeometry, TALL, walkersGeometry } from '../../src/fx/places/walkerart.ts';
import { WALKERS } from '../../src/game/data/longway.ts';
import { LIGHT_OF } from '../../src/ui/nights/longmarks.ts';

test('a body, a lantern and a colour for each of the twelve', () => {
  assert.deepEqual([LIGHTS.length, TALL.length, LIGHT_OF.length], [WALKERS, WALKERS, WALKERS]);
  const g = walkersGeometry(), who = g.getAttribute('whose').array, stuff = g.getAttribute('stuff').array, pos = g.getAttribute('position').array, parts = new Array<number>(WALKERS).fill(0), glows = new Array<number>(WALKERS).fill(0);
  for (let i = 0; i < who.length; i++) { parts[who[i]!]!++; if (stuff[i * 4 + 3]! > 0.5) glows[who[i]!]!++; const y = pos[i * 3 + 1]!; assert.ok(y > -0.05 && y < 3.6, `${who[i]} at ${y}`); }
  for (let w = 0; w < WALKERS; w++) assert.ok(parts[w]! / 3 > 600 && parts[w]! / 3 < 3000 && glows[w]! > 0, `${w}: ${parts[w]! / 3}`);
  // Six of them at the most, each carrying all twelve: that is what one draw costs.
  assert.ok(who.length / 3 * 6 < 130_000);
});
test('whole numbers everywhere', () => { for (const g of [walkersGeometry(), barrelGeometry(), sheepGeometry()]) for (const n of ['position', 'normal', 'dye', 'stuff']) for (const v of g.getAttribute(n).array) assert.ok(Number.isFinite(v), n); });
