/** Keepsakes: when they drop, what they are, picking up, wearing and leaving. */
import type { Query } from '../../core/ecs.ts';
import { Ev, type EventReader } from '../../core/events.ts';
import { Loot, Transform } from '../components.ts';
import { growth, NIGHT } from '../data/home.ts';
import { BELONGING, BELOVED, FERRYMANS, SET_IDS, TURNS, TURNS_FROM, type FindId } from '../data/finds.ts';
import { DROPS, ITEM_LEVEL, PICKUP, SLOT_IDS, SLOT_SHARE } from '../data/items.ts';
import { Kind } from '../data/nights.ts';
import { UNLOCK } from '../data/skills.ts';
import { areaOpen } from '../areas.ts';
import { answerAll, answers, Ask, ask, forgetAsked, missing, placeOf, REFUSED, SILENT } from '../asked.ts';
import { strengthOf } from '../almanack.ts';
import { deeperFinds, denseFinds, luckCherished, luckKept } from '../foes.ts';
import type { Game, Item, System } from '../game.ts';
import { AreaId, Rarity, SkillId, SLOT_COUNT, UiSound } from '../ids.ts';
import { BELONGINGS, canBeLoved, findsOf, fits, hasBases, makeHeavy, rollItem, slotOf, treasuresOf } from '../keepsakes.ts';
import { P, refreshStats } from '../player/state.ts';
import { hearSay, turnsUp } from '../rumours.ts';
import { foundCherished } from '../register.ts';
import { CHERISHED, type CherishedItem, type EffectId, type ItemBase } from '../text.ts';

/** An effect is no use before its skill is learned, so those wait their turn. */
const NEEDS: Partial<Record<EffectId | FindId, number>> = { carried: SkillId.Vigil, restful: SkillId.OpenGrave, smokedHoney: SkillId.Honey, vigilTwin: SkillId.Vigil, snuffChain: SkillId.Snuff, censerPull: SkillId.Censer, dawnEcho: SkillId.Dawnfall,
  walkingBell: SkillId.PassingBell, deepGrave: SkillId.OpenGrave, secondStone: SkillId.Headstone, newHive: SkillId.Crape, winterHoney: SkillId.Honey, noWaste: SkillId.LetLie,
  ownHand: SkillId.Snuff, ownAccord: SkillId.OpenGrave, allUp: SkillId.Headstone, oldHive: SkillId.Skep, heldOut: SkillId.Second };

/** The effects that change one of her own skills. */
export const CHANGES_SKILL: ReadonlySet<EffectId | FindId> = new Set<EffectId | FindId>(['lanceFork', 'danceFire', 'reapWave', 'vigilTwin', 'snuffChain', 'censerPull', 'dawnEcho', 'sureFoot', 'warmHands', 'lateGuest', 'secondCup',
  'longHum', 'walkingBell', 'lastToll', 'deepGrave', 'secondStone', 'sharedPlot', 'moreBees', 'newHive', 'winterHoney', 'oneMore', 'warmWelcome', 'longFarewell',
  'turnAbout', 'insist', 'goodRun', 'grip', 'longReach', 'carried', 'twoHums', 'ringHome', 'overShoulder', 'restful', 'callHome', 'smokedHoney', 'firstName', 'crowdIn', 'sixpence', 'owesToo', 'fullBowl', 'thirdHelping', 'noWaste', ...TURNS]);

let lying: Query, news: EventReader | null = null;
/** Dropping so far: worth gathered, worth needed. How many have dropped, and for which slots, is in g.home.tonight. */
let gathered = 0, needed = 0;
/** Whether there is anything to find for a slot. */
const ready = new Uint8Array(SLOT_COUNT);
/** Ids of the bases and cherished things already dealt tonight. Nobody finds the same fork twice in a night. */
const dealt = new Set<string>();
/** By floor place: 1 when the player put it there and has not walked away yet. */
const left = new Uint8Array(64);
/** By floor place: 1 where she has put it down herself. It stays there: nobody brings it back to her (systems/farthing.ts). */
export const putThere = new Uint8Array(64);

const spot = new Float32Array(2);

