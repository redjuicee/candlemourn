/** Asked After: who is on the slip, who is there, what each of the fifteen does that nobody else does, and what they leave. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { forced, FOUND_IDS, goOut, HOW_MANY, onSlip, OUT, PAID, placeOf, SLIP, whoTonight } from '../../src/game/askedafter.ts';
import { Brain, Corpse, Fighter, Health, Model, Transform } from '../../src/game/components.ts';
import { ASKED, ASKED_PAY, EACH, Quirk, QUIRKS } from '../../src/game/data/asked.ts';
import { ASKED_GIFTS, TWO_IN_ONE } from '../../src/game/data/askedgifts.ts';
import { CAME_LATER } from '../../src/game/data/finds.ts';
import { wake } from '../../src/game/enemies/index.ts';
import { S } from '../../src/game/enemies/mind.ts';
import { STEP } from '../../src/game/game.ts';
import { conditionIn, CONDITIONS } from '../../src/game/words/nights.ts';
import { AREA_COUNT, CLASS_COUNT, NpcId, Rarity } from '../../src/game/ids.ts';
import { treasuresOf } from '../../src/game/keepsakes.ts';
import { refreshStats } from '../../src/game/player/state.ts';
import { remarkOf, said } from '../../src/game/remarks.ts';
import { Simulation } from '../../src/game/run.ts';
import { nextNight, withClass, type Save } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { AskedNews, tonightsOne as ONE } from '../../src/game/systems/asked.ts';
import { systems } from '../../src/game/systems.ts';
import { CHERISHED, findItem, NPC_KEYS } from '../../src/game/text.ts';
import { ASKED_TEXT, ASKED_UI } from '../../src/game/words/asked.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { night, savedNight } from './night.ts';

const after = (n: number, open = 5): Save => { const s = savedNight(n); s.candles = [2, 1, 1, 1, 1].map((v, a) => (a < open ? v : 0)); return s; };
/** The night of one of them, with her beside them and nobody else about. */
function meet(who: number, save = after(8), seed = 5) {
  save.run.area = placeOf(who); save.register.counts[OUT[0]!] = who + 1;
  const r = night(save, seed, placeOf(who)), { g } = r; r.leave(); g.ps.godMode = true;
  const beside = () => { r.go(ONE.x, ONE.z); r.run(0.3); const e = g.world.deref(ONE.e); for (const o of r.foes()) if (o !== e) r.finish(o); return e; };
  let e = beside(); assert.ok(e >= 0, ASKED[who]!.id); wake(g, e, 0);
  // Grace Hallam throws, and stands still for whoever looks at her from near: some steps away.
  if (who === 11) { const to = new Float32Array(2); for (let i = 0; i < 24; i++) { const a = i * 0.7; if (g.nav.nearestFree(ONE.x + Math.sin(a) * 6, ONE.z + Math.cos(a) * 6, 0.5, to) && Math.hypot(to[0]! - ONE.x, to[1]! - ONE.z) > 5 && g.nav.lineClear(ONE.x, ONE.z, to[0]!, to[1]!, 0.4)) { r.go(to[0]!, to[1]!); break; } } }
  return { ...r, r, e: () => (e = ONE.e ? g.world.deref(ONE.e) : -1), counts: g.home.register.counts, beside };
}

test('fifteen of them, three to a place, each with something nobody else does; and the words fit', () => {
  assert.equal(ASKED.length, AREA_COUNT * EACH); assert.equal(new Set(ASKED.map((a) => a.quirk)).size, 15); assert.equal(ASKED_TEXT.length, 15); assert.equal(new Set(ASKED_TEXT.map((t) => t.name)).size, 15);
  for (const t of ASKED_TEXT) { assert.match(t.line, /^who /); assert.ok(t.line.length <= 62 && !t.line.endsWith('.'), t.line); assert.ok(t.slip.length <= 120, t.slip); assert.ok(t.does.length <= 70, t.does); assert.ok(t.after.length <= 140, t.after); }
  assert.equal([...ASKED_TEXT.flatMap((t) => Object.values(t)), ...Object.values(ASKED_UI)].filter((s) => /[\u2013\u2014]/.test(s)).length, 0);
  for (const k of NPC_KEYS) assert.ok(ASKED_TEXT.filter((t) => t.by === k).length >= 3, k);
});

