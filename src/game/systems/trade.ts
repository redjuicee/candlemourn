/**
 * Pennies, shelves, the dipping pot, the cupboard, and what happens to her things when she goes out.
 * The interface asks through `g.commands`; every request waits its turn (game/asked.ts) and is checked here against what is true
 * then. One that worked bumps `ps.itemsVersion`, one that did not says no with a sound.
 * Whoever she stands with is `g.home.talking`: game/systems/home.ts sets it, and answers `leave`.
 */
import { Ev, type EventReader } from '../../core/events.ts';
import { Rng } from '../../core/math.ts';
import { Model, Transform } from '../components.ts';
import { DEATH, growth, NIGHT, PENNIES, STRENGTHEN, TOP_ITEM_LEVEL, TRADE, YEARS } from '../data/home.ts';
import { KINDNESS, Kind } from '../data/nights.ts';
import { KNACK, Knack, knack } from '../data/trade.ts';
import { EFFECT, EffectBit, hasEffect, ITEM_LEVEL, SLOT_IDS } from '../data/items.ts';
import { draughtPennies } from '../draught.ts';
import { answers, Ask, ask, missing, placeOf, REFUSED, SILENT, STALE } from '../asked.ts';
import { Mind } from '../enemies/mind.ts';
import { isBig, pennyShare } from '../foes.ts';
import { Where, type Game, type Item, type System } from '../game.ts';
import { NpcId, Rarity, SLOT_COUNT, UiSound, roleOf } from '../ids.ts';
import { buyPrice, canChange, changeLine, changePrice, findsOf, fits, hasBases, rollItem, sellPrice, strengthenItem, strengthenPrice } from '../keepsakes.ts';
import { gainFlame, refreshStats } from '../player/state.ts';
import { BY_CLASS, C } from '../data/deeds.ts';
import { count, earn, KILL_IDS } from '../register.ts';
import { GIVES, Mend } from '../data/house.ts';
import { mend, priceOf, saveFor, stands } from '../mending.ts';
import { said } from '../remarks.ts';
import { nightsBegun } from '../save.ts';
import { putSold, takeSold } from '../sold.ts';
import { goes, Mark } from '../heap.ts';
import type { ItemBase } from '../text.ts';
import { forgetAll, learn } from '../trade.ts';
import { chooseWay } from '../ways.ts';
import { levelOf } from './loot.ts';
import { candleOut } from './notices.ts';

let news: EventReader | null = null, seenItems = 0;
/** Pennies' worth of the dead finished since the page was opened. */
let laidOut = 0;
let dice = new Rng(1);
const spot = new Float32Array(2);

// ----------------------------------------------------------------------------------------- shelves

/** The level of what is for sale: today's, and never below what the night before ended with. */
export function shelfLevel(g: Game): number {
  const late = growth(g.home.night);
  return Math.min(TOP_ITEM_LEVEL, Math.max(levelOf(g) + NIGHT.items * late, late > 0 ? ITEM_LEVEL + NIGHT.items * (late - 1) : 1));
}

/** Puts new things on every shelf. Called for a new night and after each lamp. */
export function restock(g: Game) {
  const lv = shelfLevel(g);
  const one = (slot: number, level: number) => {
    const all = findsOf(g.ps.cls).filter((b: ItemBase) => b.slot === SLOT_IDS[slot]); // alloc-ok: three times a run
    return rollItem(dice, all[dice.int(0, all.length)]!, Rarity.Kept, Math.min(TOP_ITEM_LEVEL, level));
  };
  // Bess sees better by two lamps. What is under Tobit's glass comes on top of what he has out anyway.
  for (let n = 0; n < TRADE.shelf.length; n++) g.home.shelf[n] = TRADE.shelf[n]!.filter(hasBases).map((slot) => one(slot, lv + (n === NpcId.Bess ? GIVES.lamp.levels * stands(g, Mend.lamp) : 0)));
  const cases = stands(g, Mend.case), his = TRADE.shelf[NpcId.Tobit]!.filter(hasBases);
  for (let k = 0; k < cases * GIVES.case.more; k++) g.home.shelf[NpcId.Tobit]!.push(one(his[dice.int(0, his.length)]!, lv + cases * GIVES.case.levels));
}

// ----------------------------------------------------------------------------------------- pennies

