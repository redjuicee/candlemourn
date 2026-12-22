/**
 * Somebody else goes in tonight (docs/CLASSES.md, "Choosing, and what is kept"). No browser in here: engine/keep.ts decides
 * where the save is written and whether the page has to be loaded again.
 */
import type { Game } from './game.ts';
import { CLASS_COUNT } from './ids.ts';
import { dressPlayer } from './player/player.ts';
import { applySave, outAs, pack, toSave, untold, withClass, type Out, type Save } from './save.ts';
import { lootSystem } from './systems/loot.ts';
import { tradeSystem } from './systems/trade.ts';

/** What there is to say of each, by ClassId: null for whoever has never been out. */
export function everybody(g: Game): (Out | null)[] {
  const now = toSave(g);
  return Array.from({ length: CLASS_COUNT }, (_, c) => outAs(c === g.ps.cls ? now : g.home.others[c] ?? null));
}

/**
 * Whether the coat can be changed where she stands: nothing has moved yet, the other one has no abbey under way, and
 * for him it is the same night, so that the dead of this one are as heavy as they ought to be.
 */
export function canChangeHere(g: Game, cls: number): boolean {
  const o = g.home.others[cls];
  // A notice or a sitting has been seen to already when the level was filled: neither may change hands.
  return g.tick === 0 && g.level.state === 'playing' && !(o && o.nightsDone >= o.night) && (o?.seed ?? 0) === 0 && (o?.night ?? 1) === g.home.night && !g.run.notice && g.run.depth === 0 && !o?.run.notice && !o?.run.depth;
}

/** Changes it, in the abbey that is already laid out. Ask canChangeHere first. */
export function changeHere(g: Game, cls: number) {
  const was = g.ps.cls, next = withClass(toSave(g), cls), left = next.others[was];
  // This abbey is the new one's now. Whoever leaves with nothing done tonight gets another, so that no two sit in the same.
  if (left && untold(left.tonight)) left.seed = 0;
  g.level.chestsOpen.fill(0);
  applySave(g, next);
  dressPlayer(g);
  // The shelves, and what the dead still have to give, are this one's.
  lootSystem.init?.(g); tradeSystem.init?.(g);
  g.home.saveVersion++;
}

/**
 * The save with somebody else in it, to be written before the page is loaded again. The level she leaves starts over the next
 * time, so whatever lay about in it goes into her own bag, the best first, and what the bag won't hold into her bundle.
 * The game itself is not touched: if the save can't be written, nothing has happened.
 */
export function changedSave(g: Game, cls: number): Save {
  const s = toSave(g, false), about = g.ps.floorItems.filter((it) => it !== null).sort((a, b) => b.rarity - a.rarity || b.score - a.score);
  for (const it of about) (s.bag.length < g.ps.bagMax ? s.bag : s.bundle).push(pack(it));
  return withClass(s, cls);
}
