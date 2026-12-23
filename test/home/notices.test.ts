/** The board by the door: what is written on it, what each condition does, and what is paid. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { BUILT } from '../../src/game/areas.ts';
import { Brain, Corpse, Doorway, Elite, Fighter, Health, Model, Transform, Zone } from '../../src/game/components.ts';
import { CONDITIONS_DO as C } from '../../src/game/data/enemies.ts';
import { CONDITION_IDS, CONDITION_WEIGHT, Kind, NOTICES, PAY_FROM, PAY_IDS } from '../../src/game/data/nights.ts';
import { S } from '../../src/game/enemies/mind.ts';
import { spawnEnemy } from '../../src/game/enemies/index.ts';
import { deadPower, isBig, lateness } from '../../src/game/foes.ts';
import { Button } from '../../src/game/game.ts';
import { AREA_KEYS, MODEL_FILES, AreaId, ModelId, Rarity, SkillId } from '../../src/game/ids.ts';
import { fits, treasuresOf } from '../../src/game/keepsakes.ts';
import { fireMul, refreshStats } from '../../src/game/player/state.ts';
import { goingOn, nextNight, taken } from '../../src/game/save.ts';
import { addZone } from '../../src/game/systems/combat.ts';
import { BOARD, boardAt, boardStand } from '../../src/game/systems/home.ts';
import { writeBoard } from '../../src/game/systems/notices.ts';
import { fillWorn, home, thing } from './util.ts';
import { night, notice, savedNight } from './night.ts';

const by = (g: { home: { board: { condition: number }[] } }) => g.home.board.map((n) => CONDITION_WEIGHT[n.condition]!).sort();

// ------------------------------------------------------------------------------------------ the board

test('three different ones, light and heavy, for things that can be kept; the same again from the same night', () => {
  const conditions = new Set<number>(), payments = new Set<number>();
  for (let seed = 1; seed <= 60; seed++) for (const cls of [0, 3]) {
    const { g } = home(seed); g.ps.cls = cls; if (seed % 2) fillWorn(g); g.home.night = 1 + seed % 9;
    const b = writeBoard(g); assert.deepEqual(writeBoard(g), b); assert.equal(b.length, 3);
    assert.equal(new Set(b.map((n) => n.condition)).size, 3); assert.equal(new Set(b.map((n) => n.pay)).size, 3);
    g.home.board = b; assert.deepEqual(by(g), g.home.night < 3 ? [1, 2, 2] : [1, 2, 3]);
    for (const n of b) {
      const w = CONDITION_WEIGHT[n.condition]!, pay = PAY_IDS[n.pay]!; conditions.add(n.condition); payments.add(n.pay);
      assert.equal(n.area, AreaId.Abbey); assert.ok(PAY_FROM[n.pay]! <= w); assert.equal(n.pennies > 0, pay === 'pennies'); if (pay === 'pennies') assert.ok(n.pennies >= NOTICES.pennies * w && n.pennies < 2000);
      if (pay === 'cherished') assert.ok(treasuresOf(cls).some((t) => ['snuffer', 'shroud', 'lantern', 'ring', 'hood', 'gloves', 'boots', 'brooch'][n.slot] === t.slot));
      if (pay === 'strengthened') assert.ok(g.ps.equipped[n.slot]!.steps <= 3); if (pay !== 'cherished' && pay !== 'strengthened') assert.equal(n.slot, -1);
      if (CONDITION_IDS[n.condition] === 'nobody') assert.notEqual(pay, 'twoAtLamps');
    }
  }
  assert.equal(conditions.size, CONDITION_IDS.length); assert.equal(payments.size, PAY_IDS.length);
});

test('written when the night begins, also the first; a reload shows the same three, whatever has happened since', () => {
  const a = night(null); assert.equal(a.g.home.board.length, 3); const was = JSON.stringify(a.g.home.board); a.g.ps.equipped[0] = thing(a.g, 0); a.g.home.picked = 1; const s = a.kept();
  assert.equal(JSON.stringify(night(s).g.home.board), was); assert.equal(taken(s)!.condition, a.g.home.board[1]!.condition);
  const n = nextNight(s, taken(s)); assert.deepEqual(n.run.notice, s.board[1]); assert.deepEqual([n.board, n.picked], [[], -1]);
  // Finished, and the page closed without a word: what she said she would take. Nothing said: a plain night.
  s.nightsDone = s.night; assert.deepEqual(goingOn(s).run.notice, s.board[1]); s.picked = -1; assert.equal(goingOn(s).run.notice, null); assert.equal(goingOn(s).night, 2);
});

test('a new place is written about as soon as the way is open, and nobody is sent where they can not go', () => {
  const built = BUILT as AreaId[], there = new Set<string>(); built.push(AreaId.Weir);
  try {
    const { g } = home(4); g.home.night = 4; g.home.board = writeBoard(g); assert.ok(g.home.board.every((n) => n.area === 0));
    const said = g.home.board[2]!, h = home(4); h.g.home.night = 4; h.g.home.board = writeBoard(h.g); h.g.home.picked = 2; h.g.events.emit(Ev.BossDead, -1); h.step(); assert.equal(h.g.home.candles[0], 1);
    assert.equal(h.g.home.board.filter((n) => n.area === AreaId.Weir).length, 1); assert.deepEqual(h.g.home.board[2], said, 'a promise is a promise');
    for (let seed = 1; seed < 80; seed++) { const k = home(seed).g; k.home.night = 5; k.home.candles = [3, 0, 0]; const b = writeBoard(k); assert.equal(b.filter((n) => n.area === AreaId.Weir).length >= 1, true); for (const n of b) if (n.area === AreaId.Weir) there.add(CONDITION_IDS[n.condition]!); }
    // Dogs went everywhere, and every place has a big one of its own.
    assert.ok(there.has('dogs') && there.has('outing'), [...there].join());
    const s = savedNight(3); s.candles = [0, 0, 0]; assert.equal(nextNight(s, { ...notice('coffee'), area: AreaId.Weir }).run.area, 0);
  } finally { built.pop(); }
});

test('in the house: a click on the board and she walks up to it, picks, and turns away', () => {
  const r = night(savedNight(2)), { g, d } = r, h = d.home!, s = boardStand(h), b = boardAt(h); assert.ok(g.home.inside && g.nav.free(s.x, s.z, 0.42));
  const q = g.world.query(Doorway); let e = -1; for (let i = 0; i < q.count; i++) if (Doorway.index[q.ids[i]!] === BOARD) e = q.ids[i]!; assert.ok(e >= 0);
  const click = (x: number, z: number, hover = 0) => { g.input.aimX = x; g.input.aimZ = z; g.input.hover = hover; g.input.pressed = Button.Move; g.input.held = 0; };
  g.commands.pickNotice(1); r.run(0.1); assert.equal(g.home.picked, -1, 'not from across the room');
  r.go(h.stand[3]!.x, h.stand[3]!.z); click(b.x, b.z, g.world.ref(e)); r.run(5); assert.ok(g.home.reading && g.home.talking === 0 && !g.home.coats); assert.ok(g.home.inside && g.home.passing === 0);
  g.commands.pickNotice(2); r.run(0.1); assert.equal(g.home.picked, 2); g.commands.pickNotice(7); r.run(0.1); assert.equal(g.home.picked, 2); g.commands.pickNotice(-1); r.run(0.1); assert.equal(g.home.picked, -1);
  // The page holds the night still while the board is up, so nothing runs between the answer and turning away.
  g.commands.pickNotice(1); g.commands.leave(); r.run(0.1); assert.equal(g.home.reading, false); assert.equal(g.home.picked, 1); click(b.x, b.z, g.world.ref(e)); r.run(1); assert.ok(g.home.reading);
  click(h.stand[1]!.x, h.stand[1]!.z); r.run(4); assert.equal(g.home.reading, false);
});

test('Loose Change doubles what the dead leave, and not what was written down and agreed to', () => {
  const paid = (change: number) => { const r = night(savedNight(3, notice('coffee', 'pennies', -1, 520))), { g } = r; r.leave(); g.run.gifts[Kind.change] = change; let fell = 0; r.run(0.1); r.saw(-1); g.events.emit(Ev.BossDead, -1); r.run(1 / 60); for (const i of r.saw(Ev.Pennies)) if (g.events.v[i]! === 520) fell++; return fell; };
  assert.equal(paid(0), 1); assert.equal(paid(1), 1);
});

// -------------------------------------------------------------------------------------- the conditions

/** A night under a condition, out on the first stair. */
const under = (c: Parameters<typeof notice>[0], n = 4) => { const r = night(savedNight(n, notice(c))); r.leave(); r.run(0.1); return r; };
const plain = (n = 4) => { const r = night(savedNight(n)); r.leave(); r.run(0.1); return r; };
/** Everybody who comes in over a night with all lamps lit, by model; those that lead not among them. */
function census(r: ReturnType<typeof night>) {
  const count = new Array<number>(MODEL_FILES.length).fill(0), seen = new Set<number>(); r.g.ps.godMode = true;
  const look = () => { for (const e of r.foes()) if (!seen.has(r.g.world.ref(e))) { seen.add(r.g.world.ref(e)); if (!r.g.world.has(e, Elite)) count[Model.id[e]!]!++; } };
  for (let i = 0; i < 3; i++) { r.light(i, look); r.run(2.5, look); r.calm(); r.run(0.3, look); }
  return { count, all: count.reduce((a, b) => a + b, 0) };
}

