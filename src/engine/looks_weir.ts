import { ModelId } from '../game/ids.ts';
import type { Coat, Looks } from './looks.ts';

/** The dead of the Weir as looks.ts has those of the abbey: which parts are on (numbers as in tools/art/hi/<id>.py), and what colour skin or wax and cloth have gone. */
const on = (...parts: number[]) => parts.reduce((m, p) => m | (1 << p), 1);
const coat = (wax: Coat['wax'], cloth: Coat['cloth'], grime: number): Coat => ({ wax, cloth, grime });
const E = { net: 1, shawl: 2, eels: 3 }, L = { rope: 1, weed: 2, lantern: 3, mussels: 4, caplet: 5 };
const D = { weed: 1, net: 2, hat: 3, long: 4, rope: 5, tails: 6 };

export const LOOKS_WEIR: Partial<Record<number, Looks>> = {
  [ModelId.Drowned]: {
    parts: [on(D.tails, D.weed), on(D.tails, D.net), on(D.tails, D.hat), on(D.long, D.rope), on(D.tails, D.rope, D.weed), on(D.tails, D.long), on(D.net, D.hat), on(D.tails, D.rope, D.long)],
    // Black-green, sailcloth, tarred brown, navy, a drab gone olive.
    // The moon alone makes black wool blue: all of them lean to green or brown.
    coats: [coat([1.02, 1.03, 0.96], [1.15, 1.05, 0.74], 0.2), coat([1.0, 1.04, 0.98], [3.4, 2.7, 1.7], 0.6), coat([1.10, 1.06, 0.88], [1.9, 1.1, 0.72], 0.3), coat([0.92, 1.0, 1.02], [1.0, 1.02, 0.98], 0.2), coat([1.04, 1.10, 0.90], [2.0, 1.9, 0.95], 0.5), coat([0.88, 0.94, 0.88], [0.72, 0.66, 0.50], 0.0)],
  },
  [ModelId.Eelwife]: {
    parts: [on(E.net, E.eels), on(E.shawl, E.eels), on(E.shawl), on(E.net), on(E.eels), on(E.net, E.shawl)],
    // What dyes the scarf dyes the skirt: bottle green, madder gone brown, walnut, slate.
    coats: [coat([1, 1, 1], [1, 1, 1], 0.15), coat([1.04, 0.98, 0.92], [1.35, 0.95, 0.75], 0.4), coat([0.94, 1.02, 0.98], [1.15, 1.10, 0.80], 0.3), coat([1.02, 1.02, 0.94], [0.85, 0.98, 1.10], 0.1)],
  },
  [ModelId.Lockman]: {
    parts: [on(L.rope, L.lantern), on(L.weed, L.mussels, L.lantern), on(L.caplet, L.lantern), on(L.rope, L.mussels), on(L.caplet, L.mussels, L.weed)],
    // Oilskin: black, amber, green with the river, grey with salt.
    coats: [coat([1, 1, 1], [1, 1, 1], 0.1), coat([1.04, 1.0, 0.88], [1.9, 1.45, 0.85], 0.3), coat([0.92, 1.02, 0.92], [1.05, 1.40, 1.05], 0.2), coat([1, 1, 1], [1.7, 1.75, 1.7], 0.5)],
  },
};
