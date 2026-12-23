/** What comes of going out with the same one again and again: talks at the table, a third thing, a keepsake; and blows struck together (docs/COMPANY.md). */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { Ev } from '../../src/core/events.ts';
import { MAX_ENTITIES } from '../../src/core/ecs.ts';
import { along, alongAt, hasToSay, heardOf, knows } from '../../src/game/along.ts';
import { Fighter, Health, Motion, Status, Transform } from '../../src/game/components.ts';
import { burn, damage } from '../../src/game/damage.ts';
import { COMPANY_GIFTS, TWO_IN_ONE, type TwoId } from '../../src/game/data/askedgifts.ts';
import { COMPANY, CompanyNews, FRIENDS, HEARD_IDS, KNOWN, RUNG, Shape, THIRD_AFTER, THIRDS, WITH_IDS } from '../../src/game/data/company.ts';
import { DEED_AT } from '../../src/game/data/deeds.ts';
import { spawnEnemy } from '../../src/game/enemies/index.ts';
import { STEP, type Game } from '../../src/game/game.ts';
import { CLASS_COUNT, ClassId, ModelId, Rarity, Side } from '../../src/game/ids.ts';
import { treasuresOf } from '../../src/game/keepsakes.ts';
import type { Simulation } from '../../src/game/run.ts';
import { readSave, toSave } from '../../src/game/save.ts';
import { isDone } from '../../src/game/systems/deeds.ts';
import { strike } from '../../src/game/systems/combat.ts';
import { CHERISHED, findItem } from '../../src/game/text.ts';
import { COMPANY_UI, THIRD_TEXT } from '../../src/game/words/company.ts';
import { tableTalk } from '../../src/game/words/table.ts';
import { loadRig } from '../bot/rig.ts';

const rig = loadRig(), run = (sim: Simulation, s: number, each?: () => void) => { for (let t = 0; t < s; t += STEP) { each?.(); sim.step(STEP); } };
/** The first stair of a night, with `who` along, `n` nights together behind them. */
function out(cls: number, who: number, n = 0): { g: Game; sim: Simulation; e: number } {
  const sim = rig.make(3, undefined, cls), { g } = sim; g.home.candles[0] = g.home.candles[1] = 1; g.ps.pennies = 100; g.run.with = who; if (n) g.home.register.counts[WITH_IDS[who]!] = n;
  run(sim, 1); g.ps.godMode = true; return { g, sim, e: alongAt(g.world) };
}
/** One of the dead beside her, who stays where he is and lasts. */
function foe(g: Game, dx: number, dz: number, hp = 1e6): number { const p = g.player, o = spawnEnemy(g, ModelId.TallowedA, Transform.x[p]! + dx, Transform.z[p]! + dz, 0, 0, 'idle', 1); Health.hp[o] = Health.max[o] = hp; Status.stunUntil[o] = 1e9; return o; }
/** What Ev.Company has said since. */
function news(g: Game) { const r = g.events.reader(); return () => { const l: { c: number; b: number; v: number; a: number }[] = []; while (r.next()) if (g.events.type[r.i] === Ev.Company) l.push({ c: g.events.c[r.i]!, b: g.events.b[r.i]!, v: g.events.v[r.i]!, a: g.events.a[r.i]! }); return l; }; }
after(() => { along.ref = 0; along.rings = false; });

test('every list has six, four talks for every pair, short, in plain words, and nobody says that there is more than one', () => {
  for (const l of [THIRDS, HEARD_IDS, WITH_IDS, THIRD_TEXT, COMPANY_GIFTS]) assert.equal(l.length, CLASS_COUNT);
  for (const l of [COMPANY_UI.known, COMPANY_UI.next, COMPANY_UI.nextOne]) assert.equal(l.length, KNOWN.length + 1);
  const all: string[] = [...THIRD_TEXT];
  for (let who = 0; who < CLASS_COUNT; who++) for (let cls = 0; cls < CLASS_COUNT; cls++) for (let n = 0; n < KNOWN.length; n++) {
    if (who === cls) continue;
    const t = tableTalk(who, cls, n); assert.ok(t.length >= 3 && t.length <= 5, `${who} ${cls} ${n}`); assert.ok(t[0]!.they && t.some((l) => !l.they) && t.at(-1)!.they);
    all.push(...t.map((l) => l.text));
  }
  for (const s of all) { assert.ok(s.length <= 70, `${s.length}: ${s}`); assert.doesNotMatch(s, /[\u2013\u2014\u2026]|small ones?|all six|all of us/, s); assert.match(s, /[.?]$/, s); }
  // Nobody has the words of another pair.
  const second = new Set<string>(); for (let a = 0; a < CLASS_COUNT; a++) for (let b = 0; b < CLASS_COUNT; b++) if (a !== b) second.add(tableTalk(a, b, 1)[0]!.text); assert.equal(second.size, CLASS_COUNT * (CLASS_COUNT - 1));
});

