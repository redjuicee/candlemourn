/** What a stranger reads: nobody is met twice as two people, no line names a key that can be changed, nothing is told on the first page that is found out later. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASKED_TEXT } from '../src/game/words/asked.ts';
import { JOB_WORDS } from '../src/game/words/jobs.ts';
import { WALKERS } from '../src/game/words/longway.ts';
import { KINDNESSES } from '../src/game/words/nights.ts';
import { OPENING_NOTICE } from '../src/game/words/opening.ts';
import { PAPER } from '../src/game/words/notice.ts';
import { CLASSES, FINISHED, KEEPERS } from '../src/game/text.ts';

test('nobody has two lives: the finished, those asked after, the walkers, the three of the quarry, and whoever keeps a light', () => {
  const all = [...FINISHED, ...ASKED_TEXT, ...WALKERS, ...JOB_WORDS.flatMap((j) => j.bigs ?? [])], names = [...all.map((p) => p.name), ...new Set(KEEPERS.flatMap((k) => [k.name, ...k.last.map((l) => l.slice(0, l.indexOf(',')))]))].filter((n) => n !== 'Farthing');
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
  const lines = all.map((p) => p.line); assert.deepEqual(lines.filter((l, i) => lines.indexOf(l) !== i), []);
});
test('a key stands in a line as [Q], so that it is the one it is by now', () => {
  for (const { name, line } of Object.values(KINDNESSES)) assert.ok(!/(?<!\[)\b[QWERFGKMNP]\b(?!\])/.test(line), `${name}: ${line}`);
});
test('the first page says nothing of how long it has been, nor who took the bells down', () => {
  for (const { about } of CLASSES) for (const l of about) assert.ok(!/eleven|ever since|\bHe had\b/i.test(l), l);
});
test('the notice says the same wherever it hangs', () => {
  assert.equal(PAPER.head, `${OPENING_NOTICE.slice(0, 4).join(' ')}.`); assert.equal(PAPER.foot, OPENING_NOTICE.at(-1));
});