test('who comes: dogs, a big family, a deep sleep, the ringers', () => {
  const usual = census(plain()), dogs = census(under('dogs')), family = census(under('bigFamily')), quiet = census(under('quiet')), outing = census(under('outing'));
  const small = (c: typeof usual) => c.count[1]! + c.count[2]!;
  assert.ok(dogs.count[3]! > usual.count[3]! * 2.2 && small(dogs) < small(usual) * 0.45, `${dogs.count} of ${usual.count}`); assert.ok(dogs.all < usual.all);
  assert.ok(family.all > usual.all * 1.15 && family.all < usual.all * 1.6, `${family.all} of ${usual.all}`); assert.ok(quiet.all > usual.all * 1.05 && quiet.all < family.all + 5, `${quiet.all}`);
  assert.ok(outing.count[5]! >= usual.count[5]! + 8, `${outing.count[5]} of ${usual.count[5]}`);
});

test('dogs and an outing at the Weir and in the Long Field: the same, with whoever is small and whoever is big there', () => {
  for (const [area, small, big] of [[AreaId.Weir, ModelId.Drowned, ModelId.Lockman], [AreaId.Field, ModelId.Gleaner, ModelId.Mower], [AreaId.School, ModelId.Slate, ModelId.Monitor]] as const) {
    const at = (c?: Parameters<typeof notice>[0]) => { const s = savedNight(4, c ? { ...notice(c), area } : null); s.run.area = area; const r = night(s, 5, area); r.leave(); r.run(0.1); assert.equal(r.g.dungeon.area, area); return census(r); };
    const usual = at(), dogs = at('dogs'), outing = at('outing');
    assert.ok(dogs.count[ModelId.Wickhound]! > usual.count[ModelId.Wickhound]! * 2 && dogs.count[small]! < usual.count[small]! * 0.5, `${AREA_KEYS[area]}: ${dogs.count} of ${usual.count}`);
    assert.ok(outing.count[big]! >= usual.count[big]! + 8, `${AREA_KEYS[area]}: ${outing.count[big]} of ${usual.count[big]}`);
    for (const c of [usual, dogs, outing]) for (const m of [ModelId.TallowedA, ModelId.TallowedB, ModelId.Chandler, ModelId.Tollman]) assert.equal(c.count[m], 0, 'one of the abbey\'s');
  }
});

