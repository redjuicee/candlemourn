/** How it begins and how it ends: the five pages, the last evening at the long table and who is read out after it, and what the house speaks of on which evening. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CLASS_KEYS } from '../../src/game/ids.ts';
import { NAMED_IDS } from '../../src/game/register.ts';
import { newSave, readSave, toSave, type Save } from '../../src/game/save.ts';
import { everyName, supperBeen, supperDue, supperEarned, supperHad } from '../../src/game/supper.ts';
import { FINISHED, FINISHED_READ_BACK, INSCRIPTIONS } from '../../src/game/text.ts';
import { OPENING_NOTICE, OPENING_PAGES } from '../../src/game/words/opening.ts';
import { SUPPER } from '../../src/game/words/supper.ts';
import { isOut } from '../../src/ui/nights/news.ts';
import { CALM, HINT_IDS, nextHint, URGENT, type HintId } from '../../src/ui/say.ts';
import { home } from './util.ts';

const game = (save: Save) => { const { g } = home(3, save); g.home.inside = true; return g; };

const at = (candles: number[], counts: Record<string, number> = {}, more: Partial<Save> = {}) => game({ ...newSave(0), night: 2, nightsDone: 1, candles, register: { counts, deeds: [] }, ...more });
const each = (n: number, ...who: string[]) => Object.fromEntries(who.map((k) => [`candles.${k}`, n]));

test('five pages, fourteen words at most, and nobody is told too much', () => {
  assert.equal(OPENING_PAGES.length, 5);
  for (const p of OPENING_PAGES) { assert.ok(p.line.split(' ').length <= 14, `${p.line.split(' ').length}: ${p.line}`); assert.doesNotMatch(p.line, /[\u2013\u2014]|Linnet|Osmer|Ida|eleven/); assert.ok(p.seen.length > 20); }
  // It says what is chalked up by the stair, and neither says who wrote it.
  const wall = INSCRIPTIONS.stair.find((i) => i.id === 'stair_wanted')!.lines[0]!; assert.equal(OPENING_NOTICE.slice(0, 5).join(' '), wall); assert.doesNotMatch(OPENING_NOTICE.join(' '), /Osmer/);
});
test('supper comes once all four lights are out and three of the six have done their share, or after thirty nights', () => {
  const [a, b, c, d] = CLASS_KEYS;
  assert.equal(supperEarned(at([9, 3, 2, 0], each(5, a!, b!, c!))), false, 'the lamp still burns');
  assert.equal(supperEarned(at([6, 3, 2, 1], each(4, a!, b!))), false, 'only two');
  assert.equal(supperEarned(at([6, 3, 2, 1], { ...each(4, a!, b!), ...each(3, d!) })), false);
  assert.equal(supperEarned(at([6, 3, 2, 1, 0], each(4, a!, b!, c!))), true, 'and nobody asks for the lamp in the last window');
  assert.equal(supperEarned(at([29, 0, 0, 0])), false); assert.equal(supperEarned(at([30, 0, 0, 0])), true);
});
test('it is at home, when she is doing nothing else, and once', () => {
  const g = at([30, 0, 0, 0]); assert.equal(g.home.inside, true); assert.equal(supperDue(g), true);
  g.home.talking = 2; assert.equal(supperDue(g), false); g.home.talking = 0; g.home.inside = false; assert.equal(supperDue(g), false); g.home.inside = true;
  const was = g.home.saveAtOnce; supperHad(g); assert.equal(supperDue(g), false); assert.ok(g.home.saveAtOnce > was); supperHad(g); assert.equal(g.home.register.counts['supper'], 1);
  const back = readSave(JSON.stringify(toSave(g)))!; assert.equal(supperBeen(game(back)), true);
});
test('everybody who was ever finished by name is read out, each once, and those of the abbey last', () => {
  assert.equal(new Set(NAMED_IDS).size, FINISHED.length); for (const id of NAMED_IDS) assert.ok(id.length <= 40, `${id} would not be kept`);
  const g = at([2, 1, 0, 0], { [NAMED_IDS[4]!]: 3, [NAMED_IDS[1]!]: 1 }); g.level.finished.push(4, 7);
  const said = everyName(g).map((n) => n.line);
  assert.deepEqual(said.slice(0, 3), [1, 4, 7].map((i) => FINISHED_READ_BACK[i])); assert.equal(said.length, 3 + 2 + 2); assert.match(said.at(-1)!, /^Linnet/); assert.match(said[3]!, /^Hester/);
  assert.deepEqual(everyName(at([0, 0, 0, 0])), []);
});
test('a line from each of the four, none longer than it may be, and nobody says who she is', () => {
  const all = [...SUPPER.lines, ...SUPPER.after]; for (const who of ['ida', 'bess', 'tobit', 'maud']) assert.equal(all.filter((l) => l.by === who).length, 1, who);
  for (const s of [...all.map((l) => l.line), SUPPER.hers, SUPPER.else, SUPPER.none]) { assert.ok(s.length <= 70, `${s.length}: ${s}`); assert.doesNotMatch(s, /[\u2013\u2014]|\b(mother|daughter|parent|child)\b/i); }
  assert.ok(!all.some((l) => l.line.includes('Ida')), 'before her name is known it is not said');
});
test('the first evening is the fire and the two who buy and sell; one thing more comes with every candle', () => {
  const news = (...c: number[]) => ['house', 'strengthen', 'board', 'coats', 'table', 'register', 'scale', 'leaf'].filter((id) => { const g = at(c); g.home.board = [{} as never]; g.home.register.deeds.push('abbey'); return isOut(g, id); });
  assert.deepEqual(news(0, 0, 0, 0), ['house']); assert.deepEqual(news(1, 0, 0, 0), ['house', 'strengthen', 'board']);
  assert.ok(news(2, 0, 0, 0).includes('coats') && !news(2, 0, 0, 0).includes('scale') && !news(2, 0, 0, 0).includes('table') && !news(2, 0, 0, 0).includes('register')); assert.ok(news(1, 1, 0, 0).includes('table'), 'a second place, and somebody might come along'); assert.ok(news(3, 0, 0, 0).includes('scale') && !news(3, 0, 0, 0).includes('leaf')); assert.ok(news(4, 0, 0, 0).includes('leaf'));
});
test('what is only good to know waits for a breath; what helps now does not', () => {
  const none = <T>(v: T) => Object.fromEntries(HINT_IDS.map((id) => [id, v])) as Record<HintId, T>, want = (...ids: HintId[]) => ({ ...none(false), ...Object.fromEntries(ids.map((id) => [id, true])) }) as Record<HintId, boolean>;
  assert.equal(nextHint(want('flame', 'panel'), none(false), none(0), true), ''); assert.equal(nextHint(want('flame', 'lamp'), none(false), none(0), true), 'lamp'); assert.equal(nextHint(want('flame'), none(false), none(0)), 'flame');
  for (const id of URGENT) assert.ok(!CALM.has(id), id);
});
