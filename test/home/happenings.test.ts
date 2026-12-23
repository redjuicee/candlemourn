/** Happenings: what is laid out and when, that each can be done, gives what it says and only once, and that nothing happens to whoever walks past. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { Brain, Corpse, Fighter, Health, Loot, Model, Motion, Transform as T } from '../../src/game/components.ts';
import { damage } from '../../src/game/damage.ts';
import { DRAWN, HAPPEN as N, HAPPEN_COUNTS, HAPPEN_IDS, Happen, HOPS, hopX, hopZ, Is, LETTERS, Now, OWN, RARE, RARE_FROM, TURNS } from '../../src/game/data/happenings.ts';
import { Kind } from '../../src/game/data/nights.ts';
import { draught } from '../../src/game/draught.ts';
import { layOut, ownTonight, rareTonight, tonights } from '../../src/game/happenspots.ts';
import { Rarity, roleOf, Side } from '../../src/game/ids.ts';
import { readSave, toSave } from '../../src/game/save.ts';
import { dogAt } from '../../src/game/systems/dog.ts';
import { S } from '../../src/game/enemies/mind.ts';
import { P } from '../../src/game/player/state.ts';
import { goose, things as H } from '../../src/game/systems/happenings.ts';
import { INSCRIPTIONS } from '../../src/game/text.ts';
import { nextGuest, scene, wellKnows } from '../../src/game/systems/scenes.ts';
import { CAKE, CARDS, EEL, FOUND, HAPPENINGS, HAT, HOP, LIKENESS, REMEMBER, RIDDLES, THERE, WELL } from '../../src/game/words/happenings.ts';
import { night, savedNight } from './night.ts';
import { everything } from './util.ts';

const at = (of: number, part = 0) => { for (let i = 0; i < H.count; i++) if (H.of[i] === of && H.part[i] === part) return i; return -1; };
/** The first night of the Mourner's with this one on its list, and she can't be hurt. */
function on(of: number, area = 0, seed = 5) {
  let n = OWN.includes(of) ? 3 : 2; if (RARE.includes(of)) { n = RARE_FROM; while (!rareTonight(0, n).includes(of)) n++; } else while (!OWN.includes(of) && !tonights(0, n, 0).includes(of)) n++;
  const h = night(savedNight(n), seed, area); h.g.ps.godMode = true; h.leave(); h.run(1 / 60); assert.ok(at(of) >= 0, HAPPEN_IDS[of]);
  const said = (what: number) => { let k = 0; while (h.news.next()) if (h.g.events.type[h.news.i] === Ev.Happen && h.g.events.b[h.news.i] === what && h.g.events.c[h.news.i] === of) k++; return k; };
  const to = (part = 0) => { const i = at(of, part); h.go(H.x[i]!, H.z[i]!); };
  const counted = () => h.g.home.register.counts[HAPPEN_COUNTS[of]!] ?? 0;
  /** What a hall full of finished ones is worth to the register comes a moment later: not now. */
  const settled = () => { h.run(8, h.calm); return h; };
  return { ...h, said, to, counted, settled };
}
const lying = (g: ReturnType<typeof night>['g'], rarity: number) => { const q = g.world.query(Loot); let n = 0; for (let i = 0; i < q.count; i++) if (Loot.rarity[q.ids[i]!]! >= rarity) n++; return n; };

test('none on the first night; never the same two nights running; all eight within two rounds; two dozen letters and no more', () => {
  for (let cls = 0; cls < 5; cls++) {
    assert.deepEqual(tonights(cls, 1, 0), []);
    let before: number[] = [];
    for (let n = 2; n < 200; n++) {
      const t = tonights(cls, n, 0); assert.ok(t.length === 2 && t[0] !== t[1]); assert.ok(!t.some((k) => before.includes(k)), `night ${n}`);
      assert.ok(!tonights(cls, n, LETTERS).includes(Happen.letter)); before = t;
    }
    for (let from = 2; from < 90; from += 8) { const all = new Set<number>(); for (let n = from; n < from + 8; n++) for (const k of tonights(cls, n, 0)) all.add(k); assert.ok(all.size >= TURNS, `${from}: ${[...all]}`); }
  }
});

