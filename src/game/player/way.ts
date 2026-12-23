/**
 * Which way each skill of the one who is out is done, by place on the bar: 0 as it is first learned, 1 the other way. It is `g.ps.way`,
 * written by `refreshStats` (state.ts) and read by the kits where they have no game at hand. Whoever chooses goes through game/ways.ts.
 */
import { BAR_COUNT } from '../ids.ts';

export const way = new Uint8Array(BAR_COUNT);
