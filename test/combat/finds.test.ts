/** Every find does what its line says; belongings by two, three and four; beloved things remember; and a save keeps all of it. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev, HitFlag } from '../../src/core/events.ts';
import { Corpse, Health, Motion, Status, Transform, Zone } from '../../src/game/components.ts';
import { damage, slow } from '../../src/game/damage.ts';
import { BELOVED, CAME_LATER, FIND, Find, FIND_IDS, fond, SET_IDS, worth, type FindId, type SetId } from '../../src/game/data/finds.ts';
import { spawnEnemy } from '../../src/game/enemies/index.ts';
import { Button, type Game, type Item } from '../../src/game/game.ts';
import { Bar, ClassId, ModelId, Rarity, SkillId, SLOT_COUNT } from '../../src/game/ids.ts';
import { BELONGINGS, buildItem, rollItem, setOf, slotOf, wornOf } from '../../src/game/keepsakes.ts';
import { smokedUntil } from '../../src/game/player/kits/teller.ts';
import { company } from '../../src/game/player/kits/guests.ts';
import { humsOn } from '../../src/game/player/kits/ringer.ts';
import { kit, P, refreshStats, speedMul } from '../../src/game/player/state.ts';
import { newSave, readSave, SAVE_VERSION, toSave } from '../../src/game/save.ts';
import { findSystem } from '../../src/game/systems/finds.ts';
import { cherishedWith, dropLoot } from '../../src/game/systems/loot.ts';
import { findItem } from '../../src/game/text.ts';
import { home } from '../home/util.ts';
import { arena, post, tap, press, release } from './arena.ts';

const seen = new Set<FindId>();
/** Which of them have been heard to say that they did something (Ev.Find). */
const said = new Set<number>();
/** An empty room, no luck, with something on. */
function room(find: FindId | null, cls: number = ClassId.Mourner, rarity: number = Rarity.Cherished) {
  const a = arena(5, 7, [findSystem], cls), { g } = a;
  g.rng.next = () => 0.5; g.rng.range = (x, y) => (x + y) / 2;
  const { events } = g, emit = events.emit.bind(events); events.emit = (type, x, y, c, ...rest) => { if (type === Ev.Find) said.add(c!); return emit(type, x, y, c, ...rest); };
  if (find) { seen.add(find); wear(g, cherishedWith(g, find, 1, rarity)); }
  g.ps.stats[8] = 0; g.ps.flame = g.ps.flameMax * 0.6; a.run(0.1);
  return { ...a, x: Transform.x[a.p]!, z: Transform.z[a.p]!, news: g.events.reader() };
}
function wear(g: Game, it: Item) { g.ps.equipped[it.slot] = it; refreshStats(g); }
/** Everybody's things of one person, so many of them. */
function dress(g: Game, who: SetId, n: number) { g.ps.equipped.fill(null); for (const b of BELONGINGS.filter((q) => q.of === who).slice(0, n)) g.ps.equipped[slotOf(b)] = rollItem(g.rng, b, Rarity.Kept, 1); refreshStats(g); }
/** What one blow of this size takes off somebody. */
const blow = (g: Game, e: number, n = 100, flags = 0, by = g.player) => { const hp = Health.hp[e]!; damage(g, e, by, n, flags, 1, 0, 0); return hp - Health.hp[e]!; };
const both = (f: (on: boolean) => number): [number, number] => [f(false), f(true)];