test('in all five places there is room for each of them, aside from lamps, chests and each other, where she can walk to', () => {
  for (const area of [0, 1, 2, 3, 4]) for (const seed of [3, 5]) {
    const { g, d } = night(savedNight(3), seed, area);
    for (let of = 0; of < HAPPEN_IDS.length; of++) {
      if (OWN.includes(of) && OWN[area] !== of) continue;
      const { lays, asked } = layOut(g, [of]), again = layOut(g, [of]); assert.ok(lays.length > 0, `${HAPPEN_IDS[of]} in ${area}, ${seed}`); assert.deepEqual(again.lays, lays);
      for (const l of lays) {
        assert.ok(g.nav.free(l.x, l.z, 0.5)); assert.ok(['hall', 'hub'].includes(roleOf(l.place))); for (const q of d.lamps) assert.ok(Math.hypot(q.x - l.x, q.z - l.z) > 4.5);
        g.nav.requestPath(1, d.start.x, d.start.z, l.x, l.z, 0.45); const p = g.nav.path(1); assert.ok(p.count > 0 && Math.hypot(p.points[p.count * 2 - 2]! - l.x, p.points[p.count * 2 - 1]! - l.z) < 0.6, HAPPEN_IDS[of]);
      }
      if (of === Happen.stones) { const R = RIDDLES[asked!.riddle]!; assert.equal(asked!.names[asked!.right], R.right); assert.equal(new Set(asked!.names).size, 3); assert.ok(d.inscriptions.some((q) => q.place === lays[0]!.place && INSCRIPTIONS[q.place][q.index]!.id === R.by), 'the answer is on a wall of the same hall'); }
    }
  }
});

test('somebody sitting down: she asks, it lies in another hall, she gives a kindness for it', () => {
  const h = on(Happen.boot), { g } = h, e = g.world.deref(H.ref[at(Happen.boot)]!); assert.notEqual(Fighter.side[e], Side.Dead);
  h.run(1); assert.equal(H.is[at(Happen.boot, 1)], Is.Away); h.to(); h.run(1.5, h.calm); assert.equal(h.said(Now.Begins), 1); assert.equal(H.is[at(Happen.boot, 1)], Is.Waits);
  h.to(1); h.run(0.2, h.calm); assert.equal(H.is[at(Happen.boot, 1)], Is.Busy); const had = g.run.order.length; h.go(T.x[e]! + 0.8, T.z[e]!); h.run(1.5, h.calm);
  assert.equal(g.run.order.length, had + 1); assert.equal(h.counted(), 1); h.run(2, h.calm); assert.equal(g.run.order.length, had + 1); assert.equal(h.counted(), 1);
  // Opened again: she has gone.
  const b = night(h.kept(), 5); b.leave(); b.run(0.1); assert.equal(at(Happen.boot), -1);
});

test('hitting her ends it, and nothing else', () => {
  const h = on(Happen.boot), { g } = h, e = g.world.deref(H.ref[at(Happen.boot)]!), had = g.ps.pennies; h.to(); h.run(0.3, h.calm); Health.invuln[e] = 0;
  damage(g, e, g.player, 10, 0, 1, 0, 0); h.run(0.1); assert.equal(h.said(Now.Over), 1); assert.equal(H.is[at(Happen.boot)], Is.Done); assert.equal(h.counted(), 0); assert.ok(g.world.isAlive(e) && !g.world.has(e, Corpse)); assert.equal(g.run.order.length, 0); assert.ok(g.ps.pennies >= had);
});

test('a dinner for eleven: they come by fours, it is over after 25 seconds, and it pays; walked away from, it does not', () => {
  const h = on(Happen.dinner), { g } = h; h.to(); h.run(1.3, h.calm); assert.equal(h.said(Now.Begins), 1);
  let most = 0; h.run(20, () => { most = Math.max(most, h.foes().filter((e) => Math.hypot(T.x[e]! - H.x[at(Happen.dinner)]!, T.z[e]! - H.z[at(Happen.dinner)]!) < 9).length); }); assert.ok(most >= 9, `${most}`);
  const lay = lying(g, Rarity.Kept) + g.ps.bag.length, pence = g.ps.pennies; h.run(6); assert.equal(h.counted(), 1); assert.ok(g.ps.pennies >= pence + N.dinner.pennies); assert.ok(lying(g, Rarity.Kept) + g.ps.bag.length + g.ps.equipped.filter((i) => i).length >= lay + 1);
  const b = on(Happen.dinner); b.to(); b.run(1.3, b.calm); b.go(b.d.start.x, b.d.start.z); b.run(0.1); assert.equal(b.said(Now.Over), 1); assert.equal(b.counted(), 0);
});

