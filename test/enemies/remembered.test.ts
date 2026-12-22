/** The well-remembered: who they are, what every trait does, and what helps against it. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev, HitFlag } from '../../src/core/events.ts';
import { Brain, Corpse, Elite, Fighter, Health, Model, Motion, Transform, Zone } from '../../src/game/components.ts';
import { damage, stun } from '../../src/game/damage.ts';
import { ENEMIES, REMEMBERED, TRAITS_DO as T } from '../../src/game/data/enemies.ts';
import { Trait, TRAIT_IDS } from '../../src/game/data/nights.ts';
import { inShape, spawnEnemy, wake } from '../../src/game/enemies/index.ts';
import { Mind, S } from '../../src/game/enemies/mind.ts';
import type { Game } from '../../src/game/game.ts';
import { ModelId, Rarity } from '../../src/game/ids.ts';
import { crown, eliteSystem, howMany, lastOf, leadersFor, suits } from '../../src/game/systems/elites.ts';
import { tradeSystem } from '../../src/game/systems/trade.ts';
import { loadRig } from '../bot/rig.ts';
import { arena, dist, run, type Puppet } from './util.ts';

const A = ModelId.TallowedA;
/** One of them, awake, `d` metres from her. */
function one(trait: number, o: { kind?: number; d?: number; trait2?: number; seed?: number; bit?: number } = {}) {
  const a = arena(o.seed ?? 5, [], [eliteSystem]), { g } = a, e = spawnEnemy(g, o.kind ?? A, 20, 20 - (o.d ?? 5), 0, -1, 'idle', 1);
  a.sim.step(1 / 60); // the systems know this game now
  const was = { hp: Health.max[e]!, power: Fighter.power[e]!, scale: Model.scale[e]! };
  crown(g, e, trait, o.trait2 ?? 0, 3, o.bit ?? -1); wake(g, e);
  return { a, g, e, p: a.p, was, news: g.events.reader() };
}
type News = ReturnType<Game['events']['reader']>;
const each = (g: Game, r: News, type: number, f: (i: number) => void) => { while (r.next()) if (g.events.type[r.i] === type) f(r.i); };
/** Steps on and keeps every event of some kinds: [type, a, b, c, x, z, v, w, time, y, dx, dz]. */
function log(a: Puppet, r: News, seconds: number, each_?: () => void) {
  const out: { t: number; a: number; b: number; c: number; x: number; y: number; z: number; dx: number; dz: number; v: number; w: number; at: number }[] = [], ev = a.g.events;
  for (let i = 0; i < seconds * 60; i++) { each_?.(); a.sim.step(1 / 60); while (r.next()) { const k = r.i; out.push({ t: ev.type[k]!, a: ev.a[k]!, b: ev.b[k]!, c: ev.c[k]!, x: ev.x[k]!, y: ev.y[k]!, z: ev.z[k]!, dx: ev.dx[k]!, dz: ev.dz[k]!, v: ev.v[k]!, w: ev.w[k]!, at: a.g.time }); } }
  return out;
}

test('bigger, harder to finish, hits harder, glows, and says so once when it wakes', () => {
  for (const kind of [A, ModelId.Wickhound, ModelId.Chandler, ModelId.Tollman]) {
    const { a, g, e, was, news } = one(Trait.temper, { kind }), big = kind === ModelId.Tollman; g.home.night = 3;
    // Crowned on the first night: the easy one. Any later one is worth six.
    assert.ok(Math.abs(Health.max[e]! / was.hp - (big ? REMEMBERED.hpBig : REMEMBERED.firstHp)) < 0.01); assert.ok(Math.abs(Fighter.power[e]! / was.power - 1.3) < 1e-4); assert.ok(Math.abs(Model.scale[e]! / was.scale - (big ? 1.15 : 1.3)) < 1e-4);
    const e2 = spawnEnemy(g, kind, 5, 5, 0, -1, 'idle', 1), hp = Health.max[e2]!; crown(g, e2, Trait.twice); assert.ok(Math.abs(Health.max[e2]! / hp - (big ? 2.5 : 6)) < 0.01);
    const said = log(a, news, 2).filter((q) => q.t === Ev.Remembered && q.a === e); assert.equal(said.length, 1); assert.equal(said[0]!.c, Trait.temper);
    assert.ok(Model.glow[e]! > 0.2); assert.ok(Model.flame[e]! > 0.8);
  }
});