// ------------------------------------------------------------------------------------ what it is
// See game/keepsakes.ts for how one is made. It happens about 14 times in a run, never as part of the steady loop.

/** Something plain or kept for a slot, not dealt yet if there is one left. Null while nobody has thought of any for that slot. */
function pickBase(g: Game, slot: number): ItemBase | null {
  const ITEMS = findsOf(g.ps.cls);
  let n = 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < ITEMS.length; i++) if (ITEMS[i]!.slot === SLOT_IDS[slot] && !dealt.has(ITEMS[i]!.id)) n++;
    if (n > 0) break;
    for (let i = 0; i < ITEMS.length; i++) if (ITEMS[i]!.slot === SLOT_IDS[slot]) dealt.delete(ITEMS[i]!.id);
  }
  let k = g.rng.int(0, n);
  for (let i = 0; i < ITEMS.length; i++) if (ITEMS[i]!.slot === SLOT_IDS[slot] && !dealt.has(ITEMS[i]!.id) && k-- === 0) { dealt.add(ITEMS[i]!.id); return ITEMS[i]!; }
  return null;
}

/** A cherished keepsake not yet found tonight, one the player can use now if there is one, for a slot that does not already hold one if possible, and not one she still has from another night. */
function makeCherished(g: Game, level: number, sure: boolean): Item | null {
  let best: CherishedItem | null = null, bestScore = -1e9;
  const CHERISHED = treasuresOf(g.ps.cls);
  const slotDrops = g.home.tonight.slots, early = strengthOf(g) < TURNS_FROM;
  for (let i = 0; i < CHERISHED.length; i++) {
    const c = CHERISHED[i]!, needs = NEEDS[c.effect as keyof typeof NEEDS], slot = slotOf(c);
    if (dealt.has(c.id)) continue;
    let s = g.rng.next();
    const usable = needs === undefined || g.ps.level >= UNLOCK[needs]!;
    if (usable) s += 4;
    // The ones every run gets must change how she fights.
    if (sure && usable && CHANGES_SKILL.has(c.effect as EffectId)) s += 16;
    // What turns a skill into another waits until she knows the skill it turns by heart.
    if (early && TURNS.includes(c.effect as FindId)) s -= 24;
    // The four old places are filled first; which of the small ones comes when is left to luck.
    if (!slotDrops[slot] && !g.ps.equipped[slot]) s += slot < 4 ? 8 : 0.5;
    if (g.ps.equipped[slot]?.effect == null) s += 2;
    if (c.effect === 'lastBreath' && g.level.lampsLit >= g.level.lamps.length) s -= 4;
    if (owns(g, c.id)) s -= 40;
    if (s > bestScore) { bestScore = s; best = c; }
  }
  if (!best) return null;
  dealt.add(best.id);
  const it = rollItem(g.rng, best, lovedToday(g) && canBeLoved(best) && g.rng.chance(BELOVED.chance) ? Rarity.Beloved : Rarity.Cherished, level);
  return denseFinds(g) ? makeHeavy(it) : it;
}
/** Whether a beloved thing may turn up at all: from the fifth night, or a sitting's third candle. */
const lovedToday = (g: Game) => strengthOf(g) >= BELOVED.night || g.run.depth >= BELOVED.depth;

