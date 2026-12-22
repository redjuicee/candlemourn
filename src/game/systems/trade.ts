/**
 * Pennies, shelves, the dipping pot, the cupboard, and what happens to her things when she goes out.
 * The interface asks through `g.commands`; every request waits in a small queue and is checked here, at the start of the
 * step, against what is true then. One that worked bumps `ps.itemsVersion`, one that did not says no with a sound.
 * Whoever she stands with is `g.home.talking`, which game/systems/home.ts sets.
 */
import { Ev, type EventReader } from '../../core/events.ts';
import { Rng } from '../../core/math.ts';
import { Transform } from '../components.ts';
import { DEATH, growth, NIGHT, PENNIES, TOP_ITEM_LEVEL, TRADE } from '../data/home.ts';
import { EFFECT, EffectBit, hasEffect, ITEM_LEVEL, SLOT_IDS } from '../data/items.ts';
import { Where, type Game, type Item, type System } from '../game.ts';
import { NpcId, Rarity, SLOT_COUNT, UiSound } from '../ids.ts';
import { buyPrice, canChange, changeLine, changePrice, hasBases, rollItem, sellPrice, strengthenItem, strengthenPrice } from '../keepsakes.ts';
import { gainFlame, refreshStats } from '../player/state.ts';
import { ITEMS, type ItemBase } from '../text.ts';
import { levelOf } from './loot.ts';

const Ask = { TakeOff: 1, Buy: 2, BuyBack: 3, Sell: 4, SellPlain: 5, Strengthen: 6, Change: 7, StashPut: 8, StashTake: 9, Sort: 10, Leave: 11 } as const;
/** Requests waiting for the next step: what, and up to three numbers. More than this in one step are not heard. */
const WAITING = 16, queue = new Float64Array(WAITING * 4);
let waiting = 0, news: EventReader | null = null, seenItems = 0;
let dice = new Rng(1);
const spot = new Float32Array(2);

function ask(what: number, a = 0, b = 0, c = 0) {
  if (waiting >= WAITING) return;
  const at = waiting++ * 4;
  queue[at] = what; queue[at + 1] = a; queue[at + 2] = b; queue[at + 3] = c;
}

// ----------------------------------------------------------------------------------------- shelves

/** The level of what is for sale: today's, and never below what the night before ended with. */
export function shelfLevel(g: Game): number {
  const late = growth(g.home.night);
  return Math.min(TOP_ITEM_LEVEL, Math.max(levelOf(g) + NIGHT.items * late, late > 0 ? ITEM_LEVEL + NIGHT.items * (late - 1) : 1));
}

/** Puts new things on every shelf. Called for a new night and after each lamp. */
export function restock(g: Game) {
  const lv = shelfLevel(g);
  for (let n = 0; n < TRADE.shelf.length; n++) {
    g.home.shelf[n] = TRADE.shelf[n]!.filter(hasBases).map((slot) => {
      const all = ITEMS.filter((b: ItemBase) => b.slot === SLOT_IDS[slot]);
      return rollItem(dice, all[dice.int(0, all.length)]!, Rarity.Kept, lv);
    });
  }
}

// ----------------------------------------------------------------------------------------- pennies

function pay(g: Game, n: number, x: number, z: number) {
  const { ps } = g, got = Math.min(n, PENNIES.most - ps.pennies);
  if (got <= 0) return;
  ps.pennies += got;
  g.events.emit(Ev.Pennies, g.player, -1, 0, x, 0, z, got);
  if (hasEffect(ps, EffectBit.coinTrail) && !ps.dead) gainFlame(g, Math.min(EFFECT.coinTrail.most, got * EFFECT.coinTrail.each), false);
}

// ------------------------------------------------------------------------------------- the bundle

/** Whether (x, z) is in the Keeping, behind the door that shuts. */
const behindLastDoor = (g: Game, x: number, z: number) => {
  const d = g.dungeon, r = d.roomOf[Math.floor(z) * d.w + Math.floor(x)] ?? 0;
  return g.level.place === 'keeping' || (r > 0 && d.rooms[r - 1]?.place === 'keeping');
};