test('plates: hardly anything gets through until something heavy lands, then everything for a while', () => {
  const { a, g, e, p, news } = one(Trait.plates); run(a, 0.2);
  const hit = (flags: number) => { const was = Health.hp[e]!; damage(g, e, p, 10, flags, 0, 0, 0); run(a, 1 / 60); return was - Health.hp[e]!; };
  assert.ok(Math.abs(hit(0) - 2.5) < 0.01); hit(HitFlag.Burn);
  hit(HitFlag.Heavy); assert.ok(Math.abs(hit(0) - 10) < 0.01, 'in pieces');
  const said: number[] = []; each(g, news, Ev.TraitDone, (i) => said.push(g.events.v[i]!)); assert.deepEqual(said, [1]);
  run(a, T.plates.broken + 0.1); assert.ok(Math.abs(hit(0) - 2.5) < 0.01, 'mended');
  // Those who have nothing heavy get there with patience.
  for (let i = 1; i < T.plates.light; i++) hit(0); assert.ok(Math.abs(hit(0) - 10) < 0.01);
});

test('twice: every blow falls a second time in the same place, shown again first; and not after it is finished', () => {
  for (const kind of [A, ModelId.Wickhound, ModelId.Chandler, ModelId.Tollman]) {
    const { a, e, news } = one(Trait.twice, { kind, d: kind === ModelId.Chandler ? 7 : 3 }), all = log(a, news, 20), blows = all.filter((q) => q.t === Ev.Telegraph && q.a === e && q.c !== 3);
    assert.ok(blows.length >= 4, `${kind}: ${blows.length}`); assert.ok(all.every((q) => q.t !== Ev.Telegraph || q.w >= 0.499));
    const echoes = all.filter((q) => q.t === Ev.TraitDone && q.c === Trait.twice).length, landed = all.filter((q) => q.t === Ev.Impact && q.a === e && q.b !== 3).length;
    assert.ok(echoes >= 2 && Math.abs(landed - 2 * echoes) <= 1, `${kind}: ${landed} fell, ${echoes} of them again`);
    for (const q of all.filter((x) => x.t === Ev.TraitDone)) assert.ok(blows.some((b) => Math.abs(b.at - q.at) < 1e-6 && b.x === q.x && b.z === q.z && Math.abs(b.w - T.twice.after) < 1e-6));
  }
  const { a, g, e, p, news } = one(Trait.twice, { d: 1.4 }); let seen = 0;
  for (let i = 0; i < 600 && !seen; i++) { run(a, 1 / 60); each(g, news, Ev.TraitDone, () => { seen++; }); }
  assert.ok(seen); const hp = Health.hp[p]!; damage(g, e, p, 1e6, 0, 0, 0, 0); run(a, 1.5); assert.equal(Health.hp[p], hp);
});

test('stove: a trail of fire, each patch on the floor before it burns', () => {
  const { a, g, e, p, news } = one(Trait.stove, { d: 9 }), zones = g.world.query(Zone); let most = 0;
  const all = log(a, news, 12, () => { Motion.vx[p] = Math.cos(g.time) * 3; Motion.vz[p] = Math.sin(g.time) * 3; most = Math.max(most, zones.count); });
  const trail = all.filter((q) => q.t === Ev.TraitDone && q.c === Trait.stove); assert.ok(trail.length > 6 && most >= 3, `${trail.length} ${most}`);
  for (const q of trail) assert.ok(all.some((b) => b.t === Ev.Telegraph && b.a === e && b.x === q.x && b.z === q.z && b.w >= 0.5));
  // It stands still: nothing more.
  const s = one(Trait.stove, { d: 9 }); s.g.ps.dead = true; assert.equal(log(s.a, s.news, 5).filter((q) => q.t === Ev.TraitDone).length, 0);
});

test('cold: drinks her Flame near it, and only there', () => {
  const { a, g, e, p } = one(Trait.cold, { d: 3 }); run(a, 1); g.ps.flame = 80; const at = Transform.z[e]!;
  run(a, 2, () => { Transform.x[p] = Transform.x[e]!; Transform.z[p] = Transform.z[e]! + 2; }); assert.ok(g.ps.flame < 64 && g.ps.flame > 58, `${g.ps.flame}`);
  g.ps.flame = 80; run(a, 2, () => { Transform.z[p] = Transform.z[e]! + 5; }); assert.equal(g.ps.flame, 80); void at;
  g.ps.flame = 1; run(a, 1, () => { Transform.z[p] = Transform.z[e]! + 2; }); assert.equal(g.ps.flame, 0);
});

