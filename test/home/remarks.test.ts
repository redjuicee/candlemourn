/** The four of the house know where she has been: what they say about it, when, and that nobody says it twice. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { C } from '../../src/game/data/deeds.ts';
import type { Game } from '../../src/game/game.ts';
import { CLASS_COUNT, ClassId, NpcId, Rarity } from '../../src/game/ids.ts';
import { remarkOf, SAID_IDS, said, talkOf, threadOf, TOPICS } from '../../src/game/remarks.ts';
import { readSave, toSave } from '../../src/game/save.ts';
import { idaEvening, IDA_EVENINGS, NPC_LINES } from '../../src/game/text.ts';
import { IDA_LATER, REMARKS, THREAD_NIGHTS, THREADS } from '../../src/game/words/house.ts';
import { LETTERS, STORY } from '../../src/game/words/letters.ts';
import { greeting } from '../../src/ui/pages/people.ts';
import { home, thing } from './util.ts';

const { Ida, Bess, Tobit, Maud } = NpcId, FOUR = [Ida, Bess, Tobit, Maud];
/** Everything somebody has to say now, in turn. */
function all(g: Game, who: number): string[] { const out: string[] = []; for (let r = remarkOf(g, who); r; r = remarkOf(g, who)) { out.push(r.line); assert.ok(said(g, r.key, r.mark)); assert.ok(out.length < 40); } return out; }
const at = (night = 4) => { const { g, step } = home(); g.home.night = night; g.home.inside = true; return { g, step, c: g.home.register.counts }; };

test('nothing has happened, and nobody remarks on it', () => { const { g } = at(1); for (const who of FOUR) assert.equal(remarkOf(g, who), null); });

test('the other places: once she has been there, once somebody has put the candle out, and once all three are out', () => {
  const { g, c } = at();
  c['kill.drowned'] = 1; assert.deepEqual(all(g, Bess), REMARKS.weir.bess); assert.deepEqual(all(g, Tobit), REMARKS.weir.tobit);
  g.home.candles[1] = 1; assert.deepEqual(all(g, Bess), REMARKS.hester.bess); assert.deepEqual(all(g, Ida), [...REMARKS.hester.ida!, ...REMARKS.weir.ida!]);
  c['kill.mower'] = 2; g.home.candles[2] = 1; assert.deepEqual(all(g, Maud).slice(0, 2), REMARKS.harvey.maud); assert.equal(remarkOf(g, Maud), null);
  g.home.candles[0] = 1; assert.deepEqual(all(g, Maud), REMARKS.three.maud); g.home.candles[1] = 9; assert.equal(remarkOf(g, Maud), null);
  // In the middle of a first visit, by the first door home.
  const b = at(); b.g.run.area = 2; assert.equal(remarkOf(b.g, Tobit), null); b.g.level.lampsLit = 1; assert.deepEqual(all(b.g, Tobit), REMARKS.field.tobit);
});

test('the Ferry School: chalk first, then the lamp, and the three candles stay three', () => {
  const { g, c } = at(); c['kill.slate'] = 1; assert.deepEqual(all(g, Bess), REMARKS.school.bess);
  g.home.candles[0] = g.home.candles[1] = g.home.candles[2] = 1; for (const id of ['hester', 'harvey', 'weir', 'field'] as const) FOUR.forEach((_, i) => { c[`said.${id}.${['ida', 'bess', 'tobit', 'maud'][i]}`] = 9; });
  assert.deepEqual(all(g, Tobit), [...REMARKS.three.tobit!, ...REMARKS.school.tobit!], 'all three, and nothing about a fourth');
  g.home.candles[3] = 1; assert.deepEqual(all(g, Tobit), [...REMARKS.allbright.tobit!, ...REMARKS.thaw.tobit!], 'the lamp, and then what has come for somebody up the lane'); assert.equal(remarkOf(g, Tobit), null);
  c['candles.school'] = 2; assert.deepEqual(all(g, Tobit), REMARKS['known.school'].tobit);
});