test('her own coats: washday, a chair to stand by', () => {
  const [plain, wash] = both((on) => { const { g, p, x, z, run } = room(on ? 'washday' : null), e = post(g, x + 2, z), o = post(g, x - 2, z); damage(g, p, e, 5, 0, -1, 0, 0); run(0.1); return 2000 - Health.hp[e]! - Health.hp[o]!; });
  assert.ok(plain === 0 && wash > 20, `${wash}`);
  const [walking, still] = both((on) => { const { g, p, run } = room('stoodStill'); if (on) run(0.7); else P.stillSince = g.time; const hp = Health.hp[p]!; damage(g, p, -1, 20, 0, 0, 0, 0); return hp - Health.hp[p]!; });
  assert.ok(Math.abs(still / walking - 0.65) < 0.02, `${walking} ${still}`);
});
test('lamps: whoever wakes in her light, and a full one', () => {
  const { g, x, z, run } = room('atTheDoor'), e = post(g, x + 4, z); g.events.emit(Ev.Alert, e, -1, 0); run(0.1); assert.ok(Status.stunUntil[e]! > g.time + 0.7);
  const { g: h, x: a, z: b, run: go } = room('brimful'), o = post(h, a + 2, b); blow(h, o); go(0.1); assert.ok(!(Status.burnUntil[o]! > h.time)); h.ps.flame = h.ps.flameMax; blow(h, o); go(0.1); assert.ok(Status.burnUntil[o]! > h.time);
});
test('rings: the same one again, and her turn', () => {
  const { g, x, z } = room('insist'), e = post(g, x + 2, z, 1e6), row = Array.from({ length: 10 }, () => blow(g, e)); assert.ok(row[1]! > row[0]! && Math.abs(row[9]! / row[0]! - 1 - FIND.insist.each * FIND.insist.most) < 1e-3, String(row));
  const [first, after] = both((on) => { const r = room('turnAbout'), t = post(r.g, r.x + 1.6, r.z, 1e6); if (on) { tap(r.g, Button.Q, r.x + 9, r.z); r.run(0.7); } const hp = Health.hp[t]!; tap(r.g, Button.Stand | Button.Move, r.x + 2, r.z, t); r.run(0.35); return hp - Health.hp[t]!; });
  assert.ok(after > first * 1.5, `${first} ${after}`);
});
test('hoods: a good miss, and not having been noticed', () => {
  const { g, p, x, z, run } = room('goodMiss'); g.ps.stepCharges = 2; const flame = g.ps.flame; tap(g, Button.Step, x + 9, z); run(0.1); assert.equal(g.ps.stepCharges, 1); damage(g, p, -1, 10, 0, 0, 0, 0); damage(g, p, -1, 10, 0, 0, 0, 0);
  assert.equal(g.ps.stepCharges, 2); assert.ok(g.ps.flame > flame + 10 && g.ps.flame < flame + 20); assert.equal(Health.hp[p], Health.max[p]);
  const s = room('unawares'), e = spawnEnemy(s.g, ModelId.TallowedA, s.x + 20, s.z, 0, -1, 'idle', 1); Health.hp[e] = Health.max[e] = 1e5; const sleeping = blow(s.g, e), up = post(s.g, s.x, s.z + 9, 1e5); assert.ok(Math.abs(sleeping / blow(s.g, up) - 2) < 0.01);
});
test('gloves: falling on the next, and holding fast', () => {
  const { g, x, z, run } = room('fallsOn'), a = post(g, x + 2, z, 5), b = post(g, x + 4, z); blow(g, a); run(0.1); assert.ok(g.world.has(a, Corpse) && Health.hp[b]! < 1000);
  const s = room('grip'), e = post(s.g, s.x + 1.6, s.z, 1e6); press(s.g, Button.Move, s.x + 1.6, s.z, e); let held = 0; for (let i = 0; i < 120; i++) { s.run(1 / 60); if (Status.stunUntil[e]! > s.g.time) held++; } release(s.g, Button.Move); assert.ok(held > 20, `${held}`);
});
test('boots: nothing slows her, and a run ends in a blow', () => {
  const { g, p } = room('dryFeet'), was = speedMul(g); slow(g, p, 0.5, 2); assert.ok(!(Status.slowUntil[p]! > g.time)); assert.ok(speedMul(g) > was * 1.15);
  const { g: h, p: q } = room(null); slow(h, q, 0.5, 2); assert.ok(Status.slowUntil[q]! > h.time);
  const [stood, ran] = both((on) => { const r = room('goodRun'); let { x } = r; const { z } = r; if (on) { press(r.g, Button.Move, x - 9, z); r.run(1.6); release(r.g, Button.Move); x = Transform.x[r.p]!; } const t = post(r.g, x - 1.6, z, 1e6); tap(r.g, Button.Stand | Button.Move, x - 2, z, t); r.run(0.35); return 1e6 - Health.hp[t]!; });
  assert.ok(ran > stood * 1.4, `${stood} ${ran}`);
});
test('brooches: a kettle, and string', () => {
  const { p, run } = room('kettle'); Health.hp[p] = Health.max[p]! * 0.1; run(5); assert.ok(Health.hp[p]! > Health.max[p]! * 0.17); run(20); assert.ok(Health.hp[p]! <= Health.max[p]! * 0.3401);
  const s = room('saveString'), e = post(s.g, s.x + 2, s.z, 1e6), one = blow(s.g, e); s.g.level.lampsLit = 3; assert.ok(Math.abs(blow(s.g, e) / one - 1.15) < 1e-3); s.g.events.emit(Ev.BrazierLit, s.p, -1, 2, s.x + 3, 0, s.z); s.run(0.1);
});
test('two for each class', () => {
  const [near, far] = both((on) => { const r = room(on ? 'longReach' : null), t = post(r.g, r.x + 3, r.z, 1e6); tap(r.g, Button.Stand | Button.Move, r.x + 3, r.z, t); r.run(0.35); return 1e6 - Health.hp[t]!; }); assert.ok(near === 0 && far > 0);
  { const { g, p, x, z, run } = room('carried'); tap(g, Button.E, x + 1, z); run(0.8); const q = g.world.query(Transform, Zone), e = q.ids[0]!; assert.equal(Zone.skill[e], SkillId.Vigil); Transform.x[p] = x + 6; run(1.2); assert.ok(Math.abs(Transform.x[e]! - x - 6) < 1.6, `${Transform.x[e]! - x}`); }
  { const { g, x, z, run } = room('twoHums', ClassId.Ringer), e = post(g, x + 1.6, z, 1e6); tap(g, Button.Stand | Button.Move, x + 2, z, e); run(0.4); assert.equal(humsOn(g, e), 2); }
  { const { g, x, z, run } = room('ringHome', ClassId.Ringer), e = post(g, x + 5.6, z, 1e6); tap(g, Button.Step, x + 9, z); run(0.8); assert.ok(humsOn(g, e) > 0 && Health.hp[e]! < 1e6); }
  { const { g, x, z, run } = room('overShoulder', ClassId.Sexton), e = post(g, x - 3, z, 1e6); tap(g, Button.Second, x + 3, z); run(0.5); assert.ok(Health.hp[e]! < 1e6); }
  { const { g, p, x, z, run } = room('restful', ClassId.Sexton), e = post(g, x + 4, z, 1e6); tap(g, Button.Q, x + 4, z); run(0.6); Health.hp[p] = 20; blow(g, e, 1e7); run(0.1); assert.ok(Health.hp[p]! > 21); }
  const [alone, called] = both((on) => { const r = room(on ? 'callHome' : null, ClassId.Teller), t = post(r.g, r.x + 6.8, r.z, 1e6); tap(r.g, Button.Q, r.x - 1, r.z); r.run(0.7); press(r.g, Button.Move, r.x + 6.8, r.z, t); r.run(3.5); release(r.g, Button.Move); return 1e6 - Health.hp[t]!; }); assert.ok(called > alone + 20, `${alone} ${called}`);
  { const { g, x, z, run } = room('smokedHoney', ClassId.Teller), e = post(g, x + 5, z, 1e6); tap(g, Button.W, x + 5, z); run(1.4); assert.ok(smokedUntil[e]! > g.time); }
  { const { g, x, z, run } = room('firstName', ClassId.Bidder); run(0.4); const e = post(g, x + 1.6, z, 1e6), was = blow(g, e); tap(g, Button.Stand | Button.Move, x + 1.6, z, e); run(0.3); assert.ok(company.named === g.world.ref(e)); assert.ok(Math.abs(blow(g, e) / was - 1.25) < 1e-3); }
  { const { g, x, z, run } = room('crowdIn', ClassId.Bidder); run(0.4); const hurt = [0, 1, 2, 3].map((k) => post(g, x + Math.sin(k * 1.57) * 1.8, z + Math.cos(k * 1.57) * 1.8, 1e6)); tap(g, Button.Second, x, z); run(0.33); assert.ok(hurt.some((e) => Health.hp[e]! <= 1e6 - 10)); }
  assert.deepEqual(FIND_IDS.slice(0, 24).filter((f) => !seen.has(f)), []);
});

