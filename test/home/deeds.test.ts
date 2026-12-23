/** The register: what is counted, what a finished deed gives, once and for good, and that every one of them can be done. */
import { HOW_MANY } from '../../src/game/askedafter.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_WAYS } from '../../src/game/data/ways.ts';
import { Ev } from '../../src/core/events.ts';
import { Health } from '../../src/game/components.ts';
import { BEST, NOTICE_OPEN, TOLD, TOLD_BY } from '../../src/game/data/notice.ts';
import { BY_CLASS, C, CHAPTER_IDS, CONDITION_COUNTS, DEED_AT, DEED_NIGHT, DEED_ROWS, DEEDS, DEEDS_NOTICE, DEEDS_SNOW, FOUND_COUNTS, KIND_NEEDS, TRAIT_COUNTS } from '../../src/game/data/deeds.ts';
import { HAPPEN_COUNTS } from '../../src/game/data/happenings.ts';
import { Kind, KINDNESS_IDS, kindFor, HEAVY_IDS } from '../../src/game/data/nights.ts';
import type { Game } from '../../src/game/game.ts';
import { spawnEnemy } from '../../src/game/enemies/index.ts';
import { CLASS_COUNT, ClassId, ModelId, NpcId, Rarity, ROUND_OPEN } from '../../src/game/ids.ts';
import { CANDLE_IDS, count, KILL_IDS, kindOpen } from '../../src/game/register.ts';
import { newSave, nextNight, readSave, withClass } from '../../src/game/save.ts';
import { FRIENDS } from '../../src/game/data/company.ts';
import { MEND_COUNTS } from '../../src/game/data/house.ts';
import { have, isDone, total } from '../../src/game/systems/deeds.ts';
import { offer } from '../../src/game/systems/kindness.ts';
import { CHAPTERS, DEEDS_SNOW_TEXT, DEEDS_TEXT } from '../../src/game/words/deeds.ts';
import { points } from '../../src/game/trade.ts';
import { night, savedNight } from './night.ts';
import { leafOn } from '../../src/game/almanack.ts';
import { thing } from './util.ts';

const at = (id: string) => DEED_AT.get(id)!, done = (g: Game, id: string) => isDone(g, at(id));

test('about seventy deeds in six chapters: words for each, short and plain, and steps that grow', () => {
  assert.deepEqual(Object.keys(CHAPTERS), [...CHAPTER_IDS]); assert.deepEqual(Object.keys(DEEDS_TEXT).sort(), DEED_ROWS.map((r) => r.id).sort());
  assert.ok(DEED_ROWS.length >= 55 && DEEDS.length <= (NOTICE_OPEN ? 185 + DEEDS_NOTICE.length : 185), `${DEED_ROWS.length} rows, ${DEEDS.length} steps`); assert.equal(new Set(DEEDS.map((d) => d.id)).size, DEEDS.length);
  assert.equal(new Set(Object.values(DEEDS_TEXT).map((t) => t.name)).size, DEED_ROWS.length);
  for (const [id, t] of Object.entries(DEEDS_TEXT)) { assert.ok(t.name.length <= 32, t.name); assert.ok(t.line.length <= 58, t.line); assert.match(t.line, /\.$/, id); }
  assert.ok(!/[\u2013\u2014]/.test(JSON.stringify([DEEDS_TEXT, CHAPTERS])), 'a dash');
  for (const c of CHAPTER_IDS) assert.ok(DEED_ROWS.filter((r) => r.chapter === c).length >= 7, c);
  for (const r of DEED_ROWS) {
    r.steps.forEach(([need], i) => { assert.ok(need > 0 && (i === 0 || need > r.steps[i - 1]![0]), r.id); if (r.each) assert.ok(need <= r.of.length, `${r.id} asks for more than there are`); });
    assert.ok(r.id.length + 6 <= 40, r.id);
  }
  // Two for a point were too few to notice, twenty would be a second trade.
  const pay = (p: string) => DEEDS.filter((d) => d.pay === p).length; assert.ok(pay('point') >= 7 && pay('point') <= 12, `${pay('point')} points`); assert.ok(pay('thing') >= 10);
});

