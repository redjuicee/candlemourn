/** Closing the page in the middle of a night and opening it again: nothing is paid twice, and nothing comes back that was lost. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Ev } from '../../src/core/events.ts';
import { damage } from '../../src/game/damage.ts';
import { Health, Transform } from '../../src/game/components.ts';
import { DROPS } from '../../src/game/data/items.ts';
import { SaveTrouble, type Game } from '../../src/game/game.ts';
import { ModelId, Rarity } from '../../src/game/ids.ts';
import { applySave, SAVE_KEY, SPARE_KEY, nextNight, readSave, toSave, type Save } from '../../src/game/save.ts';
import { dropLoot } from '../../src/game/systems/loot.ts';
import { loadRig } from '../bot/rig.ts';
import { everything, home, thing } from './util.ts';

const reopen = (g: Game, seed = g.dungeon.seed) => home(seed, readSave(JSON.stringify(toSave(g))));
const finish = (g: Game, step: (n?: number) => void, n: number, model: number = ModelId.TallowedA) => { for (let i = 0; i < n; i++) { g.events.emit(Ev.Death, 500 + i, g.player, model, 5, 0, 5); if (i % 20 === 19) step(); } step(2); };

test('the dead pay once a night, however often it is begun again', () => {
  const { g, step } = home(3); finish(g, step, 60); assert.equal(g.ps.pennies, 120);
  const b = reopen(g); finish(b.g, b.step, 50); assert.equal(b.g.ps.pennies, 120); finish(b.g, b.step, 20); assert.equal(b.g.ps.pennies, 140);
  const c = home(4, nextNight(toSave(b.g))); finish(c.g, c.step, 10); assert.equal(c.g.ps.pennies, 160, 'another night, other dead');
});

test('things found are counted over the whole night: no second helping of early luck', () => {
  const { g, step } = home(5); finish(g, step, 200); const { tonight } = g.home; assert.ok(tonight.fromDead > 3); assert.equal(tonight.slots.reduce((a, b) => a + b, 0), tonight.found);
  let h = reopen(g); for (let n = 0; n < 6; n++) { finish(h.g, h.step, 300); h = reopen(h.g); }
  assert.equal(h.g.home.tonight.fromDead, DROPS.most);
  // The sure cherished ones are the fifth and ninth of the night.
  const sure = everything(h.g).filter((i) => i.rarity === Rarity.Cherished).length; assert.ok(sure <= 4, `${sure}`);
});

test('a lamp that is lit again brings nothing new; the next one does', () => {
  const { g, step } = home(6), lit = (h: Game, n: number) => { h.level.lampsLit = n; h.events.emit(Ev.BrazierLit, h.player, -1, n - 1, 5, 0, 5); }, wares = (h: Game) => JSON.stringify(toSave(h).shelf), was = wares(g);
  lit(g, 1); step(2); const one = wares(g); assert.notEqual(one, was);
  const b = reopen(g); lit(b.g, 1); b.step(2); assert.equal(wares(b.g), one); lit(b.g, 2); b.step(2); assert.notEqual(wares(b.g), one); assert.notEqual(wares(b.g), was);
});

test('chests stand open again in the same abbey, and are shut in another; the bundle lies where she can stand', () => {
  const rig = loadRig(), { g } = rig.make(12), n = g.level.chestsOpen.length; assert.ok(n > 0); g.level.chestsOpen[1] = 1; g.home.bundle = { x: 1, z: 1, items: [thing(g, 1)] };
  const s = readSave(JSON.stringify(toSave(g)))!; assert.equal(s.seed, 12); assert.deepEqual(s.tonight.chests, [1]);
  for (const seed of [12, 13]) {
    const h = rig.make(seed).g; applySave(h, s); assert.deepEqual([...h.level.chestsOpen], [...h.level.chestsOpen].map((_, i) => (seed === 12 && i === 1 ? 1 : 0)));
    const b = h.home.bundle!; assert.ok(h.nav.free(b.x, b.z, 0.35)); assert.ok(Math.hypot(b.x - h.dungeon.start.x, b.z - h.dungeon.start.z) < 1.5);
  }
});

test('nothing cherished is dealt again while she has it anywhere, on that night or a later one', () => {
  for (let seed = 1; seed <= 25; seed++) {
    let save: Save | null = null; const had = new Set<string>();
    for (let night = 1; night <= 4; night++) {
      const { g, step } = home(seed * 10 + night, save); Transform.x[g.player] = 3; g.ps.level = 6; step();
      for (let i = 0; i < 4; i++) {
        const e = dropLoot(g, 20, 20, 5, Rarity.Cherished); assert.ok(e >= 0); const at = g.ps.floorItems.findIndex((q) => q !== null), it = g.ps.floorItems[at]!; g.ps.floorItems[at] = null; g.world.kill(e);
        assert.ok(!had.has(it.base), `${it.base} again on night ${night}`); had.add(it.base);
        if (i === 0) g.ps.bag.push(it); else if (i === 1) g.ps.stash.push(it); else if (i === 2) { g.home.soldBack.push(it); g.home.soldFor.push(15); } else (g.home.bundle ??= { x: 3, z: 3, items: [] }).items.push(it);
      }
      save = nextNight(readSave(JSON.stringify(toSave(g)))!);
    }
  }
});

// ------------------------------------------------------------------------------------ the browser's side

/** As much of a browser as engine/keep.ts asks for. Every tab has the same storage. */
const store = new Map<string, string>(), room = { full: false }, hears = new Map<string, ((e: object) => void)[]>();
const listen = (t: string, f: (e: object) => void) => { hears.set(t, [...(hears.get(t) ?? []), f]); };
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { if (room.full) throw new Error('QuotaExceededError'); store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } },
  addEventListener: listen, window: { addEventListener: listen }, document: { addEventListener: listen, hidden: false },
});
const { Keeper, load } = await import('../../src/engine/keep.ts');
/** A page that has been opened, and she has gone in. */
const goIn = (g: Game) => { load(false); const k = new Keeper(g); k.enter(); return k; };

