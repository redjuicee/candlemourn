/** The words of the Night of the Notice (words/notice.ts): every list as long as what it goes by, nothing said twice, nothing too long, and the one thing nobody says. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../../src/game/words/notice.ts';
import { DEED_ROWS, DEEDS_NOTICE } from '../../src/game/data/deeds.ts';
import { DEEDS_TEXT } from '../../src/game/words/deeds.ts';
import { NOTICE_OPEN } from '../../src/game/data/notice.ts';
import { CLASSES } from '../../src/game/text.ts';
import { BAR_COUNT } from '../../src/game/ids.ts';

const every = (v: unknown, out: string[] = []): string[] => { if (typeof v === 'string') out.push(v); else if (v && typeof v === 'object') for (const x of Object.values(v)) every(x, out); return out; };
test('a word for each of the six, about each of the other five, and one for every place on every bar', () => {
  const n = CLASSES.length; for (const list of [W.SIX, W.GIFTS, W.WAS_FOR, W.KEEPS, W.SINCE]) assert.equal(list.length, n);
  assert.deepEqual([W.ROOMS.length, W.PARTS.length, W.MORNING.after.length, W.AFTER_FROM.length, W.LEAF.told.length], [6, 4, 4, 4, 3]);
  W.SIX.forEach((s, i) => { assert.equal(s.of.length, n); s.of.forEach((l, k) => assert.equal(l === null, k === i, `${i} of ${k}`)); });
  for (const row of W.WAS_FOR) { assert.equal(row.length, BAR_COUNT); for (const l of row) assert.ok(l.split(' ').length <= 8, l); }
});
test('Osmer says at most eight things', () => assert.ok(Object.keys(W.OSMER_THEN).length <= 8));
test('nothing is too long for over a head, and nobody says the same twice', () => {
  const said = [...W.SIX.flatMap((s) => [...s.comes, ...s.of.filter((x) => x !== null), ...s.feast, s.asks, s.then, s.would, s.lost]), ...W.NUN, ...W.MONKS, ...Object.values(W.OSMER_THEN), ...W.AROUND.down, ...W.SINCE];
  for (const l of said) assert.ok(l.length <= 72, `${l.length}: ${l}`); assert.equal(new Set(said).size, said.length);
  const was = W.WAS_FOR.flatMap((r) => r.slice(0, 7)); assert.equal(new Set(was).size, was.length);
});
test('plain letters, and no line says who anybody was to anybody', () => {
  for (const s of every(W)) { assert.doesNotMatch(s, /[\u2013\u2014\u2018\u2019]/, s); assert.doesNotMatch(s, /\b(daughter|son|mother|father|child|children|parent|Linnet|Ida|Osmer|evil|darkness)\b/i, s); }
});
test('three deeds, each with its row, and in the book only once the notice hangs on the door', () => {
  assert.deepEqual(DEEDS_NOTICE.map((r) => r.id), Object.keys(W.NOTICE_DEEDS)); const names = Object.entries(DEEDS_TEXT).filter(([id]) => !(id in W.NOTICE_DEEDS)).map(([, t]) => t.name);
  for (const r of DEEDS_NOTICE) assert.equal(DEED_ROWS.includes(r), NOTICE_OPEN); for (const t of Object.values(W.NOTICE_DEEDS)) { assert.ok(t.name.length <= 32 && t.line.length <= 58, t.name); assert.ok(!names.includes(t.name), t.name); assert.ok(!/\d/.test(t.line)); }
});
