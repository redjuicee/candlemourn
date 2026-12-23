/** The Late House made better (docs/HOME.md, "Mended"): paying, when it stands there, what each gives, once and for good, and that nothing is in anybody's way. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Health, Transform as T } from '../../src/game/components.ts';
import { SITTING } from '../../src/game/data/nights.ts';
import { GIVES, GROWS, Mend, MEND_AT, MEND_COUNT, MEND_IDS, MENDS, PLATES } from '../../src/game/data/house.ts';
import { TRADE } from '../../src/game/data/home.ts';
import { bossPower, herLight, lessons, pennyShare } from '../../src/game/foes.ts';
import type { Game } from '../../src/game/game.ts';
import { NpcId } from '../../src/game/ids.ts';
import { strengthenPrice } from '../../src/game/keepsakes.ts';
import { asMended, built, delivered, hung, mend, paid, pending, priceOf, roomOf, savedFor, saveFor, stands } from '../../src/game/mending.ts';
import { refreshStats } from '../../src/game/player/state.ts';
import { remarkOf, said } from '../../src/game/remarks.ts';
import { deeper, newSave, nextNight, readSave, toSave, withClass, type Save } from '../../src/game/save.ts';
import { HOME } from '../../src/game/systems/home.ts';
import { VISIT } from '../../src/game/systems/visitor.ts';
import { restock, shelfLevel } from '../../src/game/systems/trade.ts';
import { stubPlaces, stubsWith } from '../../src/game/trade.ts';
import { looksIn, visited, visitOf } from '../../src/game/visitors.ts';
import { MENDED, MENDED_SAID, MEND_UI } from '../../src/game/words/mended.ts';
import { NOTICE_BOARD, DOOR, LECTERN } from '../../src/world/homespots.ts';
import { furnish, thingsOf, warmest, wantsMended } from '../../src/world/furnish.ts';
import { HOUSE } from '../../src/world/home.ts';
import { generate } from '../../src/world/gen.ts';
import { MENDED_PIECES, type Piece } from '../../src/world/kit.ts';
import { NavCore } from '../../src/world/navcore.ts';
import { night } from './night.ts';
import { home, thing } from './util.ts';

const STEPS = MEND_AT.reduce((n, m) => n + m.prices.length, 0);
/** A save with the house as `which` says. */
const saved = (which: string, more: Partial<Save> = {}): Save => { const a = asMended(which); return { ...newSave(0), night: 9, nightsDone: 8, candles: a.candles ?? [8, 0, 0, 0], register: a.register, ...more }; };
const at = (which: string, more: Partial<Save> = {}) => home(7, readSave(JSON.stringify(saved(which, more)))!).g;

test('sixteen things, each somebody\'s, about sixty thousand pennies for all of it; words for every step', () => {
  assert.equal(MEND_COUNT, 16); const all = MEND_AT.flatMap((m) => m.prices), sum = all.reduce((a, b) => a + b, 0);
  assert.ok(sum > 50_000 && sum < 70_000, `${sum}`); assert.ok(all.every((n) => n >= 300 && n <= 12_000 && n % 50 === 0));
  for (const id of MEND_IDS) {
    const m = MENDS[id], t = MENDED[id]; assert.ok(m.who >= 1 && m.who <= 4, id); assert.equal(t.length, m.prices.length, id); assert.equal(MENDED_SAID[id].length, 2 * m.prices.length, id);
    m.prices.forEach((p, i) => assert.ok(i === 0 || p > m.prices[i - 1]!));
    for (const s of t) { assert.ok(s.name.length <= 30, s.name); assert.ok(s.line.length <= 64, s.line); assert.ok(s.gives.length <= 66, s.gives); assert.match(s.line, /[.]$/); assert.match(s.gives, /[.]$/); }
    for (const s of MENDED_SAID[id]) assert.ok(s.length <= 70, s);
  }
  assert.ok(!/[\u2013\u2014]/.test(JSON.stringify([MENDED, MENDED_SAID, MEND_UI]))); const lines = MEND_IDS.flatMap((id) => MENDED_SAID[id]); assert.equal(new Set(lines).size, lines.length);
  assert.match(MENDED.cat[0]!.gives, /Nothing/);
});

