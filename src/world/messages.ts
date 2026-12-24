import type { Paving } from './paving.ts';
import type { SnowGround } from './paving_snow.ts';
import type { DungeonData } from './types.ts';

/** What the page asks of the worker. `points` and `flow` travel back and forth and are never copied. `run` tells one level's answers from the next one's. */
export type ToWorker =
  | { t: 'generate'; id: number; seed: number; area: number; job?: number }
  | { t: 'load'; d: DungeonData }
  | { t: 'path'; run: number; slot: number; x0: number; z0: number; x1: number; z1: number; radius: number; points: Float32Array }
  | { t: 'goal'; run: number; x: number; z: number; flow: Uint16Array }
  | { t: 'gate'; index: number; open: boolean }
  /** The floors once more, for fewer triangles (lighter.ts). They come back as `paving`. */
  | { t: 'lighter'; seed: number; p: Paving[] };
export type FromWorker =
  | { t: 'dungeon'; id: number; d: DungeonData }
  /** The floor of the same place, a moment later: it takes longer than all the rest of it. */
  | { t: 'paving'; seed: number; p: Paving[] | null }
  /** The same for the Round (paving_snow.ts). */
  | { t: 'white'; seed: number; g: SnowGround | null }
  | { t: 'path'; run: number; slot: number; count: number; points: Float32Array }
  | { t: 'flow'; run: number; flow: Uint16Array }
  | { t: 'error'; id: number; message: string };