test('kept at once when she goes out, a little later for anything else', () => {
  store.clear(); const { g, step } = home(8), k = goIn(g), saved = () => readSave(store.get(SAVE_KEY))!;
  assert.equal(saved().seed, 8, 'the abbey is known from the first moment'); k.frame(1000);
  const find = () => { g.ps.bag.push(thing(g, 1)); g.ps.itemsVersion++; step(); }; find(); k.frame(2000); assert.equal(saved().bag.length, 1); find(); k.frame(3000); assert.equal(saved().bag.length, 1, 'not more than every second and a half'); k.frame(3600); assert.equal(saved().bag.length, 2);
  Health.invuln[g.player] = 0; damage(g, g.player, -1, 1e6, 0, 0, 0, 0); step(2); assert.ok(g.ps.dead); k.frame(3616); assert.deepEqual([saved().bag.length, saved().bundle.length], [0, 2]);
});

test('a save that can not be written is told, one of a newer version is left alone, and the spare is there when the first is spoilt', () => {
  store.clear(); room.full = true; const a = home(1).g; goIn(a); assert.equal(a.home.saveFailed, SaveTrouble.Full); room.full = false;
  const newer = JSON.stringify({ ...toSave(a), v: 3, pennies: 77, more: 1 }); store.set(SAVE_KEY, newer); const kept = load(false)!; assert.equal(kept.pennies, 77);
  const b = home(1, kept).g, k = goIn(b); b.ps.pennies = 5; k.now(); assert.equal(store.get(SAVE_KEY), newer); assert.equal(b.home.saveFailed, SaveTrouble.Newer);
  store.clear(); b.ps.pennies = 61; store.set(SAVE_KEY, JSON.stringify(toSave(b))); load(false); store.set(SAVE_KEY, '{"v":1,"pen'); assert.equal(load(false)!.pennies, 61); assert.equal(readSave(store.get(SPARE_KEY))!.pennies, 61);
  assert.equal(load(true), null);
});

test('two tabs: the one opened last goes on, the older one stops', () => {
  store.clear(); const { g } = home(1), old = goIn(g); g.ps.pennies = 10; old.now(); assert.equal(load(false)!.pennies, 10);
  const other = home(1, load(false)).g, young = goIn(other); other.ps.pennies = 500; young.now();
  g.ps.pennies = 11; old.now(); assert.equal(load(false)!.pennies, 500); assert.equal(g.home.saveFailed, SaveTrouble.Elsewhere); assert.equal(other.home.saveFailed, SaveTrouble.None);
});
test('a second tab that is only looked at takes nothing over', () => {
  store.clear(); const { g } = home(1), k = goIn(g); g.ps.pennies = 10; k.now();
  load(false); new Keeper(home(1, load(false)).g).now();
  g.ps.pennies = 11; k.now(); assert.equal(load(false)!.pennies, 11); assert.equal(g.home.saveFailed, SaveTrouble.None);
});
test('no room for the spare: the night is read all the same', () => {
  store.clear(); const { g } = home(1), k = goIn(g); g.ps.pennies = 10; k.now();
  room.full = true; assert.equal(load(false)!.pennies, 10); room.full = false;
});
test('the same night again stays the same night, however often it is opened, until its candle is out once more', () => {
  store.clear(); const { g } = home(1); goIn(g); g.home.nightsDone = g.home.night = 3; g.commands.restart();
  assert.equal(load(false)!.night, 3); const h = home(1, load(false)).g; assert.ok(h.home.repeat); assert.equal(load(false)!.night, 3, 'left, and come back to');
  h.home.repeat = false; store.set(SAVE_KEY, JSON.stringify(toSave(h))); assert.equal(load(false)!.night, 4);
});
