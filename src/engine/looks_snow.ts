import { ModelId } from '../game/ids.ts';
import type { Coat, Looks } from './looks.ts';

/** The dead of the Round (docs/LOOK.md, `_PART`): the numbers are `PART` in tools/art/hi/<id>.py. A coat's second colour is their cloth; its first goes for wax and for the snow that lies on them. */
const on = (...parts: number[]) => parts.reduce((m, p) => m | (1 << p), 1), coat = (wax: Coat['wax'], cloth: Coat['cloth'], grime: number): Coat => ({ wax, cloth, grime });
const N = { scarf: 1, cap: 2, bundle: 3, apron: 4, ice: 5, lap: 6 };
export const LOOKS_SNOW: Partial<Record<number, Looks>> = {
  [ModelId.Neighbour]: {
    parts: [on(N.scarf, N.lap, N.apron), on(N.cap, N.lap, N.bundle), on(N.scarf, N.lap, N.ice, N.bundle), on(N.cap, N.lap, N.apron, N.ice), on(N.scarf, N.apron, N.bundle), on(N.cap, N.lap), on(N.scarf, N.lap, N.ice)],
    coats: [coat([1, 1, 1], [1, 1, 1], 0), coat([1.02, 1.0, 0.94], [1.55, 1.05, 0.70], 0.1), coat([0.98, 1.0, 1.04], [0.62, 0.80, 1.30], 0), coat([1, 0.98, 0.94], [0.80, 1.05, 0.72], 0.1), coat([1, 1, 1], [0.46, 0.44, 0.50], 0), coat([1.03, 1, 0.95], [1.50, 1.36, 1.10], 0.15)],
  },
};
/** How they carry themselves, by the numbers of `Habit`: plain, dragging a leg, hanging the head, swaying. Whoever has somebody on each arm reaches for nothing. */
export const HABITS_SNOW: Partial<Record<number, readonly number[]>> = { [ModelId.Neighbour]: [0, 1, 3, 4] };