test('the Round: nobody has a word about it while there is no way there; then somebody has a letter to take up, then snow, then who was in it', () => {
  const { g, c } = at(); g.home.candles[3] = 1; for (const id of ['allbright', 'school'] as const) for (const w of ['ida', 'bess', 'tobit', 'maud']) c[`said.${id}.${w}`] = 9;
  for (const who of FOUR) { g.home.candles[3] = 0; assert.equal(remarkOf(g, who), null, 'not open yet'); g.home.candles[3] = 1; }
  assert.deepEqual(all(g, Tobit), REMARKS.thaw.tobit); assert.match(REMARKS.thaw.tobit!.join(' '), /Miss Thew/);
  c['kill.goose'] = 1; assert.deepEqual(all(g, Tobit), REMARKS.snow.tobit); g.home.candles[4] = 1; assert.deepEqual(all(g, Ida), [...REMARKS.perrin.ida!, ...REMARKS.snow.ida!]); c['candles.snow'] = 2; assert.deepEqual(all(g, Maud).at(-1), REMARKS['known.snow'].maud![0]);
  for (const t of [REMARKS.thaw, REMARKS.snow, REMARKS.perrin, REMARKS['known.snow']]) for (const l of Object.values(t).flat()) { assert.ok(l.length <= 72, l); assert.ok(!/[\u2013\u2014]/.test(l)); }
});

test('what comes again is remarked on by one of them, once each time', () => {
  const { g, c } = at(); c['deaths'] = 1; c[C.wentOut] = 4 * 10 + g.ps.cls;
  assert.equal(all(g, Bess).length, 1); for (const who of FOUR) assert.equal(remarkOf(g, who), null, 'the others let it be');
  c['deaths'] = 2; const again = all(g, Bess)[0]; assert.equal(again, REMARKS.beaten.bess![1]);
  c['deaths'] = 3; g.home.night = 6; assert.equal(remarkOf(g, Ida), null, 'that was some nights ago');
  c['sittings'] = 1; g.run.depth = 1; assert.equal(remarkOf(g, Ida), null, 'she is still at it'); g.run.depth = 0; assert.deepEqual(all(g, Ida), [REMARKS.sitting.ida![0]]);
  c['remembered'] = 1; assert.equal(remarkOf(g, Maud), null); g.home.tonight.led = 1; assert.equal(all(g, Maud).length, 1); c['remembered'] = 5; assert.equal(remarkOf(g, Maud), null); c['remembered'] = 6; assert.equal(all(g, Maud).length, 1);
});

test('letters, somebody\'s things, something beloved, and the first candle of each of the five', () => {
  const { g, c } = at();
  c['letters'] = 1; assert.deepEqual(all(g, Ida), [REMARKS.letter.ida![0]]); assert.equal(remarkOf(g, Tobit), null);
  c['letters'] = STORY; assert.equal(all(g, Ida)[0], REMARKS.letters.ida![0]); assert.equal(remarkOf(g, Ida), null);
  c['letters'] = LETTERS.length; assert.equal(all(g, Ida)[0], REMARKS.thursday.ida![0]); assert.equal(remarkOf(g, Ida), null);
  for (let i = 0; i < 4; i++) g.ps.equipped[i] = { ...thing(g, 1), of: 'wroe' }; assert.deepEqual(all(g, Tobit), REMARKS['set.wroe'].tobit);
  g.ps.equipped[0] = { ...thing(g, 2), rarity: Rarity.Beloved }; assert.deepEqual(all(g, Maud), REMARKS.beloved.maud);
  g.ps.cls = ClassId.Teller; c['candles.teller'] = 1; assert.deepEqual(all(g, Bess), [...REMARKS.beloved.bess!, ...REMARKS['first.teller'].bess!]);
});

test('each of the five has a thread of four, told by one of them, not before its night', () => {
  for (let cls = 0; cls < CLASS_COUNT; cls++) {
    const { g } = at(1), t = THREADS[cls]!, who = ['ida', 'bess', 'tobit', 'maud'].indexOf(t.who) + 1; g.ps.cls = cls;
    THREAD_NIGHTS.forEach((night, i) => { g.home.night = night - 1; assert.equal(threadOf(g, who), null, `${cls} ${night}`); g.home.night = night; assert.equal(threadOf(g, who % 4 + 1), null); const r = threadOf(g, who)!; assert.equal(r.line, t.lines[i]); assert.ok(said(g, r.key, r.mark)); assert.ok(!said(g, r.key, r.mark)); });
    g.home.night = 90; assert.equal(threadOf(g, who), null);
  }
});

