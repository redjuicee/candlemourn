import { ModelId } from '../game/ids.ts';
import type { Looks } from './looks.ts';

/** The Long Field's dead, as looks.ts has the abbey's: which parts are on, what colour the sun has left them, how they carry themselves. */
const on = (...parts: number[]) => parts.reduce((m, p) => m | (1 << p), 1);
/** As in PART of tools/art/hi/<id>.py. */
const G = { hat: 1, sheaf: 2, candles: 3, ker: 4 };
export const FIELD_LOOKS: Partial<Record<number, Looks>> = {
  [ModelId.Gleaner]: {
    parts: [on(G.ker), on(G.hat), on(G.ker, G.sheaf), on(G.ker, G.candles), on(G.hat, G.sheaf), on(G.sheaf), on(G.hat, G.candles), on()],
    // Blue drill, brown sacking, what was once green, washed out to grey, burnt.
    coats: [{ wax: [1.06, 1.02, 0.94], cloth: [1, 1, 1], grime: 0.25 }, { wax: [1.08, 0.88, 0.58], cloth: [2.0, 1.25, 0.72], grime: 0.45 }, { wax: [0.96, 1.02, 1.06], cloth: [0.95, 1.18, 0.78], grime: 0.2 }, { wax: [1.08, 1.00, 0.82], cloth: [1.75, 1.45, 1.10], grime: 0.6 }, { wax: [0.80, 0.66, 0.52], cloth: [0.52, 0.46, 0.42], grime: -0.6 }],
  },
};
/** Habit in looks.ts: 0 plain, 1 drags a leg, 3 hangs her head, 4 sways. Nobody here reaches out: their hands are full. */
export const FIELD_HABITS: Partial<Record<number, readonly number[]>> = { [ModelId.Gleaner]: [0, 1, 3, 4] };