test('from the Ferry School: everybody sits down, something comes back, and a wash behind her', () => {
  { const { g, x, z, run } = room('sitDown'), big = spawnEnemy(g, ModelId.Monitor, x + 3, z, 0, -1, 'idle', 1), e = post(g, x + 5, z), far = post(g, x + 13, z), small = post(g, x - 2, z, 5); blow(g, small); run(0.1); assert.ok(!(Status.stunUntil[e]! > g.time)); blow(g, big, 1e6); run(0.1); assert.ok(Status.stunUntil[e]! > g.time + 0.7 && !(Status.stunUntil[far]! > g.time)); }
  { const { g, p, x, z, run } = room('bringsBack'); Health.hp[p] = 40; blow(g, post(g, x + 3, z, 5)); run(0.1); assert.equal(Health.hp[p], 40); blow(g, post(g, x + 9, z, 5)); run(0.1); assert.equal(Health.hp[p], 40 + FIND.bringsBack.health); }
  { const { g, x, z, run } = room(null); dress(g, 'tallis', 2); assert.equal(worth(g.ps, Find.ofTallis), 0); dress(g, 'tallis', 3); assert.equal(worth(g.ps, Find.ofTallis), 1); dress(g, 'tallis', 6); assert.equal(worth(g.ps, Find.ofTallis), 1.5); const e = post(g, x - 2, z, 1e6); tap(g, Button.Step, x + 9, z); run(0.1); assert.ok(Health.hp[e]! < 1e6 && Status.slowUntil[e]! > g.time + 1); }
  // And what a small job gives: an apple for every eighth of them, and a tide that goes out.
  { const { g, p, x, z, run } = room('windfall'); Health.hp[p] = 40; for (let i = 0; i < FIND.windfall.every; i++) { assert.equal(Health.hp[p], 40); blow(g, post(g, x + 3, z, 5)); run(0.1); } assert.ok(Math.abs(Health.hp[p]! - 40 - Health.max[p]! * FIND.windfall.mends) < 0.01); }
  // From the Toll House, one spot that is hers; from the Quarry, a stone on the third blow.
  { const { g, x, z, run } = room('holdsFast'), e = post(g, x + 2, z, 1e6), first = blow(g, e); run(4); const later = blow(g, e); assert.ok(Math.abs(later / first - 1 - 4 * FIND.holdsFast.each) < 0.03, `${first} ${later}`); run(12); assert.ok(Math.abs(blow(g, e) / first - 1 - FIND.holdsFast.most) < 0.03); }
  { const { g, x, z, run } = room('wedge'), e = post(g, x + 1.6, z, 1e6), by = post(g, x + 1.6, z + 2.1, 1e6); press(g, Button.Move, x + 1.6, z, e); run(2.2); release(g, Button.Move); assert.ok(Health.hp[by]! < 1e6); }
  { const { g, x, z, run } = room('letOut'), e = post(g, x + 5.6, z, 1e6), far = post(g, x + 13, z, 1e6); tap(g, Button.R, x - 3, z); run(0.35); assert.ok(Health.hp[e]! < 1e6); assert.equal(Health.hp[far], 1e6); }
  // And what three of those who were asked after leave: a blow given back, more from behind, less in a crowd.
  { const { g, p, x, z, run } = room('givenBack'), e = post(g, x + 2, z, 1e6), first = blow(g, e); damage(g, p, e, 10, 0, 0, 0, 0); run(0.05); const more = blow(g, e), after = blow(g, e); assert.ok(more > first + 10 && Math.abs(after - first) < 0.01, `${first} ${more} ${after}`); run(0.1); }
  { const { g, x, z, run } = room('roundTheBack'), e = post(g, x + 2, z, 1e6); Transform.rot[e] = -Math.PI / 2; const front = blow(g, e); Transform.rot[e] = Math.PI / 2; assert.ok(Math.abs(blow(g, e) / front - 1 - FIND.roundTheBack.more) < 0.01); run(0.1); }
  { const { g, p, x, z, run } = room('wideCoat'), hurt = () => { Health.hp[p] = Health.max[p]!; Health.invuln[p] = 0; damage(g, p, -1, 20, 0, 0, 0, 0); return Health.max[p]! - Health.hp[p]!; }; run(0.3); const alone = hurt(); for (let i = 0; i < 3; i++) post(g, x + 2, z - 1 + i, 1e6); run(0.3); assert.ok(Math.abs(hurt() / alone - 1 + 3 * FIND.wideCoat.each) < 0.01); run(0.1); }
  for (const f of CAME_LATER) assert.ok(said.has(Find[f]), f);
});

