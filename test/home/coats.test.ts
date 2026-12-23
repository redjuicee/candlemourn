/** Somebody else goes in: on the spot before the first step, by a new page after it. Nothing may be lost on the way, whatever happens in the middle. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Health, Loot, Model } from '../../src/game/components.ts';
import { canChangeHere, changedSave, changeHere, everybody } from '../../src/game/coats.ts';
import { SaveTrouble, STEP, type Game } from '../../src/game/game.ts';
import { CLASS_COUNT, ClassId, Rarity, SLOT_COUNT } from '../../src/game/ids.ts';
import { fits, rollItem } from '../../src/game/keepsakes.ts';
import { kitFor } from '../../src/game/player/kits/index.ts';
import { Simulation } from '../../src/game/run.ts';
import { newSave, nightsBegun, nobodyYet, readSave, SAVE_KEY, SAVE_VERSION, toSave, withClass, type Save } from '../../src/game/save.ts';
import { newGame } from '../../src/game/state.ts';
import { systems } from '../../src/game/systems.ts';
import { dropLoot } from '../../src/game/systems/loot.ts';
import { findItem } from '../../src/game/text.ts';
import { generate } from '../../src/world/gen.ts';
import { createLocalNav } from '../../src/world/localnav.ts';
import { Rng } from '../../src/core/math.ts';

const start = (save: Save | null, seed = 3) => { const d = generate(save?.seed || seed), g = newGame(d, createLocalNav(d), d.seed, save), s = new Simulation(g, systems); s.init(); return { g, s }; };
const again = (s: Save) => readSave(JSON.stringify(s))!;
const thing = (id: string, rarity = 1) => rollItem(new Rng(7), findItem(id)!, rarity, 2);
/** Every thing there is in a save, whoever has it, as one sorted list. */
const all = (s: Save) => [s, ...s.others].flatMap((o) => (o ? [...o.worn, ...o.bag, ...o.bundle, ...o.soldBack] : [])).concat(s.stash).filter((i) => i !== null).map((i) => JSON.stringify(i)).sort();
/** Something in every place, for a Mourner on her third night. */
const lived = (): Save => {
  const { g } = start(null), { ps, home } = g;
  ps.equipped[0] = thing('ash_snuffer'); ps.equipped[4] = thing('rain_hood');
  ps.bag.push(thing('hand_bell'), thing('orr_ring', 2)); ps.stash.push(thing('church_key')); ps.pennies = 321;
  home.night = 3; home.nightsDone = 2; home.told = 2; home.tonight.pennies = 40; home.tonight.found = 2;
  home.bundle = { x: 0, z: 0, items: [thing('jam_pin')] };
  return again(toSave(g));
};

test('a first evening: the coat is changed on the spot, for each of the five', () => {
  const { g } = start(null);
  assert.ok(nobodyYet(toSave(g)));
  for (const cls of [1, 2, 3, 4, 0]) {
    assert.ok(canChangeHere(g, cls)); changeHere(g, cls);
    const kit = kitFor(cls), p = g.player;
    assert.equal(g.ps.cls, cls); assert.equal(Model.id[p], kit.model); assert.equal(Health.max[p], kit.hp); assert.equal(Health.hp[p], kit.hp);
    assert.equal(g.ps.stepCharges, kit.step.charges); assert.equal(g.ps.stepChargesMax, kit.step.charges);
    assert.ok(g.ps.unlocked[kit.bar[0]!]); assert.equal(g.home.others.filter((o) => o).length, 0, 'whoever was only looked at has not been out');
    for (const shelf of g.home.shelf) for (const it of shelf) assert.ok(fits(it, cls), `${it.name} is on the shelf for ${cls}`);
  }
});

test('and it can be played from there', () => {
  const { g, s } = start(null);
  changeHere(g, ClassId.Ringer);
  for (let i = 0; i < 120; i++) s.step(STEP);
  assert.equal(g.level.state, 'playing'); assert.ok(!canChangeHere(g, 0));
  g.ps.bag.push(thing('jam_pin')); g.commands.sort(0); g.commands.equip(0, g.ps.bag[0]!.uid); s.step(STEP);
  assert.equal(g.ps.equipped[7]?.base, 'jam_pin', 'the commands still answer');
});