test('the back door: in behind her, where the floor said so; knocked down in time it stays where it is', () => {
  const { a, g, e, p, news } = one(Trait.backDoor, { d: 6 }); Transform.rot[p] = Math.PI;
  const way: number[][] = [];
  const all = log(a, news, 14, () => { way.push([g.time, Transform.x[p]!, Transform.z[p]!, Math.sin(Transform.rot[p]!), Math.cos(Transform.rot[p]!)]); Transform.rot[p] = Math.atan2(Transform.x[e]! - Transform.x[p]!, Transform.z[e]! - Transform.z[p]!); }), said = all.filter((q) => q.t === Ev.TraitDone);
  const shown = said.filter((q) => q.w > 0.5), came = said.filter((q) => q.w === 0); assert.ok(shown.length >= 2 && came.length >= 2, `${shown.length} ${came.length}`);
  for (const q of shown) { const [, x, z, fx, fz] = way.filter((w) => w[0]! < q.at).pop()!; assert.ok((q.x - x!) * fx! + (q.z - z!) * fz! < -1.5, 'behind her'); assert.ok(all.some((b) => b.t === Ev.Telegraph && Math.abs(b.x - q.x) < 1e-4 && b.w >= 0.5)); }
  const s = one(Trait.backDoor, { d: 6 }); let begun = false;
  for (let i = 0; i < 600 && !begun; i++) { run(s.a, 1 / 60); begun = Brain.state[s.e] === S.Call; }
  assert.ok(begun); stun(s.g, s.e, 1); const before = dist(s.e, s.p); run(s.a, 1.2); assert.ok(Math.abs(dist(s.e, s.p) - before) < 1); assert.equal(g.world.isAlive(e), true);
});

test('looked after: half of every blow for those round it, until it is gone', () => {
  const { a, g, e, p } = one(Trait.lookedAfter, { d: 6 }), o = spawnEnemy(g, A, 21, 13, 0, -1, 'idle', 1), far = spawnEnemy(g, A, 5, 35, 0, -1, 'idle', 1), t = spawnEnemy(g, ModelId.Tollman, 18, 13, 0, -1, 'idle', 1);
  run(a, 1.2); g.ps.dead = false;
  const lost = (x: number) => { const was = Health.hp[x]!; damage(g, x, p, 4, 0, 0, 0, 0); return was - Health.hp[x]!; };
  assert.equal(lost(o), 2); assert.equal(lost(far), 4); assert.ok(Math.abs(lost(t) - 4 * 0.65 * 0.5) < 1e-3); assert.equal(lost(e), 4, 'not itself');
  damage(g, e, p, 1e6, 0, 0, 0, 0); run(a, 0.6); assert.equal(lost(o), 4); assert.ok(Math.abs(lost(t) - 4 * 0.65) < 1e-3);
});

test('twins: at half its health there are two, and only the last of them is the end of it', () => {
  const { a, g, e, p, was, news } = one(Trait.twins, { trait2: Trait.cold }); run(a, 1); const full = Health.max[e]!;
  damage(g, e, p, full * 0.55, 0, 0, 0, 0); run(a, 0.1);
  const q = g.world.query(Elite); assert.equal(q.count, 2); const b = q.ids[0] === e ? q.ids[1]! : q.ids[0]!;
  assert.equal(Health.hp[b], Health.hp[e]); assert.ok(Health.hp[b]! < full * 0.5 && Health.hp[b]! > was.hp); assert.equal(Elite.name[b], 3); assert.equal(Elite.trait2[b], Trait.cold);
  damage(g, e, p, Health.max[e]! * 0.9, 0, 0, 0, 0); run(a, 0.1); assert.equal(q.count, 2, 'once is enough');
  damage(g, e, p, 1e6, 0, 0, 0, 0); assert.equal(lastOf(g, e), false); run(a, 4); damage(g, b, p, 1e6, 0, 0, 0, 0); assert.equal(lastOf(g, b), true);
  assert.equal(log(a, news, 0.1).filter((x) => x.t === Ev.TraitDone && x.c === Trait.twins).length, 1);
  // One blow that is big enough finishes both.
  const s = one(Trait.twins); damage(s.g, s.e, s.p, 1e6, 0, 0, 0, 0); run(s.a, 0.1); assert.equal(s.g.world.query(Elite).count, 1); assert.ok(lastOf(s.g, s.e));
});

test('would not be told: grows while nobody hits it, and shrinks again when somebody does', () => {
  const { a, g, e, p } = one(Trait.toldNot, { d: 15 }), power = Fighter.power[e]!, size = Model.scale[e]!;
  run(a, 1.5); assert.ok(Math.abs(Fighter.power[e]! - power) < 1e-4); run(a, 11); assert.ok(Math.abs(Fighter.power[e]! / power - 1.7) < 0.01); assert.ok(Math.abs(Model.scale[e]! / size - 1.35) < 0.01);
  run(a, 2.5, () => { if (g.tick % 30 === 0) damage(g, e, p, 1, 0, 0, 0, 0); }); assert.ok(Fighter.power[e]! / power < 1.02);
});

