/** Keepsakes: when they drop, what they are, picking up, wearing and leaving. */
import type { Query } from '../../core/ecs.ts';
import { Ev, type EventReader } from '../../core/events.ts';
import { Loot, Transform } from '../components.ts';
import { AFFIX_VALUE, DROPS, EFFECT_SCORE, PICKUP, ROLL, SECOND_AFFIX, SLOT_AFFIXES, SLOT_STAT } from '../data/items.ts';
import { UNLOCK } from '../data/skills.ts';
import type { Affix, Game, Item, System } from '../game.ts';
import { Rarity, SkillId, UiSound } from '../ids.ts';
import { P, refreshStats } from '../player/state.ts';
import { AFFIXES, CHERISHED, ITEMS, keptName, type AffixId, type EffectId, type ItemBase, type SlotId } from '../text.ts';

const SLOTS: readonly SlotId[] = ['snuffer', 'shroud', 'lantern', 'ring'];
/** An effect is no use before its skill is learned, so those wait their turn. */
const NEEDS: Partial<Record<EffectId, number>> = { vigilTwin: SkillId.Vigil, snuffChain: SkillId.Snuff, censerPull: SkillId.Censer, dawnEcho: SkillId.Dawnfall };

/** The effects that change one of her own skills. */
export const CHANGES_SKILL: ReadonlySet<EffectId> = new Set<EffectId>(['lanceFork', 'danceFire', 'reapWave', 'vigilTwin', 'snuffChain', 'censerPull', 'dawnEcho']);

let lying: Query, news: EventReader | null = null;
/** Dropping so far: worth gathered, worth needed, how many the dead have dropped, how many in all. */
let gathered = 0, needed = 0, fromDead = 0, everything = 0;
/** Which slots have had something, so that the first four keepsakes fill all four. */
const slotDrops = new Uint8Array(4);
/** Bases and cherished things already dealt. Nobody finds the same fork twice. */
const dealt = new Uint8Array(ITEMS.length), dealtCherished = new Uint8Array(CHERISHED.length);
/** By floor place: 1 when the player put it there and has not walked away yet. */
const left = new Uint8Array(64);
let wantEquip = -1, wantDrop = -1;

const spot = new Float32Array(2);

// ------------------------------------------------------------------------------------ making items
// Building an item allocates a little. It happens about 14 times in a run, never as part of the steady loop.

function rollAffix(g: Game, id: AffixId, level: number): Affix {
  const v = AFFIX_VALUE[id], value = Math.max(1, Math.round((v.base + v.perLevel * (level - 1)) * g.rng.range(ROLL.low, ROLL.high)));
  return { stat: id, value, text: AFFIXES[id].stat.replace('#', String(value)) }; // alloc-ok: about 15 keepsakes in a run
}

const scoreOf = (affixes: readonly Affix[], effect: string | null) =>
  Math.round(affixes.reduce((s, a) => s + a.value * AFFIX_VALUE[a.stat as AffixId].weight, 0) + (effect ? EFFECT_SCORE : 0)); // alloc-ok: about 15 keepsakes in a run

function pickBase(g: Game, slot: number): ItemBase {
  let n = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < ITEMS.length; i++) if (ITEMS[i]!.slot === SLOTS[slot] && !dealt[i]) n++;
    if (n > 0) break;
    for (let i = 0; i < ITEMS.length; i++) if (ITEMS[i]!.slot === SLOTS[slot]) dealt[i] = 0;
  }
  let k = g.rng.int(0, n);
  for (let i = 0; i < ITEMS.length; i++) if (ITEMS[i]!.slot === SLOTS[slot] && !dealt[i] && k-- === 0) { dealt[i] = 1; return ITEMS[i]!; }
  return ITEMS[0]!;
}

/** Makes an item of a slot. Cherished ones are made by makeCherished. */
function makeItem(g: Game, slot: number, rarity: number, level: number): Item {
  const base = pickBase(g, slot), affixes = [rollAffix(g, SLOT_STAT[slot]!, level)]; // alloc-ok: about 15 keepsakes in a run
  let name = base.name;
  if (rarity === Rarity.Kept) {
    const pool = SLOT_AFFIXES[slot]!, a = g.rng.int(0, pool.length), second = g.rng.chance(SECOND_AFFIX);
    const first = pool[a]!;
    affixes.push(rollAffix(g, first, level));
    if (second) {
      const other = pool[(a + g.rng.int(1, pool.length)) % pool.length]!;
      affixes.push(rollAffix(g, other, level));
      name = keptName(base.name, first, other);
    } else name = keptName(base.name, first);
  }
  return { name, slot, rarity, level, line: base.flavour, affixes, effect: null, effectText: '', score: scoreOf(affixes, null), base: base.id, steps: 0, changed: 0, first: affixes.map((a) => a.value) }; // alloc-ok: about 15 keepsakes in a run
}

