/** The sixty who came later (src/game/words/names.ts): twenty for each place, all of its own dead, and nobody's namesake. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { FINISHED, FINISHED_READ_BACK, FINISHED_SHOWN, related } from '../src/game/text.ts';
import { FINISHED_MORE, MORE_ABBEY, MORE_FIELD, MORE_WEIR } from '../src/game/words/names.ts';

test('twenty for each place, and only of the dead who are there', () => {
  for (const [list, kinds] of [[MORE_ABBEY, ['tallowed', 'hound', 'chandler', 'tollman']], [MORE_WEIR, ['drowned', 'eelwife', 'lockman']], [MORE_FIELD, ['gleaner', 'crowman', 'mower']]] as const) {
    assert.equal(list.length, 20); assert.deepEqual([...new Set(list.map((f) => f.kind))].sort(), [...kinds].sort());
  }
});

test('they come last, and nobody has a name twice, or a stranger for family', () => {
  const from = FINISHED.length - FINISHED_MORE.length; assert.deepEqual(FINISHED.slice(from), FINISHED_MORE);
  assert.equal(new Set(FINISHED.map((f) => f.name.toLowerCase())).size, FINISHED.length); assert.equal(new Set(FINISHED_SHOWN).size, FINISHED.length); assert.equal(new Set(FINISHED_READ_BACK).size, FINISHED.length);
  for (let i = from; i < FINISHED.length; i++) for (let k = 0; k < i; k++) if (related(i, k)) assert.ok(FINISHED[i]!.tie !== undefined && FINISHED[i]!.tie === FINISHED[k]!.tie, `${FINISHED[i]!.name} and ${FINISHED[k]!.name}`);
});

test('nobody in the other words is called the same', () => {
  const dir = new URL('../src/game/words/', import.meta.url), others = readdirSync(dir).filter((f) => f !== 'names.ts').map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n') + readFileSync(new URL('../src/game/text.ts', import.meta.url), 'utf8');
  assert.deepEqual(FINISHED_MORE.filter((f) => f.name.includes(' ') && others.includes(f.name)).map((f) => f.name), []);
});
