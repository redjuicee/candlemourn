/** The almanack (docs/NIGHTS.md, 12): the same date is the same night for everybody; lent things stay behind, hers wait and come back; one try a day counts, and what it pays. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { today } from '../../src/engine/today.ts';
import { bestThisWeek, daysOn, isDate, leafOn, lentThings, moonOf, partsOf, scoreFor, scoreOf, sumOf, trimmed } from '../../src/game/almanack.ts';
import { areaOpen, happensIn } from '../../src/game/areas.ts';
import { LEAF, LEAF_KINDS, LEAF_MERCY, LEAF_NIGHT, LEAF_PAY_AT, LEAVES, PAIRS, SCORE, Tally } from '../../src/game/data/almanack.ts';
import { CONDITION_IDS, CONDITION_WEIGHT, HEAVY, KINDNESS_IDS, Kind } from '../../src/game/data/nights.ts';
import { deadHealth, deadPower, lateness, pays, under } from '../../src/game/foes.ts';
import { AreaId, CLASS_COUNT, ModelId, Rarity, SLOT_COUNT } from '../../src/game/ids.ts';
import { rollItem } from '../../src/game/keepsakes.ts';
import { goingOn, isDone, leafAgain, leafTaken, newSave, nextNight, onLastPage, outAs, pack, readSave, SAVE_KEY, toSave, type Save } from '../../src/game/save.ts';
import { leadersFor } from '../../src/game/systems/elites.ts';
import { lampNow } from '../../src/game/systems/notices.ts';
import { BELONGINGS, CHERISHED, ITEMS } from '../../src/game/text.ts';
import { ADVICE, ALMANACK, LEAF_PAY_TEXT, SAINTS } from '../../src/game/words/almanack.ts';
import { Rng } from '../../src/core/math.ts';
import { night } from './night.ts';
import { home, thing } from './util.ts';

const DATE = '2026-12-23', ALL = [1, 1, 1, 1, 1];
/** A fourth night just finished, with things on and in the bag. */
function ready(cls = 0, candles = ALL): Save {
  const s = newSave(cls), rng = new Rng(3), plain = ITEMS.filter((b) => b.for === undefined);
  s.night = s.nightsDone = 4; s.candles = candles.slice(); s.pennies = 100;
  for (const b of plain) { const it = rollItem(rng, b, Rarity.Kept, 6); if (!s.worn[it.slot] && it.slot > 0) s.worn[it.slot] = pack(it); else if (s.bag.length < 6) s.bag.push(pack(it)); }
  return s;
}
const taken = (s: Save, date = DATE) => nextNight(s, null, leafOn(date, s.candles));