/** A cherished keepsake not yet found, one the player can use now if there is one, for a slot that does not already hold one if possible. */
function makeCherished(g: Game, level: number, sure: boolean): Item | null {
  let best = -1, bestScore = -1;
  for (let i = 0; i < CHERISHED.length; i++) {
    if (dealtCherished[i]) continue;
    const c = CHERISHED[i]!, needs = NEEDS[c.effect], slot = SLOTS.indexOf(c.slot);
    let s = g.rng.next();
    const usable = needs === undefined || g.ps.level >= UNLOCK[needs]!;
    if (usable) s += 4;
    // The ones every run gets must change how she fights.
    if (sure && usable && CHANGES_SKILL.has(c.effect)) s += 16;
    if (!slotDrops[slot]) s += 8;
    if (g.ps.equipped[slot]?.effect == null) s += 2;
    if (c.effect === 'lastBreath' && g.level.lampsLit >= g.level.lamps.length) s -= 4;
    if (s > bestScore) { bestScore = s; best = i; }
  }
  if (best < 0) return null;
  dealtCherished[best] = 1;
  return cherishedItem(g, best, level);
}
function cherishedItem(g: Game, index: number, level: number): Item {
  const c = CHERISHED[index]!, slot = SLOTS.indexOf(c.slot), pool = SLOT_AFFIXES[slot]!;
  const affixes = [rollAffix(g, SLOT_STAT[slot]!, level), rollAffix(g, pool[g.rng.int(0, pool.length)]!, level)]; // alloc-ok: about 15 keepsakes in a run
  return { name: c.name, slot, rarity: Rarity.Cherished, level, line: c.flavour, affixes, effect: c.effect, effectText: c.effectText, score: scoreOf(affixes, c.effect), base: c.id, steps: 0, changed: 0, first: affixes.map((a) => a.value) }; // alloc-ok: about 15 keepsakes in a run
}
/** Makes the cherished keepsake with a given effect. For tests and for a debug key. */
export function cherishedWith(g: Game, effect: EffectId, level = 1): Item { return cherishedItem(g, CHERISHED.findIndex((c) => c.effect === effect), level); }

/** The slot that needs something most: one that has never had anything, then the weakest worn, with some luck in it. */
function pickSlot(g: Game): number {
  let best = 0, bestNeed = -Infinity;
  for (let s = 0; s < 4; s++) {
    const worn = g.ps.equipped[s];
    const need = (slotDrops[s] ? 0 : 1000 - s * 200) - (worn ? worn.score : 0) - slotDrops[s]! * 6 + g.rng.range(0, 24);
    if (need > bestNeed) { bestNeed = need; best = s; }
  }
  return best;
}

// ------------------------------------------------------------------------------------ on the floor

/** Drops one keepsake at (x, z). Its rarity is at least `minRarity`; the pacing of the run may raise it. Returns the loot entity or -1. */
export function dropLoot(g: Game, x: number, z: number, level: number, minRarity: number): number {
  let rarity: number = g.rng.chance(DROPS.cherished) ? Rarity.Cherished : g.rng.chance(DROPS.kept) ? Rarity.Kept : Rarity.Plain;
  if (everything < DROPS.neverPlain) rarity = Math.max(rarity, Rarity.Kept);
  const sure = DROPS.cherishedAt.includes(everything + 1);
  if (sure) rarity = Rarity.Cherished;
  rarity = Math.max(rarity, minRarity);
  const lv = Math.max(1, Math.round(level));
  let item = rarity === Rarity.Cherished ? makeCherished(g, lv, sure) : null;
  if (!item) item = makeItem(g, pickSlot(g), Math.min(rarity, Rarity.Kept), lv);
  const e = lay(g, item, x, z, true);
  if (e >= 0) { everything++; slotDrops[item.slot] = slotDrops[item.slot]! + 1; }
  return e;
}

function lay(g: Game, item: Item, x: number, z: number, scatter: boolean): number {
  const { world, ps } = g, place = ps.floorItems.indexOf(null);
  if (place < 0) return -1;
  const e = world.spawn();
  if (e < 0) return -1;
  if (scatter) {
    const a = g.rng.range(0, Math.PI * 2), d = g.rng.range(0.4, 1);
    if (g.nav.lineClear(x, z, x + Math.sin(a) * d, z + Math.cos(a) * d, 0.3)) { x += Math.sin(a) * d; z += Math.cos(a) * d; }
  }
  if (g.nav.nearestFree(x, z, 0.35, spot)) { x = spot[0]!; z = spot[1]!; }
  world.add(e, Transform); world.add(e, Loot);
  Transform.x[e] = Transform.px[e] = x; Transform.z[e] = Transform.pz[e] = z;
  Loot.item[e] = place; Loot.rarity[e] = item.rarity; Loot.slot[e] = item.slot; Loot.age[e] = 0;
  ps.floorItems[place] = item; left[place] = scatter ? 0 : 1;
  g.events.emit(Ev.LootDrop, e, -1, item.rarity, x, 0, z);
  return e;
}

