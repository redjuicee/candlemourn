import type { Game } from '../game.ts';
import { ON_SCALE, WEIGHT } from '../data/nights.ts';
import { onScale } from '../foes.ts';
import { CANDLE_IDS } from '../register.ts';

/** How often the candle of this place has burned down before tonight: from once on, whoever keeps it has one more move, and other words for her (game/words/again.ts). */
export const met = (g: Game): number => g.home.register.counts[CANDLE_IDS[g.run.area] ?? CANDLE_IDS[0]!] ?? 0;
/** Whether they do it tonight: they have met her, or there is enough on the scale. */
export const knows = (g: Game): boolean => met(g) > 0 || onScale(g, ON_SCALE.known);
/** Seconds from one time to the next: `usual`, or less of it with that much on the scale. */
export const soon = (g: Game, usual: number): number => (onScale(g, ON_SCALE.known) ? usual * WEIGHT.known.again : usual);
