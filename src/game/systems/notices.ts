/**
 * The board by the door (docs/NIGHTS.md, 3), what a notice pays, and what is written down when a candle is out.
 * What a condition does is asked of game/foes.ts by whoever it concerns; kindnesses are systems/kindness.ts.
 */
import { Ev, type EventReader } from '../../core/events.ts';
import { Rng } from '../../core/math.ts';
import { allThree, areaOpen, happensIn, isNew } from '../areas.ts';
import { Transform } from '../components.ts';
import { growth, NIGHT, STRENGTHEN, YEARS } from '../data/home.ts';
import { ITEM_LEVEL } from '../data/items.ts';
import { CONDITION_IDS, CONDITION_WEIGHT, HEAVY_IDS, KINDNESS_IDS, NOTICES, PAY_FROM, PAY_IDS } from '../data/nights.ts';
import { deeperFinds, denseFinds, HEAVIEST_IDS, openWeights, pays, SURE_IDS, under } from '../foes.ts';
import type { Game, Item, Notice, System } from '../game.ts';
import { AREA_COUNT, AreaId, Rarity, SLOT_COUNT } from '../ids.ts';
import { makeHeavy, rollItem, slotOf, strengthenItem, treasuresOf } from '../keepsakes.ts';
import { refreshStats } from '../player/state.ts';
import { C, CONDITION_COUNTS } from '../data/deeds.ts';
import { best, CANDLE_IDS, count, earn, foundCherished } from '../register.ts';
import { slipFor, SLIP } from '../askedafter.ts';
import { LEAF } from '../data/almanack.ts';
import { leafHangs, leafOut } from './almanack.ts';
import { dropLoot, levelOf } from './loot.ts';
import { pay } from './trade.ts';

// ------------------------------------------------------------------------------------- the board

const pick = <V>(rng: Rng, a: readonly V[]): V => a[rng.int(0, a.length)]!;
/** How heavy the three are: nothing worse than two candles until she has been out a few times. */
const heavy = (next: number): readonly number[] => (next < 4 ? [1, 2, 2] : [1, 2, 3]);

/** Three notices for the night after this one. The same three for the same abbey, night and class; what she wears and which places are open decide what can be promised. */
export function writeBoard(g: Game): Notice[] {
  const { home, ps } = g, next = home.night + (g.run.leaf ? 0 : 1), rng = new Rng((g.dungeon.seed ^ Math.imul(home.night, 0x9e3779b1) ^ Math.imul(ps.cls + 1, 0x85ebca6b)) >>> 0), out: Notice[] = [];
  const areas = Array.from({ length: AREA_COUNT }, (_, a) => a).filter((a) => areaOpen(home.candles, a)), fresh = areas.find((a) => isNew(home.candles, a));
  const newOne = fresh === undefined ? -1 : rng.int(0, NOTICES.many), usedPay = new Set<number>(), usedCondition = new Set<number>([g.run.notice?.condition ?? -1]);
  const weights = heavy(next).slice();
  for (let i = weights.length - 1; i > 0; i--) { const j = rng.int(0, i + 1), q = weights[i]!; weights[i] = weights[j]!; weights[j] = q; }
  for (let i = 0; i < NOTICES.many; i++) {
    const w = weights[i]!, area = i === newOne ? fresh! : pick(rng, areas);
    const condition = pick(rng, CONDITION_IDS.map((_, c) => c).filter((c) => CONDITION_WEIGHT[c] === w && !usedCondition.has(c) && happensIn(CONDITION_IDS[c]!, area)));
    usedCondition.add(condition);
    const slots = PAY_IDS.map((id) => (id === 'cherished' ? cherishedSlots(g) : id === 'strengthened' ? strongSlots(g) : NONE));
    const able = PAY_IDS.map((_, p) => p).filter((p) => PAY_FROM[p]! <= w && !usedPay.has(p) && slots[p]!.length > 0 && !(PAY_IDS[p] === 'twoAtLamps' && CONDITION_IDS[condition] === 'nobody'));
    // What is only offered for the heavier ones is what they are for.
    const best = able.filter((p) => PAY_FROM[p]! > 1), payment = best.length && rng.chance(w === 3 ? 0.75 : 0.5) ? pick(rng, best) : pick(rng, able);
    usedPay.add(payment);
    out.push({ area, condition, pay: payment, slot: pick(rng, slots[payment]!), pennies: PAY_IDS[payment] === 'pennies' ? Math.round(NOTICES.pennies * w * (1 + 0.15 * growth(next)) / 10) * 10 : 0 });
  }
  return out;
}
const NONE: readonly number[] = [-1];
/** Slots for which this class can find something cherished: those that hold none yet, if there are any. */
function cherishedSlots(g: Game): number[] {
  const able = Array.from({ length: SLOT_COUNT }, (_, s) => s).filter((s) => treasuresOf(g.ps.cls).some((c) => slotOf(c) === s)), bare = able.filter((s) => g.ps.equipped[s]?.rarity !== Rarity.Cherished);
  return bare.length ? bare : able;
}
/** Slots with something in them that has room for two more steps. */
const strongSlots = (g: Game) => Array.from({ length: SLOT_COUNT }, (_, s) => s).filter((s) => ((g.run.leaf ? g.run.leaf.own.worn[s]?.s : g.ps.equipped[s]?.steps) ?? 99) <= STRENGTHEN.well - NOTICES_STEPS);
const NOTICES_STEPS = 2;