test('there and back again: everybody keeps their own, all share the house', () => {
  let s = lived(); const had = all(s), hers = s;
  const { g } = start(s);
  assert.ok(!canChangeHere(g, 1), 'her third night is no first night for him');
  s = again(changedSave(g, 1));
  assert.equal(s.cls, 1); assert.equal(s.night, 1); assert.equal(s.pennies, 321); assert.equal(s.told, 2); assert.deepEqual(all(s), had);
  const his = start(s).g;
  assert.equal(his.home.night, 1); assert.equal(his.ps.bag.length, 0); assert.equal(his.ps.stash.length, 1); assert.equal(nightsBegun(his.home), 4);
  const seen = everybody(his); assert.equal(seen[0]?.night, 3); assert.ok(seen[0]?.best); assert.equal(seen[1], null); assert.equal(seen[2], null);
  s = again(changedSave(his, 0));
  assert.equal(s.seed, hers.seed); assert.equal(s.night, 3); assert.deepEqual(s.tonight, hers.tonight); assert.deepEqual(all(s), had);
});

test('what lies on the floor goes into her own bag, and into her bundle when that is full', () => {
  const { g, s } = start(newSave(0)); s.step(STEP);
  for (let i = 0; i < 24; i++) dropLoot(g, g.dungeon.start.x + 30, g.dungeon.start.z, 2, i % 3 === 0 ? Rarity.Kept : Rarity.Plain);
  const lying = g.ps.floorItems.filter((i) => i).length; assert.ok(lying > 20);
  const before = JSON.stringify(toSave(g)), out = again(changedSave(g, 3));
  assert.equal(JSON.stringify(toSave(g)), before, 'nothing has happened to the game itself'); assert.equal(g.world.query(Loot).count, lying);
  assert.equal(out.cls, 3); assert.equal(out.bag.length, 0); assert.equal(out.others[0]!.bag.length, 20); assert.equal(out.others[0]!.bundle.length, lying - 20);
});

test('an old save is the Mourner\'s, whole, and stays so when somebody else goes out', () => {
  const v2 = lived(), old = { ...v2, v: 1 } as Record<string, unknown>; delete old['cls']; delete old['others'];
  const s = readSave(JSON.stringify(old))!; assert.equal(s.cls, 0); assert.equal(s.v, SAVE_VERSION);
  assert.deepEqual(all(again(changedSave(start(s).g, 4))), all(v2));
});

// ------------------------------------------------------------------------------------- the browser's side
const store = new Map<string, string>(), session = new Map<string, string>(); let reloads = 0, full = false;
const box = (m: Map<string, string>) => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (full) throw new Error('full'); m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } });
const page = () => ({ addEventListener() {}, hidden: false });
Object.assign(globalThis, { localStorage: box(store), sessionStorage: box(session), window: page(), document: page(), addEventListener() {}, location: { href: 'http://x/', reload() { reloads++; }, replace() { reloads++; } } });
/** A page of its own: the module remembers that it is leaving. */
let n = 0; const visit = async () => (await import(`../../src/engine/keep.ts?${n++}`)) as typeof import('../../src/engine/keep.ts');
/** The Keeper of a page that has been gone into. */
const keep = (m: Awaited<ReturnType<typeof visit>>, g: Game) => { const k = new m.Keeper(g); k.enter(); return k; };
const wipe = () => { store.clear(); session.clear(); reloads = 0; full = false; };