test('everybody who was anybody: twice as many are remembered; and in the third hall there is always one', () => {
  for (const [begin, many] of [[plain, 4], [() => under('anybody'), 8]] as const) {
    const r = begin(), names = new Set<number>(); r.g.ps.godMode = true; let last = 0;
    const look = () => { for (const e of r.foes()) if (r.g.world.has(e, Elite)) { names.add(Elite.name[e]!); if (r.g.level.lampsLit === 3 && r.g.dungeon.packs![Brain.pack[e]!]!.wave >= 0) last = 1; assert.ok(Health.max[e]! > 60); } };
    for (let i = 0; i < 3; i++) { r.light(i, look); r.run(2, look); }
    for (const k of r.d.packs!) { r.go(k.x, k.z); r.run(0.4, look); }
    assert.equal(names.size, many); assert.equal(last, 1);
    r.calm(); r.run(0.2); for (const n of names) assert.ok(r.g.level.finished.includes(n), 'read out'); assert.equal(new Set(r.g.level.finished).size, r.g.level.finished.length);
  }
  // The first night has one, at the very end of it.
  const r = night(null); r.g.ps.godMode = true; let n = 0; const look = () => { for (const e of r.foes()) if (r.g.world.has(e, Elite)) n = r.g.level.lampsLit; };
  r.light(0, look); r.light(1, look); r.run(2, look); assert.equal(n, 0); r.light(2, look); r.run(2, look); assert.equal(n, 3);
});