test('the Round has five of its own, written down only from the day it is open', () => {
  assert.equal(DEEDS_SNOW.length, 5); assert.deepEqual(DEEDS_SNOW.map((r) => r.id), Object.keys(DEEDS_SNOW_TEXT)); const known = new Set<string>([...Object.values(C), ...KILL_IDS, 'candles.snow']);
  for (const r of DEEDS_SNOW) { assert.equal(r.area, 4); assert.equal(DEED_ROWS.includes(r), ROUND_OPEN); for (const id of r.of) assert.ok(known.has(id), id); }
  for (const t of Object.values(DEEDS_SNOW_TEXT)) { assert.ok(t.name.length <= 32 && t.line.length <= 58, t.name); assert.ok(!DEED_ROWS.some((r) => !DEEDS_SNOW.includes(r) && DEEDS_TEXT[r.id]!.name === t.name)); }
});

test('nothing is asked for that nobody counts', () => {
  const later = ['kill.gleaner', 'kill.crowman', 'kill.mower'];
  const known = new Set<string>([TOLD, BEST, ...TOLD_BY, FRIENDS, ...Object.values(C), ...KILL_IDS, ...CANDLE_IDS, ...TRAIT_COUNTS, ...CONDITION_COUNTS, ...Object.values(FOUND_COUNTS), ...KINDNESS_IDS.map((k) => `kindness.${k}`), ...BY_CLASS.flatMap((c) => Object.values(c)), 'lamps', 'remembered', 'pennies', 'notices', 'sittings', 'deaths', 'found.cherished', HOW_MANY, ...HAPPEN_COUNTS, ...HEAVY_IDS, ...ALL_WAYS, ...MEND_COUNTS, ...later]);
  for (const r of DEED_ROWS) for (const id of r.of) assert.ok(known.has(id), `${r.id}: ${id}`);
});

test('a night, from the first stair to the candle: a few are done by it, more are nearly done, each is paid once and kept', () => {
  const n = night(null, 5), { g } = n; n.news.next();
  n.run(0.5); assert.deepEqual(g.home.register.deeds, [], 'nothing for nothing');
  for (let i = 0; i < 3; i++) n.light(i); for (let k = 0; k < 10; k++) { n.calm(); n.run(0.3); } n.candle(); n.run(1);
  const d = g.home.register.deeds, told = n.saw(Ev.Deed); assert.equal(told.length, d.length); assert.equal(new Set(d).size, d.length);
  assert.ok(done(g, 'abbey') && done(g, 'mourner.candle') && done(g, 'whole') && done(g, 'dry') && done(g, 'atOnce'), d.join());
  assert.equal(g.home.register.counts['points'], 1); assert.equal(points(g).all, 1 + 1 + (g.home.trade.earned >= 400 ? 1 : 0));
  assert.equal(g.home.register.counts[DEED_NIGHT[at('abbey')]!], 10);
  const close = DEEDS.filter((q, i) => !done(g, q.id) && have(g, i) >= q.need / 2 && (q.step === 0 || done(g, DEEDS[i - 1]!.id))); assert.ok(close.length >= 6, `only ${close.map((c) => c.id)}`);
  // The page is closed and opened, another night begins: nothing is paid again, nothing is lost.
  const kept = n.kept(), pennies = g.ps.pennies, m = night(kept, 5); m.run(6); assert.deepEqual(m.g.home.register.deeds, d); assert.equal(m.g.ps.pennies, pennies);
  const next = night(readSave(JSON.stringify(nextNight(kept))), 6); next.run(6); assert.deepEqual(next.g.home.register.deeds, d); assert.equal(total(next.g, DEED_ROWS[0]!), 1);
});

test('what each kind of pay is: pennies, a point, something cherished for the cupboard, a kindness from now on', () => {
  const n = night(savedNight(3), 5), { g } = n; n.run(6); const { register } = g.home, purse = g.ps.pennies;
  count(g, 'kill.tallowed_a', 60); count(g, 'kill.tallowed_b', 45); n.run(6); assert.ok(done(g, 'tallowed') && !done(g, 'tallowed.2')); assert.equal(g.ps.pennies, purse + 40);
  const pts = points(g).all; count(g, 'pennies', 10_000); n.run(6); assert.ok(done(g, 'pennies') && done(g, 'pennies.2')); assert.equal(points(g).all, pts + 1);
  assert.equal(g.ps.stash.length, 0); count(g, 'kill.tollman', 50); n.run(6); assert.equal(g.ps.stash.length, 1); const it = g.ps.stash[0]!; assert.equal(it.rarity, Rarity.Cherished); assert.equal(register.counts[FOUND_COUNTS[it.base]!], 1);
  // No room anywhere: it lies in the bundle, and nothing else is lost.
  while (g.ps.stash.length < g.ps.stashMax) g.ps.stash.push(thing(g, 0)); while (g.ps.bag.length < g.ps.bagMax) g.ps.bag.push(thing(g, 1));
  g.home.longest = 5; n.run(6); assert.ok(done(g, 'deepest.2')); assert.equal(g.home.bundle?.items.length, 1);
  assert.equal(kindOpen(g, Kind.dog), false); count(g, 'kill.wickhound', 40); n.run(6); assert.equal(kindOpen(g, Kind.dog), true);
});

