import type { Clutter } from './clutter.ts';
import type { DungeonData } from './types.ts';

/** What stands about at the Weir for the eye alone (as clutter.ts for the abbey). Nothing in here is solid, and the rules know nothing of it. */
export function weirClutter(d: DungeonData): Clutter { return { pieces: d.pieces, pieceNames: d.pieceNames, holes: [] }; }