/** She has gone out: an older bundle is lost, and what she carried falls. */
function fall(g: Game) {
  const { ps, home, player: p } = g;
  let x = Transform.x[p]!, z = Transform.z[p]!;
  if (home.bundle) { g.events.emit(Ev.Bundle, -1, -1, 2, home.bundle.x, 0, home.bundle.z, home.bundle.items.length); home.bundle = null; }
  if (DEATH.pennies > 0) ps.pennies -= Math.floor(ps.pennies * DEATH.pennies);
  const things: Item[] = [];
  if (DEATH.loose !== 'keep') { if (DEATH.loose === 'drop') things.push(...ps.bag); ps.bag.length = 0; }
  if (DEATH.worn !== 'keep') { for (let s = 0; s < SLOT_COUNT; s++) { const it = ps.equipped[s]; if (it && DEATH.worn === 'drop') things.push(it); ps.equipped[s] = null; } refreshStats(g); }
  ps.itemsVersion++; home.saveVersion++;
  if (things.length === 0) return;
  // Nobody can fetch anything from behind the last door: what falls in there lies at the top of the stair, outside it.
  if (behindLastDoor(g, x, z)) { x = g.dungeon.chrism.x; z = g.dungeon.chrism.z + 1; }
  if (g.nav.nearestFree(x, z, 0.4, spot)) { x = spot[0]!; z = spot[1]!; }
  home.bundle = { x, z, items: things };
  g.events.emit(Ev.Bundle, -1, -1, 0, x, 0, z, things.length);
}

/** She stands on it: everything that fits is hers again, an empty place first. The rest waits. */
function fetch(g: Game) {
  const { ps, home } = g, b = home.bundle!, had = b.items.length;
  let left = 0, wore = false;
  for (let i = 0; i < had; i++) {
    const it = b.items[i]!;
    if (ps.equipped[it.slot] === null) { ps.equipped[it.slot] = it; wore = true; }
    else if (ps.bag.length < ps.bagMax) ps.bag.push(it);
    else b.items[left++] = it;
  }
  if (left === had) return;
  b.items.length = left;
  if (wore) refreshStats(g);
  ps.itemsVersion++;
  g.events.emit(Ev.Bundle, g.player, -1, 1, b.x, 0, b.z, had - left);
  if (left === 0) home.bundle = null;
}

// ---------------------------------------------------------------------------------------- requests

const at = <T>(list: readonly T[], i: number): T | null => (Number.isInteger(i) && i >= 0 && i < list.length ? list[i]! : null);
const merchant = (npc: number) => npc === NpcId.Bess || npc === NpcId.Tobit;

/** What Maud is asked to work on: something she wears or carries. */
const onTable = (g: Game, where: number, i: number) => (where === Where.Bag ? at(g.ps.bag, i) : where === Where.Worn ? at(g.ps.equipped, i) : null);

function sellOne(g: Game, i: number): number {
  const { ps, home } = g, it = ps.bag[i]!, price = Math.min(sellPrice(it), PENNIES.most - ps.pennies);
  ps.bag.splice(i, 1);
  ps.pennies += price;
  home.soldBack.unshift(it); home.soldFor.unshift(price);
  home.soldBack.length = Math.min(home.soldBack.length, TRADE.soldBack); home.soldFor.length = home.soldBack.length;
  return price;
}

const order = (a: Item, b: Item) => a.slot - b.slot || b.score - a.score || (a.base < b.base ? -1 : a.base > b.base ? 1 : 0);

/** Does one request. Returns the sound it makes, or -1 when it can't be done. */
function answer(g: Game, what: number, a: number, b: number, c: number): number {
  const { ps, home } = g, who = home.talking, room = ps.bag.length < ps.bagMax;
  switch (what) {
    case Ask.TakeOff: {
      const it = at(ps.equipped, a);
      if (!it || !room) return -1;
      ps.equipped[a] = null; ps.bag.push(it); refreshStats(g);
      return UiSound.Equip;
    }
    case Ask.Buy: {
      const it = who === a && merchant(a) ? at(home.shelf[a]!, b) : null;
      if (!it || !room || ps.pennies < buyPrice(it)) return -1;
      ps.pennies -= buyPrice(it); home.shelf[a]!.splice(b, 1); ps.bag.push(it);
      return UiSound.Coins;
    }
    case Ask.BuyBack: {
      const it = merchant(who) ? at(home.soldBack, a) : null, price = home.soldFor[a] ?? 0;
      if (!it || !room || ps.pennies < price) return -1;
      ps.pennies -= price; home.soldBack.splice(a, 1); home.soldFor.splice(a, 1); ps.bag.push(it);
      return UiSound.Coins;
    }
    case Ask.Sell:
      if (!merchant(who) || !at(ps.bag, a)) return -1;
      sellOne(g, a);
      return UiSound.Coins;
    case Ask.SellPlain: {
      let n = 0;
      if (merchant(who)) for (let i = ps.bag.length - 1; i >= 0; i--) if (ps.bag[i]!.rarity === Rarity.Plain) { sellOne(g, i); n++; }
      return n > 0 ? UiSound.Coins : -1;
    }
    case Ask.Strengthen: {
      const it = who === NpcId.Maud ? onTable(g, a, b) : null, price = it ? strengthenPrice(it) : 0;
      if (!it || price <= 0 || ps.pennies < price) return -1;
      ps.pennies -= price; strengthenItem(it);
      if (a === Where.Worn) refreshStats(g);
      return UiSound.Strengthen;
    }
    case Ask.Change: {
      const it = who === NpcId.Maud ? onTable(g, a, b) : null;
      if (!it || !Number.isInteger(c) || !canChange(it, c) || ps.pennies < changePrice(it)) return -1;
      ps.pennies -= changePrice(it); changeLine(dice, it, c);
      if (a === Where.Worn) refreshStats(g);
      return UiSound.Change;
    }
    case Ask.StashPut: {
      const it = who === NpcId.Ida && ps.stash.length < ps.stashMax ? at(ps.bag, a) : null;
      if (!it) return -1;
      ps.bag.splice(a, 1); ps.stash.push(it);
      return UiSound.Stash;
    }
    case Ask.StashTake: {
      const it = who === NpcId.Ida && room ? at(ps.stash, a) : null;
      if (!it) return -1;
      ps.stash.splice(a, 1); ps.bag.push(it);
      return UiSound.Stash;
    }
    case Ask.Sort:
      if (a === Where.Bag) ps.bag.sort(order); else if (a === Where.Stash && who === NpcId.Ida) ps.stash.sort(order); else return -1;
      return UiSound.Click;
  }
  return -1;
}

