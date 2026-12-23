/** The sixty who came later (src/game/words/names.ts): twenty for each place, all of its own dead, and nobody's namesake. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dealFinished, FINISHED, FINISHED_READ_BACK, FINISHED_SHOWN, related } from '../src/game/text.ts';
import { FINISHED_MORE, MORE_ABBEY, MORE_FIELD, MORE_WEIR } from '../src/game/words/names.ts';
import { FINISHED_SCHOOL } from '../src/game/words/school_dead.ts';
import { FINISHED_SNOW } from '../src/game/words/snow_dead.ts';

test('twenty for each place, and only of the dead who are there', () => {
  for (const [list, kinds] of [[MORE_ABBEY, ['tallowed', 'hound', 'chandler', 'tollman']], [MORE_WEIR, ['drowned', 'eelwife', 'lockman']], [MORE_FIELD, ['gleaner', 'crowman', 'mower']]] as const) {
    assert.equal(list.length, 20); assert.deepEqual([...new Set(list.map((f) => f.kind))].sort(), [...kinds].sort());
  }
});

test('thirty of the Ferry School: some for the bell, most for the benches, and one dog', () => {
  assert.equal(FINISHED_SCHOOL.length, 30); const of = (k: string) => FINISHED_SCHOOL.filter((f) => f.kind === k).length; assert.deepEqual([of('monitor') >= 6, of('slate') >= 18, of('ferry_dog')], [true, true, 1]);
  // Nobody here is a child, and nobody says so.
  assert.deepEqual(FINISHED_SCHOOL.filter((f) => /\b(child|children|little|drown\w*|boy|girl)\b/i.test(f.line)), []);
});

test('about fifty of the Round: who saw whom home, who lit the lane, who never sat down, and the geese', () => {
  const of = (k: string) => FINISHED_SNOW.filter((f) => f.kind === k).length; assert.deepEqual([of('neighbour') >= 14, of('lamplighter') >= 12, of('coalman') >= 12, of('goose') >= 6], [true, true, true, true]);
  for (const f of FINISHED_SNOW) { assert.ok(f.line.length <= 56, f.line); assert.match(f.line, /^who /); assert.ok(!/[\u2013\u2014]/.test(f.line)); }
});

test('nobody up the lane changes who is named anywhere else', () => {
  const deal = (n: number) => { let i = 0; const d = dealFinished(() => { i = (i * 16807 + 11 + n) % 2147483647; return i / 2147483647; }); return Object.entries(d).filter(([k]) => !['neighbour', 'lamplighter', 'coalman', 'goose'].includes(k)); };
  for (const [k, deck] of deal(5)) assert.ok(deck.every((i) => FINISHED[i]!.kind === k && i < FINISHED.length - FINISHED_SNOW.length), k);
});

test('they come last, and nobody has a name twice, or a stranger for family', () => {
  const from = FINISHED.length - FINISHED_MORE.length - FINISHED_SCHOOL.length - FINISHED_SNOW.length; assert.deepEqual(FINISHED.slice(from), [...FINISHED_MORE, ...FINISHED_SCHOOL, ...FINISHED_SNOW]);
  assert.equal(new Set(FINISHED.map((f) => f.name.toLowerCase())).size, FINISHED.length); assert.equal(new Set(FINISHED_SHOWN).size, FINISHED.length); assert.equal(new Set(FINISHED_READ_BACK).size, FINISHED.length);
  for (let i = from; i < FINISHED.length; i++) for (let k = 0; k < i; k++) if (related(i, k)) assert.ok(FINISHED[i]!.tie !== undefined && FINISHED[i]!.tie === FINISHED[k]!.tie, `${FINISHED[i]!.name} and ${FINISHED[k]!.name}`);
});

test('nobody in the other words is called the same', () => {
  const dir = new URL('../src/game/words/', import.meta.url), others = readdirSync(dir).filter((f) => f !== 'names.ts' && f !== 'school_dead.ts' && f !== 'snow_dead.ts').map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n') + readFileSync(new URL('../src/game/text.ts', import.meta.url), 'utf8');
  assert.deepEqual([...FINISHED_MORE, ...FINISHED_SCHOOL, ...FINISHED_SNOW].filter((f) => f.name.includes(' ') && others.includes(f.name)).map((f) => f.name), []);
});
