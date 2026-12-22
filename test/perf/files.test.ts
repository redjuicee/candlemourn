import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { filesFor } from '../../src/engine/files.ts';
import { AREA_KEYS } from '../../src/game/ids.ts';

test('what a night in each place asks for is there, once, and nothing of another place', () => {
  const all = AREA_KEYS.map((_, a) => filesFor(a));
  for (const [a, list] of all.entries()) {
    assert.equal(new Set(list).size, list.length, `${AREA_KEYS[a]}: a file is asked for twice`);
    for (const f of list) assert.ok(fs.existsSync(`public/assets/${f}`), `${AREA_KEYS[a]}: ${f} is missing`);
    for (const [b, other] of AREA_KEYS.entries()) if (b !== a) assert.ok(!list.some((f) => f.includes(`${other}`)), `${AREA_KEYS[a]} asks for a file of ${other}`);
  }
});