/** One of somebody's belongings that she has not got: of somebody of whom she has something already, if there is one, more often than not. Null when there is none left. */
function pickBelonging(g: Game): ItemBase | null {
  const { rng } = g;
  let whose = -1, n = 0;
  if (rng.chance(BELONGING.same)) for (let s = 0; s < SET_IDS.length; s++) if (BELONGINGS.some((b) => b.of === SET_IDS[s] && owns(g, b.id)) && rng.int(0, ++n) === 0) whose = s; // alloc-ok: a few times in a run
  if (whose < 0) { const open = areaOpen(g.home.candles, AreaId.School); whose = rng.int(0, SET_IDS.length - (open ? 0 : 1)); if (!open && whose >= FERRYMANS) whose++; }
  const left = BELONGINGS.filter((b) => b.of === SET_IDS[whose] && !dealt.has(b.id) && !owns(g, b.id)); // alloc-ok: a few times in a run
  if (left.length === 0) return null;
  const b = left[rng.int(0, left.length)]!;
  dealt.add(b.id);
  return b;
}
export function owns(g: Game, id: string): boolean {
  const { equipped, bag, stash, floorItems } = g.ps, { soldBack, bundle } = g.home, same = (it: Item | null) => it !== null && it.base === id; // alloc-ok: a few times in a run
  // What waits at home while she is out in lent things.
  const own = g.run.leaf?.own; if (own && (own.worn.some((it) => it?.b === id) || own.bag.some((it) => it.b === id))) return true; // alloc-ok: a few times in a run
  return equipped.some(same) || bag.some(same) || stash.some(same) || floorItems.some(same) || soldBack.some(same) || (bundle !== null && bundle.items.some(same)); // alloc-ok: a few times in a run
}
/** Makes the cherished keepsake with a given effect. For tests and for a debug key. */
export function cherishedWith(g: Game, effect: EffectId | FindId, level = 1, rarity: number = Rarity.Cherished): Item { return rollItem(g.rng, CHERISHED.find((c) => c.effect === effect)!, rarity, level); }

/** The slot that needs something most: an empty one that has had nothing, then the weakest worn for its kind, with some luck in it. */
function pickSlot(g: Game): number {
  const slotDrops = g.home.tonight.slots;
  let best = 0, bestNeed = -Infinity;
  for (let s = 0; s < SLOT_COUNT; s++) {
    if (!ready[s]) continue;
    const worn = g.ps.equipped[s];
    const need = (slotDrops[s] || worn ? 0 : 1000 - s * 100) - (worn ? worn.score / SLOT_SHARE[s]! : 0) - slotDrops[s]! * 6 + g.rng.range(0, 24);
    if (need > bestNeed) { bestNeed = need; best = s; }
  }
  return best;
}

// ------------------------------------------------------------------------------------ on the floor

/** Drops one keepsake at (x, z). `level` is that of a first night; later ones add to it. Its rarity is at least `minRarity`; the pacing of the run may raise it. Returns the loot entity or -1. */
export function dropLoot(g: Game, x: number, z: number, level: number, minRarity: number): number {
  const { tonight } = g.home;
  let rarity: number = g.rng.chance(DROPS.cherished * luckCherished(g)) ? Rarity.Cherished : g.rng.chance(DROPS.kept * luckKept(g)) ? Rarity.Kept : Rarity.Plain;
  if (tonight.found < DROPS.neverPlain) rarity = Math.max(rarity, Rarity.Kept);
  const sure = DROPS.cherishedAt.includes(tonight.found + 1);
  if (sure) rarity = Rarity.Cherished;
  rarity = Math.max(rarity, minRarity);
  // Under the Stairs, and what a notice may promise: the next ones are good ones.
  const { run } = g;
  if (run.finds > 0) { rarity = Math.max(rarity, Rarity.Kept); run.finds--; }
  if (run.treasures > 0) { rarity = Rarity.Cherished; run.treasures--; if (run.gifts[Kind.stairs]) g.events.emit(Ev.Kind, -1, -1, Kind.stairs, x, 0, z); }
  const lv = Math.max(1, Math.round(level)) + NIGHT.items * growth(strengthOf(g)) + deeperFinds(g);
  // What Tobit has heard of, where he said.
  const heard = turnsUp(g);
  let item: Item | null = null;
  if (heard) { dealt.add(heard.id); item = rollItem(g.rng, heard, heard.of ? Rarity.Kept : Rarity.Cherished, lv); if (!heard.of && denseFinds(g)) makeHeavy(item); }
  if (!item && rarity === Rarity.Cherished) item = makeCherished(g, lv, sure);
  if (!item && rarity >= Rarity.Kept && (strengthOf(g) > 1 || g.level.lampsLit > 0) && g.rng.chance(BELONGING.chance)) { const b = pickBelonging(g); if (b) item = rollItem(g.rng, b, Rarity.Kept, lv); }
  if (!item) item = rollItem(g.rng, pickBase(g, pickSlot(g)) ?? findsOf(g.ps.cls)[0]!, Math.min(rarity, Rarity.Kept), lv);
  const e = lay(g, item, x, z, true);
  if (heard && e >= 0) g.events.emit(Ev.HeardRight, e, -1, item.slot, Transform.x[e], 0, Transform.z[e]);
  if (e >= 0) { tonight.found++; tonight.slots[item.slot] = tonight.slots[item.slot]! + 1; g.home.saveVersion++; if (item.rarity >= Rarity.Cherished) foundCherished(g, item.base, item.rarity === Rarity.Beloved); }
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
  ps.floorItems[place] = item; left[place] = putThere[place] = scatter ? 0 : 1;
  g.events.emit(Ev.LootDrop, e, -1, item.rarity, x, 0, z);
  return e;
}