test('the first steps are pocket money: what the first two nights can bring by deeds is less than what one of them earns; the late ones pay', () => {
  const early = DEEDS.filter((d) => d.step === 0 && typeof d.pay === 'number'), late = DEEDS.filter((d) => d.step > 0 && typeof d.pay === 'number'), mean = (l: typeof early) => l.reduce((n, d) => n + (d.pay as number), 0) / l.length;
  assert.ok(mean(early) < 160, `${mean(early)}`); assert.ok(mean(late) > 400, `${mean(late)}`);
  const n = night(null, 5), { g } = n; n.run(0.5); for (let i = 0; i < 3; i++) n.light(i); n.candle(); n.run(1);
  const got = DEEDS.reduce((a, d) => a + (typeof d.pay === 'number' && done(g, d.id) ? d.pay : 0), 0); assert.ok(got > 100 && got < 600, `${got} pennies from deeds in a first night`);
});

test('a kindness that waits for a deed is on no dish until then, and the rest are plenty', () => {
  const waits = KIND_NEEDS.map((d, k) => (d ? k : -1)).filter((k) => k >= 0); assert.equal(waits.length, 7); assert.ok(waits.every((k) => kindFor(k) < 0));
  const n = night(null, 5), { g } = n, seen = new Set<number>(), all = (rounds: number) => { for (let i = 0; i < rounds; i++) { g.run.offers = []; offer(g, g.dungeon.start.x, g.dungeon.start.z, -1, 6, 1); for (const o of g.run.offers) seen.add(o.kind); } };
  all(150); assert.ok(waits.every((k) => !seen.has(k))); assert.ok(seen.size >= 29, String(seen.size));
  g.home.register.deeds.push(...new Set(KIND_NEEDS.filter((d) => d))); all(400); for (const k of waits) assert.ok(seen.has(k), KINDNESS_IDS[k]);
});

test('at the Ferry School: ropes, a bell that was stopped, the dog, a lamp with no hand on her, and every light in one sitting', () => {
  const n = night(savedNight(4), 5, 3), { g } = n, c = g.home.register.counts, ev = g.events, p = g.player; n.leave(); n.run(0.1); g.run.area = 3;
  const slate = spawnEnemy(g, ModelId.Slate, n.d.start.x + 2, n.d.start.z, 0, -1, 'idle', 1), monitor = spawnEnemy(g, ModelId.Monitor, n.d.start.x + 3, n.d.start.z, 0, -1, 'idle', 1);
  const bell = (rings: boolean) => { ev.w[ev.emit(Ev.HandBell, monitor, -1, 0, 0, 0, 0, 8)] = 0.9; n.run(0.5); if (rings) ev.emit(Ev.HandBell, monitor, 3, 1, 0, 0, 0, 8); n.run(1); };
  bell(true); assert.equal(c[C.bellStopped], undefined); bell(false); assert.equal(c[C.bellStopped], 1); n.run(3); assert.equal(c[C.bellStopped], 1);
  ev.emit(Ev.Fetched, monitor, 0, 0); ev.emit(Ev.Fetched, monitor, 0, 1); n.run(0.1); assert.equal(c[C.fetched], 1);
  const lamp = (seen: number, hands: number) => { for (let i = 0; i < seen; i++) ev.emit(Ev.Death, slate, -1, 0); for (let i = 0; i < hands; i++) ev.emit(Ev.Hit, p, slate, 0, 0, 0, 0, 7); n.run(0.05); ev.emit(Ev.BrazierLit, p, -1, 0, 0, 0, 0); n.run(0.05); };
  lamp(2, 0); assert.equal(c[C.slateFree], undefined, 'there was hardly anybody there'); lamp(9, 1); assert.equal(c[C.slateFree], undefined, 'one hand is one too many'); lamp(9, 0); assert.equal(c[C.slateFree], 1);
  // One light after another, in whatever order the stairs lead.
  for (const [depth, area] of [[0, 3], [1, 0], [2, 0], [3, 1], [4, 4], [5, 2]] as const) { g.run.depth = depth; g.run.area = area; ev.emit(Ev.BossDead, -1); n.run(0.1); assert.equal(c[C.allFour], depth === 5 ? 1 : undefined, `${depth}`); }
  g.run.depth = 0; g.run.area = 2; ev.emit(Ev.BossDead, -1); n.run(0.1); assert.equal(c[C.allFour], 1);
});