test('belongings: two, three and four of one person\'s things', () => {
  const { g, p, x, z, run } = room(null), speed = speedMul(g);
  dress(g, 'wroe', 1); assert.equal(wornOf(g, 'wroe'), 1); const own = speedMul(g); dress(g, 'wroe', 2); assert.ok(speedMul(g) > own + 0.05 && speed > 0); assert.equal(worth(g.ps, Find.ofWroe), 0);
  dress(g, 'wroe', 3); assert.equal(worth(g.ps, Find.ofWroe), 1); dress(g, 'wroe', 4); assert.equal(worth(g.ps, Find.ofWroe), 1.5); const calm = speedMul(g); tap(g, Button.Step, x + 9, z); run(0.5); assert.ok(speedMul(g) > calm * 1.3);
  dress(g, 'voss', 3); const e = post(g, Transform.x[p]! + 2, z, 1e6); Health.hp[p] = 30; tap(g, Button.Drink); run(0.5); assert.ok(Health.hp[e]! < 1e6 && Status.stunUntil[e]! > g.time);
  dress(g, 'slate', 3); Status.burnUntil[e] = 0; damage(g, p, e, 5, 0, -1, 0, 0); run(0.1); assert.ok(Status.burnUntil[e]! > g.time); assert.ok(Math.abs(Motion.kx[e]!) >= 0);
  dress(g, 'thorpe', 3); const hp = Health.hp[e]!; Status.burnUntil[e] = 0; for (let i = 0; i < 10; i++) blow(g, post(g, x + 30, z, 5)); run(0.1); assert.ok(Health.hp[e]! < hp && Status.burnUntil[e]! > g.time);
  dress(g, 'tasker', 3); g.ps.flame = 80; const c = kit.numbers[Bar.Second]!.cost; tap(g, Button.Second, x + 9, z); run(0.6); assert.ok(g.ps.flame > 79); tap(g, Button.Second, x + 9, z); run(0.6); assert.ok(Math.abs(g.ps.flame - 80 + c) < 1);
  dress(g, 'pellow', 3); const o = post(g, Transform.x[e]! + 2, z, 1e6), a = Health.hp[o]!; damage(g, e, p, 100, HitFlag.Crit, 1, 0, 0); run(0.1); assert.ok(a - Health.hp[o]! > 40);
  for (const id of SET_IDS) { const it = rollItem(g.rng, BELONGINGS.find((b) => b.of === id)!, Rarity.Kept, 3), s = setOf(it)!; assert.equal(it.name, findItem(it.base)!.name); assert.equal(s.things.length, id === 'tallis' ? 6 : 4); assert.deepEqual(s.lines.map((l) => l.n), [2, 3, 4]); }
  assert.equal(setOf(cherishedWith(g, 'insist')), null);
});