/** Puts a lying keepsake on, when its slot is empty, or in the bag. False when the bag is full. */
function pickUp(g: Game, e: number): boolean {
  const { ps } = g, place = Loot.item[e]!, item = ps.floorItems[place];
  if (!item) { g.world.kill(e); return true; }
  if (ps.equipped[item.slot] === null && fits(item, ps.cls)) { ps.equipped[item.slot] = item; refreshStats(g); }
  else if (ps.bag.length < ps.bagMax) ps.bag.push(item);
  else return false;
  ps.floorItems[place] = null; left[place] = 0;
  ps.itemsVersion++;
  g.events.emit(Ev.LootPickup, e, g.player, item.rarity, Transform.x[e], 0, Transform.z[e]);
  g.world.kill(e);
  return true;
}

/** Puts something from the bag on, or leaves it where she stands. */
function answer(g: Game, what: number, a: number, _b: number, _c: number, uid: number): number {
  const { ps } = g, i = placeOf(ps.bag, a, uid);
  if (i < 0) return missing(uid);
  const item = ps.bag[i]!;
  if (what === Ask.Equip) {
    if (!fits(item, ps.cls)) return REFUSED;
    const worn = ps.equipped[item.slot]!;
    ps.equipped[item.slot] = item;
    if (worn) ps.bag[i] = worn; else ps.bag.splice(i, 1); // alloc-ok: only when something is put on
    refreshStats(g);
    return UiSound.Equip;
  }
  if (item.tied || g.player < 0 || lay(g, item, Transform.x[g.player]!, Transform.z[g.player]!, false) < 0) return REFUSED;
  ps.bag.splice(i, 1); // alloc-ok: only when something is put down
  return SILENT;
}

export const lootSystem: System = {
  name: 'loot',
  init(g) {
    lying = g.world.query(Transform, Loot);
    news = g.events.reader();
    gathered = 0; needed = DROPS.every[Math.min(g.home.tonight.fromDead, DROPS.every.length - 1)]!;
    dealt.clear(); left.fill(0); putThere.fill(0);
    for (let s = 0; s < SLOT_COUNT; s++) ready[s] = hasBases(s) ? 1 : 0;
    forgetAsked(); answers(answer, Ask.Equip, Ask.Drop);
    g.commands.equip = (i, uid) => ask(Ask.Equip, i, 0, 0, uid);
    g.commands.drop = (i, uid) => ask(Ask.Drop, i, 0, 0, uid);
  },
  step(g, dt) {
    if (g.tick % 30 === 1) hearSay(g);
    answerAll(g);
    const { events: ev, ps } = g, { tonight } = g.home, r = news;
    while (r && r.next()) {
      const i = r.i;
      if (ev.type[i] !== Ev.Death || ev.a[i] === g.player || g.run.job) continue;
      const worth = DROPS.worth[ev.c[i]!] ?? 0;
      if (worth <= 0 || tonight.fromDead >= DROPS.most) continue;
      gathered += worth;
      if (gathered < needed) continue;
      gathered -= needed;
      tonight.fromDead++;
      needed = DROPS.every[Math.min(tonight.fromDead, DROPS.every.length - 1)]! * g.rng.range(1 - DROPS.jitter, 1 + DROPS.jitter);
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

/** Keepsakes are as good as the night is old, before what later nights add: the player's level, and one more for each lamp after the first. */
export const levelOf = (g: Game) => Math.min(ITEM_LEVEL, g.ps.level + Math.max(0, g.level.lampsLit - 1));