test('the bell: the whole hall is up, and more pennies for each the more there were', () => {
  const h = on(Happen.gong), { g } = h; h.to(); h.run(0.5); for (const e of h.foes()) if (Math.hypot(T.x[e]! - T.x[h.p]!, T.z[e]! - T.z[h.p]!) < 7) h.finish(e); h.run(1.2);
  assert.equal(h.said(Now.Begins), 1); const up = () => h.foes().filter((e) => g.world.has(e, Brain) && Brain.state[e]! >= S.Alert).length;
  h.run(3); const n = up(); assert.ok(n >= 5, `${n} are up`); const had = g.ps.pennies; for (let i = 0; i < 4; i++) { h.calm(); h.run(0.5); } assert.equal(h.counted(), 1); assert.ok(g.ps.pennies - had > n * N.gong.each, `${g.ps.pennies - had}`);
});

test('the one with the change: goes from lamp to lamp, waits for whoever falls behind, gets home after three, and pays when she is caught', () => {
  for (const area of [0, 1, 2]) {
    const h = on(Happen.change, area), { g } = h, i = at(Happen.change), e = g.world.deref(H.ref[i]!); h.run(3); assert.equal(H.is[i], Is.Waits);
    // Somebody who keeps ten metres behind her all the way.
    let steps = 0, s = 0; h.to(); const r = g.events.reader();
    for (; s < 140 && (H.is[i] as number) !== Is.Done; s += 0.5) { h.run(0.5, h.calm); if (!g.world.isAlive(e)) break; h.go(T.x[e]!, T.z[e]!); while (r.next()) if (g.events.type[r.i] === Ev.Happen && g.events.b[r.i] === Now.Step) steps++; }
    assert.equal(steps, 3, `${area}: ${steps} lamps in ${s} s`); assert.ok(s < 100, `${s} s`); assert.equal(h.counted(), 0);
    // Nobody behind her: she stands by the lamp and waits.
    const b = on(Happen.change, area), j = at(Happen.change), f = b.g.world.deref(H.ref[j]!); b.to(); b.run(0.6, b.calm); b.go(b.d.start.x, b.d.start.z); b.run(60); assert.equal(H.is[j], Is.Busy); assert.ok(b.g.world.isAlive(f));
    const had = b.g.ps.pennies; b.go(T.x[f]!, T.z[f]!); for (let k = 0; k < 12 && !b.g.world.has(f, Corpse); k++) { damage(b.g, f, b.p, Health.max[f]! * 0.15, 0, 0, 0, 0); b.run(0.1); }
    b.run(0.2); assert.equal(b.counted(), 1); assert.ok(b.g.ps.pennies >= had + N.change.pennies);
  }
});

test('two candles: one alone goes out again, both together are done, and it can be run', () => {
  for (const seed of [3, 5, 8]) {
    const h = on(Happen.breath, 0, seed), { g } = h, a = at(Happen.breath, 0), b = at(Happen.breath, 1); h.to(0); h.run(0.1); assert.equal(H.is[a], Is.Busy); h.go(H.x[a]! + 2, H.z[a]!); h.run(4.2); assert.equal(H.is[a], Is.Waits); assert.equal(h.counted(), 0);
    assert.ok(Math.hypot(H.x[a]! - H.x[b]!, H.z[a]! - H.z[b]!) - 2 * N.breath.touch < 5.4 * (N.breath.burns - 1)); g.ps.flame = 5;
    h.to(0); h.run(0.1); h.to(1); h.run(0.1); assert.equal(h.counted(), 1); assert.equal(g.ps.flame, g.ps.flameMax);
  }
});

