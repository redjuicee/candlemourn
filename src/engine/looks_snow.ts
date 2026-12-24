import { ModelId } from '../game/ids.ts';
import type { Coat, Looks } from './looks.ts';

/** The dead of the Round (docs/LOOK.md, `_PART`): the numbers are `PART` in tools/art/hi/<id>.py. A coat's second colour is their cloth; its first goes for wax and for the snow that lies on them. */
const on = (...parts: number[]) => parts.reduce((m, p) => m | (1 << p), 1), coat = (wax: Coat['wax'], cloth: Coat['cloth'], grime: number): Coat => ({ wax, cloth, grime });
const C = { kerchief: 1, leather: 2, flap: 3 }, G = { ribbon: 1 }, L = { muffler: 1, cape: 2, satchel: 3 }, N = { scarf: 1, cap: 2, bundle: 3, apron: 4, ice: 5, lap: 6 };
export const LOOKS_SNOW: Partial<Record<number, Looks>> = {
  [ModelId.Neighbour]: { // stronger than by day: the blue of the night takes half of any colour
    parts: [on(N.scarf, N.lap, N.apron), on(N.cap, N.lap, N.bundle), on(N.scarf, N.lap, N.ice, N.bundle), on(N.cap, N.lap, N.apron, N.ice), on(N.scarf, N.apron, N.bundle), on(N.cap, N.lap), on(N.scarf, N.lap, N.ice)],
    coats: [coat([1, 1, 1], [1.12, 1.08, 1.12], 0), coat([1.02, 1.0, 0.94], [2.1, 1.0, 0.62], 0.05), coat([0.98, 1.0, 1.04], [0.70, 0.98, 1.85], 0), coat([1, 0.98, 0.94], [0.95, 1.45, 0.80], 0.05), coat([1, 1, 1], [0.46, 0.44, 0.50], 0), coat([1.03, 1, 0.95], [1.50, 1.36, 1.10], 0.15)],
  },
  [ModelId.Lamplighter]: {
    parts: [on(L.muffler, L.cape, L.satchel), on(L.muffler, L.satchel), on(L.cape, L.satchel), on(L.muffler, L.cape)],
    coats: [coat([1, 1, 1], [1.25, 1.75, 1.35], 0), coat([1, 1, 1], [2.9, 1.25, 0.90], 0.05), coat([0.98, 1, 1.03], [1.05, 0.95, 1.75], 0), coat([1.02, 1, 0.95], [2.3, 1.75, 1.25], 0.1)],
  },
  [ModelId.Coalman]: {
    parts: [on(C.kerchief, C.leather, C.flap), on(C.leather, C.flap), on(C.kerchief, C.leather), on(C.kerchief, C.flap)],
    coats: [coat([1, 1, 1], [1, 1, 1], 0), coat([1, 0.99, 0.96], [1.5, 1.2, 0.95], 0.2), coat([0.98, 1, 1.03], [0.85, 1.0, 1.4], 0.05)],
  },
  // Greylags among the white ones; the wax stays wax.
  [ModelId.Goose]: {
    parts: [on(), on(G.ribbon)],
    coats: [coat([1, 1, 1], [1, 1, 1], 0), coat([1, 1, 1], [0.62, 0.58, 0.53], 0), coat([1, 1, 1], [0.92, 0.88, 0.80], 0.1), coat([1, 1, 1], [0.42, 0.41, 0.42], 0)],
  },
};
/** How they carry themselves, by the numbers of `Habit`: plain, dragging a leg, hanging the head, swaying. Whoever has somebody on each arm reaches for nothing. */
export const HABITS_SNOW: Partial<Record<number, readonly number[]>> = { [ModelId.Neighbour]: [0, 1, 3, 4] };
