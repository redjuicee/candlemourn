import { ModelId } from '../game/ids.ts';
import type { Coat, Looks } from './looks.ts';

/** The dead of the Weir as looks.ts has those of the abbey: which parts are on (numbers as in tools/art/hi/<id>.py), and what colour skin or wax and cloth have gone. */
const on = (...parts: number[]) => parts.reduce((m, p) => m | (1 << p), 1);
const coat = (wax: Coat['wax'], cloth: Coat['cloth'], grime: number): Coat => ({ wax, cloth, grime });
const D = { weed: 1, net: 2, hat: 3, long: 4, rope: 5, tails: 6 };

export const LOOKS_WEIR: Partial<Record<number, Looks>> = {
  [ModelId.Drowned]: {
    parts: [on(D.tails, D.weed), on(D.tails, D.net), on(D.tails, D.hat), on(D.long, D.rope), on(D.tails, D.rope, D.weed), on(D.tails, D.long), on(D.net, D.hat), on(D.tails, D.rope, D.long)],
    // Black-green, sailcloth, tarred brown, navy, a drab gone olive.
    coats: [coat([1, 1, 1], [1, 1, 1], 0.2), coat([0.92, 1.04, 1.16], [3.4, 2.5, 1.7], 0.6), coat([1.10, 1.06, 0.88], [1.9, 1.1, 0.72], 0.3), coat([0.86, 0.98, 1.10], [0.95, 1.05, 1.75], 0.1), coat([1.04, 1.10, 0.90], [2.0, 1.9, 0.95], 0.5), coat([0.80, 0.90, 0.92], [0.55, 0.60, 0.66], 0.0)],
  },
};