/** Puts a lying keepsake on, when its slot is empty, or in the bag. False when the bag is full. */
function pickUp(g: Game, e: number): boolean {
  const { ps } = g, place = Loot.item[e]!, item = ps.floorItems[place];
  if (!item) { g.world.kill(e); return true; }
  if (ps.equipped[item.slot] === null) { ps.equipped[item.slot] = item; refreshStats(g); }
  else if (ps.bag.length < ps.bagMax) ps.bag.push(item);
  else return false;
  ps.floorItems[place] = null; left[place] = 0;
  ps.itemsVersion++;
  g.events.emit(Ev.LootPickup, e, g.player, item.rarity, Transform.x[e], 0, Transform.z[e]);
  g.world.kill(e);
  return true;
}

function applyCommands(g: Game) {
  const { ps } = g;
  if (wantEquip >= 0) {
    const item = ps.bag[wantEquip];
    if (item) {
      const worn = ps.equipped[item.slot]!;
      ps.equipped[item.slot] = item;
      if (worn) ps.bag[wantEquip] = worn; else ps.bag.splice(wantEquip, 1); // alloc-ok: only when something is put on
      ps.itemsVersion++;
      refreshStats(g);
      g.events.emit(Ev.Ui, -1, -1, UiSound.Equip);
    }
    wantEquip = -1;
  }
  if (wantDrop >= 0) {
    const item = ps.bag[wantDrop];
    if (item && g.player >= 0 && lay(g, item, Transform.x[g.player]!, Transform.z[g.player]!, false) >= 0) { ps.bag.splice(wantDrop, 1); ps.itemsVersion++; } // alloc-ok: only when something is put down
    wantDrop = -1;
  }
}

export const lootSystem: System = {
  name: 'loot',
  init(g) {
    lying = g.world.query(Transform, Loot);
    news = g.events.reader();
    gathered = 0; fromDead = 0; everything = 0; needed = DROPS.every[0]!;
    slotDrops.fill(0); dealt.fill(0); dealtCherished.fill(0); left.fill(0);
    wantEquip = wantDrop = -1;
    g.commands.equip = (i) => { wantEquip = i; };
    g.commands.drop = (i) => { wantDrop = i; };
  },
  step(g, dt) {
    applyCommands(g);
    const { events: ev, ps } = g, r = news;
    while (r && r.next()) {
      const i = r.i;
      if (ev.type[i] !== Ev.Death || ev.a[i] === g.player) continue;
      const worth = DROPS.worth[ev.c[i]!] ?? 0;
      if (worth <= 0 || fromDead >= DROPS.most) continue;
      gathered += worth;
      if (gathered < needed) continue;
      gathered -= needed;
      fromDead++;
      needed = DROPS.every[Math.min(fromDead, DROPS.every.length - 1)]! * g.rng.range(1 - DROPS.jitter, 1 + DROPS.jitter);
      dropLoot(g, ev.x[i]!, ev.z[i]!, levelOf(g), Rarity.Plain);
    }
    if (g.player < 0 || ps.dead) return;
    const px = Transform.x[g.player]!, pz = Transform.z[g.player]!, clicked = g.world.deref(P.loot);
    for (let i = lying.count - 1; i >= 0; i--) {
      const e = lying.ids[i]!, place = Loot.item[e]!;
      if (!g.world.isAlive(e)) continue;
      Loot.age[e] = Loot.age[e]! + dt;
      const dx = Transform.x[e]! - px, dz = Transform.z[e]! - pz, d2 = dx * dx + dz * dz;
      if (left[place] && d2 > PICKUP.leave * PICKUP.leave) left[place] = 0;
      if (e === clicked && d2 < PICKUP.click * PICKUP.click) {
        if (!pickUp(g, e)) g.events.emit(Ev.Ui, -1, -1, UiSound.Error);
        P.loot = 0; P.going = false;
      } else if (d2 < PICKUP.walk * PICKUP.walk && !left[place] && Loot.age[e]! > PICKUP.settle) pickUp(g, e);
    }
  },
};

/** Keepsakes are as good as the night is old: the player's level, and one more for each lamp after the first. */
const levelOf = (g: Game) => Math.min(8, g.ps.level + Math.max(0, g.level.lampsLit - 1));