test('what they leave is had nowhere else, by everybody, and does something', () => {
  assert.equal(new Set(ASKED_GIFTS).size, 15);
  for (const id of ASKED_GIFTS) {
    const b = CHERISHED.find((c) => c.id === id)!; assert.ok(b && !b.for, id); assert.ok(b.effect in TWO_IN_ONE || (CAME_LATER as readonly string[]).includes(b.effect), id);
    for (let c = 0; c < CLASS_COUNT; c++) assert.ok(!treasuresOf(c).includes(b), id);
  }
});

test('a night with nobody there is the night it always was, step for step', () => {
  const play = (list: typeof systems) => {
    const d = generate(9, 0), g = newGame(d, createLocalNav(d), 9, savedNight(2)), sim = new Simulation(g, list); sim.init(); g.home.inside = false; g.ps.godMode = true;
    const l = d.lamps[0]!; Transform.x[g.player] = Transform.px[g.player] = l.x + 1.5; Transform.z[g.player] = Transform.pz[g.player] = l.z;
    let sum = 0; for (let i = 0; i < 900; i++) { sim.step(STEP); for (let e = 0; e < 400; e++) sum = (Math.imul(sum, 31) + Math.round(Transform.x[e]! * 1000) + Math.round(Transform.z[e]! * 1000) * 7 + Brain.state[e]!) | 0; }
    const out = [sum, g.events.head, g.rng.next(), Object.keys(g.home.register.counts).filter((k) => k.startsWith('asked')).length]; g.world.reset(); return out;
  };
  const a = play(systems.filter((s) => s.name !== 'asked')), b = play(systems); assert.deepEqual(b, a); assert.equal(b[3], 0); assert.equal(ONE.who, -1);
});

test('the slip: from the second candle, of a place that is open, and whoever goes there finds them', () => {
  const none = night(savedNight(2)); assert.equal(onSlip(none.g), -1); assert.ok(!(SLIP[0]! in none.g.home.register.counts));
  const seen = new Set<number>(); for (let n = 3; n < 15; n++) { const r = night(after(n, 1), 5); r.run(0.05); const who = onSlip(r.g); assert.ok(who >= 0 && who < 2 * EACH, `${who}`); seen.add(who); } assert.ok(seen.size > 2);
  assert.deepEqual(goOut({ [SLIP[0]!]: 5, x: 1 }, 1, 0), { [OUT[0]!]: 5, x: 1 }); assert.deepEqual(goOut({ [SLIP[0]!]: 5, x: 1 }, 0, 0), { x: 1 }); const c = { x: 1 }; assert.equal(goOut(c, 0, 0), c);
  // Not again on the same night, not further down a sitting, not on the almanack's.
  const m = meet(4); assert.equal(whoTonight(m.g), 4); m.g.run.depth = 1; assert.equal(whoTonight(m.g), -1); m.g.run.depth = 0; m.counts[PAID[0]!] = m.g.home.night; assert.equal(whoTonight(m.g), -1);
  // One nobody mentioned, now and then, and the same one for the same night.
  let some = 0; const plain = night(after(9)); delete plain.g.home.register.counts[OUT[0]!]; for (let n = 1; n <= 200; n++) { plain.g.home.night = n; const who = whoTonight(plain.g); assert.equal(who, whoTonight(plain.g)); if (who >= 0) { some++; assert.equal(placeOf(who), 0); } } assert.ok(some > 20 && some < 65, `${some}`);
  forced.who = 7; try { plain.g.run.area = 2; assert.equal(whoTonight(plain.g), 7); plain.g.run.area = 1; assert.equal(whoTonight(plain.g), -1); } finally { forced.who = -1; }
});