test('a date is a date, whatever the clock or the country', () => {
  assert.equal(today(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  for (let i = -900; i < 20000; i += 37) { const d = daysOn(DATE, i), p = partsOf(d)!, js = new Date(Date.UTC(p.y, p.m - 1, p.d)); assert.equal(js.toISOString().slice(0, 10), d); assert.equal(js.getTime() / 864e5, p.day); assert.equal((js.getUTCDay() + 6) % 7, p.weekday); assert.equal(daysOn(d, -i), DATE); }
  for (const bad of ['', '2026-13-01', '2026-02-29', '2026-2-3', 'today', '2026-04-31', '1969-12-31', 5, null]) assert.equal(isDate(bad), false, String(bad)); assert.ok(isDate('2028-02-29'));
  // Full on the 24th of December 2026, new on the 9th; new on the 11th of January 2024.
  assert.deepEqual(['2026-12-24', '2026-12-09', '2024-01-11', '2024-01-25'].map((d) => moonOf(partsOf(d)!.day)), [4, 0, 0, 4]);
});

test('forty dates, and each is one night: the same every time it is asked, whoever asks and wherever they have been', () => {
  // Written down once. If this fails, everybody's nights have changed: only on purpose. The first five are from before the Round, which begins on the 25th.
  const line = (d: string) => { const l = leafOn(d, ALL); return `${l.seed} ${l.area} ${l.notice.condition}+${l.notice.with} ${l.heavy} ${l.kind}`; };
  const dates = Array.from({ length: 40 }, (_, i) => daysOn('2026-12-20', i)), seeds = new Set<number>(), areas = new Set<number>(), pairs = new Set<string>(), weights = new Set<number>();
  assert.deepEqual(dates.map(line), WRITTEN);
  for (const d of dates) {
    const l = leafOn(d, ALL), first = leafOn(d, [0, 0, 0, 0]); seeds.add(l.seed); areas.add(l.area); pairs.add(`${l.notice.condition}+${l.notice.with}`); weights.add(l.heavy);
    assert.deepEqual({ ...first, area: 0, notice: { ...first.notice, area: 0 } }, { ...l, area: 0, notice: { ...l.notice, area: 0 } }, 'only the place gives way'); assert.equal(first.area, AreaId.Abbey); assert.ok(areaOpen(ALL, l.area));
    for (const c of [l.notice.condition, l.notice.with!]) { assert.ok(happensIn(CONDITION_IDS[c]!, l.area)); assert.ok(happensIn(CONDITION_IDS[c]!, AreaId.Abbey)); } assert.notEqual(l.notice.condition, l.notice.with);
    assert.ok(l.heavy >= 1 && l.heavy <= 3 && l.heavy <= HEAVY.most); assert.ok(LEAF_KINDS.includes(KINDNESS_IDS[l.kind]!)); assert.ok(l.saint && l.advice);
  }
  assert.equal(seeds.size, 40); assert.equal(areas.size, 5); assert.ok(pairs.size > 12); assert.equal(weights.size, 3);
  for (const [a, b] of PAIRS) { assert.ok(!['nobody', 'onceOnly'].includes(a) && !['nobody', 'onceOnly', 'fog', 'noMoon'].includes(b), 'a leaf has a kindness, and always an end'); assert.ok(CONDITION_WEIGHT[CONDITION_IDS.indexOf(a)]! + CONDITION_WEIGHT[CONDITION_IDS.indexOf(b)]! <= 6); }
});
const WRITTEN: readonly string[] = [
  '940034 2 2+3 1 21', '419027 1 2+3 2 14', '43943 3 3+5 1 11', '178434 2 14+15 3 7', '938557 1 14+10 2 11', '338072 2 3+5 2 30', '414621 1 9+7 2 8', '261222 3 3+8 1 12',
  '719219 0 0+7 1 3', '565096 4 0+10 1 24', '603347 3 0+7 1 24', '300278 1 0+7 1 22', '612152 2 2+15 1 30', '285374 4 3+5 3 10', '798503 0 3+11 1 10', '407051 3 2+15 1 27',
  '452976 4 6+11 2 11', '56225 1 3+11 1 13', '637660 1 9+7 2 2', '402628 4 1+15 2 15', '848775 0 1+15 2 12', '202221 4 2+3 2 7', '117295 0 15+11 2 8', '995928 1 0+10 2 9',
  '946147 3 4+15 2 17', '708277 3 4+3 3 19', '375386 0 14+4 1 7', '102366 2 4+15 3 5', '662266 0 1+6 2 20', '659417 0 3+5 2 13', '169309 0 2+15 1 8', '495062 2 14+15 1 16',
  '464648 1 1+0 2 21', '997687 3 6+7 3 19', '402872 2 8+7 1 3', '911242 4 8+5 3 1', '869253 0 1+0 2 1', '472414 0 2+5 1 19', '994087 2 4+3 1 10', '566600 3 3+8 2 17',
];

test('the lent eight: by class and date, one for each place, and equal for everybody', () => {
  for (let cls = 0; cls < CLASS_COUNT; cls++) for (const d of [DATE, '2027-01-01', '2027-02-14']) {
    const a = lentThings(d, cls), b = lentThings(d, cls), of = (l: typeof a) => l.map((it) => [it.base, it.first, it.steps]);
    assert.deepEqual(of(a), of(b)); assert.deepEqual(a.map((it) => it.slot).sort(), Array.from({ length: SLOT_COUNT }, (_, i) => i)); assert.equal(a.filter((it) => it.rarity === Rarity.Cherished).length, LEAF_NIGHT.cherished); assert.ok(a.every((it) => it.lent && (it.cls < 0 || it.cls === cls)));
  }
  assert.notDeepEqual(lentThings(DATE, 0).map((i) => i.base), lentThings('2026-12-24', 0).map((i) => i.base));
});

test('two conditions at once, the weight and the kindness, as heavy for the fifth night as for the fiftieth', () => {
  const l = leafOn(DATE, ALL), s = taken(ready());
  assert.deepEqual([s.seed, s.run.area, s.night, s.nightsDone, s.run.heavy, s.bag.length], [l.seed, l.area, 5, 4, l.heavy, 0]);
  const far = ready(); far.night = far.nightsDone = 50; far.trade.earned = 0;
  const at = (q: Save) => { const n = night(readSave(JSON.stringify(q))!, l.seed, l.area), { g } = n; n.run(0.1); return [deadHealth(g, ModelId.Tollman), deadPower(g), g.run.gifts[l.kind], under(g, 'fog'), under(g, 'quiet'), under(g, 'dogs'), pays(g, 'pennies'), g.home.inside, g.run.offers.length, leadersFor(g), g.ps.level]; };
  assert.deepEqual(at(taken(far)), at(s)); assert.deepEqual(at(s).slice(2, 9), [1, true, true, false, false, false, 0]);
});

test('after the second time out the leaf hits a little less hard each time, down to a floor; an ordinary night never does', () => {
  const { g } = night(taken(ready())), out = (n: number) => { g.run.leaf!.tally[Tally.Out] = n; g.level.seconds = 0; return lateness(g); };
  assert.equal(out(0), 1); assert.equal(out(LEAF_MERCY.after), 1); assert.ok(Math.abs(out(LEAF_MERCY.after + 1) - (1 - LEAF_MERCY.each)) < 1e-9); assert.equal(out(40), LEAF_MERCY.least);
  assert.equal(lateness(night(ready()).g), 1);
});

test('her own things wait, what she finds comes home, and what was lent does not', () => {
  const was = ready(), s = taken(was), l = leafOn(DATE, ALL), n = night(s, l.seed, l.area), { g } = n; n.run(0.1);
  assert.ok(g.ps.equipped.every((it) => it?.lent)); assert.equal(outAs(toSave(g))?.best?.lent, false, 'nobody is told of lent things');
  // Found: one goes on instead of a lent one, two into the bag; closed and opened again in the middle.
  const found = thing(g, 4), more = thing(g, 6), worn = g.ps.equipped[4]!; g.ps.equipped[4] = found; g.ps.bag.push(worn, more); g.home.saveVersion++;
  const back = n.kept(); assert.deepEqual(back.run.leaf!.own, { worn: was.worn, bag: was.bag, bundle: [] }); assert.equal(isDone(back), false); assert.deepEqual(goingOn(back, '2027-01-01'), back, 'the leaf she began, whatever day it is by now');
  const m = night(back, l.seed, l.area); m.run(0.1); assert.equal(m.g.ps.bag.filter((it) => it.lent).length, 1);
  m.fall(); assert.ok(m.g.home.bundle); const lost = nextNight(toSave(m.g)); assert.deepEqual(lost.bundle.map((it) => it.b), [more.base], 'the bundle too comes home without the lent ones');
  m.g.commands.respawn(); m.run(0.2); m.candle(); assert.equal(m.g.level.state, 'ended'); assert.ok(onLastPage(m.kept()));
  const h = nextNight(m.kept()); assert.deepEqual(h.worn, was.worn); assert.equal(h.run.leaf, null); assert.deepEqual([h.night, h.nightsDone, h.run.notice], [5, 4, null], 'and her nights are no heavier for it');
  const things = [...h.bag, ...h.bundle]; assert.ok([found, more].every((it) => things.some((q) => q.b === it.base && q.o === undefined))); assert.ok(!JSON.stringify(h).includes('"o":1')); assert.deepEqual(h.bag.slice(0, was.bag.length), was.bag);
  // A save that says it has lent things and no leaf has had a hand in it.
  const odd = JSON.parse(JSON.stringify(s)) as Save; odd.run.leaf = null; assert.ok(readSave(JSON.stringify(odd))!.worn.every((it) => it === null));
});

test('the first try of a date counts, for each of the five; after that it is for nothing', () => {
  const l = leafOn(DATE, ALL), play = (s: Save) => { const n = night(s, l.seed, l.area); n.run(0.2); n.candle(); n.run(0.1); return n; };
  const a = play(taken(ready())), { g } = a, leaf = g.run.leaf!, got = leaf.score; assert.ok(leaf.counted); assert.equal(got, sumOf(scoreOf(leaf.tally))); assert.equal(scoreFor(g.home.almanack, DATE, 0), got); assert.equal(g.home.register.counts['almanack'], 1); assert.ok(got > SCORE.whole);
  assert.equal(g.home.register.counts['heavy.1'], undefined, 'nobody learns to lift with somebody else\'s arms'); assert.equal(g.home.best, 0);
  assert.equal(leaf.tally[Tally.Finished], g.level.kills); assert.equal(g.home.register.counts['notices'], undefined);
  const again = leafAgain(a.kept()); assert.deepEqual([again.run.leaf!.tries, again.run.leaf!.score, again.seed, again.night, again.run.gifts], [1, 0, l.seed, 5, [KINDNESS_IDS[l.kind]!]]); assert.deepEqual(again.run.leaf!.own.worn, ready().worn);
  const b = play(again); assert.equal(b.g.run.leaf!.counted, false); assert.equal(scoreFor(b.g.home.almanack, DATE, 0), got); assert.equal(b.g.home.register.counts['almanack'], 1);
  // The Sexton on the same date: hers counts for her, but it is no new date.
  const s = nextNight(b.kept()), two = { ...ready(2), almanack: s.almanack, register: s.register }, c = play(taken(two)); assert.ok(c.g.run.leaf!.counted); assert.ok(scoreFor(c.g.home.almanack, DATE, 2) > 0); assert.equal(scoreFor(c.g.home.almanack, DATE, 0), got); assert.equal(c.g.home.register.counts['almanack'], 1);
});

test('closed in the middle and opened again: the time goes on, going out is not forgotten, and nobody is counted twice', () => {
  const l = leafOn(DATE, ALL), a = night(taken(ready()), l.seed, l.area); a.run(3); a.light(0); a.run(1); const killed = a.g.level.kills; assert.ok(killed > 3); a.fall(); a.g.commands.respawn(); a.run(1);
  const t = a.kept().run.leaf!.tally; assert.equal(t[Tally.Out], 1); assert.ok(t[Tally.Finished]! >= killed); assert.ok(t[Tally.Seconds]! >= 6);
  const b = night(a.kept(), l.seed, l.area); b.run(5); const u = b.g.run.leaf!.tally; assert.equal(u[Tally.Finished], t[Tally.Finished]); assert.equal(u[Tally.Out], 1); assert.ok(u[Tally.Seconds]! >= t[Tally.Seconds]! + 4);
  assert.ok(!b.g.home.inside && !a.g.home.inside, 'nobody is at home');
});

test('the page about the landing lamp comes once, and not after every candle until the lamp is turned down again', () => {
  const n = night(taken(ready(0, [2, 1, 1, 1])), leafOn(DATE, ALL).seed, leafOn(DATE, ALL).area); n.run(0.2); n.candle(); assert.equal(n.g.run.area, AreaId.Field); assert.equal(lampNow(n.g), false);
});

test('pennies: what each part comes to', () => {
  assert.deepEqual(scoreOf([200, 4, 2, 480, 0]), [200, 60, 60, 240, 150]); assert.deepEqual(scoreOf([200, 4, 2, 960, 1]), [200, 60, 60, 120, 100]); assert.deepEqual(scoreOf([0, 0, 0, 9000, 9]), [0, 0, 0, 0, 0]);
  const all = { '2026-12-16': [900, 0, 0, 0, 0], '2026-12-17': [500, 0, 0, 0, 0], '2026-12-23': [400, 950, 0, 0, 0] }; assert.equal(bestThisWeek(all, DATE, 0), 500);
  const many = Object.fromEntries(Array.from({ length: 80 }, (_, i) => [daysOn(DATE, -i), [i + 1, 0, 0, 0, 0]])), kept = trimmed(many); assert.equal(Object.keys(kept).length, LEAVES.kept); assert.ok(kept[DATE]); assert.equal(kept[daysOn(DATE, -60)], undefined);
});

test('after three, seven, fourteen and thirty dates there is something besides', () => {
  LEAF_PAY_AT.forEach((at, i) => {
    const l = leafOn(DATE, ALL), s = ready(); s.worn[0] = pack(rollItem(new Rng(2), ITEMS.find((b) => b.slot === 'snuffer' && (b.for ?? 'mourner') === 'mourner')!, Rarity.Kept, 8));
    s.register.counts['almanack'] = at - 1; s.register.counts['points'] = 0; const n = night(taken(s), l.seed, l.area); n.run(0.2); n.candle(); n.run(0.1);
    const { g } = n, h = nextNight(n.kept()), what = g.run.leaf!.pay, more = [...h.bag, ...h.bundle].slice(s.bag.length); assert.equal(what, ['cherished', 'point', 'belonging', 'coat'][i]); assert.equal(g.home.register.counts['almanack'], at);
    if (i === 0) assert.ok(more.some((it) => CHERISHED.some((c) => c.id === it.b))); if (i === 1) assert.ok(g.home.register.counts['points']! >= 1); if (i === 2) assert.ok(more.some((it) => BELONGINGS.some((c) => c.id === it.b))); if (i === 3) assert.equal(h.worn[0]!.s, 1);
  });
});

test('said at the board, and taken on the day', () => {
  const { g } = home(4); g.home.reading = true; void g;
  const l = leafOn(DATE, ALL), n = night(ready(), 5); n.run(0.2); n.g.home.reading = true; n.g.commands.pickNotice(LEAF); assert.equal(n.g.home.picked, LEAF);
  const s = n.kept(); assert.equal(s.picked, LEAF); assert.equal(leafTaken(s, DATE)!.seed, l.seed); assert.equal(goingOn(s, DATE).seed, l.seed); assert.equal(goingOn(s, '2026-12-24').run.leaf!.date, '2026-12-24'); assert.equal(goingOn(s).run.leaf, null, 'nobody knows what day it is');
  // Not before she has been out once.
  const first = night(newSave(0), 5); first.run(0.2); first.g.home.reading = true; first.g.commands.pickNotice(LEAF); assert.equal(first.g.home.picked, -1);
});

test('kept leniently: dates that are none and numbers that are too many are dropped', () => {
  const s = JSON.parse(JSON.stringify(ready())) as Record<string, unknown>; delete s.almanack; assert.deepEqual(readSave(JSON.stringify(s))!.almanack, {}); assert.equal(readSave(JSON.stringify(s))!.run.leaf, null);
  s.almanack = { [DATE]: [5, -3, 'x', 1e12], 'never': [1], '2026-02-30': [1], '2026-12-22': 7 }; assert.deepEqual(readSave(JSON.stringify(s))!.almanack, { [DATE]: [5, 0, 0, 99_999, 0].concat(new Array<number>(CLASS_COUNT - 5).fill(0)) });
  s.run = { leaf: { date: DATE, tally: [1e9, 'a'], pay: 'gold', own: 5 }, heavy: 9 }; const r = readSave(JSON.stringify(s))!.run; assert.deepEqual([r.leaf!.tally, r.leaf!.pay, r.leaf!.own.bag, r.leaf!.own.worn.length, r.heavy], [[9999, 0, 0, 0, 0], '', [], SLOT_COUNT, 3]);
  s.run = { leaf: { date: 'soon' } }; assert.equal(readSave(JSON.stringify(s))!.run.leaf, null);
});

test('the words: sixty lines, short, and no two saints alike', () => {
  assert.equal(SAINTS.length + ADVICE.length, 60); assert.equal(new Set([...SAINTS, ...ADVICE]).size, 60); for (const s of SAINTS) assert.ok(s.startsWith('St ') && s.length <= 34, s); for (const s of ADVICE) assert.ok(s.length <= 60 && /[.!?]$/.test(s), s);
  assert.ok(!/[\u2013\u2014]/.test(JSON.stringify([SAINTS, ADVICE, ALMANACK, LEAF_PAY_TEXT]))); assert.ok(Kind.bread === 0);
});

// ------------------------------------------------------------------------------ as a browser has it

const store = new Map<string, string>(); let reloads = 0, visits = 0;
const box = (m: Map<string, string>) => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }), page = () => ({ addEventListener() {}, hidden: false });
async function open(seed = 5, area = 0) {
  Object.assign(globalThis, { localStorage: box(store), sessionStorage: box(new Map()), window: page(), document: page(), addEventListener() {}, location: { href: 'http://x/', reload() { reloads++; }, replace() { reloads++; } } });
  const m = (await import(`../../src/engine/keep.ts?almanack${visits++}`)) as typeof import('../../src/engine/keep.ts'), s = m.load(false), r = night(s, seed, area), k = new m.Keeper(r.g); k.enter(); r.run(0.1); return { ...r, k };
}
test('through the browser\'s own storage: the board, the leaf, the last page, once more for nothing, and home', async () => {
  const kept = () => readSave(store.get(SAVE_KEY))!, l = leafOn(today(), ALL);
  const s = ready(); store.set(SAVE_KEY, JSON.stringify(s)); const a = await open(); assert.equal(a.g.level.state, 'ended'); a.g.commands.nextNight(LEAF); assert.equal(reloads, 1); assert.deepEqual([kept().seed, kept().run.leaf!.date], [l.seed, today()]);
  const b = await open(l.seed, l.area); b.candle(); b.k.now(); b.g.commands.goDown(); assert.equal(reloads, 1, 'there is no next stair'); const c = await open(l.seed, l.area); assert.equal(c.g.level.state, 'ended'); assert.ok(c.g.run.leaf!.counted);
  c.g.commands.restart(); assert.equal(kept().run.leaf!.tries, 1); const d = await open(l.seed, l.area); assert.equal(d.g.level.state, 'playing'); d.candle(); d.g.commands.nextNight(-1); assert.deepEqual([kept().run.leaf, kept().night, kept().worn], [null, 5, s.worn]); assert.equal(Object.keys(kept().almanack).length, 1);
});