/** Beside the three: somebody who has been asked after, once there have been candles enough. */
function hangSlip(g: Game) { const who = slipFor(g, g.dungeon.seed), { counts } = g.home.register, slip = SLIP[g.ps.cls]!; if (who >= 0) counts[slip] = who + 1; else if (counts[slip]) delete counts[slip]; }

// ------------------------------------------------------------------------------------- the pay

export const everywhere = (g: Game): Item[] => [...g.ps.equipped, ...g.ps.bag, ...g.ps.stash, ...g.home.soldBack, ...(g.home.bundle?.items ?? [])].filter((it) => it !== null);
/** Hers, wherever there is room: the bag, the cupboard, or the bundle at the first stair. */
export function hand(g: Game, it: Item) {
  const { ps, home } = g, { start } = g.dungeon;
  if (ps.bag.length < ps.bagMax) ps.bag.push(it); else if (ps.stash.length < ps.stashMax) ps.stash.push(it); else (home.bundle ??= { x: start.x, z: start.z, items: [] }).items.push(it);
  ps.itemsVersion++;
}
/** The candle is out, and somebody keeps their word. */
function settleUp(g: Game, n: Notice) {
  const { ps, home, player: p } = g, x = p >= 0 ? Transform.x[p]! : 0, z = p >= 0 ? Transform.z[p]! : 0;
  count(g, 'notices'); count(g, CONDITION_COUNTS[n.condition]!); if (CONDITION_WEIGHT[n.condition]! > 2) count(g, C.heavy); earn(g, YEARS.notice * CONDITION_WEIGHT[n.condition]!);
  const id = PAY_IDS[n.pay];
  if (id === 'pennies') pay(g, n.pennies, x, z, true);
  else if (id === 'cherished') {
    const all = treasuresOf(ps.cls), of = all.filter((c) => slotOf(c) === n.slot), had = new Set(everywhere(g).map((it) => it.base)), other = of.filter((c) => !had.has(c.id));
    const base = pick(g.rng, other.length ? other : of.length ? of : all); foundCherished(g, base.id);
    const it = rollItem(g.rng, base, Rarity.Cherished, ITEM_LEVEL + NIGHT.items * growth(home.night) + deeperFinds(g));
    hand(g, denseFinds(g) ? makeHeavy(it) : it);
  } else if (id === 'strengthened') {
    // What was meant may have been changed for something else, or been to Maud since: then the least worked on of what she wears.
    const room = (it: Item | null | undefined) => (it ? STRENGTHEN.well - it.steps : 0);
    let it = ps.equipped[n.slot] ?? null;
    if (room(it) === 0) for (const q of ps.equipped) if (room(q) > room(it)) it = q;
    if (it && room(it) > 0) { for (let i = 0; i < NOTICES_STEPS && room(it) > 0; i++) strengthenItem(it); ps.itemsVersion++; refreshStats(g); } else pay(g, NOTICES.pennies * CONDITION_WEIGHT[n.condition]!, x, z, true);
  }
}

