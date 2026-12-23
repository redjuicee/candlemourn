/** The Night of the Notice (docs/NOTICE.md): the six rooms, five who forget and leave what they could do, the beats of the candle, the choice, the way out, and what comes of it. */
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { Ev, HitFlag } from '../../src/core/events.ts';
import { along, five, isAlong } from '../../src/game/along.ts';
import { Corpse, Fighter, Health, Model, Status, Transform } from '../../src/game/components.ts';
import { damage, die } from '../../src/game/damage.ts';
import { NOTICE_GIFTS, TWO_IN_ONE, type TwoId } from '../../src/game/data/askedgifts.ts';
import { DEED_ROWS, DEEDS_NOTICE } from '../../src/game/data/deeds.ts';
import { WITH_IDS } from '../../src/game/data/company.ts';
import { JobId } from '../../src/game/data/jobs.ts';
import { BEST_BY, FIVE, GIFTS, Held, HELD_BY, HELD_COUNT, LAST_BY, NOTICE, NOTICE_OPEN, Room, ROOMS, SKILLS_HELD, STRONGER, TOLD, TOLD_BY } from '../../src/game/data/notice.ts';
import type { Game } from '../../src/game/game.ts';
import { CLASS_COUNT, ClassId, ModelId, Side } from '../../src/game/ids.ts';
import { treasuresOf } from '../../src/game/keepsakes.ts';
import { noticeJob } from '../../src/game/jobs/notice.ts';
import { hall } from '../../src/game/notice/hall.ts';
import { has, Is, notice, NoticeNews as News, pinned, Stage } from '../../src/game/notice/state.ts';
import { kitFor } from '../../src/game/player/kits/index.ts';
import { Simulation } from '../../src/game/run.ts';
import { newSave, readSave, toSave, type Save } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { jobSystems, systems } from '../../src/game/systems.ts';
import { CHERISHED, findItem } from '../../src/game/text.ts';
import { NOTICE_DEEDS } from '../../src/game/words/notice.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { spawnEnemy } from '../../src/game/enemies/index.ts';
import { tell } from '../bot/notice.ts';
import { flatSim } from '../harness.ts';

let last: Simulation | null = null;
function start(cls = 0, seed = 3, save: Partial<Save> = {}): Simulation {
  last?.g.world.reset();
  const s = readSave(JSON.stringify({ ...newSave(cls), job: { id: JobId.Notice, round: 1, seed }, ...save }))!, d = generate(seed, 0, JobId.Notice), g = newGame(d, createLocalNav(d), seed, s), sim = new Simulation(g, jobSystems);
  sim.init(); last = sim; return sim;
}
after(() => { notice.on = false; five.any = false; along.ref = 0; });
const steps = (sim: Simulation, seconds: number, each?: () => boolean | void) => { for (let i = 0; i < seconds * 60; i++) { sim.step(1 / 60); if (each?.()) return true; } return false; };
const put = (g: Game, x: number, z: number) => { const p = g.player; Transform.x[p] = Transform.px[p] = x; Transform.z[p] = Transform.pz[p] = z; };
const dead = (g: Game) => { const q = g.world.query(Fighter, Health), out: number[] = []; for (let i = 0; i < q.count; i++) { const e = q.ids[i]!; if (Fighter.side[e] === Side.Dead && !g.world.has(e, Corpse)) out.push(e); } return out; };
const slay = (g: Game) => { for (const e of dead(g)) die(g, e, g.player, 0, 1); };
/** Through the open door, and in. */
const goOn = (g: Game) => { const s = g.dungeon.notice!, n = s.rooms[notice.room + 1]!.enter; if (notice.room === Room.Stair && notice.gone < FIVE) { const q = g.dungeon.gates[s.rooms[4]!.out]!; put(g, q.x, q.z + 1.5); return; } put(g, n.x + Math.sin(n.rot) * 1.5, n.z + Math.cos(n.rot) * 1.5); };
/** On until `room` has begun, whatever is in the way. */
const until = (sim: Simulation, room: number, stage: number = -1) => { const ok = steps(sim, 600, () => { if (notice.room === room && (stage < 0 || notice.stage === stage)) return true; if (notice.stage === Stage.Walk) goOn(sim.g); if (notice.stage === Stage.Fight) slay(sim.g); return false; }); assert.ok(ok, `came to room ${notice.room} stage ${notice.stage}`); };
const heard = (g: Game) => { const r = g.events.reader(); return () => { const out: { c: number; a: number; b: number; v: number }[] = []; while (r.next()) if (g.events.type[r.i] === Ev.Notice) out.push({ c: g.events.c[r.i]!, a: g.events.a[r.i]!, b: g.events.b[r.i]!, v: g.events.v[r.i]! }); return out; }; };

