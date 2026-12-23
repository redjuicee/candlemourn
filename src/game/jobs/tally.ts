/** How far the candle at the Wake has got (jobs/wake.ts), kept apart so that her numbers can read it (player/state.ts). */
import { JobId } from '../data/jobs.ts';
import { WAKE } from '../data/jobs3.ts';
import type { Game } from '../game.ts';

/** `kinds`: what she is asked to choose from, `offered` of them, while level.job.asks is above 0. `till`: until when each lantern burns. `light`: seconds the candle still burns, 0 when it is out and the time stands still. */
export const wake = { rings: 0, wax: 0, light: 0, need: 1, finished: 0, offered: 0, kinds: new Int32Array(3).fill(-1), till: new Float64Array(8) };
/** Every ring makes her hand a little surer. */
export const byRings = (g: Game) => (g.run.job === JobId.Wake ? 1 + WAKE.gives.harder * wake.rings : 1);