test('kept in the browser: written in one go, past the title, and nothing after it writes over it', async () => {
  wipe(); store.set(SAVE_KEY, JSON.stringify(lived()));
  const a = await visit(), { g } = start(a.load(false)), k = keep(a, g), had = all(readSave(store.get(SAVE_KEY))!);
  assert.ok(k.becomes(2)); assert.equal(reloads, 1);
  // The page goes away, and says so: what it still believes must not be written.
  k.now(); g.commands.nextNight();
  const b = await visit(), kept = b.load(false)!;
  assert.equal(kept.cls, 2); assert.deepEqual(all(kept), had); assert.ok(b.skipsTitle()); assert.ok(!b.asksWho(kept));
});
test('closed before it was written: she is still out, whole', async () => {
  wipe(); const s = lived(); store.set(SAVE_KEY, JSON.stringify(s));
  const a = await visit(), { g } = start(a.load(false)), k = keep(a, g); full = true;
  assert.equal(k.becomes(2), false); assert.equal(reloads, 0); assert.equal(g.ps.cls, 0); assert.equal(g.home.saveFailed, SaveTrouble.Full); full = false;
  assert.deepEqual(all((await visit()).load(false)!), all(s));
});
test('two tabs: the older one can no longer change anybody', async () => {
  wipe(); store.set(SAVE_KEY, JSON.stringify(lived()));
  const a = await visit(), one: Game = start(a.load(false)).g, first = keep(a, one), b = await visit(), two = start(b.load(false)).g, second = keep(b, two);
  assert.equal(first.becomes(1), false); assert.equal(one.home.saveFailed, SaveTrouble.Elsewhere); assert.equal(readSave(store.get(SAVE_KEY))!.cls, 0);
  assert.ok(second.becomes(3)); assert.equal(readSave(store.get(SAVE_KEY))!.cls, 3);
});
test('asked on a first visit until it is answered, and never of somebody who has things', async () => {
  wipe(); const a = await visit(); assert.ok(a.asksWho(a.load(false)));
  const { g } = start(null), k = keep(a, g); assert.ok((await visit()).asksWho(a.load(false)), 'looked in and went away again');
  assert.ok(k.becomes(0)); assert.equal(reloads, 0); assert.ok(!a.asksWho(a.load(false)));
  assert.ok(!a.asksWho(lived())); a.forgetEverything(); assert.ok((await visit()).asksWho(null));
});

test('withClass is quiet about nonsense', () => { const s = newSave(0); assert.equal(withClass(s, 9), s); assert.equal(withClass(s, 0), s); assert.equal(s.others.length, CLASS_COUNT); assert.equal(s.worn.length, SLOT_COUNT); });

test('the same night again stays the same night, however often it is opened, until its candle is out once more', async () => {
  wipe(); const a = await visit(), { g } = start(null), k = keep(a, g); g.home.nightsDone = g.home.night = 3; void k; g.commands.restart(); assert.equal(reloads, 1);
  const b = await visit(), h = start(b.load(false)).g; assert.equal(h.home.night, 3); keep(b, h); assert.equal((await visit()).load(false)!.night, 3, 'left, and come back to');
  h.home.repeat = false; store.set(SAVE_KEY, JSON.stringify(toSave(h))); const s = (await visit()).load(false)!; assert.equal(s.night, 3, 'and then it is the last page again'); assert.equal(start(s).g.level.state, 'ended');
});
test('two tabs that both go on writing: the second waits for one reload, not for the first to finish', async () => {
  wipe(); const a = await visit(), one = start(null).g, first = keep(a, one), b = await visit(), late = new b.Keeper(start(b.load(false)).g);
  one.ps.pennies = 20; first.now(); assert.equal(late.enter(), false, 'the page is opened again'); assert.equal(reloads, 1);
  one.ps.pennies = 30; first.now(); assert.equal((await visit()).load(false)!.pennies, 20, 'and by then the first one has stopped');
});

test('whatever a deed pays while she stands at the coats is in the purse he takes, and nothing else of hers', () => {
  // A save from before there were deeds: what she has done already is counted in her first seconds, and paid.
  const { register: _, ...before } = lived(), { g, s } = start(again(before as Save));
  const seen = new Set<number>();
  for (let i = 0; i < 480; i++) {
    s.step(STEP);
    if (seen.has(g.ps.pennies)) continue;
    seen.add(g.ps.pennies);
    const his = again(changedSave(g, 1));
    assert.equal(his.cls, 1); assert.equal(his.night, 1); assert.equal(his.pennies, g.ps.pennies); assert.deepEqual(his.bag, []); assert.ok(his.worn.every((w) => w === null)); assert.deepEqual(his.bundle, []);
  }
  assert.ok(seen.size > 1, 'a deed is paid on the way');
});
