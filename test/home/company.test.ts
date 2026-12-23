/** One of the others comes along (docs/COMPANY.md). */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { Ev } from '../../src/core/events.ts';
import { along, alongAt, mayCome, offersCompany } from '../../src/game/along.ts';
import { Fighter, Health, Transform } from '../../src/game/components.ts';
import { COMPANY, CompanyNews, Say, WITH_IDS } from '../../src/game/data/company.ts';
import { STEP, type Game } from '../../src/game/game.ts';
import { BODY_OF, CLASS_COUNT } from '../../src/game/ids.ts';
import type { Simulation } from '../../src/game/run.ts';
import { deeper, newSave, nextNight, readSave, SAVE_VERSION, toSave } from '../../src/game/save.ts';
import { damage } from '../../src/game/damage.ts';
import { COMPANY_TEXT } from '../../src/game/words/company.ts';
import { Bot } from '../bot/player.ts';
import { PROFILES } from '../bot/profiles.ts';
import { loadRig } from '../bot/rig.ts';

const rig = loadRig(), run = (sim: Simulation, s: number) => { for (let t = 0; t < s; t += STEP) sim.step(STEP); };
/** A night in the abbey with two candles behind her, and she stands on the first stair. */
function night(cls = 0, along = -1): { g: Game; sim: Simulation } { const sim = rig.make(3, undefined, cls), { g } = sim; g.home.candles[0] = g.home.candles[1] = 1; g.ps.pennies = 100; g.run.with = along; return { g, sim }; }
after(() => { along.ref = 0; });

test('nobody offers before the second candle, on the almanack\'s night or at work, and nobody goes along with herself', () => {
  const { g } = night(1); g.home.inside = true;
  for (let c = 0; c < CLASS_COUNT; c++) assert.equal(mayCome(g, c), c !== 1);
  g.home.candles[1] = 0; g.home.candles[0] = 9; assert.equal(offersCompany(g), false, 'nine times the same candle is one candle');
  g.home.candles[2] = 1; assert.equal(offersCompany(g), true);
  g.run.job = 1; assert.equal(offersCompany(g), false); g.run.job = 0;
  g.ps.pennies = COMPANY.fee[0]! - 1; assert.equal(mayCome(g, 0), false);
});

test('asked at the table: paid once, there at once, and beside her when she goes out', () => {
  const { g, sim } = night(); g.home.inside = true; run(sim, 0.1);
  g.commands.askAlong(1); g.commands.askAlong(1); run(sim, 0.2);
  assert.equal(g.run.with, 1); assert.equal(g.ps.pennies, 100 - COMPANY.fee[1]!);
  g.commands.askAlong(2); run(sim, 0.1); assert.equal(g.run.with, 1, 'one at a time'); assert.equal(g.ps.pennies, 100 - COMPANY.fee[1]!);
  assert.ok(alongAt(g.world) >= 0);
  g.home.inside = false; run(sim, 1);
  const e = alongAt(g.world), d = Math.hypot(Transform.x[e]! - Transform.x[g.player]!, Transform.z[e]! - Transform.z[g.player]!);
  assert.ok(e >= 0 && d < 4.5, `${d} m away`);
});

test('with nobody asked there is nobody', () => {
  const { g, sim } = night(), hers = g.world.query(Fighter); run(sim, 2);
  assert.equal(alongAt(g.world), -1); assert.equal(along.ref, 0);
  let n = 0; for (let i = 0; i < hers.count; i++) if (Fighter.side[hers.ids[i]!] === 0) n++; assert.equal(n, 1, 'only herself');
});

test('whoever is out of light sits down, and gets up again when she stands there', () => {
  const { g, sim } = night(0, 5); run(sim, 1);
  const e = alongAt(g.world), p = g.player; g.ps.godMode = true;
  damage(g, e, -1, 1e6, 0, 0, 0, 0); run(sim, 0.2);
  assert.ok(along.down && alongAt(g.world) === e, 'still there, on the floor');
  assert.equal(damage(g, e, -1, 50, 0, 0, 0, 0), 0);
  Transform.x[e] = Transform.x[p]! + 6; run(sim, 4); assert.ok(along.down, 'nobody near');
  Transform.x[e] = Transform.x[p]! + 1; run(sim, COMPANY.help + 1.2); assert.ok(!along.down); assert.ok(Health.hp[e]! > 1);
  damage(g, e, -1, 1e6, 0, 0, 0, 0); run(sim, 0.1); Health.invuln[e] = 0; damage(g, e, -1, 1e6, 0, 0, 0, 0); run(sim, 1);
  if (!along.down) { run(sim, 2); damage(g, e, -1, 1e6, 0, 0, 0, 0); run(sim, 1); }
  g.commands.helpUp(); run(sim, 0.1); assert.ok(!along.down, 'at once with the key');
});