function answerAll(g: Game) {
  const { ps, home, events } = g;
  for (let i = 0; i < waiting; i++) {
    const q = i * 4, what = queue[q]!;
    // Leaving works always, and quietly. Whoever looks after the people tells the rest that she has gone (Ev.Talk).
    if (what === Ask.Leave) { home.talking = NpcId.Nobody; continue; }
    const sound = ps.dead ? -1 : answer(g, what, queue[q + 1]!, queue[q + 2]!, queue[q + 3]!);
    if (sound >= 0) ps.itemsVersion++;
    events.emit(Ev.Ui, -1, -1, sound >= 0 ? sound : UiSound.Error);
  }
  waiting = 0;
}

export const tradeSystem: System = {
  name: 'trade',
  init(g) {
    news = g.events.reader(); waiting = 0; seenItems = g.ps.itemsVersion;
    // Her own dice, so that shopping never changes a fight.
    dice = new Rng((g.dungeon.seed ^ (g.home.night * 0x9e3779b1)) >>> 0);
    const c = g.commands;
    c.takeOff = (slot) => ask(Ask.TakeOff, slot);
    c.buy = (npc, i) => ask(Ask.Buy, npc, i);
    c.buyBack = (i) => ask(Ask.BuyBack, i);
    c.sell = (i) => ask(Ask.Sell, i);
    c.sellPlain = () => ask(Ask.SellPlain);
    c.strengthen = (where, i) => ask(Ask.Strengthen, where, i);
    c.change = (where, i, line) => ask(Ask.Change, where, i, line);
    c.stashPut = (i) => ask(Ask.StashPut, i);
    c.stashTake = (i) => ask(Ask.StashTake, i);
    c.sort = (where) => ask(Ask.Sort, where);
    c.leave = () => ask(Ask.Leave);
    // A saved shelf stays as it was, so that starting again is no way to look at another one.
    if (g.home.shelf.every((s) => s.length === 0)) restock(g);
  },
  step(g) {
    if (waiting > 0) answerAll(g);
    const { events: ev, ps, home } = g, r = news!;
    while (r.next()) {
      const i = r.i, type = ev.type[i];
      if (type === Ev.Death && ev.a[i] !== g.player) pay(g, PENNIES.dead[ev.c[i]!] ?? 0, ev.x[i]!, ev.z[i]!);
      else if (type === Ev.ChestOpen) pay(g, PENNIES.chest, ev.x[i]!, ev.z[i]!);
      else if (type === Ev.BossDead) {
        pay(g, PENNIES.osmer, ev.x[i]!, ev.z[i]!);
        home.nightsDone = Math.max(home.nightsDone, home.night);
        home.best = home.best > 0 ? Math.min(home.best, g.level.seconds) : g.level.seconds;
        home.saveVersion++;
      } else if (type === Ev.BrazierLit && ev.c[i]! < 3) { restock(g); home.saveVersion++; } // alloc-ok: three times a run
      else if (type === Ev.PlayerDead) fall(g); // alloc-ok: only when she goes out
    }
    const b = home.bundle;
    if (b && !ps.dead && g.player >= 0 && (Transform.x[g.player]! - b.x) ** 2 + (Transform.z[g.player]! - b.z) ** 2 < DEATH.near * DEATH.near) fetch(g);
    if (ps.itemsVersion !== seenItems) { seenItems = ps.itemsVersion; home.saveVersion++; }
  },
};