test('each of them: met, does what only they do, is found, leaves their thing once, and is talked about the next evening', () => {
  for (let who = 0; who < ASKED.length; who++) {
    const m = meet(who), { g, counts } = m, id = ASKED[who]!.id, news: number[] = [], shapes = new Set<number>(), read = g.events.reader(); let own = 0;
    const listen = () => { while (read.next()) { const i = read.i; if (g.events.type[i] === Ev.Asked) { assert.equal(g.events.v[i], who); news.push(g.events.c[i]!); } if (g.events.type[i] === Ev.Telegraph && g.events.a[i] === m.e() && g.events.b[i] !== undefined) { shapes.add(g.events.c[i]!); own++; } } };
    m.run(8, listen); assert.ok(news.includes(AskedNews.Met), `${id} met`); assert.ok(own > 0, `${id} strikes`);
    const bag = g.ps.bag.length + g.ps.stash.length, pennies = g.ps.pennies;
    for (let n = 0; n < 400 && !ONE.over; n++) { const e = m.e(); if (e >= 0 && !g.world.has(e, Corpse)) { Health.hp[e] = Math.min(Health.hp[e]!, Math.max(0.02, Health.hp[e]! / Health.max[e]! - 0.1) * Health.max[e]!); if (Health.hp[e]! / Health.max[e]! < 0.12) m.finish(e); else if (Math.hypot(Transform.x[e]! - Transform.x[g.player]!, Transform.z[e]! - Transform.z[g.player]!) > 8) m.go(Transform.x[e]! + 1, Transform.z[e]!); } m.run(0.25, listen); }
    m.run(0.1, listen); assert.ok(ONE.over && news.at(-1) === AskedNews.Found, `${id} found: ${news}`); assert.equal(counts[FOUND_IDS[who]!], 1); assert.equal(counts[HOW_MANY], 1); assert.ok(g.ps.pennies > pennies);
    if (ASKED[who]!.quirk === Quirk.comesBack) assert.ok(news.includes(AskedNews.Back)); if (ASKED[who]!.quirk === Quirk.walksOff) assert.ok(news.includes(AskedNews.On));
    assert.ok(g.ps.bag.length + g.ps.stash.length > bag); assert.equal(ONE.gift!.base, ASKED_GIFTS[who]); assert.equal(ONE.gift!.rarity, Rarity.Cherished);
    // In a save and out of it again: the thing, how often, and nobody there a second time tonight.
    const s = m.kept(); assert.equal(s.register.counts[FOUND_IDS[who]!], 1); const again = night(s, 5, placeOf(who)); assert.equal(ONE.who, -1); assert.ok([...again.g.ps.bag, ...again.g.ps.stash].some((it) => it.base === ASKED_GIFTS[who]));
    const npc = NpcId[({ ida: 'Ida', bess: 'Bess', tobit: 'Tobit', maud: 'Maud' } as const)[ASKED_TEXT[who]!.by]], talk = (h: typeof g) => { const out: string[] = []; for (let r = remarkOf(h, npc, true); r && out.length < 60; r = remarkOf(h, npc, true)) { out.push(r.line); said(h, r.key, r.mark); } return out; };
    assert.ok(!talk(again.g).includes(ASKED_TEXT[who]!.after), 'not the same night'); again.g.home.night++; assert.ok(talk(again.g).includes(ASKED_TEXT[who]!.after), id); assert.ok(!talk(again.g).includes(ASKED_TEXT[who]!.after));
  }
});

test('a second time there are pennies and years, and not another of the same', () => {
  const save = after(8); save.register.counts[FOUND_IDS[9]!] = 1; save.register.counts[HOW_MANY] = 1; const m = meet(9, save), earned = m.g.home.trade.earned; m.finish(m.e()); m.run(0.2);
  assert.equal(m.counts[FOUND_IDS[9]!], 2); assert.equal(m.counts[HOW_MANY], 1); assert.equal(ONE.gift, null); assert.ok(m.g.home.trade.earned > earned);
});