test('it is paid for once, only in the house, for the price that was shown, and stands there on the evening after', () => {
  const { g, step } = home(); g.ps.pennies = 5000; const { counts } = g.home.register, i = Mend.table;
  assert.ok(!mend(g, i), 'not out there'); g.home.inside = true; assert.ok(!mend(g, i, 99), 'another price'); assert.ok(!mend(g, 99)); assert.ok(!mend(g, 0.5));
  const ear = g.events.reader(); g.commands.mend(i, MENDS.table.prices[0]!); g.commands.mend(i, MENDS.table.prices[0]!); step(2);
  assert.equal(g.ps.pennies, 5000 - 1200, 'a double press is one press'); assert.equal(paid(counts, i), 1); assert.ok(pending(counts, i)); assert.equal(stands(g, i), 0); assert.equal(priceOf(counts, i), 0, 'one thing at a time');
  let told = 0; while (ear.next()) if (g.events.type[ear.i] === Ev.Mended) { told++; assert.equal(g.events.c[ear.i], i); assert.equal(g.events.b[ear.i], 0); } assert.equal(told, 1);
  const s = readSave(JSON.stringify(toSave(g)))!; assert.equal(built(s.register.counts, i), 0, 'the same night, opened again');
  const other = withClass(s, 2); assert.equal(built(other.register.counts, i), 0);
  const n = nextNight(s); assert.equal(built(n.register.counts, i), 1); assert.equal(priceOf(n.register.counts, i), 4000); assert.equal(built(s.register.counts, i), 0, 'the old save is left alone');
  assert.equal(delivered(n.register.counts, 3), n.register.counts, 'nothing more to bring');
  g.ps.pennies = 10; assert.ok(!mend(g, Mend.cat)); assert.equal(g.ps.pennies, 10);
});

test('a night that was lost brings it all the same, and so does the next stair of a sitting', () => {
  const s = saved(''); s.register = { counts: { 'house.roof': 1, 'house.roof.on': 1 }, deeds: [] };
  assert.equal(built(nextNight({ ...s, run: { ...s.run, over: true } }).register.counts, Mend.roof), 1); assert.equal(built(deeper(s, 1, 5, 0).register.counts, Mend.roof), 1);
});

test('she sees it once, when she has come in, and whoever has that corner speaks of it, two lines and no more', () => {
  const s = saved(''); s.register.counts = { 'house.lamp': 1, 'house.lamp.on': 1 };
  const n = night(readSave(JSON.stringify(nextNight(s)))!), { g } = n; g.home.told = 99;
  n.run(2); const seen = n.saw(Ev.Mended); assert.equal(seen.length, 1); assert.equal(g.home.register.counts['house.lamp.new'], 0);
  n.run(2); assert.equal(n.saw(Ev.Mended).length, 0);
  const heard: string[] = []; for (let k = 0; k < 4; k++) { const r = remarkOf(g, NpcId.Bess, true); if (!r || !MENDED_SAID.lamp.includes(r.line)) break; heard.push(r.line); said(g, r.key, r.mark); }
  assert.deepEqual(heard, MENDED_SAID.lamp); const his = remarkOf(g, NpcId.Tobit, true); assert.ok(!his || !MENDED_SAID.lamp.includes(his.line));
});

test('what she saves for: one thing, taken off again by a second press, and gone when it is bought', () => {
  const { g } = home(); assert.equal(savedFor(g), -1); assert.ok(saveFor(g, Mend.clock)); assert.equal(savedFor(g), Mend.clock); saveFor(g, Mend.pot); assert.equal(savedFor(g), Mend.pot); saveFor(g, Mend.pot); assert.equal(savedFor(g), -1);
  saveFor(g, Mend.cat); g.ps.pennies = 300; g.home.inside = true; assert.ok(mend(g, Mend.cat)); assert.equal(savedFor(g), -1); assert.ok(!saveFor(g, Mend.cat)); assert.ok(!saveFor(g, 77)); assert.ok(!saveFor(g, 1.5));
});