/** Pennies that fall at (x, z): more of them the deeper a sitting has gone. `agreed`: what was written on a notice, which is that much and no more, whatever is down the back of the settle. */
export function pay(g: Game, n: number, x: number, z: number, agreed = false) {
  // Loose Change.
  if (!agreed && g.run.gifts[Kind.change]) n *= KINDNESS.change.times;
  const { ps } = g, got = Math.min(Math.round(n * pennyShare(g) * (1 + KNACK.face.pennies * knack(g, Knack.face))), PENNIES.most - ps.pennies);
  if (got <= 0) return;
  ps.pennies += got; count(g, 'pennies', got);
  g.events.emit(Ev.Pennies, g.player, -1, 0, x, 0, z, got);
  if (hasEffect(ps, EffectBit.coinTrail) && !ps.dead) gainFlame(g, Math.min(EFFECT.coinTrail.most, got * EFFECT.coinTrail.each), false);
}

// ------------------------------------------------------------------------------------- the bundle

/** Whether (x, z) is in the Keeping, behind the door that shuts. */
const behindLastDoor = (g: Game, x: number, z: number) => {
  const d = g.dungeon, r = d.roomOf[Math.floor(z) * d.w + Math.floor(x)] ?? 0;
  return roleOf(g.level.place) === 'keep' || (r > 0 && roleOf(d.rooms[r - 1]!.place) === 'keep');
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
  // Written down at once: closing the page now must not bring anything back.
  ps.itemsVersion++; home.saveVersion++; home.saveAtOnce++;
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
    if (ps.equipped[it.slot] === null && fits(it, ps.cls)) { ps.equipped[it.slot] = it; wore = true; }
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

const merchant = (npc: number) => npc === NpcId.Bess || npc === NpcId.Tobit;
/** Whether it still costs what was shown. */
const agreed = (seen: number, now: number) => seen < 0 || seen === now;

/** What Maud is asked to work on: something she wears or carries. */
const onTable = (g: Game, where: number): readonly (Item | null)[] => (where === Where.Bag ? g.ps.bag : where === Where.Worn ? g.ps.equipped : NOTHING);
const NOTHING: readonly Item[] = [];

function sellOne(g: Game, i: number) {
  const { ps, home } = g, it = ps.bag[i]!, price = Math.min(sellPrice(it), PENNIES.most - ps.pennies);
  ps.bag.splice(i, 1);
  ps.pennies += price;
  putSold(home, it, price); count(g, C.sold);
}

const order = (a: Item, b: Item) => a.slot - b.slot || b.score - a.score || (a.base < b.base ? -1 : a.base > b.base ? 1 : 0);

/** Does one request, see game/asked.ts. Everything is checked before anything changes: money and thing change hands together or not at all. */
function answer(g: Game, what: number, a: number, b: number, c: number, uid: number, seen: number): number {
  const { ps, home } = g, who = home.talking, room = ps.bag.length < ps.bagMax;
  switch (what) {
    case Ask.TakeOff: {
      const it = ps.equipped[a];
      if (!it || (uid !== 0 && it.uid !== uid)) return missing(uid);
      if (!room) return REFUSED;
      ps.equipped[a] = null; ps.bag.push(it); refreshStats(g);
      return UiSound.Equip;
    }
    case Ask.Buy: {
      if (who !== a || !merchant(a)) return REFUSED;
      const shelf = home.shelf[a]!, i = placeOf(shelf, b, uid);
      if (i < 0) return missing(uid);
      const it = shelf[i]!, price = buyPrice(it);
      if (!agreed(seen, price)) return STALE;
      if (!room || ps.pennies < price) return REFUSED;
      ps.pennies -= price; shelf.splice(i, 1); ps.bag.push(it); count(g, C.bought);
      return UiSound.Coins;
    }
    case Ask.BuyBack: {
      if (!merchant(who)) return REFUSED;
      const i = placeOf(home.soldBack, a, uid);
      if (i < 0) return missing(uid);
      const it = home.soldBack[i]!, price = home.soldFor[i]!;
      if (!agreed(seen, price)) return STALE;
      if (!room || ps.pennies < price) return REFUSED;
      ps.pennies -= price; takeSold(home, i); ps.bag.push(it);
      return UiSound.Coins;
    }
    case Ask.Sell: {
      if (!merchant(who)) return REFUSED;
      const i = placeOf(ps.bag, a, uid);
      if (i < 0) return missing(uid);
      if (ps.bag[i]!.tied) return REFUSED;
      sellOne(g, i);
      return UiSound.Coins;
    }
    case Ask.SellPlain: {
      let n = 0;
      if (merchant(who)) for (let i = ps.bag.length - 1; i >= 0; i--) if (goes(ps.bag[i]!, ps.equipped, ps.cls, a)) { sellOne(g, i); n++; }
      return n > 0 ? UiSound.Coins : REFUSED;
    }
    case Ask.BuyBackAll: {
      if (!merchant(who)) return REFUSED;
      if (!Number.isInteger(a) || a < 1 || a > home.soldBack.length) return STALE;
      let all = 0; for (let i = 0; i < a; i++) all += home.soldFor[i]!;
      if (!agreed(seen, all)) return STALE;
      if (ps.bag.length + a > ps.bagMax || ps.pennies < all) return REFUSED;
      ps.pennies -= all;
      for (let i = 0; i < a; i++) { const it = home.soldBack[0]!; takeSold(home, 0); ps.bag.push(it); }
      return UiSound.Coins;
    }
    case Ask.Tie: {
      const from = a === Where.Stash ? (who === NpcId.Ida ? ps.stash : NOTHING) : onTable(g, a), i = placeOf(from, b, uid);
      if (i < 0) return missing(uid);
      const it = from[i]!;
      if (it.tied) delete it.tied; else it.tied = true;
      home.saveVersion++;
      return UiSound.Click;
    }
    case Ask.Strengthen: case Ask.Change: {
      if (who !== NpcId.Maud) return REFUSED;
      const table = onTable(g, a), i = placeOf(table, b, uid);
      if (i < 0) return missing(uid);
      const it = table[i]!, stronger = what === Ask.Strengthen, price = stronger ? strengthenPrice(it) : changePrice(it);
      if (!agreed(seen, price)) return STALE;
      if (stronger ? price <= 0 : !Number.isInteger(c) || !canChange(it, c)) return REFUSED;
      if (ps.pennies < price) return REFUSED;
      ps.pennies -= price;
      if (stronger) { strengthenItem(it); count(g, C.strengthened); if (it.steps === STRENGTHEN.well) count(g, C.fiveCoats); } else { changeLine(dice, it, c); count(g, C.changed); }
      if (a === Where.Worn) refreshStats(g);
      return stronger ? UiSound.Strengthen : UiSound.Change;
    }
    case Ask.StashPut: case Ask.StashTake: {
      if (who !== NpcId.Ida) return REFUSED;
      const put = what === Ask.StashPut, from = put ? ps.bag : ps.stash, i = placeOf(from, a, uid);
      if (i < 0) return missing(uid);
      if (put ? ps.stash.length >= ps.stashMax : !room) return REFUSED;
      const it = from[i]!;
      from.splice(i, 1); (put ? ps.stash : ps.bag).push(it);
      return UiSound.Stash;
    }
    case Ask.Sort:
      if (a === Where.Bag) ps.bag.sort(order); else if (a === Where.Stash && who === NpcId.Ida) ps.stash.sort(order); else return REFUSED;
      return UiSound.Click;
    case Ask.Learn: return learn(g, a) ? UiSound.Spend : REFUSED;
    case Ask.Forget: return forgetAll(g) ? UiSound.Unspend : REFUSED;
    case Ask.Way: return chooseWay(g, a, b) ? UiSound.Spend : REFUSED;
    case Ask.Mend: return seen >= 0 && home.inside && seen !== priceOf(home.register.counts, a) ? STALE : mend(g, a) ? UiSound.Coins : REFUSED;
    case Ask.SaveFor: return saveFor(g, a) ? UiSound.Click : REFUSED;
    case Ask.Said: return home.inside && said(g, a, b) ? SILENT : STALE;
    case Ask.Heard:
      if (who !== NpcId.Ida || home.told >= nightsBegun(home)) return REFUSED;
      home.told++; home.saveVersion++;
      return UiSound.Hover;
  }
  return REFUSED;
}

export const tradeSystem: System = {
  name: 'trade',
  init(g) {
    news = g.events.reader(); laidOut = 0; seenItems = g.ps.itemsVersion;
    // Her own dice, so that shopping never changes a fight.
    dice = new Rng((g.dungeon.seed ^ (g.home.night * 0x9e3779b1) ^ (g.home.tonight.lamps * 0x6a09e667)) >>> 0);
    answers(answer, Ask.TakeOff, Ask.Buy, Ask.BuyBack, Ask.Sell, Ask.SellPlain, Ask.BuyBackAll, Ask.Tie, Ask.Strengthen, Ask.Change, Ask.StashPut, Ask.StashTake, Ask.Sort, Ask.Heard, Ask.Said, Ask.Learn, Ask.Forget, Ask.Way, Ask.Mend, Ask.SaveFor);
    const c = g.commands;
    c.takeOff = (slot, uid) => ask(Ask.TakeOff, slot, 0, 0, uid);
    c.buy = (npc, i, uid, price) => ask(Ask.Buy, npc, i, 0, uid, price);
    c.buyBack = (i, uid, price) => ask(Ask.BuyBack, i, 0, 0, uid, price);
    c.sell = (i, uid) => ask(Ask.Sell, i, 0, 0, uid);
    c.sellPlain = (mark = Mark.Plain) => ask(Ask.SellPlain, mark);
    c.buyBackAll = (n, price) => ask(Ask.BuyBackAll, n, 0, 0, 0, price);
    c.tie = (where, i, uid) => ask(Ask.Tie, where, i, 0, uid);
    c.strengthen = (where, i, uid, price) => ask(Ask.Strengthen, where, i, 0, uid, price);
    c.change = (where, i, line, uid, price) => ask(Ask.Change, where, i, line, uid, price);
    c.stashPut = (i, uid) => ask(Ask.StashPut, i, 0, 0, uid);
    c.stashTake = (i, uid) => ask(Ask.StashTake, i, 0, 0, uid);
    c.sort = (where) => ask(Ask.Sort, where);
    c.learn = (i) => ask(Ask.Learn, i);
    c.forgetAll = () => ask(Ask.Forget);
    c.chooseWay = (bar, w) => ask(Ask.Way, bar, w);
    c.mend = (i, price) => ask(Ask.Mend, i, 0, 0, 0, price);
    c.saveFor = (i) => ask(Ask.SaveFor, i);
    c.heard = () => ask(Ask.Heard);
    c.said = (key, mark) => ask(Ask.Said, key, mark);
    // A saved shelf stays as it was, so that starting again is no way to look at another one.
    if (g.home.shelf.every((s) => s.length === 0)) restock(g);
  },
  step(g) {
    const { events: ev, ps, home } = g, { tonight } = home, r = news!;
    while (r.next()) {
      const i = r.i, type = ev.type[i];
      if (type === Ev.Death && ev.a[i] !== g.player) {
        // Whoever gets up a second time, or was only called over, has nothing left to give; and one of her own company never had.
        const worth = Mind.again[ev.a[i]!] ? 0 : PENNIES.dead[ev.c[i]!] ?? 0;
        // Those she finished before the page was opened again have paid already: only what goes past that is new.
        laidOut += worth;
        const due = laidOut - tonight.pennies;
        if (worth > 0 && due > 0) { tonight.pennies = laidOut; pay(g, due * draughtPennies(), ev.x[i]!, ev.z[i]!); count(g, KILL_IDS[ev.c[i]!]!); count(g, BY_CLASS[ps.cls]!.finished); earn(g, isBig(ev.c[i]!) ? YEARS.big : YEARS.finished); }
      }
      else if (type === Ev.ChestOpen) pay(g, PENNIES.chest, ev.x[i]!, ev.z[i]!);
      else if (type === Ev.BossDead) {
        pay(g, PENNIES.osmer, ev.x[i]!, ev.z[i]!);
        if (ev.a[i]! >= 0) count(g, KILL_IDS[Model.id[ev.a[i]!]!]!);
        if (stands(g, Mend.clock) > 0 && !g.run.leaf && g.level.seconds <= GIVES.clock.within) pay(g, GIVES.clock.pays, ev.x[i]!, ev.z[i]!, true);
        candleOut(g); // alloc-ok: once a night
        home.repeat = false;
        home.nightsDone = Math.max(home.nightsDone, home.night);
        if (!g.run.leaf) home.best = home.best > 0 ? Math.min(home.best, g.level.seconds) : g.level.seconds;
        home.saveVersion++;
      } else if (type === Ev.BrazierLit && ev.c[i]! < 3 && g.level.lampsLit > tonight.lamps) { tonight.lamps = g.level.lampsLit; count(g, 'lamps'); earn(g, YEARS.lamp); restock(g); home.saveVersion++; } // alloc-ok: three times a run
      else if (type === Ev.PlayerDead) fall(g); // alloc-ok: only when she goes out
    }
    const b = home.bundle;
    if (b && !ps.dead && g.player >= 0 && (Transform.x[g.player]! - b.x) ** 2 + (Transform.z[g.player]! - b.z) ** 2 < DEATH.near * DEATH.near) fetch(g);
    if (ps.itemsVersion !== seenItems) { seenItems = ps.itemsVersion; home.saveVersion++; }
  },
};
