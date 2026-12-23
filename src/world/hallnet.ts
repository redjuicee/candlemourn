import type { PointSpec } from './types.ts';

/**
 * What the ground of the Night of the Notice is (docs/NOTICE.md), for whoever plays it, draws it or writes on it. How it is laid is world/notice.ts, which
 * nobody but the worker loads. What burns in it, and what has gone out, is `hall` in game/notice/hall.ts.
 *
 * Doors: room i is left by gate i, which is the way into room i + 1 (`rooms[i].out` and `rooms[i + 1].in` are the same number, an index into
 * `DungeonData.gates`). All are shut at the start. One is opened as everywhere: `g.level.gatesOpen[i] = 1; g.nav.setGate(i, true)`, and shut by 0 and false.
 * Gate 5, out of the Keeping, is the way down: eight steps, and the road in the morning, which is room 6.
 */
/** Its largest edge: the light cookie (engine/sky.ts) is made for this. */
export const HALL_EDGE = 176;
export const HALL_ROOMS = ['porch', 'pouring', 'names', 'belfry', 'ninth', 'keeping', 'road'] as const;
export const HallRoom = { Porch: 0, Pouring: 1, Names: 2, Belfry: 3, Ninth: 4, Keeping: 5, Road: 6 } as const;
/** How much lower each of the eight steps out of the Keeping is than the last. The road lies as low as the last. */
export const DOWN = 0.14;

export interface NoticeRoom {
  /** Index into `DungeonData.rooms`, so `roomOf` is this + 1. The passage to the next one is counted to it. */
  room: number;
  /** The middle, the size along x and z, and how far from the middle nothing is in the way. */
  x: number; z: number; w: number; d: number; r: number;
  /** The gates (index into `DungeonData.gates`); -1 where there is none. */
  in: number; out: number;
  /** Just inside the way in, looking in; and before the way out, looking at it. */
  enter: PointSpec; leave: PointSpec;
}
export interface NoticeSpec {
  /** In the order of HALL_ROOMS: the six, and then the road. */
  rooms: NoticeRoom[];
  spots: {
    /** By room, then five: where the others stand when she comes in, looking where one would look. */
    five: PointSpec[][];
    /** By room, then five: by the wall, where somebody sits down who no longer knows what they came for. Looks into the room. */
    sit: PointSpec[][];
    /** By room: where the dead sit up, nearest to the middle first, all of them free to stand on. The Pouring Hall has 40 of them, the others 24 or more, the porch and the road none. */
    rise: PointSpec[][];
    /** The Pouring Hall: at the tables, the vats and the racks, looking at the work. */
    monks: PointSpec[];
    /** The nun with the ladle, before the gap on the shelf. */
    nun: PointSpec;
    /** By room: where he stands, or null where he does not come. In the Pouring Hall before the row he takes a candle from, in the Keeping with his back to whoever comes in. */
    osmer: (PointSpec | null)[];
    /** Between the row and the vat, for his walk along it. */
    walk: PointSpec[];
  };
  /** The Row of Names, in the order in which they go out: from the far end, and above before below. `y` is the middle of the plate. `hall.out(i)` puts one out. */
  niches: (PointSpec & { y: number })[];
  /** Shelves with candles by size: the middle of the back, looking into the room. The first is the row he takes one from. */
  shelves: PointSpec[];
  /** Three bells, the right way up, in their frame: the middle under each, how large (1 is a metre and a half across), looking into the room. */
  bells: (PointSpec & { size: number })[];
  /** Rings of candles that hang from the vault: the middle of each, at HUNG. */
  crowns: PointSpec[];
  /** Which of `candles` he takes from the row (`hall.taken`). */
  taken: number;
  /** Banners on their poles, and which of the abbey's three colours each has. */
  banners: (PointSpec & { dye: number })[];
  /** Every small flame: x, y, z of its foot, how tall the candle is, its room, and when it goes out as `hall.light` of that room goes from 1 to 0 (the ones with a high number first). STRIDE each. */
  candles: Float32Array;
  /** The way down: the first and the last step, the end of the road, the house with smoke. */
  out: { top: PointSpec; foot: PointSpec; end: PointSpec; house: PointSpec };
}
export const STRIDE = 6;
/** How high the rings hang, how wide they are, and how many candles each has. */
export const HUNG = 3.35, CROWN = { r: 0.92, n: 9 } as const;
/** How high the low walls are, with the stone laid along the top of them. */
export const COPING = 0.98;
/** The shelf: how long, how deep, and how high its boards are. */
export const SHELF = { long: 4, deep: 0.42, boards: [0.5, 1.12, 1.74] } as const;
/** The niches: how wide each is, and how high the middle of its plate is, below and above. */
export const NICHE = { wide: 1, foot: [0.5, 1.8], plate: [0.64, 1.94], high: 1.3, deep: 0.26 } as const;
