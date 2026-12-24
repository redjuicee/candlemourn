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
  // One good black coat each, and what weather it has had: as he was dressed, brown, bottle green, bleached, tarred.
  [ModelId.Crowman]: { parts: [on()], coats: [{ wax: [1.06, 1.02, 0.94], cloth: [1.15, 1.08, 1.0], grime: 0.2 }, { wax: [1.08, 0.92, 0.66], cloth: [2.3, 1.55, 0.95], grime: 0.4 }, { wax: [0.98, 1.02, 0.98], cloth: [1.25, 1.55, 0.95], grime: 0.3 }, { wax: [1.06, 1.00, 0.86], cloth: [2.7, 2.35, 1.95], grime: 0.55 }, { wax: [0.82, 0.70, 0.55], cloth: [0.65, 0.60, 0.58], grime: -0.6 }] },
  // Shirts: drill, unbleached, brown, burnt at the hem.
  [ModelId.Mower]: { parts: [on()], coats: [{ wax: [1.06, 1.02, 0.94], cloth: [1, 1, 1], grime: 0.3 }, { wax: [1.06, 0.94, 0.70], cloth: [1.75, 1.45, 1.02], grime: 0.45 }, { wax: [1.02, 1.00, 0.92], cloth: [1.35, 0.95, 0.62], grime: 0.25 }, { wax: [0.84, 0.72, 0.58], cloth: [0.75, 0.68, 0.62], grime: -0.5 }] },
};
/** Habit in looks.ts: 0 plain, 1 drags a leg, 3 hangs her head, 4 sways. Nobody here reaches out: their hands are full. */
export const FIELD_HABITS: Partial<Record<number, readonly number[]>> = { [ModelId.Gleaner]: [0, 1, 3, 4], [ModelId.Crowman]: [0, 4], [ModelId.Mower]: [0, 1, 4] };