test('no moon, fog, short of oil, thin skin, coffee: what she has, and what they have', () => {
  const a = plain(), flame = a.g.ps.flameMax, hand = Fighter.power[a.p]!, dead = deadPower(a.g); a.run(3); const reach = a.g.ps.lanternRadius;
  const light = (c: 'noMoon' | 'fog') => { const r = under(c); r.run(3); return r.g.ps.lanternRadius; };
  assert.ok(Math.abs(light('noMoon') / reach - 0.5) < 0.02); assert.ok(Math.abs(light('fog') / reach - 0.7) < 0.02);
  const skills = fireMul(plain().g), short = under('shortOfOil').g; assert.equal(short.ps.flameMax, flame / 2); assert.ok(Math.abs(fireMul(short) / skills - 1.5) < 1e-9);
  const t = under('thinSkin'); assert.ok(Math.abs(Fighter.power[t.p]! / hand - 2) < 1e-5); assert.ok(Math.abs(deadPower(t.g) / dead - 2) < 1e-9);
  // How far one of them sees her.
  const noticed = (c: 'fog' | 'quiet' | null) => { const r = c ? under(c) : plain(); r.calm(); r.run(0.1); let far = 0; const { start } = r.d; for (let d = 1; d < 9; d += 0.5) { const s = Math.sin(start.rot), k = Math.cos(start.rot); if (!r.g.nav.sight(start.x, start.z, start.x + s * d, start.z + k * d)) break; const e = spawnEnemy(r.g, ModelId.Tollman, start.x + s * d, start.z + k * d, start.rot + Math.PI, -1, 'idle', 1); r.go(start.x, start.z); r.run(0.3); if (Brain.state[e]! >= S.Alert) far = d; r.g.world.kill(e); r.run(0.1); } return far; };
  const usual = noticed(null); assert.ok(noticed('fog') < usual && noticed('quiet') < usual, `${usual}`);
});

test('strong coffee: they walk a quarter faster and are warned of just as long', () => {
  const speed = (r: ReturnType<typeof night>) => { r.calm(); r.run(0.1); const { start } = r.d, e = spawnEnemy(r.g, ModelId.TallowedA, start.x, start.z + 0.1, 0, -1, 'idle', 1); r.g.ps.godMode = true; Brain.state[e] = S.Hunt; let far = 0, n = 0;
    r.run(4, () => { if (Brain.state[e] === S.Hunt && Math.hypot(Transform.x[e]! - Transform.x[r.p]!, Transform.z[e]! - Transform.z[r.p]!) > 3) { far += Math.hypot(Transform.x[e]! - Transform.px[e]!, Transform.z[e]! - Transform.pz[e]!); n++; } if (r.g.tick % 90 === 0) { const l = r.d.lamps[0]!; r.go(l.x + 2 * Math.sin(l.rot), l.z + 2 * Math.cos(l.rot)); Transform.x[e] = l.x + Math.sin(l.rot) * 9; Transform.z[e] = l.z + Math.cos(l.rot) * 9; } });
    return n ? far / n * 60 : 0; };
  const usual = speed(plain()), quick = speed(under('coffee')); assert.ok(usual > 1 && quick / usual > 1.08 && quick / usual < 1.45, `${usual} ${quick}`);
});

