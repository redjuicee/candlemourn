/** The Top Orchard and the Sea Gate: their rules, on their own ground. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Brain, Corpse, Fighter, Health, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { ORCHARD, SEAGATE } from '../../src/game/data/jobs2.ts';
import { JobId } from '../../src/game/data/jobs.ts';
import { errand } from '../../src/game/enemies/errand.ts';
import { S } from '../../src/game/enemies/mind.ts';
import type { Game } from '../../src/game/game.ts';
import { Side } from '../../src/game/ids.ts';
import { depth, Lies, sea, Tide } from '../../src/game/jobs/gate.ts';
import { Apple, coldAt, picking, To } from '../../src/game/jobs/orchard.ts';
import { JOB_WORDS } from '../../src/game/words/jobs.ts';
import { choose, jobSim, run } from './jobs.test.ts';

const put = (g: Game, x: number, z: number) => { const e = g.player; Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z; };
/** With nobody about, unless there is to be somebody. */
const alone = (g: Game) => { const q = g.world.query(Fighter, Health); for (let i = q.count - 1; i >= 0; i--) if (Fighter.side[q.ids[i]!] === Side.Dead && !g.world.has(q.ids[i]!, Corpse)) g.world.kill(q.ids[i]!); };

test('an apple falls under a lantern, she carries four, and the cart takes them', () => {
  const sim = jobSim(JobId.Orchard), { g } = sim; choose(sim); g.ps.godMode = true;
  assert.equal(picking.nLit, ORCHARD.lanterns);
  assert.ok(run(sim, 40, () => { alone(g); return Array.from(picking.is).filter((s) => s === Apple.Lies).length >= 6; }), 'they fall');
  for (let k = 0; k < picking.is.length && picking.carried < 4; k++) if (picking.is[k] === Apple.Lies) { put(g, picking.ax[k]!, picking.az[k]!); alone(g); sim.step(1 / 60); }
  assert.equal(picking.carried, ORCHARD.apples.carry);
  const lie = picking.is.findIndex((s) => s === Apple.Lies); put(g, picking.ax[lie]!, picking.az[lie]!); alone(g); sim.step(1 / 60); assert.equal(picking.carried, 4, 'a fifth stays where it is');
  put(g, picking.cartX, picking.cartZ + 1.9); run(sim, 1, () => { alone(g); }); assert.equal(picking.carried, 0); assert.equal(picking.cart, 4); assert.equal(g.level.job!.n, 4);
});
test('a blow knocks one out of her arms, and it can be picked up again', () => {
  const sim = jobSim(JobId.Orchard), { g } = sim; choose(sim); alone(g); picking.carried = 3; put(g, picking.x + 3, picking.z + 3);
  damage(g, g.player, -1, 4, 0, 1, 0, 0); sim.step(1 / 60); sim.step(1 / 60);
  assert.equal(picking.carried, 2); assert.equal(Array.from(picking.is).filter((s) => s !== Apple.None).length, 1);
});
test('the frost comes in, faster in the dark; a lantern that burns keeps it off, and goes out in it after a while', () => {
  const left = (dark: boolean) => { const sim = jobSim(JobId.Orchard), { g } = sim; choose(sim); g.ps.godMode = true; put(g, picking.x, picking.z + 3); run(sim, 20, () => { alone(g); if (dark) picking.lit.fill(0); }); return picking.ring; };
  const bright = left(false), dark = left(true); assert.ok(dark < bright - 1, `${dark} ${bright}`);
  const sim = jobSim(JobId.Orchard), { g } = sim; choose(sim); g.ps.godMode = true; picking.ring = 4; put(g, picking.x, picking.z + 3);
  assert.ok(!coldAt(picking.tx[7]!, picking.tz[7]!)); run(sim, ORCHARD.out.frost + 2, () => { alone(g); picking.ring = 4; });
  assert.equal(picking.lit[7], 0); assert.ok(coldAt(picking.tx[7]!, picking.tz[7]!)); assert.equal(g.level.arenaLamps[7]!.lit, false);
  put(g, picking.tx[7]! + 0.8, picking.tz[7]! + 0.8); run(sim, 1.2, () => { alone(g); }); assert.equal(picking.lit[7], 1); assert.equal(g.level.arenaLamps[7]!.lit, true);
});
test('it hurts her a little and slows her, and never all at once', () => {
  const sim = jobSim(JobId.Orchard), { g } = sim; choose(sim); const e = g.player; picking.ring = 4; picking.lit.fill(0); put(g, picking.x + 9, picking.z); const full = Health.hp[e]!;
  run(sim, 4, () => { alone(g); picking.ring = 4; picking.lit.fill(0); }); const lost = 1 - Health.hp[e]! / full; assert.ok(lost > 0.03 && lost < 0.15, `${lost}`);
});
test('they put lanterns out, and make off with apples; whoever is finished lets it fall', () => {
  const sim = jobSim(JobId.Orchard), { g } = sim; choose(sim); g.ps.godMode = true; put(g, picking.x, picking.z + 4);
  let out = 0, gone = 0, thief = -1; const news = g.events.reader();
  run(sim, 90, () => { while (news.next()) if (g.events.type[news.i] === Ev.Job) { const c = g.events.c[news.i]!; if (c === 11) out++; if (c === 16) { gone++; thief = g.events.a[news.i]!; } } return out > 0 && gone > 0; });
  assert.ok(out > 0 && gone > 0, `${out} ${gone}`); assert.equal(errand.what[thief], To.Off); assert.equal(Brain.state[thief], S.Errand);
  const n = Array.from(picking.is).filter((s) => s === Apple.Taken).length; damage(g, thief, g.player, 1e6, 0, 1, 0, 0); sim.step(1 / 60); assert.equal(Array.from(picking.is).filter((s) => s === Apple.Taken).length, n - 1);
});
test('thirty is done, and sooner is better; the frost ends it', () => {
  const at = (left: number) => { const sim = jobSim(JobId.Orchard), { g } = sim; choose(sim); g.ps.godMode = true; picking.left = left; picking.cart = 29; picking.carried = 1; put(g, picking.cartX, picking.cartZ + 1.9); run(sim, 12, () => g.level.job!.stage > 1); return g.level.job!; };
  const slow = at(5), fast = at(90); assert.equal(slow.stage, 2); assert.equal(slow.stubs, 1); assert.equal(fast.stubs, 3); assert.ok(fast.score > slow.score);
  const sim = jobSim(JobId.Orchard), { g } = sim; choose(sim); g.ps.godMode = true; picking.left = 0.5; run(sim, 20, () => g.level.job!.stage > 1); assert.equal(g.level.job!.stage, 3);
});