test('she goes out, and they are still there with half of what was taken from them', () => {
  const m = meet(10), e = m.e(), max = Health.max[e]!; m.run(1); Health.hp[e] = max * 0.4; const at = Health.hp[e]!; m.fall(); m.run(0.1); assert.ok(Math.abs(Health.hp[e]! - (at + (max - at) * ASKED_PAY.mends)) < max * 0.02); assert.equal(m.e(), e); assert.ok(!ONE.over);
});

test('the gate only gives from behind, three of her cover for each other, and the drawer gives back', () => {
  { const m = meet(5), e = m.e(); m.run(1); Brain.state[e] = S.Hunt; const x = Transform.x[e]!, z = Transform.z[e]!, r = Transform.rot[e]!; m.go(x + Math.sin(r) * 2, z + Math.cos(r) * 2); m.run(STEP); assert.ok(Math.abs(Health.armor[e]! - QUIRKS.gate.armor) < 1e-6); const f = Transform.rot[e]!; m.go(x - Math.sin(f) * 2, z - Math.cos(f) * 2); m.run(STEP); assert.ok(Health.armor[e]! < 0.4); }
  { const m = meet(6), e = m.e(); m.run(1); Health.hp[e] = Health.max[e]! * 0.7; m.run(0.1); const two = m.foes().filter((o) => o !== e && Model.id[o] === Model.id[e]); assert.equal(two.length, 2); m.run(0.1); assert.ok(Math.abs(Health.armor[e]! - QUIRKS.three.armor) < 1e-6); for (const o of two) m.finish(o); m.run(0.1); assert.ok(Health.armor[e]! < 0.4); assert.ok(Fighter.power[e]! > 0); }
  { const m = meet(11), { ps } = m.g; ps.godMode = false; let took = false; m.run(25, () => { Health.hp[m.p] = Health.max[m.p]!; if (ONE.held > 0) took = true; }); assert.ok(took, 'took one'); const had = ps.chrism, held = ONE.held; m.finish(m.e()); m.run(0.1); assert.equal(ps.chrism, had + held); }
});

test('up the lane: close beside her nothing happens, the lamps between come second, and the coat hangs open', () => {
  // Eunice Hobb: at her side all the way nothing of hers lands; six metres off it does. She goes along while she does it.
  for (const near of [true, false]) {
    const m = meet(12), { g } = m, e = m.e(), read = g.events.reader(); let hurt = 0, steps = 0, x0 = 0, z0 = 0, far = 0; g.ps.godMode = false; ONE.due = g.time + 0.4;
    m.run(QUIRKS.arm.warn + QUIRKS.arm.then * 2 + 1.2, () => {
      Health.hp[m.p] = Health.max[m.p]!; for (const o of m.foes()) if (o !== e) m.finish(o);
      if (ONE.step === 1 && steps === 0) { x0 = Transform.x[e]!; z0 = Transform.z[e]!; } steps = Math.max(steps, ONE.step); if (ONE.step > 1) far = Math.max(far, Math.hypot(Transform.x[e]! - x0, Transform.z[e]! - z0));
      const off = near || ONE.step === 0 ? 1.3 : 5.5; Transform.x[m.p] = Transform.px[m.p] = Transform.x[e]! - ONE.ux * off; Transform.z[m.p] = Transform.pz[m.p] = Transform.z[e]! - ONE.uz * off;
      while (read.next()) if (g.events.type[read.i] === Ev.Hit && g.events.a[read.i] === m.p && ONE.step > 0) hurt++;
    });
    assert.equal(steps, QUIRKS.arm.times, 'all of the way'); assert.ok(far > QUIRKS.arm.stride * 1.6, `${far}`); assert.ok(near ? hurt === 0 : hurt >= 2, `${near} ${hurt}`);
  }
  // Jonas Tapley: four at once, and as many again with the middle a moment later.
  { const m = meet(13), { g } = m, e = m.e(), read = g.events.reader(), when: number[] = []; ONE.due = g.time; m.run(3, () => { while (read.next()) if (g.events.type[read.i] === Ev.Telegraph && g.events.a[read.i] === e && when.length < 9) when.push(g.tick); }); assert.equal(when.length, QUIRKS.lamps.many + 1); assert.equal(new Set(when).size, 1, 'all on the floor together'); }
  // Goliath Binns: hardly to be hurt, but for three seconds after he has beaten it.
  { const m = meet(14), { g } = m, e = m.e(); let open = 0, shut = 0; ONE.due = g.time; m.run(QUIRKS.coat.warn + QUIRKS.coat.open + 1.5, () => { if (Health.armor[e] === QUIRKS.coat.bare) open++; else if (Math.abs(Health.armor[e]! - QUIRKS.coat.armor) < 1e-6) shut++; }); assert.ok(open * STEP > QUIRKS.coat.open - 0.2 && open * STEP < QUIRKS.coat.open + 0.1, `${open * STEP}`); assert.ok(shut > 30); }
});

