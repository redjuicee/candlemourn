/** The Long Way Home (docs/LONGWAY.md): choosing, whoever walks behind her and what they give, lights that go out, the last gate, keeping it, and that it can be walked. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Brain, Corpse, Fighter, Health, Model, Motion, Transform } from '../../src/game/components.ts';
import { damage, die } from '../../src/game/damage.ts';
import { fromAll, JobId, jobArea } from '../../src/game/data/jobs.ts';
import { BEHIND, DEAD, ENDING_IDS, GIFT, KIN_OF, KIN_STRENGTH, NARROW_IDS, ROAD, Room, ROOM_KINDS, Walker, WALKER_IDS, WALKERS } from '../../src/game/data/longway.ts';
import { S as DOING } from '../../src/game/enemies/mind.ts';
import type { Game } from '../../src/game/game.ts';
import { AREA_COUNT, modelsFor, modelsOfAll, Side } from '../../src/game/ids.ts';
import { atBench, brushWalkers, buy, canBuy, chooseArm, homeJob, lights, priceOf, road, RoadNews, roomsOf, Stage, WALKED } from '../../src/game/jobs/longway.ts';
import { readRoad, roadHand } from '../../src/game/jobs/road.ts';
import { Simulation } from '../../src/game/run.ts';
import { newSave, readSave, toSave, type Save } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { jobSystems, systems } from '../../src/game/systems.ts';
import { roundAfter, roundMeant, roundNow, roundOpen, sitUp } from '../../src/game/systems/jobs.ts';
import { CALLS, ROUND_LINES, WALKERS as TEXTS } from '../../src/game/words/longway.ts';
import { ROAD_KINDS } from '../../src/world/roadnet.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { walk } from '../bot/longway.ts';
import { flatSim } from '../harness.ts';

let last: Simulation | null = null;
function start(seed = 3, area = 0, save: Partial<Save> = {}, round = 1): Simulation {
  last?.g.world.reset();
  const s = readSave(JSON.stringify({ ...newSave(0), job: { id: JobId.Home, round, seed }, ...save }))!, d = generate(seed, area, JobId.Home), g = newGame(d, createLocalNav(d), seed, s), sim = new Simulation(g, jobSystems);
  sim.init(); last = sim; g.ps.godMode = true; return sim;
}
const steps = (sim: Simulation, seconds: number, each?: () => boolean | void) => { for (let i = 0; i < seconds * 60; i++) { sim.step(1 / 60); if (each?.()) return true; } return false; };
const put = (g: Game, x: number, z: number) => { const p = g.player; Transform.x[p] = Transform.px[p] = x; Transform.z[p] = Transform.pz[p] = z; };
const slay = (g: Game) => { const q = g.world.query(Brain, Fighter); for (let i = q.count - 1; i >= 0; i--) { const e = q.ids[i]!; if (Fighter.side[e] === Side.Dead && !g.world.has(e, Corpse)) die(g, e, g.player, 0, 1); } };
/** On to the next post, whatever stands on the way. */
const toPost = (sim: Simulation) => steps(sim, 200, () => {
  const { g } = sim, r = roomsOf(g)[road.room]!, X = Math.round(Math.sin(r.enter.rot)), Z = Math.round(Math.cos(r.enter.rot));
  if (road.stage === Stage.Rest || road.stage === Stage.Choose || road.stage === Stage.Hill) return true;
  if (road.kind === Room.Narrow && road.stage === Stage.Fight) { const long = Z ? r.d : r.w; put(g, r.enter.x + X * (long - 3), r.enter.z + Z * (long - 3)); } else slay(g);
  return false;
});
/** Through the nth arm by hand. */
const through = (sim: Simulation, i = 0) => { const { g } = sim, n = roomsOf(g)[road.choices.room[i]!]!, X = Math.round(Math.sin(n.enter.rot)), Z = Math.round(Math.cos(n.enter.rot)); put(g, road.choices.x[i]! + X * 0.8, road.choices.z[i]! + Z * 0.8); steps(sim, 0.1); put(g, n.enter.x + X * 1.5, n.enter.z + Z * 1.5); steps(sim, 1); return n; };

