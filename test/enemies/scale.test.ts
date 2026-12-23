/** What the pennyweights on the scale do to the dead (docs/NIGHTS.md, 10): one test for each, in the flat room where that is enough and in the real places where it is not. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { angleDelta } from '../../src/core/math.ts';
import { Brain, Elite, Fighter, Health, Model, Transform as T } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { AGAIN } from '../../src/game/data/again.ts';
import { CROWD } from '../../src/game/data/enemies.ts';
import { HEAVY, HEAVY_IDS, Trait, WEIGHT } from '../../src/game/data/nights.ts';
import { knows, soon } from '../../src/game/enemies/again.ts';
import { spawnEnemy, wake } from '../../src/game/enemies/index.ts';
import { ctx, Mind, S } from '../../src/game/enemies/mind.ts';
import { throwingOne, bigOne } from '../../src/game/foes.ts';
import { AREA_KEYS, ModelId, roleOf } from '../../src/game/ids.ts';
import { leadersFor } from '../../src/game/systems/elites.ts';
import { caller } from '../../src/game/systems/caller.ts';
import { generate } from '../../src/world/gen.ts';
import { night, savedNight } from '../home/night.ts';
import { arena, horde, run } from './util.ts';

const A = ModelId.TallowedA;
function weighed(n: number, heavy: number, area = 0) { const s = savedNight(n); s.candles = [n - 1, 1, 1, 1]; for (let i = 1; i < HEAVY.most; i++) s.register.counts[HEAVY_IDS[i]!] = 1; s.run.heavy = s.heavy = heavy; s.run.area = area; return s; }

test('one: the news goes on to the next pack, one more may strike, and somebody stands behind her', () => {
  for (const heavy of [0, 1]) {
    const a = arena(5), { g } = a; g.run.heavy = heavy;
    const near = spawnEnemy(g, A, 20, 8, Math.PI, 1, 'idle', 1), far = spawnEnemy(g, A, 20, 0 + 2, Math.PI, 2, 'idle', 1); T.z[a.p] = T.pz[a.p] = 30;
    damage(g, near, a.p, 1, 0, 0, 0, 0); run(a, 0.5); assert.ok(Brain.state[near]! >= S.Alert); assert.ok(Brain.state[far]! < S.Alert, 'not at once'); run(a, 1); assert.equal(Brain.state[far]! >= S.Alert, heavy === 1, `${heavy}`);
    assert.equal(ctx.maxTokens, CROWD.tokens + heavy);
  }
  // A handful that comes from one side: without it they stay there, with it one goes round.
  const behind = (heavy: number) => {
    let n = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const a = arena(seed), { g, p } = a; g.run.heavy = heavy; const them = horde(g, 5, 20, 12, 4); them.forEach((e, i) => { wake(g, e); Model.seed[e] = i === 0 ? 0.1 : 0.4 + i * 0.1; Brain.cd0[e] = Brain.cd1[e] = 1e9; });
      run(a, 7); const at = (e: number) => Math.atan2(T.x[e]! - T.x[p]!, T.z[e]! - T.z[p]!); let x = 0, z = 0; for (const e of them.slice(1)) { x += Math.sin(at(e)); z += Math.cos(at(e)); }
      if (Math.abs(angleDelta(at(them[0]!), Math.atan2(x, z))) > 2.2) n++;
    }
    return n;
  };
  const with_ = behind(1), without = behind(0); assert.ok(with_ >= 5 && without <= 3, `${with_} of 6 with it, ${without} without`);
});

test('two: one more in every hall of every place, big or throwing, and one with two traits for certain', () => {
  AREA_KEYS.forEach((_, area) => {
    let two = 0;
    for (const seed of [5, 6]) {
      const count = (heavy: number) => { const n = night(weighed(4, heavy, area), seed, area), { g } = n; g.ps.godMode = true; n.leave(); const l = leadersFor(g), at: number[] = []; for (const q of n.d.lamps) { n.go(q.x + Math.sin(q.rot) * 1.7, q.z + Math.cos(q.rot) * 1.7); g.level.lamps.forEach((v) => { v.progress = 0; }); n.run(0.5); } for (const e of n.foes()) at.push(Model.id[e]!); return { l, of: at.filter((m) => m === throwingOne(g) || m === bigOne(g)).length, all: at.length }; };
      const none = count(0), some = count(2); two += some.l.filter((q) => q.trait2 > 0).length;
      assert.ok(some.of > none.of || some.all > none.all, `${area}/${seed}: ${none.of} of ${none.all}, ${some.of} of ${some.all}`); assert.equal(some.l.length, none.l.length + 1); assert.ok(none.l.every((q) => q.trait2 === 0), 'the fourth night has none by itself');
    }
    assert.ok(two >= 2, `${area}: ${two}`);
  });
});

test('three: one of the wounded runs for those who have not heard, and comes back with them; any stagger ends it, and nobody goes twice', () => {
  const meet = (heavy: number) => { const a = arena(5), { g, p } = a; g.run.heavy = heavy; const e = spawnEnemy(g, A, 20, 15, 0, 1, 'idle', 1), o = spawnEnemy(g, A, 6, 6, 0, 2, 'idle', 1), o2 = spawnEnemy(g, A, 5, 5, 0, 2, 'idle', 1); T.z[p] = T.pz[p] = 26; wake(g, e); run(a, 1.2); Health.hp[e] = Health.max[e]! * 0.3; return { a, g, e, o, o2, news: g.events.reader() }; };
  const plain = meet(2); run(plain.a, 4); assert.ok(Brain.state[plain.o]! < S.Alert);
  const { a, g, e, o, o2, news } = meet(3); run(a, 0.3); assert.equal(Brain.state[e], S.Errand); assert.equal(Brain.token[e], 0); run(a, 7); assert.ok(Brain.state[o]! >= S.Alert && Brain.state[o2]! >= S.Alert, 'they come'); assert.ok(Brain.state[e]! !== S.Errand); const said: number[] = []; while (news.next()) if (g.events.type[news.i] === Ev.Errand) said.push(g.events.c[news.i]!); assert.deepEqual(said, [0, 1]);
  const c = meet(3); run(c.a, 0.3); Fighter.poiseLeft[c.e] = -1e3; run(c.a, 4); assert.ok(Brain.state[c.o]! < S.Alert, 'nobody was told'); assert.ok(Mind.ran[c.e] === 1 && Brain.state[c.e] !== S.Errand);
  // The well-remembered and the big ones stand their ground.
  const b = arena(5), big = spawnEnemy(b.g, ModelId.Tollman, 20, 15, 0, 1, 'idle', 1); spawnEnemy(b.g, A, 6, 6, 0, 2, 'idle', 1); b.g.run.heavy = 3; wake(b.g, big); run(b, 1); Health.hp[big] = Health.max[big]! * 0.2; run(b, 1); assert.notEqual(Brain.state[big], S.Errand);
});

test('four: whoever keeps the candle does it from the first meeting on, and sooner again, never twice in twenty seconds; a lamp gives back half', () => {
  for (const heavy of [0, 3, 4]) { const a = arena(5); a.g.run.heavy = heavy; assert.equal(knows(a.g), heavy === 4); for (const q of [AGAIN.osmer, AGAIN.hester, AGAIN.harvey, AGAIN.allbright]) { const t = soon(a.g, q.again); assert.ok(heavy === 4 ? t < q.again && t >= 20 : t === q.again); } }
  const lit = (heavy: number) => { const n = night(weighed(3, heavy)), { g, p } = n; n.leave(); n.run(0.1); g.ps.godMode = true; g.ps.xpNext = 1e9; Health.hp[p] = Health.max[p]! * 0.1; n.light(0); g.ps.godMode = false; n.calm(); n.run(12, n.calm); return Health.hp[p]! / Health.max[p]!; };
  assert.ok(lit(3) > 0.99); const half = lit(4); assert.ok(half >= 0.5 && half < 0.7, `${half}`);
});

test('five: somebody walks after her, comes back once in another part of the place, and only then has a name', () => {
  AREA_KEYS.forEach((_, area) => {
    const n = night(weighed(4, 5, area), 5, area), { g, p } = n; g.ps.godMode = true; n.leave();
    const l = leadersFor(g), one = l.find((q) => q.calls)!; assert.ok(one && one.trait !== Trait.twins && one.trait2 !== Trait.twins); assert.equal(l.filter((q) => q.calls).length, 1);
    const k = n.d.packs![one.pack]!; for (let i = 0; i < n.d.gates.length; i++) if (n.d.gates[i]!.lamps >= 0) { g.level.gatesOpen[i] = 1; g.nav.setGate(i, true); }
    g.level.lampsLit = k.minLamps; n.go(k.x, k.z); n.run(0.6); const e = g.world.deref(caller.who); assert.ok(e >= 0, `${AREA_KEYS[area]}: nobody`); assert.equal(Mind.follows[e], 1); const hp = Health.max[e]!, name = Elite.name[e]!, news = g.events.reader();
    n.calm(); n.run(0.2); assert.equal(caller.lives, 1); assert.equal(g.home.tonight.led & (1 << caller.bit), 0, 'nothing is paid yet'); if (name >= 0) assert.ok(!g.level.finished.includes(name));
    n.run(WEIGHT.caller.after + 1, n.calm); assert.equal(caller.lives, 1, 'not in the same part');
    const other = n.d.packs!.find((q) => { const r = roleOf(n.d.rooms[q.room]!.place); return q.wave < 0 && n.d.rooms[q.room]!.place !== caller.place && r !== 'start' && r !== 'way' && r !== 'keep' && r !== 'house'; })!;
    n.go(other.x, other.z); n.run(1.5); const b = g.world.deref(caller.who); assert.ok((caller.lives as number) === 0 && b >= 0, `${AREA_KEYS[area]}: not back`); assert.ok(Health.max[b]! > hp * 1.2); assert.equal(Elite.name[b], name); const d = Math.hypot(T.x[b]! - T.x[p]!, T.z[b]! - T.z[p]!); assert.ok(d > 3, `${d}`);
    n.run(0.5); n.finish(b); n.run(0.2); if (name >= 0) assert.ok(g.level.finished.includes(name), 'read out'); assert.ok(g.home.tonight.led & (1 << caller.bit)); const said: number[] = []; while (news.next()) if (g.events.type[news.i] === Ev.Caller) said.push(g.events.c[news.i]!); assert.deepEqual(said, [0, 1]);
  });

});

test('beside a lamp: somebody awake who means her harm keeps it from mending her, the Ferryman\'s Dog does not', () => {
  for (const [model, mends] of [[ModelId.FerryDog, true], [ModelId.Slate, false]] as const) {
    const n = night(weighed(3, 0, 3), 5, 3), { g, p } = n; n.leave(); n.run(0.1); g.ps.godMode = true; g.ps.xpNext = 1e9; n.light(0); n.run(2, n.calm);
    const e = spawnEnemy(g, model, T.x[p]! + 3, T.z[p]!, 0, -1, 'idle', 1); wake(g, e); g.ps.godMode = false; Health.hp[p] = Health.max[p]! * 0.4;
    n.run(5, () => { for (const o of n.foes()) if (o !== e) n.finish(o); Brain.state[e] = S.Sit; Brain.timer[e] = 9; Health.invuln[p] = g.time + 1; });
    assert.equal(Health.hp[p]! > Health.max[p]! * 0.5, mends, `${model}: ${Health.hp[p]! / Health.max[p]!}`);
  }
});

test('five, at the school: a night always begins, and nobody asks the Ferryman\'s Dog to be one of the well-remembered', () => {
  // On main 34eb28e number 23 and sixteen more of the first five hundred never got past the first step: twins was all that suited him, and the one who walks after her may not be two.
  const { g } = night(weighed(9, 5, 3), 5, 3); let n = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const d = generate(seed, 3); g.dungeon = d; g.home.night = 5 + (seed % 20);
    for (const l of leadersFor(g)) if (l.pack >= 0) { const k = d.packs![l.pack]!; assert.notEqual(d.spawns[k.first + l.at]!.model, ModelId.FerryDog); assert.ok(!l.calls || (l.trait !== Trait.twins && l.trait2 !== Trait.twins)); n++; }
  }
  assert.ok(n > 400, `${n}`);
});