test('second helpings: everybody gets up once more, weaker, where they fell, and is paid for once', () => {
  const r = under('again'), { g } = r; g.ps.godMode = true; const l = r.d.lamps[0]!; r.go(l.x, l.z + 4); r.run(1); const e = r.foes().find((q) => !g.world.has(q, Elite) && !isBig(Model.id[q]!))!, x = Transform.x[e]!, z = Transform.z[e]!, hp = Health.max[e]!, n = r.foes().length, had = g.ps.pennies;
  r.finish(e); r.run(0.1); const paid = g.ps.pennies - had; assert.ok(paid > 0); assert.equal(r.foes().length, n - 1); r.run(C.again.after + 0.2);
  const up = r.foes().find((q) => Math.hypot(Transform.x[q]! - x, Transform.z[q]! - z) < 1.2 && Math.abs(Health.max[q]! - hp * C.again.hp) < 0.01)!; assert.ok(up !== undefined); assert.ok(g.world.query(Corpse).count === 0, 'the body has got up'); assert.equal(g.home.register.counts['kill.tallowed_a'] ?? g.home.register.counts['kill.tallowed_b'] ?? g.home.register.counts['kill.wickhound'], 1);
  r.run(2); assert.ok(Brain.state[up]! >= S.Alert); const now = g.ps.pennies; r.finish(up); r.run(3); assert.equal(g.ps.pennies, now); assert.equal(r.foes().length, n - 1, 'and that is that');
});

test('a warm night: what burns goes on burning, hers and theirs; a candle is only a candle', () => {
  const r = under('warm'), life = (skill: number) => Zone.max[addZone(r.g, skill, 0, r.p, 5, 5, 1, 2, 1, 0, 0, 0)]!; assert.deepEqual([life(SkillId.WaxPuddle), life(SkillId.Wickstep), life(SkillId.Vigil)], [6, 6, 2]);
  const p = plain(); assert.equal(Zone.max[addZone(p.g, SkillId.WaxPuddle, 0, p.p, 5, 5, 1, 2, 1, 0, 0, 0)], 2);
});

test('the lamps are unwell: they catch, and mend nobody, and neither does the house', () => {
  for (const c of ['lampsUnwell', 'coffee'] as const) {
    const r = under(c), { g, p, d } = r; g.ps.godMode = true; g.ps.level = 6; refreshStats(g); Health.hp[p] = 20; // as far as one gets: what she learns mends her a little, too
    r.light(1); r.run(6, r.calm); assert.ok(g.level.lamps[1]!.lit); assert.equal(Health.hp[p]! > 21, c === 'coffee');
    Health.hp[p] = 20; g.ps.chrism = 0; const q = d.home!.doors[1]!; r.go(q.x + Math.sin(q.rot) * 0.7, q.z + Math.cos(q.rot) * 0.7);
    const doors = g.world.query(Doorway); let e = -1; for (let i = 0; i < doors.count; i++) if (Doorway.index[doors.ids[i]!] === 1) e = doors.ids[i]!;
    g.input.hover = g.world.ref(e); g.input.aimX = q.x; g.input.aimZ = q.z; g.input.pressed = Button.Move; r.run(1.5); assert.ok(g.home.inside); assert.equal(Health.hp[p]! > 21, c === 'coffee'); assert.equal(g.ps.chrism > 0, c === 'coffee');
  }
});

test('back by midnight: after eight minutes, harder every minute; whoever keeps the candle, too', () => {
  const r = under('midnight'); assert.equal(lateness(r.g), 1); r.g.level.seconds = 470; assert.equal(lateness(r.g), 1); r.g.level.seconds = 480 + 120; assert.ok(Math.abs(lateness(r.g) - 1.3) < 1e-9);
  const p = plain(); p.g.level.seconds = 900; assert.equal(lateness(p.g), 1);
});