test('it is said through the queue, only in the house, and kept in the save', () => {
  const { g, step, c } = at(); c['kill.drowned'] = 1; const r = remarkOf(g, Tobit)!;
  g.home.inside = false; g.commands.said(r.key, r.mark); step(); assert.ok(remarkOf(g, Tobit));
  g.home.inside = true; const was = g.home.saveVersion; g.commands.said(r.key, r.mark); step(); assert.equal(remarkOf(g, Tobit), null); assert.ok(g.home.saveVersion > was);
  assert.equal(readSave(JSON.stringify(toSave(g)))!.register.counts['said.weir.tobit'], 1);
  for (const id of SAID_IDS) assert.ok(id.length <= 40, id); assert.ok(!said(g, 999, 1)); assert.ok(!said(g, 0, 0.5)); assert.equal(SAID_IDS.length, TOPICS.length * 4 + CLASS_COUNT);
});

test('coming up to somebody: news first, then the greeting of the night, then the rest, and never the same thing twice in a row', () => {
  const { g, step, c } = at(5); c['kill.drowned'] = 1; c['sittings'] = 1;
  const up = (who: number) => { const s = greeting(g, who); step(); return s; };
  assert.equal(up(Bess), REMARKS.weir.bess![0]); assert.equal(up(Bess), NPC_LINES.bess.greet[4]); assert.equal(up(Bess), REMARKS.sitting.bess![0]);
  const rest = Array.from({ length: 40 }, () => up(Bess)); rest.forEach((s, i) => assert.notEqual(s, rest[i + 1])); assert.equal(new Set(rest).size, NPC_LINES.bess.again.length + NPC_LINES.bess.idle.length);
  // One line of the thread a night, however late she comes to hear it.
  const late = at(20).g; const lines = Array.from({ length: 6 }, () => { const s = greeting(late, Ida); return s; }); assert.equal(lines.filter((s) => (THREADS[0]!.lines as readonly string[]).includes(s)).length, 1);
});

test('Ida has as many evenings again and three more, and then is content', () => {
  assert.equal(IDA_LATER.length, IDA_EVENINGS.length + 3); for (let i = 0; i < 15; i++) assert.ok(idaEvening(i, 1)!.length >= 4); assert.equal(idaEvening(15, 1), null);
});

test('the scale, the pot, and those who half know her: a line for each step, not before it', () => {
  const { g, c } = at();
  c['heavy.1'] = 1; for (const who of FOUR) assert.equal(all(g, who).length, 1); c['heavy.2'] = 1; assert.equal(remarkOf(g, Ida), null);
  c['heavy.3'] = 1; assert.deepEqual(all(g, Tobit), [REMARKS.heavy.tobit![1]]); c['heavy.4'] = c['heavy.5'] = 1; assert.deepEqual(all(g, Ida), REMARKS.heavy.ida!.slice(1)); all(g, Maud);
  const it = thing(g, 1); g.ps.equipped[1] = it; it.steps = 5; assert.equal(remarkOf(g, Maud), null);
  it.steps = 6; assert.deepEqual(all(g, Maud), [REMARKS.coat.maud![0]]); it.steps = 15; assert.deepEqual(all(g, Maud), REMARKS.coat.maud!.slice(1)); assert.deepEqual(all(g, Ida), REMARKS.coat.ida);
  const b = at(); b.c['candles.weir'] = 1; for (const who of FOUR) assert.equal(remarkOf(b.g, who), null, 'she has been there once');
  b.c['candles.weir'] = 2; assert.deepEqual(all(b.g, Bess), REMARKS['known.weir'].bess); b.c['candles.abbey'] = b.c['candles.field'] = 5; assert.deepEqual(all(b.g, Maud), [REMARKS['known.abbey'].maud![0], REMARKS['known.weir'].maud![0], REMARKS['known.field'].maud![0]]);
});

test('from the ninth night on somebody has one new thing to say a night, for seven nights, when nothing has happened', () => {
  const { g, step } = at(8); assert.equal(remarkOf(g, Bess), null); for (const who of FOUR) assert.equal(talkOf(g, who), null);
  const small = [...REMARKS.others.bess!, ...REMARKS.weather.bess!, ...REMARKS.places.bess!], heard: string[] = [];
  for (let night = 9; night <= 16; night++) { g.home.night = night; const said = Array.from({ length: 5 }, () => { const s = greeting(g, Bess); step(); return s; }).filter((s) => small.includes(s)); assert.equal(said.length, night < 16 ? 1 : 0, `night ${night}`); heard.push(...said); }
  assert.deepEqual([...heard].sort(), [...small].sort()); assert.equal(heard[0], REMARKS.others.bess![0]); assert.equal(heard[1], REMARKS.weather.bess![0]); assert.equal(heard[2], REMARKS.places.bess![0]);
});
