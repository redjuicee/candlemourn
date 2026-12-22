/** How the test player spends years in the trade: on whatever may be had, at random. */
import { Rng } from '../../src/core/math.ts';
import { KNACK_COUNT } from '../../src/game/data/trade.ts';
import type { Game } from '../../src/game/game.ts';
import { canLearn, learn, points } from '../../src/game/trade.ts';

/** Spends every free point. `give`: points she has whatever she has earned (as if from the register). Her own dice, so that no fight changes. */
export function learnAtRandom(g: Game, seed: number, give = 0) {
  if (give > 0) g.home.register.counts['points'] = give - 1;
  const dice = new Rng(seed * 7919 + 13), may: number[] = [];
  while (points(g).free > 0) {
    may.length = 0;
    for (let i = 0; i < KNACK_COUNT; i++) if (canLearn(g, i)) may.push(i);
    if (may.length === 0) return;
    learn(g, may[dice.int(0, may.length)]!);
  }
}