const burnedDown = (g: Game) => { const c = g.home.candles; let n = 0; for (let i = 0; i < c.length; i++) n += c[i]!; return n; };
/** Whether the candle that has just gone out was the last of the three, for the first time. True until the next one goes out. */
export const threeNow = (g: Game) => g.home.register.counts['three'] === burnedDown(g);
/** The same for the lamp of the Ferry School, the first time it has been turned down (words/lamp.ts). */
export const lampNow = (g: Game) => g.home.register.counts['lampDown'] === burnedDown(g);
/** And for the lamp in the last window of the Round. */
export const windowNow = (g: Game) => g.home.register.counts['windowDown'] === burnedDown(g);
/** Called by systems/trade.ts when a candle goes out, before the night is marked as finished. */
export function candleOut(g: Game) {
  const { home, run } = g, was = home.candles.slice(), first = home.nightsDone < home.night;
  home.candles[run.area] = (home.candles[run.area] ?? 0) + 1;
  // All three, for the first time: one page more after the ending. The number says which ending it was (threeNow).
  if (allThree(home.candles) && !allThree(was)) best(g, 'three', burnedDown(g));
  if (run.area === AreaId.School && home.candles[AreaId.School] === 1) best(g, 'lampDown', burnedDown(g));
  if (run.area === AreaId.Snow && home.candles[AreaId.Snow] === 1) best(g, 'windowDown', burnedDown(g));
  if (run.heavy > 0 && !run.leaf) { best(g, HEAVY_IDS[run.heavy]!, 1); const id = HEAVIEST_IDS[run.area]?.[g.ps.cls]; if (id) best(g, id, run.heavy); }
  // How sure of herself she is: the board has something to say about that (offered in foes.ts).
  if (!run.leaf) count(g, SURE_IDS[g.ps.cls]!);
  count(g, CANDLE_IDS[run.area]!); earn(g, YEARS.candle + YEARS.deeper * run.depth);
  // Sitting the same night twice is no way to be paid twice.
  if (run.leaf) leafOut(g); else if (run.notice && first) settleUp(g, run.notice);
  if (run.depth > 0) {
    if (run.depth === 1 && first) count(g, 'sittings');
    home.longest = Math.max(home.longest, run.depth + 1);
  }
  // The way to another place is open: somebody has written about it already.
  tellOfNew(g, was);
  home.saveVersion++; home.saveAtOnce++;
}
/** Every place that is open and new to her is on the board. `was`: only what has opened since then. */
function tellOfNew(g: Game, was: readonly number[] | null) {
  const { home } = g;
  for (let a = 1; a < AREA_COUNT; a++) if (isNew(home.candles, a) && !(was && areaOpen(was, a)) && home.board.length && !home.board.some((n) => n.area === a)) {
    let i = home.board.findIndex((n, k) => k !== home.picked && happensIn(CONDITION_IDS[n.condition]!, a));
    if (i < 0) i = home.picked === 0 ? 1 : 0;
    const n = home.board[i]!;
    home.board[i] = { ...n, area: a, condition: happensIn(CONDITION_IDS[n.condition]!, a) ? n.condition : CONDITION_IDS.indexOf('coffee') };
    home.saveVersion++;
  }
}

// ------------------------------------------------------------------------------------ the night

const KINDNESS_COUNTS: readonly string[] = KINDNESS_IDS.map((id) => `kindness.${id}`);
let news: EventReader | null = null;

/** What a notice lays down beside a lamp as it catches: good things on top of the rest, or, where nobody leaves kindnesses, something cherished. */
function atLamp(g: Game, x: number, z: number) {
  const { tonight } = g.home, n = g.level.lampsLit;
  // Once a night, however often the page is opened again.
  if (n <= tonight.extra) return;
  tonight.extra = n; g.home.saveVersion++;
  if (under(g, 'nobody')) dropLoot(g, x, z, levelOf(g), Rarity.Cherished);
  if (pays(g, 'finds')) { const last = n >= g.level.lamps.length ? NOTICES.finds - (g.level.lamps.length - 1) : 1; for (let i = 0; i < last; i++) dropLoot(g, x, z, levelOf(g), Rarity.Kept); }
}

export const noticeSystem: System = {
  name: 'notices',
  init(g) {
    news = g.events.reader();
    // At once: the night stands still while the board is read, and by its next step she has turned away.
    g.commands.pickNotice = (i) => { const { home } = g; if (home.reading && Number.isInteger(i) && ((i >= -1 && i < home.board.length) || (i === LEAF && leafHangs(g)))) { home.picked = i; home.saveVersion++; } };
    // The scale stands by the board: at home, and on the last page. For the night after this one.
    g.commands.weigh = (n) => { const { home, level } = g; if ((home.reading || level.state === 'ended') && Number.isInteger(n) && n >= 0 && n <= openWeights(home.register.counts, home.candles) && n !== home.heavy) { home.heavy = n; home.register.counts[SURE_IDS[g.ps.cls]!] = 0; home.saveVersion++; } };
    g.commands.readOffer = () => { g.home.register.counts[SURE_IDS[g.ps.cls]!] = 0; g.home.saveVersion++; };
    if (g.home.board.length === 0) { g.home.board = writeBoard(g); hangSlip(g); g.home.picked = -1; g.home.saveVersion++; }
    // A board from before there was such a place: somebody has written about it meanwhile.
    else tellOfNew(g, null);
  },
  step(g) {
    const { home, events: ev, run, ps } = g, r = news!;
    // Somebody else has put the coat on: other hands, other notices.
    if (home.board.length === 0) { home.board = writeBoard(g); hangSlip(g); home.picked = -1; home.saveVersion++; } // alloc-ok: when somebody else goes in before the first step
    while (r.next()) {
      const i = r.i, type = ev.type[i];
      if (type === Ev.BrazierLit && ev.c[i]! < 3 && ev.c[i]! >= 0) atLamp(g, ev.x[i]!, ev.z[i]!); // alloc-ok: three times a night
      else if (type === Ev.Kindness) count(g, KINDNESS_COUNTS[ev.c[i]!]!);
      else if (type === Ev.PlayerDead) { count(g, 'deaths'); g.home.register.counts[SURE_IDS[ps.cls]!] = 0; }
      else if (type === Ev.LevelUp && run.depth > 0) home.saveVersion++;
    }
    // A sitting is taken up again where it was left, with what she has learned since; and one can still begin on the last page.
    run.level = ps.level; run.xp = ps.xp;
  },
};
