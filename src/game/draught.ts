/** A draught in one of the halls has her light (systems/happenings.ts writes it, everybody else reads). `left`: seconds, `k`: how much of it, 0..1, coming and going. */
import { HAPPEN } from './data/happenings.ts';

export const draught = { left: 0, k: 0 };
/** Share of the reach of her lantern that is left to her, and how many times the pennies the finished leave meanwhile. */
export const draughtLight = () => 1 - (1 - HAPPEN.draught.light) * draught.k;
export const draughtPennies = () => (draught.left > 0 ? HAPPEN.draught.pennies : 1);