test('nobody you know: something cherished at every lamp, and only once', () => {
  const r = under('nobody'), { g } = r; g.ps.godMode = true; const n = () => (g.home.register.counts['found.cherished'] ?? 0);
  r.light(0, () => {}); r.run(0.1); assert.equal(n(), 1); const s = r.kept(); assert.equal(s.tonight.extra, 1);
  const b = night(s); b.g.ps.godMode = true; b.leave(); b.light(0, () => {}); b.run(0.1); assert.equal(b.g.home.register.counts['found.cherished'], 1, 'not again after a reload'); b.light(1, () => {}); b.light(2, () => {}); b.run(0.1); assert.ok(b.g.home.register.counts['found.cherished']! >= 3);
});

test('once only: she goes out, and it is morning', () => {
  const r = under('onceOnly'), { g } = r; r.fall(); assert.ok(g.run.over && g.ps.dead); const s = r.kept(); assert.equal(s.run.over, true, 'known at once');
  g.commands.respawn(); r.run(1); assert.ok(g.ps.dead); r.run(2); assert.equal(g.level.state, 'ended'); assert.equal(g.home.nightsDone, 3);
  const n = goingOn(s); assert.deepEqual([n.night, n.run.over, n.run.notice, n.seed], [4, false, null, 0]); assert.equal(n.nightsDone, 3); assert.equal(g.home.register.counts.notices, undefined);
  const p = plain(); p.fall(); p.g.commands.respawn(); p.run(3); assert.equal(p.g.ps.dead, false);
});

// --------------------------------------------------------------------------------------------- the pay

test('paid when the candle is out, once: pennies, something cherished, something stronger, years', () => {
  const settle = (pay: Parameters<typeof notice>[1], slot = -1, set?: (h: ReturnType<typeof home>) => void, times = 1) => {
    const h = home(3); h.g.home.night = 4; h.g.home.nightsDone = 3; h.g.run.notice = notice('noMoon', pay, slot, 520); set?.(h); h.step(); const had = h.g.ps.pennies, years = h.g.home.trade.earned;
    for (let i = 0; i < times; i++) { h.g.events.emit(Ev.BossDead, -1); h.step(2); } return { g: h.g, pennies: h.g.ps.pennies - had, years: h.g.home.trade.earned - years };
  };
  assert.equal(settle('pennies').pennies, 150 + 520); assert.equal(settle('pennies', -1, undefined, 2).pennies, 300 + 520, 'the same night again pays nothing more');
  for (let slot = 0; slot < 8; slot++) { const { g } = settle('cherished', slot), it = g.ps.bag[g.ps.bag.length - 1]!; assert.deepEqual([it.slot, it.rarity], [slot, Rarity.Cherished]); assert.ok(fits(it, 0)); assert.ok(it.level >= 11); }
  const full = settle('cherished', 2, ({ g }) => { while (g.ps.bag.length < g.ps.bagMax) g.ps.bag.push(thing(g, 1)); fillWorn(g); while (g.ps.stash.length < g.ps.stashMax) g.ps.stash.push(thing(g, 1)); }).g; assert.equal(full.home.bundle!.items[0]!.slot, 2);
  const strong = settle('strengthened', 1, ({ g }) => fillWorn(g)).g; assert.equal(strong.ps.equipped[1]!.steps, 2); assert.equal(strong.ps.equipped[0]!.steps, 0);
  const other = settle('strengthened', 1, ({ g }) => { g.ps.equipped[1] = thing(g, 1); g.ps.equipped[1]!.steps = 5; g.ps.equipped[3] = thing(g, 3); }).g; assert.equal(other.ps.equipped[3]!.steps, 2, 'another, when that one can take no more');
  assert.ok(settle('strengthened', 1).pennies > 150, 'or pennies, when she wears nothing');
  const plainYears = settle('pennies').years, half = settle('years').years; assert.equal(plainYears, 100 + 80); assert.equal(half, 270);
});

test('four more good things to find: one at each lamp and two at the last', () => {
  const r = night(savedNight(4, notice('coffee', 'finds'))), { g } = r; g.ps.godMode = true; r.leave(); r.calm(); let last = g.home.tonight.found; const got: number[] = [];
  for (let i = 0; i < 3; i++) { r.light(i, () => {}); r.run(0.1, () => {}); got.push(g.home.tonight.extra); assert.ok(g.home.tonight.found > last); last = g.home.tonight.found; }
  assert.deepEqual(got, [1, 2, 3]); assert.equal(NOTICES.finds, 4);
});