test('she goes out, and they are home before her; they are there again when she is up', () => {
  const { g, sim } = night(0, 2); run(sim, 1);
  damage(g, g.player, -1, 1e6, 0, 0, 0, 0); run(sim, 1.5); assert.equal(alongAt(g.world), -1);
  g.commands.respawn(); run(sim, 1); assert.ok(alongAt(g.world) >= 0);
});

test('a night is counted once, however often its last page is opened', () => {
  const { g, sim } = night(0, 3); run(sim, 1); g.level.state = 'ended'; run(sim, 2); assert.equal(g.home.register.counts['with.teller'], 1); assert.equal(alongAt(g.world), -1);
  const s = { ...toSave(g), nightsDone: 1 }, next = rig.make(3); next.g.world.reset(); const again = night(0, 3); again.g.level.state = 'ended'; again.g.home.inside = true; again.g.home.register.counts = { ...s.register.counts };
  for (const y of again.sim.systems) if (y.name === 'company') y.init?.(again.g);
  run(again.sim, 2); assert.equal(again.g.home.register.counts['with.teller'], 1); assert.equal(alongAt(again.g.world), -1);
});

test('the save keeps who goes along for the night and down every stair, and an old one has nobody', () => {
  const { g } = night(0, 4), s = toSave(g), back = readSave(JSON.stringify(s))!;
  assert.equal(back.v, SAVE_VERSION); assert.equal(back.run.with, 4);
  assert.equal(nextNight(back).run.with, -1); assert.equal(deeper(back, 0, 5, 0).run.with, 4);
  const old = JSON.parse(JSON.stringify(s)); delete old.run.with; assert.equal(readSave(JSON.stringify(old))!.run.with, -1);
  for (const bad of [0, 99, -7, 'x', null, 2.5]) { old.run.with = bad; const w = readSave(JSON.stringify(old))!.run.with; assert.ok(w >= -1 && w < CLASS_COUNT && w !== 0, `${bad} became ${w}`); }
  assert.equal(readSave(JSON.stringify(newSave(2)))!.run.with, -1);
});

test('what they say is short, plain, and about nobody small', () => {
  assert.equal(COMPANY_TEXT.length, CLASS_COUNT); assert.equal(BODY_OF.length, CLASS_COUNT);
  for (const t of COMPANY_TEXT) for (const l of [t.ask, t.fee, t.does, ...t.says.flat()]) { assert.ok(l.length <= 70, `${l.length}: ${l}`); assert.doesNotMatch(l, /[\u2013\u2014]|small one|little one|\bchild|Linnet|\bIda\b/i); }
  for (const t of COMPANY_TEXT) assert.ok(t.says.length === 8 && t.says.every((s, i) => s.length === (i === Say.Place ? 3 : 2)));
});

/** One night with each of them, in turn round the four places, and an average player. */
for (const [cls, who, area] of [[0, 1, 0], [1, 2, 1], [3, 4, 2], [2, 3, 3], [4, 5, 1], [5, 0, 3]] as const) {
  test(`never left behind, never in the way: ${WITH_IDS[who]} in place ${area}`, { timeout: 240_000 }, () => {
    const own = loadRig(false, area), sim = own.make(11, undefined, cls), { g } = sim, bot = new Bot(g, PROFILES['average']!, 11), r = g.events.reader();
    g.run.with = who;
    let far = 0, most = 0, does = 0, theirs = 0, all = 0, moved = 0;
    while (g.time < 1500 && g.level.state !== 'ended') {
      bot.step(); sim.step(STEP);
      const e = alongAt(g.world);
      while (r.next()) { const t = g.events.type[r.i], a = g.events.a[r.i]!; if (t === Ev.Company && g.events.c[r.i] === CompanyNews.Does) does++; if (t === Ev.Hit && Fighter.side[a] === 1) { all += g.events.v[r.i]!; if (g.events.b[r.i] === e) theirs += g.events.v[r.i]!; } }
      if (e < 0 || along.down) { far = 0; continue; }
      const d = Math.hypot(Transform.x[e]! - Transform.x[g.player]!, Transform.z[e]! - Transform.z[g.player]!);
      far = d > 10 ? far + STEP : 0; most = Math.max(most, far); moved++;
      assert.ok(Number.isFinite(d));
    }
    assert.equal(g.level.state, 'ended', 'the night comes to its end');
    assert.ok(most < 4, `${most.toFixed(1)} s far behind`); assert.ok(moved > 60 * 120); assert.ok(does > 20, `${does} blows`);
    assert.ok(theirs / all > 0.04 && theirs / all < 0.3, `${(100 * theirs / all).toFixed(0)}% of what is done`);
    assert.equal(g.home.register.counts[WITH_IDS[who]!], 1);
  });
}