test('the good dog: comes along at her heel, sits down by the stone, and is hers from then on', () => {
  for (const area of [0, 2]) {
    const h = on(Happen.dog, area), { g, d } = h, i = at(Happen.dog), e = g.world.deref(H.ref[i]!); h.to(); h.run(1.5, h.calm); assert.equal(h.said(Now.Begins), 1); assert.equal(Fighter.side[e], Side.Mourner);
    // On foot, along the way to the stone.
    const s = at(Happen.dog, 1); g.nav.requestPath(1, T.x[h.p]!, T.z[h.p]!, H.x[s]!, H.z[s]!, 0.45); const w = g.nav.path(1), way = Array.from({ length: w.count }, (_, k) => [w.points[k * 2]!, w.points[k * 2 + 1]!]);
    let k = 0; for (let t = 0; t < 40 && h.counted() === 0; t += 1 / 60) h.run(1 / 60, () => { h.calm(); const [tx, tz] = way[Math.min(k, way.length - 1)]!, dx = tx! - T.x[h.p]!, dz = tz! - T.z[h.p]!, m = Math.hypot(dx, dz); if (m < 0.3) k++; else if (k < way.length) h.go(T.x[h.p]! + (dx / m) * 0.085, T.z[h.p]! + (dz / m) * 0.085); });
    assert.equal(h.counted(), 1, `${area}: the dog is ${Math.hypot(T.x[e]! - H.x[s]!, T.z[e]! - H.z[s]!).toFixed(1)} m from the stone`); h.run(0.2); assert.equal(g.run.gifts[Kind.dog], 1); assert.equal(dogAt(g), e, 'the same dog'); assert.equal(dogAt(g, 1), -1); assert.ok(d);
  }
});

test('three stones: the right one gives something cherished, a wrong one a few pennies, and nobody is asked twice', () => {
  for (const area of [0, 1, 2]) for (const right of [true, false]) {
    const h = on(Happen.stones, area), { g } = h, part = right ? H.asked!.right : (H.asked!.right + 1) % 3, best = () => everything(g).filter((q) => q.rarity >= Rarity.Cherished).length; h.to(part); h.run(0.6, h.calm); const had = best(), pence = g.ps.pennies; h.run(0.8);
    assert.equal(h.counted(), right ? 1 : 0); assert.equal(best() > had, right); if (!right) assert.ok(g.ps.pennies > pence); for (let p = 0; p < 3; p++) assert.equal(H.is[at(Happen.stones, p)], Is.Done);
  }
});

test('the draught: her light goes and comes back, everybody glows, and five times the pennies', () => {
  const h = on(Happen.draught), { g } = h; h.to(); h.run(1.6, h.calm); assert.equal(h.said(Now.Begins), 1); const bright = 9; h.run(2, () => {}); assert.ok(g.ps.lanternRadius < bright * 0.55, `${g.ps.lanternRadius}`); assert.ok(draught.left > 20);
  const e = h.foes()[0]; if (e !== undefined) { assert.ok(Model.glow[e]! > 0.6); const had = g.ps.pennies; h.finish(e); h.run(0.05); assert.ok(g.ps.pennies - had >= 10); }
  h.run(29); assert.equal(h.counted(), 1); h.run(3); assert.ok(g.ps.lanternRadius > 6); for (const q of h.foes()) if (g.world.has(q, Brain) && Brain.state[q] !== S.Attack && Brain.state[q] !== S.Call) assert.ok(Model.glow[q]! < 0.5);
});

test('each place has one of its own, every third night, and it is not one of the eight', () => {
  for (let area = 0; area < OWN.length; area++) { assert.ok(OWN[area]! >= TURNS); for (let cls = 0; cls < 5; cls++) { assert.deepEqual(ownTonight(cls, 2, area), []); let n = 0; for (let k = 3; k < 33; k++) n += ownTonight(cls, k, area).length; assert.equal(n, 10); } }
});

test('a candle with nobody by it: whoever sits up with it hears three things, it waits for whoever goes away, and pays once', () => {
  const h = on(Happen.situp), { g } = h, i = at(Happen.situp); h.to(); h.run(1.5, h.calm); assert.equal(H.is[i], Is.Busy); h.run(5, h.calm); const so = H.held[i]!; assert.ok(so > 0.2);
  h.go(h.d.start.x, h.d.start.z); h.run(3, h.calm); assert.equal(H.held[i], so); assert.equal(h.counted(), 0);
  g.ps.flame = 3; const had = g.ps.pennies; h.to(); h.run(N.situp.lasts, h.calm); assert.equal(h.counted(), 1); assert.equal(h.said(Now.Step), 3); assert.ok(g.ps.flame > 60); assert.ok(g.ps.pennies >= had + N.situp.pennies);
  const b = night(h.kept(), 5); b.leave(); b.run(0.1); assert.equal(at(Happen.situp), -1);
});