test('every list that goes by class, by room or by what she holds has as many entries as there are', () => {
  for (const l of [NOTICE_GIFTS, TOLD_BY, BEST_BY, LAST_BY, HELD_BY]) { assert.equal(l.length, CLASS_COUNT); assert.equal(new Set(l).size, CLASS_COUNT); }
  assert.equal(NOTICE.crowd.length, ROOMS); assert.equal(Object.keys(Room).length, ROOMS); assert.equal(HELD_COUNT, 17); assert.equal(notice.held.length, HELD_COUNT); assert.equal(Object.keys(GIFTS).length, CLASS_COUNT);
  for (const id of NOTICE_GIFTS) { const b = CHERISHED.find((x) => x.id === id)!; assert.ok(b && findItem(id) && b.effect in TWO_IN_ONE, id); assert.equal(TWO_IN_ONE[b.effect as TwoId].finds.length, 2); for (let c = 0; c < CLASS_COUNT; c++) assert.ok(!treasuresOf(c).some((x) => x.id === id), id); }
  assert.deepEqual(DEEDS_NOTICE.map((d) => d.id), Object.keys(NOTICE_DEEDS)); for (const d of DEEDS_NOTICE) assert.equal(DEED_ROWS.includes(d), NOTICE_OPEN);
});
test('the ground has a place for everybody', () => {
  for (const seed of [1, 2, 3, 9]) { const s = generate(seed, 0, JobId.Notice).notice!; assert.equal(s.rooms.length, ROOMS + 1); for (let r = 0; r < ROOMS; r++) { assert.ok((s.spots.five[r]?.length ?? 0) >= FIVE || r === Room.Keeping); if (r > 0 && r < Room.Keeping) assert.ok(s.spots.sit[r]!.length >= FIVE); if (r > 0) assert.ok(s.spots.rise[r]!.length >= 10, `${seed} ${r}`); } assert.ok(s.spots.osmer[Room.Hall] && s.spots.osmer[Room.Keeping] && s.spots.walk.length > 0); }
});
test('they come in one after another, the other five, and go in together', () => {
  for (let cls = 0; cls < CLASS_COUNT; cls++) {
    const { g } = start(cls), sim = last!, news = heard(g); steps(sim, 1); assert.equal(five.who.filter((w) => w.ref).length, 0); assert.equal(g.run.offers.length, 0);
    steps(sim, NOTICE.porch.first + NOTICE.porch.every * 4 + 0.5); const came = news().filter((n) => n.c === News.Comes); assert.equal(came.length, FIVE);
    assert.deepEqual([...came.map((n) => n.b), cls].sort(), [0, 1, 2, 3, 4, 5]); for (const c of came) assert.ok(isAlong(g.world, c.a));
    assert.ok(steps(sim, 5, () => notice.stage === Stage.Walk)); assert.equal(g.level.gatesOpen[0], 1); assert.equal(g.level.gatesOpen[1], 0);
  }
});
test('nobody goes out before the Keeping: somebody has her by the arm', () => {
  const { g } = start(1), sim = last!; until(sim, Room.Hall, Stage.Fight); const news = heard(g);
  damage(g, g.player, -1, 1e7, 0, 0, 0, 0); steps(sim, 0.1); assert.equal(g.ps.dead, false); assert.ok(Health.hp[g.player]! >= Health.max[g.player]! * NOTICE.up.share * 0.9);
  const up = news().find((n) => n.c === News.HelpedUp)!; assert.ok(up && up.b >= 0 && isAlong(g.world, up.a)); assert.equal(g.level.state, 'playing');
});
test('one of the five who is out of light gets up again without her', () => {
  const { g } = start(0), sim = last!; until(sim, Room.Hall, Stage.Fight); const w = five.who[2]!, e = g.world.deref(w.ref); Health.invuln[e] = 0;
  damage(g, e, -1, 1e7, 0, 0, 0, 0); assert.ok(w.down && !five.who[1]!.down); steps(sim, NOTICE.five.gets + 1.5); assert.ok(!w.down); assert.equal(g.world.deref(w.ref), e);
});
test('they forget one after another, the last at the door, and each leaves what they could do; the names go out; nobody is beside her in the Keeping', () => {
  const { g } = start(2), sim = last!, news = heard(g), gone: number[] = []; g.ps.godMode = true;
  let shut = false; steps(sim, 600, () => { for (const n of news()) { if (n.c === News.Forgets) { gone.push(notice.room); assert.equal(notice.held[Held.Gift + n.b], 1); } } if (notice.room === Room.Stair && notice.stage === Stage.Walk && notice.gone < FIVE) shut = g.level.gatesOpen[4] === 0; if (notice.stage === Stage.Walk) goOn(g); if (notice.stage === Stage.Fight) slay(g); return notice.stage === Stage.Keeping; });
  assert.deepEqual(gone, [2, 3, 3, 4, 4]); assert.ok(shut, 'the door waits for the last of them'); assert.equal(notice.out, g.dungeon.notice!.niches.length); assert.equal(hall.gone, notice.out); assert.equal(hall.bells, 0);
  for (let i = 0; i < FIVE; i++) { assert.ok(notice.five.is[i]! >= Is.Goes); assert.ok(notice.five.room[i]! >= Room.Names); } assert.equal(notice.held[Held.Gift + 2], 0, 'the one she is leaves her nothing');
  const e = g.world.deref(notice.five.ref[notice.turn[0]!]!); assert.equal(damage(g, e, -1, 100, 0, 0, 0, 0), 0, 'nothing reaches somebody who has sat down');
  assert.equal(g.level.gatesOpen[4], 0, 'and it is shut behind her');
});
test('each gift does what it says, and nothing once it has gone', () => {
  const { g } = start(0), sim = last!; until(sim, Room.Hall, Stage.Walk); slay(g); steps(sim, 3); const p = g.player, x = Transform.x[p]!, z = Transform.z[p]!; notice.stage = Stage.Down + 9;
  for (let i = 0; i < FIVE; i++) { const e = g.world.deref(five.who[i]!.ref); if (e >= 0) { Transform.x[e] = x + 14; Transform.z[e] = z; } five.who[i]!.ref = 0; }
  const foe = (dx: number, dz: number) => { const e = spawnEnemy(g, ModelId.TallowedA, x + dx, z + dz, 0, -1, 'idle', 5); Health.hp[e] = Health.max[e] = 1000; Fighter.power[e] = 0; steps(sim, 1 / 30); return e; }, only = (c: number) => { notice.held.fill(0, Held.Gift); if (c >= 0) notice.held[Held.Gift + c] = 1; slay(g); steps(sim, 0.2); };
  only(ClassId.Ringer); let a = foe(0, 5), b = foe(1.2, 5); damage(g, a, p, 5, 0, 0, 1, 0); steps(sim, 0.05); assert.ok(Health.hp[b]! < 1000 && Status.slowUntil[b]! > g.time);
  damage(g, a, p, 5, HitFlag.Kind, 0, 1, 0); const was = Health.hp[b]!; steps(sim, 0.4); assert.equal(Health.hp[b], was, 'and it does not answer itself');
  only(ClassId.Mourner); a = foe(0, 5); b = foe(1.2, 5); die(g, a, p, 0, 1); steps(sim, 0.05); assert.ok(Health.hp[b]! < 1000);
  only(ClassId.Sexton); a = foe(0, 5); die(g, a, p, 0, 1); steps(sim, 0.05); const q = g.world.query(Fighter); let stones = 0; for (let i = 0; i < q.count; i++) if (Model.id[q.ids[i]!] === ModelId.Headstone && g.world.isAlive(q.ids[i]!)) stones++; assert.equal(stones, 1);
  only(ClassId.Teller); a = foe(0, 5); g.events.emit(Ev.Cast, p, -1, kitFor(0).bar[2]!, x, 1, z, 0); steps(sim, 0.6); assert.ok(Health.hp[a]! < 1000);
  only(ClassId.Bidder); a = foe(0, 1.4); steps(sim, 0.4); assert.ok(Math.hypot(Transform.x[a]! - x, Transform.z[a]! - z) > 2, 'asked to step back');
  only(ClassId.Eater); Health.invuln[p] = 0; Health.armor[p] = 0; Health.hp[p] = Health.max[p]!; const less = damage(g, p, -1, 30, 0, 0, 0, 0); assert.ok(Math.abs(less - 20) < 0.5, `${less}`);
  only(-1); a = foe(0, 5); b = foe(1.2, 5); damage(g, a, p, 5, 0, 0, 1, 0); die(g, a, p, 0, 1); steps(sim, 0.1); assert.equal(Health.hp[b], 1000);
});
test('two are held out before every beat, the left one goes when she says nothing, and she may change her mind until then', () => {
  const { g } = start(3), sim = last!; g.ps.godMode = true; until(sim, Room.Keeping); const offered = () => steps(sim, 30, () => { slay(g); return notice.offer[0]! >= 0; }), beat = (n: number) => steps(sim, 30, () => { slay(g); return notice.beats === n; });
  assert.ok(offered()); let [l, r] = notice.offer; assert.ok(l !== r && notice.held[l!] === 1 && notice.held[r!] === 1); assert.ok(beat(1)); assert.equal(notice.held[l!], 0); assert.equal(notice.held[r!], 1); assert.equal(notice.went[0], l); assert.equal(notice.spared[r!], 1);
  assert.ok(offered()); [l, r] = notice.offer; g.commands.letGo(0); steps(sim, 0.1); assert.equal(notice.goes, 0); g.commands.letGo(1); steps(sim, 0.1); assert.equal(notice.goes, 1); assert.ok(beat(2)); assert.equal(notice.held[r!], 0); assert.equal(notice.held[l!], 1);
  if (r! < SKILLS_HELD) { assert.equal(g.ps.unlocked[kitFor(3).bar[r!]!], 0, 'and she cannot do it any more'); assert.equal(has(r!), false); }
});
test('it ends when the last skill has gone, the left button among the last; then only her lantern, the way down, and everything is hers again', () => {
  const { g } = start(4, 5), sim = last!, news = heard(g), order: number[] = []; g.ps.godMode = true; until(sim, Room.Keeping); news();
  assert.ok(steps(sim, 400, () => { slay(g); Health.hp[g.player] = Health.max[g.player]!; if (notice.offer[1]! >= 0) g.commands.letGo(1); for (const n of news()) if (n.c === News.Beat) order.push(n.b); return notice.stage === Stage.Dark; }));
  assert.equal(notice.wentOut, false); assert.equal(order.filter((h) => h < SKILLS_HELD).length, SKILLS_HELD); assert.ok(order.indexOf(0) >= order.length - 2, order.join()); assert.equal(new Set(order).size, order.length);
  assert.ok(steps(sim, 10, () => notice.stage === Stage.Down)); assert.equal(dead(g).length, 0); assert.equal(hall.light[Room.Keeping], 0); assert.equal(g.level.gatesOpen[5], 1);
  const { top, foot, end } = g.dungeon.notice!.out; for (let k = 0; k <= 8; k++) { put(g, top.x + (foot.x - top.x) * k / 7, top.z + (foot.z - top.z) * k / 7); steps(sim, 0.05); } assert.equal(news().filter((n) => n.c === News.Step).length, 8);
  put(g, end.x, end.z); steps(sim, 0.1); assert.equal(notice.stage, Stage.Out); steps(sim, 4); assert.equal(g.level.state, 'ended'); assert.equal(g.ps.dead, false); for (let h = Held.Numbers; h < Held.Gift; h++) assert.ok(has(h));
});
test('to go out there is no failure: the seconds count, the five have been a night with her, and what she kept lies in the cupboard and gets stronger', () => {
  const { g } = start(5), sim = last!, before = g.ps.pennies; until(sim, Room.Keeping); steps(sim, 3); notice.kept = STRONGER.each * 2 + 1; Health.invuln[g.player] = 0; damage(g, g.player, -1, 1e7, 0, 0, 0, 0); steps(sim, 0.1);
  assert.equal(g.ps.dead, false); assert.equal(notice.stage, Stage.Dark); assert.ok(notice.wentOut && notice.best);
  assert.ok(steps(sim, 10, () => notice.stage === Stage.Down)); const { end } = g.dungeon.notice!.out; put(g, end.x, end.z); steps(sim, 1); const { counts } = g.home.register;
  assert.equal(counts[TOLD], 1); assert.equal(counts[TOLD_BY[5]!], 1); assert.equal(counts[BEST_BY[5]!], STRONGER.each * 2 + 1); assert.ok(counts[LAST_BY[5]!]! > 0); assert.ok(counts[HELD_BY[5]!]! > 0); assert.equal(g.ps.pennies, before); for (let c = 0; c < 5; c++) assert.equal(counts[WITH_IDS[c]!], 1);
  const it = g.ps.stash.find((i) => i.base === NOTICE_GIFTS[5])!; assert.ok(it); assert.equal(it.steps, 2); assert.equal(g.level.job!.gift, it);
  const s = toSave(g); assert.equal(s.job, null, 'the next page is the night she left'); assert.ok(readSave(JSON.stringify(s))!.stash.some((i) => i.b === NOTICE_GIFTS[5] && i.s === 2));
  // Told again, and held for longer: the same thing, and better.
  const again = start(5, 4, { stash: s.stash, register: s.register }); until(again, Room.Keeping); steps(again, 1); notice.kept = STRONGER.each * 4 + 1; damage(again.g, again.g.player, -1, 1e7, 0, 0, 0, 0); steps(again, 0.1); steps(again, 10, () => notice.stage === Stage.Down); put(again.g, again.g.dungeon.notice!.out.end.x, again.g.dungeon.notice!.out.end.z); steps(again, 1);
  const mine = again.g.ps.stash.filter((i) => i.base === NOTICE_GIFTS[5]); assert.equal(mine.length, 1); assert.equal(mine[0]!.steps, 4); assert.equal(notice.before, 1);
});
test('a page that is closed in the middle has counted nothing, and one who goes home early neither', () => {
  const { g } = start(0), sim = last!; until(sim, Room.Names); const s = toSave(g); assert.equal(s.job, null); assert.equal(s.register.counts[TOLD], undefined); assert.equal(s.run.with, -1);
  const odd = readSave(JSON.stringify({ ...newSave(0), job: { id: JobId.Notice, round: 9, seed: -4 }, register: { counts: { [TOLD]: 'x', [BEST_BY[0]!]: -3 }, deeds: [] } }))!; assert.equal(odd.job!.round, 1); assert.equal(odd.register.counts[TOLD], 0); assert.equal(odd.register.counts[BEST_BY[0]!], 0);
});
test('nothing of it is left on an ordinary night, and it hangs on the door once her name has been said', () => {
  start(); const sim = flatSim(systems); sim.init(); assert.equal(notice.on, false); for (let h = 0; h < HELD_COUNT; h++) assert.ok(has(h)); assert.equal(five.any, false); assert.equal(pinned(sim.g), false); sim.g.home.inside = true; sim.g.home.told = 5; assert.equal(pinned(sim.g), false); sim.g.home.told = 6; assert.equal(pinned(sim.g), NOTICE_OPEN); sim.g.run.job = JobId.Toll; assert.equal(pinned(sim.g), false); assert.ok(noticeJob.own && noticeJob.plain);
});
test('all six can be played to the end by somebody who plays as people do', () => { for (let cls = 0; cls < CLASS_COUNT; cls++) { const r = tell(20 + cls, 'average', cls); assert.equal(r.why, ''); assert.ok(r.kept > 25 && r.kept < 260, `${cls}: ${r.kept}`); assert.ok(r.whole < 660); } });