test('always late: runs, but no faster than she does', () => {
  for (const kind of [A, ModelId.TallowedB, ModelId.Tollman]) {
    const speed = (trait: number) => { const { a, g, e, p } = one(trait, { kind, d: 14 }); let far = 0; run(a, 1); run(a, 3, () => { Transform.z[p] = Transform.z[e]! + 9; far += Math.hypot(Motion.vx[e]!, Motion.vz[e]!) / 60; }); void g; return far / 3; };
    const usual = speed(Trait.temper), late = speed(Trait.late); assert.ok(late > usual * 1.5 && late < 5.4, `${usual} ${late}`);
  }
});

test('knew everybody: calls, those asleep near by come, and a few get up beside it; stunned in the middle of it nobody hears', () => {
  const { a, g, e, news } = one(Trait.knewAll, { d: 8 }), o = spawnEnemy(g, A, 11, 6, Math.PI, 9, 'idle', 1), n = () => g.world.query(Brain).count;
  Mind.sensed[o] = 0; const all = log(a, news, 7); assert.equal(all.filter((q) => q.t === Ev.TraitDone && q.w > 1).length, 1); assert.equal(n(), 5); assert.ok(Brain.state[o]! >= S.Alert);
  run(a, 40); assert.ok(n() <= 2 + T.knewAll.come * T.knewAll.times, 'not for ever'); void e;
  const s = one(Trait.knewAll, { d: 8 }); for (let i = 0; i < 600 && Brain.state[s.e] !== S.Call; i++) run(s.a, 1 / 60);
  stun(s.g, s.e, 0.5); run(s.a, 2); assert.equal(s.g.world.query(Brain).count, 1);
});

test('could not let go: a ring on the floor, and whoever stands in it is drawn in; a step out of it is enough', () => {
  const { a, e, p, news } = one(Trait.letGo, { d: 5, kind: ModelId.TallowedB }); let near = 9, begun = false;
  // She keeps away from it until it reaches out; then she stands where she is.
  const all = log(a, news, 3.5, () => { begun ||= Brain.state[e] === S.Call; if (!begun) Transform.z[p] = Transform.z[e]! + 4.6; else near = Math.min(near, dist(e, p)); });
  const ring = all.find((q) => q.t === Ev.TraitDone)!; assert.ok(ring && ring.w >= 0.5); assert.ok(all.some((q) => q.t === Ev.Telegraph && q.v === ring.v && q.w >= 0.5)); assert.ok(near < 2.4, `${near}`);
  const s = one(Trait.letGo, { d: 5, kind: ModelId.TallowedB }); for (let i = 0; i < 600 && Brain.state[s.e] !== S.Call; i++) { Transform.z[s.p] = Transform.z[s.e]! + 4.6; run(s.a, 1 / 60); }
  Transform.z[s.p] = Transform.z[s.e]! + T.letGo.radius + 0.5; const z = Transform.z[s.p]!, hp = Health.hp[s.p]!; run(s.a, 1.3); assert.ok(Math.abs(Transform.z[s.p]! - z) < 0.01); assert.equal(Health.hp[s.p], hp); void p;
});

test('a temper: a moment after it is finished, and time to leave', () => {
  for (const away of [false, true]) {
    const { a, g, e, p, news } = one(Trait.temper, { d: 2 }); run(a, 0.3); damage(g, e, p, 1e6, 0, 0, 0, 0); const hp = Health.hp[p]!, all = log(a, news, 0.1), q = all.find((x) => x.t === Ev.TraitDone && x.c === Trait.temper)!;
    assert.ok(q.w >= 0.5 && all.some((x) => x.t === Ev.Telegraph && x.w >= 0.5)); if (away) { Transform.x[p] = q.x + T.temper.radius + 0.2; Transform.z[p] = q.z; }
    run(a, 1.5); assert.equal(Health.hp[p]! < hp, !away); if (!away) assert.ok(hp - Health.hp[p]! < 40);
  }
});

