/** The bell ropes of the Ferry School: walk up, click, and everybody near sits down for four seconds, hits nobody and takes more. Once before the lamp, once after; Monitors stand, and one ring of theirs gets the others up. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Brain, Health, Transform } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { ROPE } from '../../src/game/data/schooldead.ts';
import { spawnEnemy, wake } from '../../src/game/enemies/index.ts';
import { Mind, S } from '../../src/game/enemies/mind.ts';
import { foggy, deadSight, FOG } from '../../src/game/foes.ts';
import { Button, STEP } from '../../src/game/game.ts';
import { AreaId, ModelId } from '../../src/game/ids.ts';
import { ready, ropes } from '../../src/game/systems/ropes.ts';
import { loadRig } from '../bot/rig.ts';

const { Slate, Monitor, Wickhound } = ModelId;
/** She stands three metres from the rope of hall `i`, with nobody about but those who are put there. */
function hall(i: number, who: readonly number[], seed = 2) {
  const rig = loadRig(false, AreaId.School), d = rig.dungeon(seed); d.packs = []; d.spawns = [];
  const sim = rig.make(seed, d), g = sim.g, p = g.player, r = d.ropes![i]!, at = new Float32Array(2);
  const lamp = d.lamps[i]!, l = Math.hypot(lamp.x - r.x, lamp.z - r.z), ux = (lamp.x - r.x) / l, uz = (lamp.z - r.z) / l;
  const put = (e: number, far: number, side: number) => { assert.ok(g.nav.nearestFree(r.x + ux * far - uz * side, r.z + uz * far + ux * side, 0.75, at)); Transform.x[e] = Transform.px[e] = at[0]!; Transform.z[e] = Transform.pz[e] = at[1]!; };
  put(p, 3, 0); g.ps.godMode = true; g.level.place = d.ropes![i]!.place;
  const foes = who.map((m, k) => { const e = spawnEnemy(g, m, 1, 1, 0, -1, 'idle', 1); put(e, 6 + (k % 3), (k % 4) - 1.5); Health.hp[e] = Health.max[e] = 1e6; wake(g, e, 0); return e; });
  const run = (s: number, each?: () => void) => { for (let t = 0; t < s; t += STEP) { each?.(); sim.step(STEP); } };
  return { sim, g, p, r, foes, run, news: g.events.reader() };
}
const click = (h: ReturnType<typeof hall>) => { h.g.input.aimX = h.r.x; h.g.input.aimZ = h.r.z; h.g.input.hover = 0; h.g.input.pressed |= Button.Move; };

test('a click walks her there, and everybody sits: nobody moves or hits, a blow does more, and then they are up again', () => {
  for (const i of [0, 1, 2]) {
    const h = hall(i, [Slate, Slate, Slate, Wickhound]), { g, foes } = h;
    h.run(1); click(h);
    let rang = -1, n = 0; const listen = () => { while (h.news.next()) if (g.events.type[h.news.i] === Ev.Rope) { rang = g.time; n = g.events.v[h.news.i]!; assert.equal(g.events.b[h.news.i], i); assert.equal(g.events.c[h.news.i], 0); } };
    for (let t = 0; t < 4 && rang < 0; t += STEP) h.run(STEP, listen);
    assert.ok(rang >= 0, `rope ${i} was never pulled`); assert.equal(n, 4);
    assert.ok(foes.every((e) => Brain.state[e] === S.Seated));
    const x = foes.map((e) => Transform.x[e]!), was = Health.hp[foes[0]!]!; h.run(ROPE.lasts - 0.4, listen);
    assert.ok(foes.every((e, k) => Brain.state[e] === S.Seated && Math.abs(Transform.x[e]! - x[k]!) < 0.4));
    damage(g, foes[0]!, h.p, 100, 0, 0, 1, 0); assert.ok(Math.abs(was - Health.hp[foes[0]!]! - 100 * ROPE.open) < 1, `${was - Health.hp[foes[0]!]!}`);
    h.run(1); assert.ok(foes.every((e) => Brain.state[e] !== S.Seated && Mind.sitTill[e] === 0));
    // Not again before the lamp burns, and once more when it does.
    assert.ok(!ready(g, i)); g.commands.pullRope(); h.run(0.2, listen); assert.ok(g.time - rang > 1);
    g.level.lamps[i]!.lit = true; g.level.lampsLit = 1; assert.ok(ready(g, i));
    rang = -1; g.commands.pullRope(); h.run(0.1); while (h.news.next()) if (g.events.type[h.news.i] === Ev.Rope) { rang = 1; assert.equal(g.events.c[h.news.i], 1); }
    assert.equal(rang, 1); assert.equal(ropes.rung[i], 3);
  }
});