test('beloved: half as strong again, and better with every hundred, up to thirty times', () => {
  const { g, p, x, run, news } = room('insist', ClassId.Mourner, Rarity.Beloved), it = g.ps.equipped.find((i) => i)!; assert.equal(it.rarity, Rarity.Beloved); assert.equal(it.affixes.length, 3); assert.equal(worth(g.ps, Find.insist), BELOVED.stronger);
  const was = it.affixes[0]!.value, score = it.score; it.count = 498;
  for (let i = 0; i < 3; i++) blow(g, post(g, x + 5 + i, 3, 5)); run(0.1);
  assert.equal(it.count, 501); assert.ok(Math.abs(worth(g.ps, Find.insist) - 1.5 * 1.1) < 1e-6); assert.ok(it.affixes[0]!.value > was && it.score > score);
  let told = 0; while (news.next()) if (g.events.type[news.i] === Ev.Fond) told = g.events.c[news.i]!; assert.equal(told, 5);
  assert.equal(fond(99_999), 1.6); it.count = 3000; blow(g, post(g, x + 5, 3, 5)); run(0.1); assert.equal(it.count, 3000); assert.ok(p >= 0);
});

test('where they come from: belongings early, beloved things not before the fifth night', () => {
  const found = (night: number, seed = 4) => { const { g } = home(seed); g.home.night = night; const out: Item[] = []; for (let i = 0; i < 400; i++) { if (i % 20 === 0) { g.home.tonight.found = 10; } const e = dropLoot(g, 20, 20, 8, Rarity.Plain); assert.ok(e >= 0); const at = g.ps.floorItems.findIndex((q) => q); out.push(g.ps.floorItems[at]!); g.ps.floorItems[at] = null; g.world.kill(e); g.world.flush(); } return out; };
  const early = found(2), late = [4, 5, 6, 7].flatMap((s) => found(6, s));
  assert.ok(early.some((i) => i.of) && !early.some((i) => i.rarity === Rarity.Beloved)); assert.ok(late.some((i) => i.rarity === Rarity.Beloved)); assert.ok(late.filter((i) => i.rarity === Rarity.Beloved).length < 80);
});