test('whatever they do, and two at a time: every blow was on the floor half a second before, where it fell', () => {
  for (let t = 1; t < TRAIT_IDS.length; t++) for (const kind of [A, ModelId.TallowedB, ModelId.Wickhound, ModelId.Chandler, ModelId.Tollman]) {
    const t2 = 1 + (t + 4) % (TRAIT_IDS.length - 1); if (!suits(kind, t) || !suits(kind, t2)) continue;
    const { a, g, e, p, news } = one(t, { kind, trait2: t2, seed: t * 7 + kind }), open: { until: number; q: number[] }[] = [], ev = g.events; let hits = 0;
    for (let i = 0; i < 60 * 25; i++) {
      Motion.vx[p] = Math.cos(g.time * 0.8) * 2; Motion.vz[p] = Math.sin(g.time * 0.53) * 2; if (i === 1200) damage(g, e, p, 1e6, 0, 0, 0, 0);
      const x = Transform.x[p]!, z = Transform.z[p]!; a.sim.step(1 / 60);
      while (news.next()) {
        const k = news.i;
        if (ev.type[k] === Ev.Telegraph) { assert.ok(ev.w[k]! >= 0.499, `${TRAIT_IDS[t]}: ${ev.w[k]}`); open.push({ until: g.time + ev.w[k]!, q: [ev.c[k]!, ev.x[k]!, ev.z[k]!, ev.dx[k]!, ev.dz[k]!, ev.v[k]!, ev.y[k]!] }); }
        if (ev.type[k] === Ev.Hit && ev.a[k] === p && !(ev.c[k]! & HitFlag.Burn)) { hits++; assert.ok(open.some(({ until, q }) => Math.abs(until - g.time) < 0.04 && inShape(q[0]!, q[1]!, q[2]!, q[3]!, q[4]!, q[5]! + 0.02, q[6]! + (q[0] === 3 ? -0.02 : 0.02), x, z)), `${TRAIT_IDS[t]} and ${TRAIT_IDS[t2]}, kind ${kind}: a hit from nowhere`); }
      }
    }
    assert.ok(g.world.isAlive(p)); void hits;
  }
});

test('what it leaves: a kept thing or better, a fistful of pennies, and only once a night', () => {
  const a = arena(5, [], [tradeSystem, eliteSystem]), { g, p } = a; a.sim.step(1 / 60); g.home.night = 4;
  const go = (bit: number) => { const e = spawnEnemy(g, A, 10, 10, 0, -1, 'idle', 1); crown(g, e, Trait.late, 0, 3, bit); const had = g.ps.pennies; damage(g, e, p, 1e6, 0, 0, 0, 0); run(a, 0.1); return g.ps.pennies - had; };
  const things = () => g.ps.floorItems.filter((i) => i !== null);
  assert.ok(go(2) >= 50); assert.equal(things().length, 1); assert.ok(things()[0]!.rarity >= Rarity.Kept); assert.equal(g.home.tonight.led, 4); assert.equal(g.home.register.counts.remembered, 1);
  assert.ok(go(2) < 10, 'the same one again'); assert.equal(things().length, 1); assert.ok(go(3) >= 50); assert.equal(things().length, 2);
});

test('who leads: one easy one on the first night, more later, never two in a pack, the same again after a reload', () => {
  const rig = loadRig();
  for (let seed = 1; seed <= 8; seed++) {
    const { g } = rig.make(seed), first = leadersFor(g); assert.equal(first.length, 1); assert.equal(first[0]!.pack, -1); assert.ok([Trait.late, Trait.toldNot, Trait.stove].includes(first[0]!.trait)); assert.equal(first[0]!.trait2, 0);
    let two = 0;
    for (let night = 2; night <= 20; night++) {
      g.home.night = night; const l = leadersFor(g); assert.deepEqual(leadersFor(g), l); assert.equal(l.length, Math.min(8, 3 + Math.floor((night - 2) / 2))); assert.equal(l.filter((q) => q.pack < 0).length, 1); assert.equal(new Set(l.map((q) => q.pack)).size, l.length);
      for (const q of l) { assert.ok(q.trait > 0 && q.trait !== q.trait2); if (q.trait2) two++; if (night < 5) assert.equal(q.trait2, 0); if (q.pack >= 0) { const k = g.dungeon.packs![q.pack]!, m = g.dungeon.spawns[k.first + q.at]!.model; assert.ok(q.at < k.count && suits(m, q.trait) && suits(m, q.trait2)); assert.ok(!['stair', 'ninth', 'keeping'].includes(g.dungeon.rooms[k.room]!.place)); } }
    }
    assert.ok(two > 10); g.run.notice = { area: 0, condition: 6, pay: 0, slot: -1, pennies: 0 }; g.home.night = 4; assert.equal(howMany(g), 8); assert.equal(leadersFor(g).length, 8);
  }
  assert.ok(ENEMIES.length > 0);
});
void Corpse;
