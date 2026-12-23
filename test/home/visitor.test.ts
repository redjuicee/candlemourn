/** Somebody looks in at the Late House some evenings: when, who, what is kept, and that nobody is in anybody's way. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_ENTITIES } from '../../src/core/ecs.ts';
import * as C from '../../src/game/components.ts';
import { STEP, type Game } from '../../src/game/game.ts';
import { ModelId, NpcId } from '../../src/game/ids.ts';
import { Simulation } from '../../src/game/run.ts';
import { readSave, toSave } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { systems } from '../../src/game/systems.ts';
import { boardAt, boardStand, bookStand } from '../../src/game/systems/home.ts';
import { goOn, VISIT, visitor as V } from '../../src/game/systems/visitor.ts';
import { linesOf, looksIn, visited, visitOf, VISITS, whoVisits } from '../../src/game/visitors.ts';
import { VISITORS } from '../../src/game/words/visitors.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { NavCore } from '../../src/world/navcore.ts';
import { home } from './util.ts';

const { Transform: T, Model } = C;
function evening(night: number, before?: (g: Game) => void) {
  for (const c of Object.values(C)) if (typeof c === 'object' && 'clear' in c) for (let e = 0; e < MAX_ENTITIES; e++) c.clear(e);
  const d = generate(5), g = newGame(d, createLocalNav(d), 5), sim = new Simulation(g, systems);
  g.home.night = night; before?.(g); sim.init();
  return { d, g, h: d.home!, run: (s: number, shown = true) => { for (let i = 0; i < s * 60; i++) { sim.step(STEP); if (shown && V.speaks) goOn(STEP); } }, go: (x: number, z: number) => { const p = g.player; T.x[p] = T.px[p] = x; T.z[p] = T.pz[p] = z; } };
}
const nightOf = (yes: boolean, cls = 0) => { for (let n = 2; ; n++) if (looksIn(cls, n) === yes) return n; };

test('one night in three, never the first, not the same ones for everybody', () => {
  const all = [0, 1, 2, 3, 4].map((cls) => Array.from({ length: 60 }, (_, i) => looksIn(cls, i + 2)));
  for (const a of all) for (let i = 0; i < 60; i += 3) assert.equal(a.slice(i, i + 3).filter(Boolean).length, 1);
  assert.ok(!looksIn(0, 1)); assert.ok(new Set(all.map((a) => a.join())).size === 5); assert.ok(all[0]!.some((v, i) => v && i % 3 === 0) && all[0]!.some((v, i) => v && i % 3 === 2));
});

test('the three take turns, five times each, once a night, and then nobody comes', () => {
  const { g } = home(); const seen: string[] = [];
  for (let night = 1; night < 80; night++) {
    g.home.night = night; const n = visitOf(g); if (n < 0) continue;
    seen.push(`${whoVisits(n).id} ${linesOf(n)[0]}`); const v = g.home.saveVersion; visited(g, n); visited(g, n); assert.equal(g.home.saveVersion, v + 1); assert.equal(visitOf(g), n, 'still there after the page was closed');
    // Somebody else goes out in between, on a night of their own: the next visit, not the same.
    const again = readSave(JSON.stringify(toSave(g)))!; assert.equal(again.register.counts['visits'], n + 1);
  }
  assert.equal(seen.length, VISITS.most); assert.equal(new Set(seen).size, 15); assert.deepEqual(seen.slice(0, 4).map((s) => s.split(' ')[0]), ['corner', 'early', 'tuner', 'corner']);
  g.home.night = nightOf(true, 1); g.ps.cls = 1; assert.equal(visitOf(g), -1, 'they have all been');
});

test('the words: three people, five visits, short, and no dashes', () => {
  const lines = VISITORS.flatMap((v) => v.visits.flat()); assert.equal(VISITORS.length, 3); assert.equal(new Set(lines).size, lines.length);
  for (const v of VISITORS) { assert.equal(v.visits.length, 5); assert.ok(v.name.length <= 28); for (const s of v.visits) assert.ok(s.length >= 2 && s.length <= 3); }
  assert.deepEqual(lines.filter((s) => s.length > 70), []); assert.deepEqual(lines.filter((s) => /[\u2013\u2014]|\b(Linnet|Ida|mourner|daughter|child|soul|ancient|evil)\b/i.test(s)), []);
});

test('in the house: stands there on his evening and on no other, speaks when she is near, and lets the others go first', () => {
  const off = evening(nightOf(false)); off.run(1); assert.ok(off.g.home.inside); assert.equal(V.e, -1); assert.ok(!V.speaks);
  const r = evening(nightOf(true)), { g, h } = r; r.run(0.3);
  assert.ok(g.home.inside && V.e >= 0); assert.equal(Model.id[V.e], ModelId.Guest); assert.equal(V.n, 0);
  assert.ok(V.speaks); assert.equal(g.home.register.counts['visits'], 1); assert.equal(V.line, 0);
  r.run(9, false); assert.equal(V.line, 0, 'not behind a title');
  r.run(VISIT.line); assert.equal(V.line, 1); r.go(h.hearth.x, h.hearth.z + 3); r.run(6); assert.ok(!V.speaks); assert.equal(V.line, 1, 'waits until she is back');
  r.go(V.x - 1.2, V.z); r.run(12); assert.equal(V.line, 2); assert.equal(g.home.register.counts['visits'], 1);
  const at = h.stand[NpcId.Maud]!; r.go(at.x, at.z); r.run(0.1); assert.ok(V.speaks); g.home.talking = NpcId.Maud; r.run(0.1); assert.equal(g.home.talking, NpcId.Maud); assert.ok(!V.speaks, 'Maud is talking');
});

test('in nobody\'s way: nothing to click on, no solid, and clear of the door, the board, the book and the four', () => {
  const r = evening(nightOf(true)), { g, h, d } = r; r.run(0.2);
  assert.ok(!g.world.has(V.e, C.Folk) && !g.world.has(V.e, C.Doorway) && !g.world.has(V.e, C.Fighter) && !g.world.has(V.e, C.Motion));
  const nav = new NavCore(d); assert.ok(nav.free(V.x, V.z, 0.3), 'not inside a wall');
  for (const p of [h.mat, h.door, boardAt(h), boardStand(h), bookStand(h), h.people[NpcId.Maud]!, h.stand[NpcId.Maud]!, h.stand[NpcId.Bess]!]) {
    assert.ok(Math.hypot(p.x - V.x, p.z - V.z) > 1.5, `${Math.hypot(p.x - V.x, p.z - V.z)}`);
    // From the camera, which looks towards -x, -z: a body hides at most the 1.6 m of floor behind it, and what stands there.
    const behind = (V.x + V.z - p.x - p.z) * Math.SQRT1_2, side = Math.abs(V.x - V.z - p.x + p.z) * Math.SQRT1_2;
    assert.ok(side > 0.75 || behind < 0 || behind > 2.2, `${side} ${behind}`);
  }
});