test('after 1, 3, 6 and 10 nights there is something to say, once each, only at home; the last leaves a thing and a deed, and all of it is kept', () => {
  const { g, sim } = out(0, -1), c = g.home.register.counts, who = ClassId.Sexton; g.home.inside = true;
  g.commands.hearOut(who); assert.equal(heardOf(g, who), 0, 'nothing yet');
  c[WITH_IDS[who]!] = 1; assert.ok(hasToSay(g, who)); assert.equal(knows(g, who), 1);
  g.home.inside = false; g.commands.hearOut(who); assert.equal(heardOf(g, who), 0, 'not out there'); g.home.inside = true;
  g.commands.hearOut(who); g.commands.hearOut(who); assert.equal(heardOf(g, who), 1, 'once'); assert.ok(!hasToSay(g, who));
  c[WITH_IDS[who]!] = 40; assert.equal(knows(g, who), 4);
  for (let i = 0; i < 9; i++) g.commands.hearOut(who);
  assert.equal(heardOf(g, who), 4); assert.equal(c[FRIENDS], 1);
  const gifts = g.ps.stash.filter((it) => it.base === COMPANY_GIFTS[who]); assert.equal(gifts.length, 1); assert.equal(gifts[0]!.rarity, Rarity.Cherished);
  run(sim, 8); assert.ok(isDone(g, DEED_AT.get('known')!));
  const s = readSave(JSON.stringify(toSave(g)))!; assert.equal(s.register.counts[HEARD_IDS[who]!], 4); assert.ok(s.stash.some((it) => it.b === COMPANY_GIFTS[who]));
  // Herself she can't hear out.
  c[WITH_IDS[0]!] = 10; g.commands.hearOut(0); assert.equal(heardOf(g, 0), 0);
});

test('a full cupboard: it is in the bag, or by the first stair', () => {
  const { g } = out(0, -1); g.home.inside = true; g.home.register.counts[WITH_IDS[5]!] = 10; g.ps.stashMax = g.ps.stash.length; g.ps.bagMax = g.ps.bag.length;
  for (let i = 0; i < 4; i++) g.commands.hearOut(5);
  assert.equal(g.home.bundle?.items.at(-1)?.base, COMPANY_GIFTS[5]);
});

test('what the six leave is had nowhere else, does two things, and anybody can wear it', () => {
  for (const id of COMPANY_GIFTS) {
    const b = CHERISHED.find((x) => x.id === id)!; assert.ok(b && !b.for && findItem(id), id); assert.ok(b.effect in TWO_IN_ONE, id); assert.equal(TWO_IN_ONE[b.effect as TwoId].finds.length, 2);
    for (let c = 0; c < CLASS_COUNT; c++) assert.ok(!treasuresOf(c).some((x) => x.id === id), id);
  }
  assert.equal(new Set(COMPANY_GIFTS.map((id) => findItem(id)!.slot)).size, 6);
});

test('struck together: half as much again of both, not twice at once, and never by one alone', () => {
  const { g, sim, e } = out(0, 1), heard = news(g), o = foe(g, 0, 1.2); g.home.candles[1] = 1;
  Transform.x[e] = Transform.x[o]!; Transform.z[e] = Transform.z[o]! + 1.1; run(sim, 3);
  assert.ok(!heard().some((n) => n.c === CompanyNews.Together), 'she has done nothing yet');
  run(sim, 4, () => { if (g.tick % 18 === 0) strike(g, g.player, o, 20, 0, 0, 0, 0); });
  const both = heard().filter((n) => n.c === CompanyNews.Together); assert.ok(both.length >= 1 && both.length <= 2, `${both.length} times in 4 s`);
  for (const n of both) { assert.equal(n.a, o); assert.ok(n.v > 5 && n.v <= COMPANY.both.most * Fighter.power[g.player]! * 1.3, String(n.v)); }
});

test('before the third night there is no third thing', () => {
  const { g, sim } = out(0, 0 + 3, THIRD_AFTER - 1), heard = news(g); g.ps.flame = 0; for (let k = 0; k < 4; k++) foe(g, Math.sin(k * 1.6) * 1.6, Math.cos(k * 1.6) * 1.6); run(sim, 6);
  assert.ok(!heard().some((n) => n.c === CompanyNews.Does && n.b === 2));
});