test('an eel in a bucket: he goes where she goes, back into the water, and at the third knock he goes by himself', () => {
  for (const seed of [3, 5, 8]) {
    const h = on(Happen.eel, 1, seed), { g } = h, i = at(Happen.eel), w = at(Happen.eel, 1); assert.ok(g.dungeon.water![Math.floor(H.z[w]!) * g.dungeon.w + Math.floor(H.x[w]!)]! > 0); assert.equal(H.is[w], Is.Away);
    h.to(); h.run(1.5, h.calm); assert.equal(h.said(Now.Begins), 1); assert.equal(H.is[i], Is.Busy); assert.equal(H.is[w], Is.Waits); const had = g.ps.pennies; h.to(1); h.run(0.2, h.calm); assert.equal(h.counted(), 1); assert.ok(g.ps.pennies >= had + N.eel.pennies);
  }
  const b = on(Happen.eel, 1), { g } = b, i = at(Happen.eel); b.to(); b.run(1.5, b.calm); b.go(b.d.start.x, b.d.start.z); b.run(0.1); assert.ok(Math.hypot(H.x[i]! - T.x[b.p]!, H.z[i]! - T.z[b.p]!) < 0.6);
  for (let k = 0; k < N.eel.knocks; k++) { assert.equal(H.is[i], Is.Busy); g.ps.godMode = false; Health.hp[b.p] = Health.max[b.p]!; Health.invuln[b.p] = 0; damage(g, b.p, -1, 5, 0, 0, 0, 0); b.run(0.1); }
  assert.equal(H.is[i], Is.Done); assert.equal(b.counted(), 0); assert.equal(H.is[at(Happen.eel, 1)], Is.Done);
});

test('hopscotch: one to nine in order and the ten beside it; out of turn or too slow is from the beginning', () => {
  for (const seed of [3, 5, 8]) {
    const h = on(Happen.hopscotch, 3, seed), { g } = h, i = at(Happen.hopscotch), to = at(Happen.hopscotch, 1), had = g.ps.pennies, square = (k: number) => h.go(hopX(k, H.x[i]!, H.rot[i]!), hopZ(k, H.z[i]!, H.rot[i]!));
    assert.equal(H.is[to], Is.Away); square(3); h.run(0.3, h.calm); assert.equal(H.is[i], Is.Waits, 'one begins at one');
    square(0); h.run(1.2, h.calm); assert.equal(h.said(Now.Begins), 1); assert.equal(H.is[to], Is.Waits);
    square(1); h.run(0.1, h.calm); square(4); h.run(0.1, h.calm); assert.equal(H.is[i], Is.Waits, 'out of turn'); assert.equal(H.is[to], Is.Away);
    square(0); h.run(1, h.calm); assert.equal(H.is[i], Is.Busy); h.run(N.hopscotch.each + 0.2, h.calm); assert.equal(H.is[i], Is.Waits, 'too slow'); h.run(1, h.calm); assert.equal(H.is[i], Is.Busy);
    for (let k = 1; k < HOPS.length; k++) { assert.equal(h.counted(), 0); square(k); h.run(0.1, h.calm); }
    assert.equal(h.counted(), 1); assert.equal(H.is[i], Is.Done); assert.ok(g.ps.pennies >= had + N.hopscotch.pennies); square(0); h.run(2, h.calm); assert.equal(h.counted(), 1);
  }
});

test('three in hiding: nobody is there until she has asked, each is found by going there, and the one who counts gets up', () => {
  for (const seed of [3, 5, 8]) {
    const h = on(Happen.hiding, 2, seed), { g } = h, i = at(Happen.hiding), her = g.world.deref(H.ref[i]!); h.to(1); h.run(0.3, h.calm); assert.equal(h.counted(), 0); assert.equal(H.is[at(Happen.hiding, 1)], Is.Away);
    h.to(); h.run(1.5, h.calm); assert.equal(H.is[i], Is.Busy); const had = g.ps.pennies;
    for (let p = 1; p <= N.hiding.many; p++) { const e = g.world.deref(H.ref[at(Happen.hiding, p)]!); assert.ok(e >= 0); assert.equal(Fighter.side[e], Fighter.side[her]); assert.equal(h.counted(), 0); h.to(p); h.run(0.2, h.calm); assert.equal(H.is[at(Happen.hiding, p)], Is.Done); assert.equal(Model.flame[e], 1); }
    assert.equal(h.counted(), 1); assert.equal(H.is[i], Is.Done); assert.equal(Model.flame[her], 1); assert.ok(g.ps.pennies >= had + N.hiding.pennies); h.run(1, h.calm); assert.equal(h.counted(), 1);
  }
});