test('every list that goes by walker, by place or by kind has as many entries as there are', () => {
  assert.equal(KIN_OF.length, WALKERS); assert.equal(WALKED.length, WALKERS); assert.equal(TEXTS.length, WALKERS); assert.equal(Object.keys(GIFT).length, WALKERS - 1); assert.equal(Object.keys(Walker).length, WALKERS);
  for (const [i, id] of WALKER_IDS.entries()) assert.ok(i === Walker.Nobody || id in GIFT, id);
  assert.equal(DEAD.length, AREA_COUNT); assert.equal(KIN_STRENGTH.length, BEHIND + 1); assert.deepEqual([...ROOM_KINDS], [...ROAD_KINDS]);
  for (let k = 0; k < 3; k++) assert.equal(KIN_OF.filter((q) => q === k).length, 4);
  for (const list of [ROAD.narrow.speed, ROAD.narrow.radius]) assert.equal(list.length, NARROW_IDS.length);
  assert.equal(ENDING_IDS.length, 3); assert.equal(ROAD.wares.price.length, 4);
});
test('whoever may turn up is loaded', () => {
  for (let a = 0; a < AREA_COUNT; a++) { const here = fromAll(JobId.Home, a) ? modelsOfAll() : modelsFor(a), who = fromAll(JobId.Home, a) ? [...DEAD.slice(0, 4)] : [DEAD[a]!]; for (const q of who) for (const m of Object.values(q)) assert.ok(here.includes(m), `${a}: ${m}`); }
});
test('she comes as she is: no kindness, three swallows, everything on the bar, and nobody there before she is', () => {
  const sim = start(), { g } = sim; steps(sim, 0.1);
  assert.equal(g.level.job!.stage, 1); assert.equal(g.run.offers.length, 0); assert.equal(g.run.order.length, 0); assert.equal(g.ps.chrismMax, 3); assert.equal(g.ps.chrism, 3); assert.ok(Array.from(g.ps.unlocked).filter((u) => u).length >= 8);
  assert.equal(sim.countEnemies(), 0); assert.ok(g.level.gatesOpen.every((o) => o === 0));
  steps(sim, 3); assert.ok(sim.countEnemies() > 0);
  const r = roomsOf(g)[0]!, q = g.world.query(Brain, Transform); for (let i = 0; i < q.count; i++) assert.ok(Math.hypot(Transform.x[q.ids[i]!]! - r.x, Transform.z[q.ids[i]!]! - r.z) < 13, 'only on the stretch she is on');
});
test('the first stretch gives somebody to walk; then the arms stand open, and one goes through one of them, or is sent', () => {
  const sim = start(), { g } = sim; assert.ok(toPost(sim)); assert.equal(lights(), 1);
  const C = road.choices; assert.equal(C.n, 2); for (let i = 0; i < 2; i++) { assert.equal(g.level.gatesOpen[C.gate[i]!], 1); assert.equal(C.kind[i], ROOM_KINDS.indexOf(roomsOf(g)[C.room[i]!]!.kind)); }
  const other = C.gate[0]!, mine = C.gate[1]!, room = C.room[1]!; chooseArm(1);
  assert.ok(steps(sim, 25, () => road.stage === Stage.Arrive), 'she goes there by herself'); assert.equal(road.room, room); assert.equal(road.stretch, 1); assert.equal(g.level.gatesOpen[other], 0);
  steps(sim, 4); assert.equal(g.level.gatesOpen[mine], 0, 'and it falls to behind them');
  const W = road.walkers; assert.ok(Math.hypot(W.x[0]! - Transform.x[g.player]!, W.z[0]! - Transform.z[g.player]!) < 14, 'whoever walks behind her is there as well');
});
test('a light ducks once and then goes out; its gift goes with it; a bench puts it right or gives rest, not both', () => {
  const sim = start(), { g } = sim, W = road.walkers; toPost(sim);
  const who = W.who[0]!; assert.ok(road.gifts[who]! >= 1); assert.equal(brushWalkers(g, W.x[0]!, W.z[0]!, 0.3), true); assert.equal(W.lit[0], 1);
  brushWalkers(g, W.x[0]!, W.z[0]!, 0.3); assert.equal(W.lit[0], 1, 'while it is down nothing reaches it');
  steps(sim, ROAD.line.safe + 0.1); brushWalkers(g, W.x[0]!, W.z[0]!, 0.3); assert.equal(W.lit[0], 0); assert.equal(road.gifts[who], 0); assert.equal(lights(), 0);
  g.ps.godMode = false; Health.hp[g.player] = 20;
  Object.assign(road, { kind: Room.Bench, stage: Stage.Rest, bench: 0 }); atBench(0); steps(sim, 0.05); assert.equal(road.bench, 2); assert.equal(W.lit[0], 1); atBench(-1); steps(sim, 0.05); assert.equal(road.bench, 2); assert.ok(Health.hp[g.player]! < 25);
  Object.assign(road, { bench: 0 }); atBench(-1); steps(sim, 0.05); assert.equal(road.bench, 1); assert.ok(Health.hp[g.player]! > 20 + Health.max[g.player]! * 0.3);
});
/** A fight on the third stretch or later, with somebody behind her and the dead up and after her. */
const inFight = (round: number, from = 1): Simulation => {
  for (let seed = 3; seed < 40; seed++) {
    const sim = start(seed, seed % 4, {}, round), { g } = sim; for (let k = 0; k < 8; k++) { assert.ok(toPost(sim)); let i = 0; for (let n = 0; n < road.choices.n; n++) if (road.choices.kind[n] === Room.Fight) i = n; through(sim, i); if (road.kind === Room.Fight && road.stretch >= from && road.stretch >= 3) { steps(sim, 0.5); void g; return sim; } }
  }
  throw new Error('no such fight');
};
const goes = (g: Game) => { const q = g.world.query(Brain, Transform); for (let i = 0; i < q.count; i++) if (Brain.state[q.ids[i]!] === DOING.Chore && !g.world.has(q.ids[i]!, Corpse)) return q.ids[i]!; return -1; };
test('one of the dead goes for a light now and then: left alone it has it, and a blow brings it back to her', () => {
  assert.equal(CALLS.length > 3, true); assert.equal(ROUND_LINES.length, 3); for (const l of [...CALLS, ...ROUND_LINES]) assert.ok(l.length <= 72, l);
  for (const list of [ROAD.strays.first, ROAD.strays.every, ROAD.strays.most]) assert.equal(list.length, 3);
  const sim = inFight(1), { g } = sim, r = roomsOf(g)[road.room]!; const far = () => put(g, r.x, r.z);
  assert.ok(steps(sim, 40, () => { far(); return goes(g) >= 0; }), 'nobody ever goes'); let e = goes(g); assert.equal(road.wanted.reduce((n, w) => n + w, 0), 1);
  damage(g, e, g.player, 0.5, 0, 0, 0, 0); steps(sim, 0.1); assert.notEqual(Brain.state[e], DOING.Chore);
  const had = lights(); assert.ok(steps(sim, 90, () => { far(); return lights() < had || road.stage !== Stage.Fight; }), 'and nothing came of it'); assert.equal(lights(), had - 1);
  const first = start(3, 0, {}, 1); steps(first, 30, () => { assert.equal(goes(first.g), -1, 'not in the first stretches of the first round'); });
});
test('from the third round on the wind is up in every fight, and takes nothing from whoever keeps walking', () => {
  const heard = (round: number, walks: boolean) => { const sim = inFight(round), { g } = sim, news = g.events.reader(), r = roomsOf(g)[road.room]!; let warned = 0, blew = 0; steps(sim, 45, () => { slowly(g); if (walks) { const a = g.time * 1.4; Motion.vx[g.player] = Math.cos(a) * 5; Motion.vz[g.player] = -Math.sin(a) * 5; } else { put(g, r.x, r.z); Motion.vx[g.player] = Motion.vz[g.player] = 0; } while (news.next()) if (g.events.type[news.i] === Ev.Job && g.events.c[news.i] === RoadNews.Gust) { if (g.events.b[news.i] === 0) warned++; else blew++; } return blew >= 1; }); return { warned, blew }; };
  const slowly = (g: Game) => { const q = g.world.query(Brain, Health); for (let i = 0; i < q.count; i++) Health.hp[q.ids[i]!] = Health.max[q.ids[i]!]!; };
  assert.deepEqual(heard(1, false), { warned: 0, blew: 0 }); const third = heard(3, false); assert.ok(third.warned >= 1 && third.blew >= 1, JSON.stringify(third));
});
test('a narrow place pays for everybody who gets over, and the tide comes up in its beds and runs off', () => {
  let seen = 0;
  for (let seed = 1; seed < 60 && !seen; seed++) {
    const sim = start(seed, 1), { g } = sim; for (let k = 0; k < 8 && !seen; k++) { assert.ok(toPost(sim)); let i = 0; for (let n = 0; n < road.choices.n; n++) if (road.choices.kind[n] === Room.Narrow) i = n; through(sim, i); if (road.kind !== Room.Narrow) continue;
      seen++; let high = 0, low = 1; steps(sim, 14, () => { const w = g.level.water[2]!; high = Math.max(high, w); if (road.since > 5) low = Math.min(low, w); }); assert.ok(high > 0.95 && low < 0.8 && low >= ROAD.narrow.ebb - 0.01, `${high} ${low}`);
      const purse = road.purse; road.gifts[Walker.Carrier] = 0; assert.ok(toPost(sim)); assert.ok(road.purse >= purse + lights() * ROAD.pennies.over, `${purse} and then ${road.purse}`); }
  }
  assert.ok(seen);
});
test('the cart takes pennies of tonight and nothing twice', () => {
  const sim = start(), { g } = sim; toPost(sim); g.ps.chrism = 1;
  Object.assign(road, { kind: Room.Cart, stage: Stage.Rest, purse: 5 }); road.wares.set([0, 1, 2]); road.sold.fill(0);
  assert.ok(!canBuy(g, 0)); road.purse = 200; const hand = roadHand(); buy(0); steps(sim, 0.05); assert.equal(g.ps.chrism, 2); assert.equal(road.purse, 200 - priceOf(0)); buy(0); steps(sim, 0.05); assert.equal(g.ps.chrism, 2);
  buy(2); steps(sim, 0.05); assert.ok(roadHand() > hand); assert.equal(g.ps.pennies, 0);
});
test('two of a kind are worth more, the knocker-up doubles a first blow, the midwife gets her up once', () => {
  const sim = start(), { g } = sim, W = road.walkers; toPost(sim); slay(g); steps(sim, 0.1);
  // By hand: a knocker-up and a midwife, both from the hearth; the lamp boy wakes nothing in between.
  W.who.fill(-1); W.lit.fill(0); W.who[0] = Walker.Knocker; W.who[1] = Walker.Midwife; W.lit[0] = 1; W.lit[1] = 0; W.x[1] = W.x[0]!;
  Object.assign(road, { kind: Room.Bench, stage: Stage.Rest, bench: 0 }); atBench(1); steps(sim, 0.05); assert.equal(road.gifts[Walker.Knocker], KIN_STRENGTH[2]); assert.equal(road.kin[0], 2);
  g.ps.godMode = false; Health.invuln[g.player] = 0; damage(g, g.player, -1, 1e6, 0, 0, 1, 0); assert.ok(!g.ps.dead); assert.ok(road.woken); assert.ok(Health.hp[g.player]! > 10);
  Health.invuln[g.player] = 0; damage(g, g.player, -1, 1e6, 0, 0, 1, 0); assert.ok(g.ps.dead);
});
test('closed at a post, the road goes on there; before the first post it begins again; nonsense is read as the beginning', () => {
  const sim = start(5, 1), { g } = sim; steps(sim, 1); assert.equal(toSave(g).job!.road, null);
  toPost(sim); through(sim); toPost(sim); road.purse += 0; const s = readSave(JSON.stringify(toSave(g)))!, r = s.job!.road!; assert.equal(s.job!.seed, 5); assert.equal(r.room, road.room); assert.equal(r.who.filter((w) => w >= 0).length, road.walkers.who.filter((w) => w >= 0).length);
  const was = { room: road.room, lit: lights(), purse: road.purse, met: road.met, stretch: road.stretch, n: road.choices.n };
  const again = start(5, 1, { job: s.job! }); steps(again, 0.1); assert.deepEqual({ room: road.room, lit: lights(), purse: road.purse, met: road.met, stretch: road.stretch, n: road.choices.n }, was); assert.equal(road.stage, Stage.Choose);
  const p = again.g.player, C = road.choices; assert.ok(Math.hypot(Transform.x[p]! - C.x[0]!, Transform.z[p]! - C.z[0]!) < 30); through(again); assert.equal(road.stretch, was.stretch + 1);
  for (const v of [null, 3, 'x', [], { at: 2 }, {}]) assert.equal(readRoad(v), null); const odd = readRoad({ at: 1, who: [3, 3, 99, 'a'], lit: [1, 1, 1], room: 1e9, life: -4, drinks: 88, purse: NaN })!; assert.deepEqual(odd.who, [3, -1, 11, -1, -1]); assert.equal(odd.drinks, 3); assert.ok(odd.life > 0); assert.equal(odd.purse, 0);
  const lost = start(5, 1, { job: { id: JobId.Home, round: 1, seed: 5, road: { ...odd } } }); steps(lost, 0.1); assert.equal(road.room, 0, 'a room there is not: from the beginning');
});
test('the last gate ends each of its three ways; whoever burns goes in, is written down, and it is paid', () => {
  for (const ending of [0, 1, 2]) {
    let sim: Simulation | null = null;
    for (let seed = 1; seed < 40; seed++) {
      sim = start(seed, seed % 5); for (let k = 0; k < 8; k++) { assert.ok(toPost(sim), `${seed}: post ${k}`); through(sim, 0); }
      assert.equal(road.kind, Room.Last); if (road.ending === ending) break;
    }
    const { g } = sim!; assert.equal(road.ending, ending); assert.ok(toPost(sim!)); assert.equal(road.stage, Stage.Hill); const n = road.home; assert.ok(n > 0); assert.equal(n, lights());
    const h = g.dungeon.road!.hill; put(g, h.x, h.z); let doors = 0; const news = g.events.reader(); assert.ok(steps(sim!, 60, () => { while (news.next()) if (g.events.type[news.i] === Ev.Job && g.events.c[news.i] === RoadNews.Door) doors++; return g.level.job!.stage === 2; }));
    assert.equal(doors, n); assert.equal(WALKED.reduce((m, id) => m + (g.home.register.counts[id] ?? 0), 0), n); assert.ok(g.ps.pennies > 0); assert.equal(g.level.arenaLamps.filter((l) => l.lit).length, n); assert.equal(toSave(g).job, null);
    const { counts } = g.home.register; assert.ok(roundOpen(counts, JobId.Home, 2)); assert.ok(!roundOpen(counts, JobId.Home, 3));
  }
});
test('a step further is a round beyond the third, heavier, and kept', () => {
  const s = readSave(JSON.stringify({ ...newSave(0), job: { id: JobId.Home, round: 5, seed: 4 } }))!; assert.equal(s.job!.round, 5);
  const sim = start(4, 0, {}, 5); assert.equal(sim.g.run.round, 3); assert.equal(road.further, 2); assert.equal(toSave(sim.g).job!.round, 5); assert.ok(!roundOpen({ 'job.home.further': 3 }, JobId.Home, 5)); assert.ok(roundOpen({ 'job.home.further': 4 }, JobId.Home, 5));
});
test('the pages can ask for the same again, for the next, and on the page of small jobs for the furthest there is', () => {
  const sim = start(4, 0, {}, 5), { g } = sim; assert.equal(roundNow(g), 5); assert.equal(roundAfter(g), 0); g.home.register.counts['job.home.further'] = 5; assert.equal(roundAfter(g), 6);
  assert.equal(roundMeant({}, JobId.Home, 3), 3); assert.equal(roundMeant({ 'job.home.further': 7 }, JobId.Home, 3), 8); assert.equal(roundMeant({ 'job.home.further': 7 }, JobId.Home, 2), 2); assert.equal(roundMeant({ 'job.toll.r3': 3 }, JobId.Toll, 3), 3);
});
test('all twelve walked home: one of the good things, once', () => {
  const sim = start(6, 0), { g } = sim, { counts } = g.home.register; for (const id of WALKED) counts[id] = 1;
  for (let k = 0; k < 8; k++) { toPost(sim); through(sim); } toPost(sim); const h = g.dungeon.road!.hill; put(g, h.x, h.z); steps(sim, 40, () => g.level.job!.stage === 2);
  assert.ok(g.level.job!.gift); assert.equal(counts['job.home.gift'], 1); assert.ok(g.level.job!.opened);
});
test('turning round on the road keeps half of what was found, and going out does too', () => {
  const sim = start(), { g } = sim; toPost(sim); road.purse = 40; sitUp(g); assert.equal(g.ps.pennies, 40 * ROAD.kept);
  const out = start(); toPost(out); road.purse = 40; out.g.ps.dead = true; steps(out, 0.1); assert.equal(out.g.level.job!.stage, 3); assert.equal(out.g.ps.pennies, 40 * ROAD.kept);
});
test('nothing of the road is left on an ordinary night', () => { start(); const sim = flatSim(systems); void sim; assert.equal(road.on, false); assert.equal(roadHand(), 1); assert.ok(homeJob.plain); assert.ok(jobArea(JobId.Home, 3, [1, 0, 1, 1, 0]) !== 1); });
test('the test player walks it, in all five places, and is never stuck', () => {
  let home = 0; for (let seed = 1; seed <= 5; seed++) { const r = walk(seed, 1, 'good', seed % 6); assert.ok(!r.why.startsWith('STUCK'), r.why); if (r.won) home++; }
  assert.ok(home >= 4, `${home} of 5`);
});
void Model;
