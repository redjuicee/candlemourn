import type { Game } from '../game.ts';
import { CANDLE_IDS } from '../register.ts';

/** How often the candle of this place has burned down before tonight: from once on, whoever keeps it has one more move, and other words for her (game/words/again.ts). */
export const met = (g: Game): number => g.home.register.counts[CANDLE_IDS[g.run.area] ?? CANDLE_IDS[0]!] ?? 0;