test('the hat: she is off when somebody comes, three times, and with no breath left she gives it up; it goes back on him, once', () => {
  assert.equal(HAT.goose.length, N.hat.runs + 1); assert.equal(HAT.said.length, N.hat.runs + 1); assert.equal(OWN.length, 5);
  let ran = 0; const seeds = [3, 5, 8, 11, 12, 14];
  for (const seed of seeds) {
    const h = on(Happen.hat, 4, seed), { g } = h, i = at(Happen.hat), it = at(Happen.hat, 1), e = g.world.deref(H.ref[it]!); assert.ok(e >= 0); h.to(); h.run(1.2, h.calm); assert.equal(H.is[i], Is.Busy); const had = g.ps.pennies;
    // Up to her on foot, never quicker than somebody walks.
    const after = (secs: number) => { for (let t = 0; t < secs * 60 && H.is[it] === Is.Waits; t++) { const dx = T.x[e]! - T.x[h.p]!, dz = T.z[e]! - T.z[h.p]!, d = Math.hypot(dx, dz) || 1, s = Math.min(5.4 / 60, d); h.go(T.x[h.p]! + dx / d * s, T.z[h.p]! + dz / d * s); h.run(1 / 60, h.calm); } };
    after(25); assert.equal(H.is[it], Is.Busy, `seed ${seed}: ${goose.runs}`); assert.ok(goose.runs >= 1 && goose.runs <= N.hat.runs); ran += goose.runs; assert.equal(h.counted(), 0);
    h.to(); h.run(1.2, h.calm); assert.equal(h.counted(), 1); assert.equal(H.is[i], Is.Done); assert.ok(g.ps.pennies >= had + N.hat.pennies); h.run(1, h.calm); assert.equal(h.counted(), 1);
  }
  assert.ok(ran >= seeds.length * 2, `she runs twice or three times, and seldom into the arms of whoever is after her: ${ran}`);
  // Every place has its own, and every place has a question the stones can ask.
  for (let area = 0; area < OWN.length; area++) assert.ok(RIDDLES.some((r) => r.area === area), `area ${area}`);
});

test('the four bigger ones: none before the fourth night, one on every second or so, each once in eight, seldom two', () => {
  for (let cls = 0; cls < 6; cls++) {
    for (let n = 1; n < RARE_FROM; n++) assert.deepEqual(rareTonight(cls, n), []);
    let one = 0, two = 0; for (let n = RARE_FROM; n < RARE_FROM + 160; n++) { const t = rareTonight(cls, n); assert.ok(t.every((k) => RARE.includes(k)) && new Set(t).size === t.length); if (t.length) one++; if (t.length > 1) two++; }
    assert.equal(one, 80); assert.ok(two > 0 && two < 24, `${two}`);
    for (let from = RARE_FROM; from < 90; from += 8) { const all = new Set<number>(); for (let n = from; n < from + 8; n++) for (const k of rareTonight(cls, n)) all.add(k); assert.equal(all.size, 4); }
  }
});

test('a wedding cake: left alone it is blown out, whoever stands in the way keeps it lit, and there is more for dancing', () => {
  for (const [area, seed] of [[0, 5], [1, 3], [2, 5], [3, 3]] as const) {
    const h = on(Happen.cake, area, seed), { g } = h, i = at(Happen.cake), to = at(Happen.cake, 1); assert.equal(H.is[to], Is.Away); h.to(); h.run(1.5, h.calm); assert.equal(h.said(Now.Begins), 1); assert.equal(H.is[i], Is.Busy); h.run(N.cake.lasts, h.calm); assert.equal(h.counted(), 0, 'nobody stood in the way'); assert.equal(H.is[i], Is.Done); assert.equal(scene.flame, 0);
    // Somebody who sees to the guests, at a walk, and dances in between.
    const b = on(Happen.cake, area, seed), j = at(Happen.cake), s = at(Happen.cake, 1); b.to(); b.run(1.5, b.calm); const had = b.g.ps.pennies, gifts = b.g.run.order.length;
    b.run(N.cake.lasts, () => { b.calm(); if (H.is[j] !== Is.Busy) return; const e = nextGuest(b.g, H.x[j]!, H.z[j]!), near = e >= 0 && Math.hypot(T.x[e]! - H.x[j]!, T.z[e]! - H.z[j]!) < 4, tx = near ? T.x[e]! : H.x[s]!, tz = near ? T.z[e]! : H.z[s]!, dx = tx - T.x[b.p]!, dz = tz - T.z[b.p]!, m = Math.hypot(dx, dz); if (m > 0.2) b.go(T.x[b.p]! + (dx / m) * 0.085, T.z[b.p]! + (dz / m) * 0.085); });
    assert.equal(b.counted(), 1, `${area}: ${scene.flame}`); assert.ok(scene.danced >= 8, `${scene.danced} steps`); assert.ok(b.g.ps.pennies >= had + N.cake.pennies + N.cake.each * 8); assert.equal(b.g.run.order.length > gifts, scene.danced >= N.cake.whole); assert.ok(g);
    const again = night(b.kept(), seed, area); again.leave(); again.run(0.1); assert.equal(at(Happen.cake), -1, 'not twice in a night');
  }
});