test('what each gives, and nothing while it is only paid for', () => {
  const bare = at(''), hp = Health.max[bare.player]!, was = { hp, flame: bare.ps.flameMax, chrism: bare.ps.chrismMax, light: herLight(bare), keeper: bossPower(bare), learn: lessons(bare), pay: pennyShare(bare), stats: Array.from(bare.ps.stats), coat: 0 };
  const it = thing(bare, 1); refreshStats(bare); was.coat = strengthenPrice(it);
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ${b}`), one = (id: string) => at(id);
  let g: Game = one('roof'); assert.equal(Health.max[g.player], hp + 5);
  g = one('table'); assert.equal(stubsWith(g.home.trade.knacks, g.home.register.counts), SITTING.stubs + 1); assert.equal(stubPlaces(g), SITTING.stubs + 1); assert.equal(g.ps.flameMax, was.flame);
  { const knacks = new Array<number>(16).fill(0); const d = deeper(saved('table', { trade: { earned: 0, knacks } }), 0, 5, 0); assert.equal(d.run.stubs, SITTING.stubs + 1); assert.equal(readSave(JSON.stringify({ ...d, run: { ...d.run, stubs: SITTING.stubs + 2 } }))!.run.stubs, SITTING.stubs + 2, 'with One in the Pocket as well'); } g = one('table.2'); assert.equal(g.ps.flameMax, was.flame + 5);
  g = one('window'); near(herLight(g), was.light * 1.03); g = one('dresser'); near(lessons(g), was.learn * 1.03); g = one('sign'); near(pennyShare(g), was.pay * 1.02);
  g = one('garden'); assert.equal(g.ps.chrismMax, was.chrism + 1); const heals = Array.from(g.ps.stats); assert.deepEqual(heals, was.stats); g = one('garden.2'); assert.equal(g.ps.stats.reduce((a, b) => a + b, 0) - was.stats.reduce((a, b) => a + b, 0), GIVES.garden.heals);
  g = one('rug'); assert.equal(g.ps.stats.reduce((a, b) => a + b, 0) - was.stats.reduce((a, b) => a + b, 0), GIVES.rug.speed);
  g = one('pot'); assert.ok(Math.abs(strengthenPrice(it) / was.coat - 0.95) < 0.01); g = one('pot.2'); assert.ok(Math.abs(strengthenPrice(it) / was.coat - 0.9) < 0.01);
  g = at('pictures', { candles: [3, 1, 0, 0, 0] }); assert.equal(hung(g), 2); near(bossPower(g), was.keeper * 0.98); g = at('pictures', { candles: [1, 1, 1, 1, 0] }); assert.equal(hung(g), 5, 'everybody together hangs there as it did when there were four'); g = at('pictures', { candles: [1, 1, 1, 1, 2] }); assert.equal(hung(g), 6);
  // The cat.
  g = one('cat'); assert.deepEqual([Health.max[g.player], g.ps.flameMax, g.ps.chrismMax, herLight(g), bossPower(g), lessons(g), pennyShare(g), ...g.ps.stats], [hp, was.flame, was.chrism, was.light, was.keeper, was.learn, was.pay, ...was.stats]);
  // Still being made.
  g = home(7, readSave(JSON.stringify(saved('', { register: { counts: { 'house.roof': 1, 'house.roof.on': 1 }, deeds: [] } })))!).g; assert.equal(Health.max[g.player], hp);
});

test('the shelves: Bess one level better, Tobit one thing more for each case', () => {
  const plain = at(''), g = at('lamp,case.2'); restock(plain); restock(g);
  assert.equal(g.home.shelf[NpcId.Bess]!.length, TRADE.shelf[NpcId.Bess]!.length); assert.ok(g.home.shelf[NpcId.Bess]!.every((it) => it.level === shelfLevel(g) + 1));
  assert.equal(plain.home.shelf[NpcId.Tobit]!.length, 3); assert.equal(g.home.shelf[NpcId.Tobit]!.length, 5); assert.deepEqual(g.home.shelf[NpcId.Tobit]!.map((it) => it.level - shelfLevel(g)), [0, 0, 0, 2, 2]);
  assert.equal(readSave(JSON.stringify(toSave(g)))!.shelf[NpcId.Tobit]!.length, 5, 'and they are kept');
});

test('a bed: somebody every second evening, and something under the pillow, once', () => {
  let n = 0; for (let k = 2; k < 62; k++) if (looksIn(0, k, 2)) n++; assert.equal(n, 30);
  const g = at('bed.2'); let k = 2; while (!looksIn(0, k, 2)) k++; g.home.night = k; const v = visitOf(g), had = g.ps.pennies; assert.ok(v >= 0); visited(g, v); visited(g, v); assert.equal(g.ps.pennies, had + 40);
});

test('one more dish by the first lamp, a quicker clock, a longer bell', () => {
  const many = (which: string) => { const n = night(readSave(JSON.stringify(saved(which, { night: 3, nightsDone: 2 })))!); n.run(0.2); n.light(0); n.run(0.5); const at = n.g.run.offers.filter((o) => o.by === 0).length; n.light(1); n.run(0.5); return [at, n.g.run.offers.filter((o) => o.by === 1).length]; };
  assert.deepEqual(many(''), [3, 3]); assert.deepEqual(many('kettle'), [4, 3]);
  const pays = (which: string, seconds: number) => { const n = night(readSave(JSON.stringify(saved(which, { night: 3, nightsDone: 2 })))!); n.run(0.2); for (let i = 0; i < 3; i++) { n.light(i); n.run(0.1); } n.g.level.seconds = seconds; const had = n.g.ps.pennies; n.candle(); n.run(0.1); return n.g.ps.pennies - had; };
  const plain = pays('', 300); assert.equal(pays('clock', 300) - plain, 60); assert.equal(pays('clock', 700), pays('', 700));
  assert.ok(GIVES.bell.shield > 0 && GIVES.bell.shield <= 2 * HOME.shield);
});

test('the furniture: it comes and goes with what is paid for; plates, pictures, the garden and the cat', () => {
  const names = (which: string, more: Partial<Save> = {}) => thingsOf(roomOf(saved(which, more))).map((t) => t.p);
  assert.deepEqual(names('').sort(), ['house_boards', 'house_bucket']); assert.ok(!names('roof').includes('house_bucket')); assert.ok(!names('window').includes('house_boards')); assert.ok(names('window').includes('house_sill'));
  const plates = (deeds: number) => { const s = saved('dresser'); s.register.deeds = Array.from({ length: deeds }, (_, i) => `d${i}`); return thingsOf(roomOf(s)).filter((t) => t.p === 'house_plate').length; };
  assert.equal(plates(0), PLATES.first); assert.equal(plates(6), PLATES.first + 1); assert.equal(plates(600), PLATES.most);
  const hangs = (c: number[]) => names('pictures', { candles: c }).filter((p) => p.startsWith('house_picture')).length; assert.equal(hangs([1, 0, 0, 0]), 1); assert.equal(hangs([1, 2, 0, 3]), 3); assert.equal(hangs([1, 1, 1, 1]), 5);
  const s = saved(''); s.register.counts = { 'house.garden': 1, 'house.garden.on': 1 }; let n = nextNight(s); const grown: number[] = []; for (let k = 0; k < 7; k++) { grown.push(roomOf(n).grown); n = nextNight(n); } assert.deepEqual(grown, [0, 0, 1, 1, 2, 2, GROWS.heights - 1]);
  let last = ''; for (let k = 2; k < 40; k++) { const w = warmest(roomOf(saved('cat', { night: k }))), here = `${w.x} ${w.z}`; assert.notEqual(here, last, `night ${k}`); last = here; }
  // Every piece that can come is one the kit has, and all of the kit's are used.
  const used = new Set<string>(); for (let k = 2; k < 40; k++) for (const w of ['', 'all']) for (const p of names(w, { night: k, candles: [1, 1, 1, 1] })) used.add(p); used.add('house_sprouts');
  for (const p of MENDED_PIECES) assert.ok(used.has(p), p);
});

test('nothing is in anybody\'s way, bare or whole, and the rest of the level is as it was', () => {
  for (const seed of [1, 5, 9]) for (const which of ['', 'half', 'all']) for (let k = 0; k < 8; k += which === 'all' ? 1 : 8) {
    const before = generate(seed), d = furnish(generate(seed), roomOf(saved(which, { night: 9 + k }))), h = d.home!, ox = h.mat.x - DOOR.x, oz = h.mat.z - 1.35, nav = new NavCore(d), say = (s: string) => `${which || 'bare'}, seed ${seed}, evening ${k}: ${s}`, out = new Float32Array(2);
    nav.flood(h.mat.x, h.mat.z); const from = (x: number, z: number) => nav.follow(x, z, out);
    assert.ok(nav.free(h.mat.x, h.mat.z, 0.5), say('mat')); assert.ok(nav.free(h.coats.x, h.coats.z, 0.4) && from(h.coats.x, h.coats.z) > 0, say('coats'));
    for (let n = 1; n <= 4; n++) { const s = h.stand[n]!; assert.ok(nav.free(s.x, s.z, 0.45), say(`stand ${n}`)); assert.ok(from(s.x, s.z) > 0, say(`${n} out of reach`)); }
    for (const [x, z, what] of [[LECTERN.x, LECTERN.z + 0.95, 'book'], [DOOR.x - 0.45, 1.75, 'board'], [DOOR.x, 0.72, 'door'], [DOOR.x + VISIT.x - 0.7, VISIT.z, 'visitor']] as const) { assert.ok(nav.free(ox + x, oz + z, 0.42), say(what)); assert.ok(from(ox + x, oz + z) > 0, say(`${what} out of reach`)); }
    // Nobody and nothing that can be clicked has furniture standing in it, or right between it and the camera.
    const spots = [...h.people.slice(1).map((p) => [p.x - ox, p.z - oz] as const), [LECTERN.x, LECTERN.z] as const, [NOTICE_BOARD.x, NOTICE_BOARD.z] as const, [DOOR.x + VISIT.x, VISIT.z] as const];
    for (const t of thingsOf(roomOf(saved(which, { night: 9 + k })))) for (const [x, z] of spots) if (/table|chair|bed|tall|dips|bucket|dresser/.test(t.p)) assert.ok(Math.hypot(t.x - x, t.z - z) > 0.55, say(`${t.p} on ${x} ${z}`));
    // The abbey, its doors and its lamps are untouched.
    assert.deepEqual(d.tile, before.tile); assert.deepEqual(d.blocked, before.blocked); assert.deepEqual(h.doors, before.home!.doors); assert.equal(wantsMended(d), which !== ''); assert.deepEqual(d.pieceNames.slice(0, before.pieceNames.length), before.pieceNames); assert.ok(d.pieceNames.length < 256);
    const far = (e: typeof d) => { let n = 0; for (let i = 0; i < e.pieces.count; i++) if (e.pieces.x[i]! < ox - 2 || e.pieces.z[i]! < oz - 2 || e.pieces.x[i]! > ox + HOUSE.w + 5 || e.pieces.z[i]! > oz + HOUSE.d + 2) n++; return n; }; assert.equal(far(d), far(before), say('the abbey'));
    const count = (p: Piece) => { let n = 0; for (let i = 0; i < d.pieces.count; i++) if (d.pieceNames[d.pieces.piece[i]!] === p && d.pieces.x[i]! > ox && d.pieces.z[i]! > oz && d.pieces.x[i]! < ox + HOUSE.w && d.pieces.z[i]! < oz + HOUSE.d) n++; return n; }; if (which === 'all') { assert.equal(count('table_laid'), 0); assert.equal(count('kettle'), 0); assert.equal(count('house_table'), 1); }
  }
  assert.equal(STEPS, 21); assert.ok(T);
});