test('a Monitor does not sit, and his bell gets the others up', () => {
  const h = hall(2, [Slate, Slate, Slate, Monitor]), { g, foes } = h, m = foes[3]!;
  Brain.cd1[m] = Brain.cd0[m] = 1e9; h.run(1.2); g.commands.pullRope();
  const r = h.r; Transform.x[h.p] = r.x + 0.9; Transform.z[h.p] = r.z; h.run(0.1);
  assert.ok(foes.slice(0, 3).every((e) => Brain.state[e] === S.Seated)); assert.notEqual(Brain.state[m], S.Seated);
  let rung = -1; const from = g.time;
  h.run(3, () => { Brain.cd0[m] = Math.min(Brain.cd0[m]!, g.time); Brain.cd1[m] = 1e9; while (h.news.next()) if (rung < 0 && g.events.type[h.news.i] === Ev.HandBell && g.events.c[h.news.i] === 1) rung = g.time; if (rung > 0 && g.time > rung + 0.1 && g.time < rung + 0.2) assert.ok(foes.slice(0, 3).some((e) => Brain.state[e] !== S.Seated)); });
  assert.ok(rung > from + 0.8, 'he has to lift his arm first');
});

test('with nobody to hear it a rope is only a rope, and fog lies in a hall until its lamp takes', () => {
  const h = hall(0, []), { g, r } = h;
  g.commands.pullRope(); h.run(0.1); assert.equal(ropes.rung[0], 0, 'too far off');
  Transform.x[h.p] = r.x + 0.9; Transform.z[h.p] = r.z; g.commands.pullRope(); h.run(0.1); assert.ok(ready(g, 0));
  let n = -1; while (h.news.next()) if (g.events.type[h.news.i] === Ev.Rope) n = g.events.v[h.news.i]!; assert.equal(n, 0);
  assert.ok(foggy(g)); assert.equal(deadSight(g), FOG); g.level.lamps[0]!.lit = true; assert.equal(deadSight(g), 1);
});

test('a row of benches stops whoever walks, and neither eyes nor blows nor anything thrown', () => {
  const rig = loadRig(false, AreaId.School);
  for (const seed of [1, 2, 3, 4]) {
    const d = rig.dungeon(seed), nav = rig.nav(d), P = d.pieces; let n = 0;
    for (let i = 0; i < P.count; i++) {
      if (!/form_desk/.test(d.pieceNames[P.piece[i]!]!)) continue;
      const x = P.x[i]!, z = P.z[i]!, s = Math.sin(P.rot[i]!), c = Math.cos(P.rot[i]!), r = d.roomOf[Math.floor(z) * d.w + Math.floor(x)]!;
      if (r === 0 || d.rooms[r - 1]!.place !== 'longroom' || !nav.free(x + s * 1.3, z + c * 1.3, 0.35) || !nav.free(x - s * 1.3, z - c * 1.3, 0.35)) continue;
      n++;
      assert.ok(!nav.lineClear(x + s * 1.3, z + c * 1.3, x - s * 1.3, z - c * 1.3, 0.35), 'one walks through it');
      assert.ok(nav.sight(x + s * 1.3, z + c * 1.3, x - s * 1.3, z - c * 1.3) && nav.spies(x + s * 1.3, z + c * 1.3, x - s * 1.3, z - c * 1.3), 'one cannot see over it');
    }
    assert.ok(n >= 8, `seed ${seed}: ${n} benches`);
  }
});