test('two things in one: both are worth something as soon as it is worn', () => {
  const r = night(after(4)), { g } = r;
  for (const id of ASKED_GIFTS) { const base = findItem(id)!; for (let s = 0; s < g.ps.equipped.length; s++) g.ps.equipped[s] = null; const effect = CHERISHED.find((c) => c.id === base.id)!.effect; g.ps.equipped[0] = { effect, affixes: [], rarity: Rarity.Cherished, count: -1, of: null, steps: 0 } as never; refreshStats(g); const two = TWO_IN_ONE[effect as keyof typeof TWO_IN_ONE]; assert.ok(two ? g.ps.found === two.finds.length && (two.bits.length === 0 || g.ps.effects !== 0) : g.ps.found === 1, id); }
});
test('what a night is called up the lane', () => {
  // What a night is called up the lane: only the name of it, never what it does (geese go for dogs there).
  for (const id of ['fog', 'noMoon', 'warm', 'dogs'] as const) { assert.notEqual(conditionIn(id, 4).name, CONDITIONS[id].name); if (id !== 'dogs') assert.equal(conditionIn(id, 4).line, CONDITIONS[id].line); assert.equal(conditionIn(id, 3), CONDITIONS[id]); }
});

test('nights go on: the slip is used up when she goes out', () => { const r = night(after(6)); r.run(0.05); const who = onSlip(r.g); assert.ok(who >= 0); const s = nextNight(r.kept(), { area: placeOf(who), condition: 0, pay: 0, slot: -1, pennies: 1 }); assert.equal(s.register.counts[OUT[0]!], who + 1); assert.ok(!(SLIP[0]! in s.register.counts)); });

test('a night that did not count is followed by another of the same number: whoever is on the slip is there all the same', () => {
  const m = meet(0), { counts } = m; counts[PAID[0]!] = m.g.home.night; const s = m.kept(); s.run.over = true; s.nightsDone = s.night - 1; s.register.counts[SLIP[0]!] = 2 + 1;
  const n = nextNight(s, null); assert.equal(n.night, s.night); assert.equal(whoTonight(night(n, 4, 0).g), 2);
});

test('somebody else goes in: a slip and a night of their own, and nobody is found twice by going to and fro', () => {
  const m = meet(0); m.g.home.register.counts[PAID[0]!] = m.g.home.night; const hers = m.kept(); hers.register.counts[SLIP[0]!] = 5;
  const his = { ...withClass(hers, 1), night: 8, nightsDone: 7 }; his.register = { ...his.register, counts: { ...goOut({ ...his.register.counts, [SLIP[1]!]: 2 }, 0, 1), [PAID[1]!]: 8 } };
  const back = withClass(his, 0); assert.equal(back.register.counts[SLIP[0]!], 5); assert.equal(whoTonight(night(back, 5, 0).g), -1);
});