test('the tide comes and goes, over all of it, and pulls her', () => {
  const sim = jobSim(JobId.Gate), { g } = sim; choose(sim); g.ps.godMode = true; const along = () => (Transform.x[g.player]! - sea.x) * sea.ux + (Transform.z[g.player]! - sea.z) * sea.uz;
  assert.equal(sea.high, 0); assert.ok(run(sim, 20, () => { alone(g); return sea.tide === Tide.High; })); assert.ok(depth() > 0.7); assert.equal(g.level.water[0], sea.high);
  put(g, sea.x + sea.uz * 6, sea.z - sea.ux * 6); run(sim, 1, () => { alone(g); }); const a = along(); run(sim, 2, () => { alone(g); }); assert.ok(along() > a + 0.5, 'out to sea');
  put(g, sea.stoneX, sea.stoneZ); run(sim, 2, () => { alone(g); }); assert.ok(Math.hypot(Transform.x[g.player]! - sea.stoneX, Transform.z[g.player]! - sea.stoneZ) < 0.1, 'not on the stone'); assert.ok(Transform.y[g.player]! > depth(), 'and dry');
  assert.ok(run(sim, 20, () => { alone(g); return sea.tide === Tide.Dry; })); assert.equal(sea.high, 0); assert.ok(sea.is.some((s) => s !== Lies.None));
});
test('eight seconds to a wheel, the dead turn it back, and what is round stays round', () => {
  const sim = jobSim(JobId.Gate), { g } = sim; choose(sim); g.ps.godMode = true; const by = (i: number) => put(g, sea.wx[i]! + 1.2, sea.wz[i]! + 1.2);
  by(0); let t = 0; run(sim, 12, () => { alone(g); by(0); t += 1 / 60; return sea.done[0] === 1; }); assert.ok(Math.abs(t - SEAGATE.wheel.takes) < 0.3, `${t}`);
  sea.turned[1] = 0.6; put(g, sea.stoneX, sea.stoneZ); let least = 1; run(sim, 60, () => { least = Math.min(least, sea.turned[1]!); return least < 0.3; }); assert.ok(least < 0.35, `${least}`); assert.equal(sea.turned[0], 1); assert.equal(sea.done[0], 1);
});
test('all three: it goes quiet, and everything goes out; on the stone she is dry, beside it she is not', () => {
  for (const dry of [true, false]) {
    const sim = jobSim(JobId.Gate), { g } = sim; choose(sim); g.ps.godMode = true; run(sim, 14);
    sea.turned.fill(0.9995); for (let i = 0; i < 3; i++) { put(g, sea.wx[i]! + 1.2, sea.wz[i]! + 1.2); alone(g); Health.hurtAt[g.player] = -9; run(sim, 0.2); }
    assert.equal(sea.end, 1); assert.equal(g.level.job!.goal, 1); g.ps.godMode = false; Health.max[g.player] = Health.hp[g.player] = 1e5;
    const hp = Health.hp[g.player]!, at = dry ? 0 : 5; assert.ok(run(sim, 30, () => { if (sea.end < 2) put(g, sea.stoneX + at, sea.stoneZ); return g.level.job!.stage > 1; }));
    assert.equal(g.level.job!.stage, 2); assert.equal(sea.swept, !dry); assert.equal(g.level.job!.stubs, dry ? 3 : 2);
    if (dry) assert.ok(Health.hp[g.player]! > hp * 0.98); else assert.ok(Health.hp[g.player]! < hp * 0.75 && !g.ps.dead);
  }
});
test('the lines are short, and nobody dashes', () => {
  for (const id of [JobId.Orchard, JobId.Gate]) for (const s of [...JOB_WORDS[id]!.says, ...JOB_WORDS[id]!.after, JOB_WORDS[id]!.rule]) { assert.ok(s.length <= 72, s); assert.ok(!s.includes('\u2014'), s); }
});