test('the bigger ones have a body: sent right to the middle of one she stops beside it, and that begins it', () => {
  for (const which of [Happen.cake!, Happen.cards!, Happen.well!]) for (const a of [0, 2, 4]) {
    const h = on(which), i = at(which); h.settled(); h.go(H.x[i]! + Math.sin(a) * 1.8, H.z[i]! + Math.cos(a) * 1.8); P.going = true; P.goalX = H.x[i]!; P.goalZ = H.z[i]!; h.run(2.2, h.calm);
    assert.equal(H.is[i], Is.Busy, `${HAPPEN_IDS[which]} from ${a}`); assert.ok(Math.hypot(T.x[h.p]! - H.x[i]!, T.z[h.p]! - H.z[i]!) > 0.8); assert.ok(!P.going || Math.hypot(Motion.vx[h.p]!, Motion.vz[h.p]!) < 0.6);
  }
});

test('a game of cards: more cards, enough, or let her have it; it costs no more than was found tonight', () => {
  const play = (part: (mine: number) => number, rich: boolean) => {
    const h = on(Happen.cards), { g } = h, i = at(Happen.cards); h.settled(); h.go(H.x[i]!, H.z[i]!); if (rich) { g.ps.pennies = 200; g.events.emit(Ev.Pennies, h.p, -1, 0, 0, 0, 0, 40); h.run(0.1, h.calm); } else g.ps.pennies = 5;
    h.run(1.3, h.calm); assert.equal(H.is[i], Is.Busy); const had = g.ps.pennies; let hands = 0;
    for (let t = 0; t < 60 && h.counted() === 0; t += 0.25) { if (scene.open) { const p = part(scene.mine); h.to(p); } h.run(0.25, h.calm); if (scene.shown) hands++; }
    assert.equal(h.counted(), 1); assert.ok(hands > 0); return { h, left: g.ps.pennies - had, g };
  };
  const base = N.cards.pennies, a = play((m) => (m < 6 ? 1 : 2), true); assert.ok(a.left >= base - 3 * N.cards.stake);
  const b = play(() => 3, true); assert.ok(b.left < base + 40); assert.equal(b.g.run.order.length, 1, 'she knows what was done'); assert.equal(scene.done, CARDS.thanks);
  // Nothing to put down: nothing can be lost.
  const c = play(() => 1, false); assert.ok(c.left >= base - N.cards.stake, `${c.left}`);
  const d = on(Happen.cards); d.to(); d.run(1.3, d.calm); d.go(d.d.start.x, d.d.start.z); d.run(0.1); assert.equal(d.said(Now.Over), 1); assert.equal(d.counted(), 0);
});

test('a well with a voice: what it asks has one true answer, a wrong one empties the pot, and not knowing costs nothing', () => {
  const play = (part: (n: number) => number, area = 0) => { const h = on(Happen.well, area), { g } = h; h.settled(); h.to(); h.run(1.3, h.calm); const had = g.ps.pennies; let n = 0, was = '', drops = 0; const r = g.events.reader();
    for (let t = 0; t < 60 && H.is[at(Happen.well)] === Is.Busy; t += 0.25) { while (r.next()) if (g.events.type[r.i] === Ev.Happen && g.events.b[r.i] === Now.Step && scene.name === '') drops++; if (scene.open) { if (scene.name !== was) { was = scene.name; n++; assert.notEqual(scene.choices[0], scene.choices[1]); assert.ok(scene.name.length < 62 && scene.choices.every((q) => q.length > 0)); } h.to(part(n)); } h.run(0.25, h.calm); }
    assert.equal(n, 3); return { h, left: g.ps.pennies - had, drops }; };
  for (const area of [0, 1, 2, 3]) { const a = play(() => wellKnows(), area); assert.equal(a.h.counted(), 1); assert.ok(a.left >= 3 * N.well.each); }
  const b = play((n) => (n < 3 ? wellKnows() : 3 - wellKnows())); assert.ok(b.left < N.well.each, 'the last one was wrong'); const c = play((n) => (n < 3 ? wellKnows() : 3)); assert.ok(c.left >= 2 * N.well.each); assert.ok(play(() => 3).h.counted() === 0);
});