test('the Mourner fills her lantern, the Sexton digs, the Bidder has a word, the Sin-Eater eats what burns her', () => {
  const third = (n: { c: number; b: number }) => n.c === CompanyNews.Does && n.b === 2;
  { const { g, sim } = out(1, ClassId.Mourner, 3), heard = news(g); g.ps.flame = 5; run(sim, 2.5); assert.ok(heard().some(third), 'light'); assert.ok(g.ps.flame >= 5 + COMPANY.light.flame - 3, String(g.ps.flame)); }
  { const { g, sim } = out(0, ClassId.Sexton, 3), heard = news(g), o = foe(g, 0, 2); let slowed = 0; run(sim, 5, () => { if (Status.slowUntil[o]! > g.time && Math.abs(Status.slow[o]! - THIRDS[ClassId.Sexton]!.slow) < 0.01) slowed++; }); assert.ok(heard().some(third), 'a trench'); assert.ok(slowed > 100, `${slowed} steps in it`); }
  { const { g, sim } = out(0, ClassId.Bidder, 3), heard = news(g), all = [0, 1, 2, 3].map((k) => foe(g, Math.sin(k * 1.6) * 1.7, Math.cos(k * 1.6) * 1.7)); run(sim, 0.2); for (const o of all) Status.stunUntil[o] = 0; const far = () => Math.max(...all.map((o) => Status.stunUntil[o]! - g.time)); let most = 0; run(sim, 3, () => { most = Math.max(most, far()); }); assert.ok(heard().some(third), 'a word'); assert.ok(most > 0.5); }
  { const { g, sim } = out(0, ClassId.Eater, 3), heard = news(g), p = g.player; burn(g, p, -1, 1, 20); run(sim, 2.5); assert.ok(heard().some(third), 'eaten'); assert.ok(Status.burnUntil[p]! <= g.time); }
});

test('the Teller\'s bees go to a chest that is shut, once to each, and never to an open one', () => {
  const { g, sim, e } = out(0, ClassId.Teller, 3), heard = news(g), box = g.dungeon.chests[0]!, p = g.player, near = new Float32Array(2);
  assert.ok(g.nav.nearestFree(box.x + 2, box.z + 2, 0.4, near)); const put = () => { for (const b of [p, e]) { Transform.x[b] = Transform.px[b] = near[0]!; Transform.z[b] = Transform.pz[b] = near[1]!; } };
  put(); Transform.x[e]! += 0.9; run(sim, 25, () => { if (g.tick % 30 === 0) for (let o = 0; o < MAX_ENTITIES; o++) if (g.world.isAlive(o) && g.world.has(o, Fighter) && Fighter.side[o] === Side.Dead && Math.hypot(Transform.x[o]! - near[0]!, Transform.z[o]! - near[1]!) < 12) damage(g, o, p, 1e7, 0, 0, 0, 0); });
  const n = heard().filter((x) => x.c === CompanyNews.Does && x.b === 2).length; assert.ok(n >= 1 && n <= g.dungeon.chests.length, `${n} times`);
  assert.equal(THIRDS[ClassId.Teller]!.shape, Shape.Finds);
});

test('the Ringer rings her up once in a night, and not from the floor', () => {
  const { g, sim, e } = out(0, ClassId.Ringer, 3), p = g.player, heard = news(g), fall = () => { g.ps.godMode = false; Health.invuln[p] = 0; damage(g, p, -1, 1e7, 0, 0, 0, 0); };
  const o = foe(g, 0, 1.4), z = Transform.z[o]!; run(sim, 0.1); fall(); assert.ok(!g.ps.dead && Health.hp[p]! > 1, 'up again'); run(sim, 0.4); assert.ok(heard().some((n) => n.c === CompanyNews.Does && n.b === 2)); assert.ok(Transform.z[o]! > z + 0.1 || Motion.mass[o]! > 5, 'thrown back');
  assert.ok(g.home.register.counts[RUNG]! > 0); assert.ok(readSave(JSON.stringify(toSave(g)))!.register.counts[RUNG]! > 0, 'kept, so a page opened again rings no second time');
  run(sim, 0.2); fall(); assert.ok(g.ps.dead, 'once'); assert.ok(e >= 0);
  const b = out(0, ClassId.Ringer, 3); damage(b.g, b.e, -1, 1e6, 0, 0, 0, 0); run(b.sim, 0.3); assert.ok(along.down); b.g.ps.godMode = false; Health.invuln[b.g.player] = 0; damage(b.g, b.g.player, -1, 1e7, 0, 0, 0, 0); assert.ok(b.g.ps.dead, 'who sits rings nothing');
});

test('a save from before there was any of this has heard nothing and lacks nothing', () => {
  const { g } = out(0, 2); g.home.register.counts[WITH_IDS[2]!] = 12; const s = readSave(JSON.stringify(toSave(g)))!; delete s.register.counts[HEARD_IDS[2]!]; assert.ok(readSave(JSON.stringify(s)));
  assert.equal(heardOf(g, 2), 0); assert.ok(hasToSay(g, 2), 'all four are still to come');
});
