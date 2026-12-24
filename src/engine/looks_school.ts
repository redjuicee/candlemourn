import { Color } from 'three/webgpu';
import { ModelId } from '../game/ids.ts';
import type { Coat, Looks } from './looks.ts';

/** The dead of the Ferry School (looks.ts has what it all means): the coats they were buried in, and who has a cap, a cape, a shawl over the head or somebody's muffler. */
/** What only bodies get here: times the crowd's light from beside the camera, and the edge from behind, as pale as the fog in the windows. */
export const SCHOOL_LIFT = { key: 2.4, rim: new Color(0.92, 0.96, 1.0),
  /** Miss Allbright's share of it: she is pale enough to be found without, and her mourning has to stay black. */
  own: { allbright: 0.45 } as Readonly<Record<string, number>> } as const;
type Three = readonly [number, number, number];
/** All their cloth a step lighter than it was painted: it was matched to the abbey's lantern, and here the floor is as dark as they are. */
const STEP = 1.65;
const on = (...parts: number[]) => parts.reduce((m, p) => m | (1 << p), 1), coat = (wax: Three, cloth: Three, grime: number): Coat => ({ wax, cloth: [cloth[0] * STEP, cloth[1] * STEP, cloth[2] * STEP], grime });
/** `PART` in tools/art/hi/slate.py. Everybody has one of the three things that are written on a slate. */
const S = { cape: 1, muffler: 2, cap: 3, shawl: 4, satchel: 5, sum1: 6, sum2: 7, sum3: 8, hair: 9 };
/** `PART` in tools/art/hi/monitor.py. */
const M = { cape: 1, whiskers: 2, rolls: 3 };
export const SCHOOL_LOOKS: Partial<Record<number, Looks>> = {
  [ModelId.Slate]: {
    parts: [on(S.cape, S.hair, S.sum1), on(S.muffler, S.cap, S.sum2), on(S.shawl, S.sum1), on(S.cape, S.cap, S.satchel, S.sum3), on(S.muffler, S.hair, S.satchel, S.sum1), on(S.shawl, S.satchel, S.sum2), on(S.cape, S.muffler, S.hair, S.sum2), on(S.cap, S.hair, S.sum1), on(S.shawl, S.sum3)],
    coats: [coat([1.12, 1.1, 1.06], [1, 1, 1], 0.12), coat([1.02, 0.96, 0.84], [2.3, 1.22, 0.52], 0.25), coat([0.92, 1.0, 1.08], [1.75, 1.62, 1.28], 0.1), coat([0.96, 0.98, 0.92], [1.05, 1.16, 0.80], 0.3), coat([1.0, 0.96, 0.92], [0.62, 0.55, 0.48], 0.05), coat([1.02, 0.94, 0.86], [1.70, 0.92, 0.86], 0.2)],
  },
  [ModelId.Monitor]: {
    parts: [on(M.whiskers), on(M.cape, M.rolls), on(M.cape, M.whiskers), on(M.rolls), on(M.whiskers, M.rolls)],
    coats: [coat([1, 1, 1], [1, 1, 1], 0.1), coat([1.0, 0.95, 0.85], [1.75, 1.25, 0.72], 0.2), coat([0.94, 1.0, 1.06], [1.0, 1.28, 1.75], 0.05), coat([0.98, 0.98, 0.94], [1.35, 1.5, 1.05], 0.25)],
  },
};
/** Nobody reaches out who has a slate to hold up. */
export const SCHOOL_HABITS: Partial<Record<number, readonly number[]>> = { [ModelId.Slate]: [0, 1, 3, 4], [ModelId.Monitor]: [0, 4] };