test('how a candle was put out: without going out, without a drop, on the last stub, with next to nothing left', () => {
  const s = savedNight(4); s.run.depth = 3; s.run.stubs = 1; const n = night(s, 5), { g } = n, c = g.home.register.counts;
  n.leave(); Health.hp[g.player] = Health.max[g.player]! * 0.5; g.commands.leave(); g.input.pressed |= 128; n.run(0.5); g.input.pressed = 0;
  g.events.emit(Ev.Heal, g.player, -1, 8, 0, 0, 0, 10); n.run(0.1);
  Health.hp[g.player] = 5; g.level.seconds = 300; g.events.emit(Ev.BossDead, -1); n.run(0.2);
  assert.equal(c[C.whole], 1); assert.equal(c[C.dry], undefined, 'she drank'); assert.equal(c[C.lastStub], 1); assert.equal(c[C.thread], 1); assert.equal(c[C.quick], 1); assert.ok(done(g, 'lastStub') && done(g, 'thread') && !done(g, 'dry'), 'looked at at once');
  const o = night(savedNight(2), 5); o.run(0.2); o.leave(); o.fall(); o.run(0.1); assert.ok(o.g.home.register.counts[C.wentOut]); o.g.events.emit(Ev.BossDead, -1); o.run(0.2); assert.equal(o.g.home.register.counts[C.whole], undefined);
});

test('an old save has done what it has done: candles, nights and evenings count from the start', () => {
  const s = savedNight(6); s.told = 3; s.others[2] = { ...savedNight(4, null, 2) }; s.others[2]!.longest = 4; s.trade.earned = 3000;
  const n = night(readSave(JSON.stringify(s)), 5), { g } = n; n.run(8);
  for (const id of ['abbey', 'abbey.2', 'mourner.candle', 'sexton.candle', 'funeral', 'evenings', 'nights', 'deepest', 'years']) assert.ok(done(g, id), id);
  assert.ok(!done(g, 'ringer.candle')); assert.ok(!done(g, 'eater.candle')); assert.equal(CLASS_COUNT, 6);
});

test('trade at the house is counted where it is done, and only when it is done', () => {
  const n = night(savedNight(2), 5), { g } = n, c = g.home.register.counts; n.run(0.2); g.ps.pennies = 9000; g.home.inside = true;
  const beside = (who: number, f: () => void) => { const h = g.dungeon.home!.stand[who]!; n.go(h.x, h.z); g.home.talking = who; f(); n.run(0.05); };
  beside(NpcId.Bess, () => { g.commands.buy(NpcId.Bess, 0); g.commands.buy(NpcId.Bess, 99); }); assert.equal(c[C.bought], 1);
  beside(NpcId.Bess, () => { g.commands.sell(0); }); assert.equal(c[C.sold], 1);
  g.ps.equipped[0] = thing(g, 0); for (let i = 0; i < 5; i++) beside(NpcId.Maud, () => { g.commands.strengthen(1, 0); }); assert.equal(c[C.strengthened], 5); assert.equal(c[C.fiveCoats], 1);
});

test('a night with a leaf of the almanack is not one of her nights, also when somebody else goes out after it', () => {
  const s = withClass({ ...newSave(ClassId.Mourner), night: 3, nightsDone: 2, candles: [2, 0, 0, 0, 0] }, ClassId.Mourner), out = { ...nextNight({ ...s, nightsDone: 3 }, null, leafOn('2026-12-20', s.candles)) };
  const done = { ...out, nightsDone: out.night }, { g } = night(withClass(done, ClassId.Teller));
  assert.equal(out.night, 4); assert.equal(g.ps.cls, ClassId.Teller); assert.equal(g.home.register.counts[C.night], 3);
});