test('a likeness: alone or with whoever was fetched, they walk where she walked, and it hangs in the house from then on', () => {
  for (const [area, seed] of [[0, 5], [1, 3], [2, 5], [3, 3]] as const) for (const fetch of [0, 3]) {
    const h = on(Happen.likeness, area, seed), { g } = h, i = at(Happen.likeness); h.to(); h.run(1.5, h.calm); assert.equal(H.is[i], Is.Busy);
    const walk = (x: number, z: number) => { g.nav.requestPath(1, T.x[h.p]!, T.z[h.p]!, x, z, 0.45); const w = g.nav.path(1), way = Array.from({ length: w.count }, (_, k) => [w.points[k * 2]!, w.points[k * 2 + 1]!]); let k = 0; for (let t = 0; t < 30 && k < way.length; t += 1 / 60) h.run(1 / 60, () => { h.calm(); const [tx, tz] = way[Math.min(k, way.length - 1)]!, dx = tx! - T.x[h.p]!, dz = tz! - T.z[h.p]!, m = Math.hypot(dx, dz); if (m < 0.3) k++; else h.go(T.x[h.p]! + (dx / m) * 0.085, T.z[h.p]! + (dz / m) * 0.085); }); };
    for (let k = 0; k < fetch; k++) if (at(Happen.likeness, 2 + k) >= 0) walk(H.x[at(Happen.likeness, 2 + k)]!, H.z[at(Happen.likeness, 2 + k)]!);
    walk(H.x[i]!, H.z[i]!); const m = at(Happen.likeness, 1); walk(H.x[m]!, H.z[m]!); h.go(H.x[m]!, H.z[m]!); h.run(3, h.calm); assert.equal(h.counted(), 0); h.go(H.x[m]! + 1.2, H.z[m]!); h.run(0.1, h.calm); assert.equal(scene.drawn, 0, 'she moved'); h.go(H.x[m]!, H.z[m]!); h.run(N.likeness.still + 5, h.calm);
    assert.equal(h.counted(), 1, `${area} ${fetch}`); assert.equal(g.home.register.counts[DRAWN], 1 + fetch, `${area}`); assert.equal(h.kept().register.counts[DRAWN], 1 + fetch);
  }
});

test('a letter is picked up in passing, and counted for the register', () => {
  const h = on(Happen.letter); h.to(); h.run(0.1); assert.equal(h.counted(), 1); assert.equal(h.g.home.register.counts['letters'], 1); assert.equal(readSave(JSON.stringify(toSave(h.g)))!.register.counts['letters'], 1);
});

test('whoever walks past pays nothing and gets nothing: nobody is woken, no list grows', () => {
  for (const n of [2, 3, 4, 5]) { const h = night(savedNight(n), 5); h.leave(); h.run(5); assert.ok(H.count > 0); assert.equal(Object.keys(h.g.home.register.counts).filter((k) => k.startsWith('happen')).length, 0); for (let i = 0; i < H.count; i++) assert.ok(H.is[i] === Is.Waits || H.is[i] === Is.Away); assert.ok(Motion.vx.length > 0); }
});

test('words for each, short and plain, and for each place where they differ', () => {
  const all: string[] = []; const walk = (v: unknown) => { if (typeof v === 'string') all.push(v); else if (v && typeof v === 'object') for (const q of Object.values(v)) walk(q); }; walk(HAPPENINGS); walk(THERE); walk(REMEMBER); walk(EEL); walk(FOUND); walk(HOP); walk(HAT); walk(CAKE); walk(CARDS); walk(WELL); walk(LIKENESS); walk(RIDDLES.map((r) => [r.asks, r.right, r.wrong]));
  assert.deepEqual(Object.keys(HAPPENINGS), [...HAPPEN_IDS]); for (const s of all) { assert.ok(s.length <= 62, s); assert.ok(!/[\u2013\u2014]/.test(s), s); }
});