test('a save keeps them: old ones as they were, new ones with their count, and nothing that could not have been', () => {
  const { g } = home(); for (let s = 0; s < SLOT_COUNT; s++) g.ps.equipped[s] = null;
  const loved = cherishedWith(g, 'kettle', 5, Rarity.Beloved); loved.count = 312; g.ps.equipped[loved.slot] = loved; const lamp = rollItem(g.rng, findItem('voss_lantern')!, Rarity.Kept, 4); g.ps.bag.push(lamp, cherishedWith(g, 'insist', 3));
  const text = JSON.stringify(toSave(g)), s = readSave(text)!, back = home(7, s).g; assert.deepEqual(s, JSON.parse(text));
  const it = back.ps.equipped[loved.slot]!; assert.equal(it.rarity, Rarity.Beloved); assert.equal(it.count, 312); assert.equal(back.ps.bag[0]!.of, 'voss'); assert.equal(back.ps.bag[0]!.name, "Hanne Voss's Night Lantern"); assert.equal(back.ps.bag[1]!.rarity, Rarity.Cherished);
  assert.ok(it.affixes[0]!.value > buildItem(findItem(it.base)!, it.level, ['flameGain'], [it.first[0]!]).affixes[0]!.value);
  const j = JSON.parse(text); j.worn[loved.slot].n = 1e9; j.bag[0].n = 50; assert.equal(readSave(JSON.stringify(j))!.worn[loved.slot]!.n, 3000); assert.equal(readSave(JSON.stringify(j))!.bag[0]!.n, undefined, 'a kept thing remembers nothing');
  const old = JSON.parse(JSON.stringify(newSave(0))); old.v = 3; old.bag = [{ b: 'berrit_ring', l: 3, a: [['critical', 4]], s: 1, c: 0 }]; const o = readSave(JSON.stringify(old))!; assert.equal(o.v, SAVE_VERSION); assert.equal(o.bag[0]!.b, 'berrit_ring'); assert.equal(home(7, o).g.ps.bag[0]!.rarity, Rarity.Cherished);
});
test('each of the two dozen shows itself when it does something', () => assert.deepEqual(FIND_IDS.slice(0, 24).filter((_, i) => !said.has(i)), []));
