/**
 * A night with a leaf of the almanack (docs/NIGHTS.md, 12): what is counted while it lasts, and what it comes to. How a date becomes a
 * night is game/almanack.ts. `leafOut` is called by systems/notices.ts when the candle goes out, instead of what a notice pays.
 */
import { Ev, type EventReader } from '../../core/events.ts';
import { bestOn, scoreFor, scoreOf, sumOf, trimmed } from '../almanack.ts';
import { Transform } from '../components.ts';
import { LEAF_PAY_AT, LEAF_PAYS, Tally, type LeafPay } from '../data/almanack.ts';
import { BY_CLASS, C } from '../data/deeds.ts';
import { Now } from '../data/happenings.ts';
import { growth, NIGHT, PENNIES, STRENGTHEN, YEARS } from '../data/home.ts';
import { ITEM_LEVEL } from '../data/items.ts';
import { CONDITION_WEIGHT, NOTICES } from '../data/nights.ts';
import type { Game, LeafRun, System } from '../game.ts';
import { CLASS_COUNT, Rarity } from '../ids.ts';
import { BELONGINGS, rollItem, treasuresOf } from '../keepsakes.ts';
import { best, count, earn, foundCherished } from '../register.ts';
import { everywhere, hand } from './notices.ts';

let news: EventReader | null = null;
/** What was counted before the page was opened. */
let finished = 0, seconds = 0;

/** The leaf hangs on the board from the second night on. */
export const leafHangs = (g: Game) => g.home.nightsDone > 0;

function counts(g: Game, leaf: LeafRun) {
  const { tally } = leaf, { level, home, events: ev } = g, r = news!;
  while (r.next()) {
    const type = ev.type[r.i];
    if (type === Ev.PlayerDead) { tally[Tally.Out] = tally[Tally.Out]! + 1; home.saveVersion++; }
    else if (type === Ev.Happen && ev.b[r.i] === Now.Done) { tally[Tally.Aside] = tally[Tally.Aside]! + 1; home.saveVersion++; }
  }
  // Opened again, the halls are full again: only what goes past what was finished then is new.
  tally[Tally.Finished] = Math.max(finished, level.kills);
  let led = 0;
  for (let q = home.tonight.led; q !== 0; q &= q - 1) led++;
  tally[Tally.Remembered] = led;
  // But the time goes on.
  tally[Tally.Seconds] = seconds + Math.floor(level.seconds);
}

/** The candle is out. The first time on a date it counts and is paid; after that it is for the company. */
export function leafOut(g: Game) {
  const leaf = g.run.leaf;
  if (!leaf || leaf.score > 0) return;
  counts(g, leaf);
  const { home, ps, player: p } = g, all = home.almanack, was = scoreFor(all, leaf.date, ps.cls);
  leaf.score = Math.max(1, sumOf(scoreOf(leaf.tally)));
  if (was > 0) return;
  // As many as there have been: whoever sets the clock back finds the date torn off already.
  if (bestOn(all, leaf.date) === 0) { count(g, C.leaves); const at = LEAF_PAY_AT.indexOf(home.register.counts[C.leaves]!); if (at >= 0) leaf.pay = give(g, leaf, LEAF_PAYS[at]!); }
  leaf.counted = true;
  const row = Array.from({ length: CLASS_COUNT }, (_, c) => all[leaf.date]?.[c] ?? 0); row[ps.cls] = leaf.score;
  home.almanack = trimmed({ ...all, [leaf.date]: row });
  best(g, C.leafBest, leaf.score); count(g, BY_CLASS[ps.cls]!.leaves);
  const n = g.run.notice!; earn(g, YEARS.notice * (CONDITION_WEIGHT[n.condition]! + CONDITION_WEIGHT[n.with ?? n.condition]!));
  const got = Math.min(leaf.score, PENNIES.most - ps.pennies);
  if (got > 0) { ps.pennies += got; count(g, 'pennies', got); g.events.emit(Ev.Pennies, p, -1, 0, p >= 0 ? Transform.x[p] : 0, 0, p >= 0 ? Transform.z[p] : 0, got); }
}

/** Something besides, for having had so many. Hers, so of the level of her own nights and not of the leaf's. */
function give(g: Game, leaf: LeafRun, what: LeafPay): LeafPay | '' {
  const { ps, home, rng } = g, level = ITEM_LEVEL + NIGHT.items * growth(home.night), had = new Set([...everywhere(g).map((it) => it.base), ...leaf.own.worn.map((it) => it?.b), ...leaf.own.bag.map((it) => it.b), ...leaf.own.bundle.map((it) => it.b)]);
  if (what === 'point') { count(g, 'points'); return what; }
  if (what === 'coat') {
    // On what she fights with, or, when that can take no more, on whatever has had the fewest.
    const { worn } = leaf.own, room = worn.filter((it) => it !== null && it.s < STRENGTHEN.steps).sort((a, b) => a!.s - b!.s), it = worn[0] && worn[0].s < STRENGTHEN.steps ? worn[0] : room[0];
    if (it) { worn[worn.indexOf(it)] = { ...it, s: it.s + 1 }; return what; }
    ps.pennies = Math.min(PENNIES.most, ps.pennies + NOTICES.pennies * 3); return '';
  }
  if (what === 'belonging') {
    const left = BELONGINGS.filter((b) => !had.has(b.id));
    if (left.length) { hand(g, rollItem(rng, left[rng.int(0, left.length)]!, Rarity.Kept, level)); return what; }
  }
  const all = treasuresOf(ps.cls), other = all.filter((c) => !had.has(c.id)), from = other.length ? other : all, base = from[rng.int(0, from.length)]!;
  foundCherished(g, base.id); hand(g, rollItem(rng, base, Rarity.Cherished, level));
  return 'cherished';
}

export const almanackSystem: System = {
  name: 'almanack',
  init(g) { news = g.events.reader(); const t = g.run.leaf?.tally; finished = t?.[Tally.Finished] ?? 0; seconds = t?.[Tally.Seconds] ?? 0; },
  step(g) { const { leaf } = g.run; if (leaf && leaf.score === 0 && g.tick % 15 === 0 && g.level.state !== 'ended') counts(g, leaf); },
};
