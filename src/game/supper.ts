/**
 * The last evening at the long table (words/supper.ts): when it comes, and the names that are read out after it. Kept among the numbers of
 * the register, `supper` once it has been, and `named.<name>` for everybody who was ever finished by name; an older save has none, and nobody
 * misses them.
 */
import { candlesOut } from './coats.ts';
import { BY_CLASS } from './data/deeds.ts';
import type { Game } from './game.ts';
import { CLASS_COUNT } from './ids.ts';
import { count, NAMED_IDS } from './register.ts';
import { FINISHED_READ_BACK, keeperOf } from './text.ts';

export const SUPPER_AT = {
  /** The three candles and the lamp at the landing are out, and this many of the six have each put out as many as those are; or simply so many nights. What came later (the lamp in the last window) is not asked for: that one was only lent. */
  classes: 3, lights: 4, each: 4, nights: 30,
} as const;

export function supperEarned(g: Game): boolean {
  const { candles, register } = g.home; let many = 0;
  if (candlesOut(g) >= SUPPER_AT.nights) return true;
  for (let a = 0; a < SUPPER_AT.lights; a++) if (!((candles[a] ?? 0) > 0)) return false;
  for (let c = 0; c < CLASS_COUNT; c++) if ((register.counts[BY_CLASS[c]!.candles] ?? 0) >= SUPPER_AT.each) many++;
  return many >= SUPPER_AT.classes;
}
export const supperBeen = (g: Game) => (g.home.register.counts['supper'] ?? 0) > 0;
/** It is tonight: she is at home, with nothing else going on. */
export const supperDue = (g: Game) => g.home.inside && g.home.passing === 0 && g.home.talking === 0 && !g.home.coats && !g.home.reading && !g.home.booking && g.level.state === 'playing' && !supperBeen(g) && supperEarned(g);
export function supperHad(g: Game) { if (!supperBeen(g)) count(g, 'supper'); g.home.saveVersion++; g.home.saveAtOnce++; }

/** Everybody who was ever finished by name, as the ledger has them, in the order of the list, and last of all the ones whose lights were put out. */
export function everyName(g: Game): { readonly line: string; readonly keeper: boolean }[] {
  const { counts } = g.home.register, out: { line: string; keeper: boolean }[] = [];
  const tonight = new Set(g.level.finished);
  NAMED_IDS.forEach((id, i) => { const l = FINISHED_READ_BACK[i]; if (l && ((counts[id] ?? 0) > 0 || tonight.has(i))) out.push({ line: l, keeper: false }); });
  for (const a of [1, 2, 3, 4, 0]) if ((g.home.candles[a] ?? 0) > 0) for (const line of keeperOf(a).last) out.push({ line, keeper: true });
  return out;
}
