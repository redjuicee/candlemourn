import type { PointSpec } from './types.ts';

/** What the long road is, for whoever walks it, draws it or writes on it. How it is laid is world/longway.ts, which nobody but the worker loads. */
/** Side of the sheet the road is drawn on, and its largest edge: the light cookie (engine/sky.ts) is made for this, and for 128 anywhere else. */
export const ROAD_EDGE = 296;
/** Metres from the middle of the front of a house at the top of the hill to its door. */
export const DOOR = 1.02;

export const ROAD_KINDS = ['fight', 'named', 'walker', 'bench', 'cart', 'narrow', 'unknown', 'last'] as const;
export type RoadKind = (typeof ROAD_KINDS)[number];
/** What goes across a narrow place, by the place: barrels rolling down, a flock, a tide over planks. */
export const NARROWS = ['barrels', 'flock', 'tide'] as const;
export type Narrow = (typeof NARROWS)[number];

/** Something goes from the first point to the second, `w` wide. */
export interface RoadLine { x0: number; z0: number; x1: number; z1: number; w: number }
export interface RoadRoom {
  /** Stretch, 0 to 8, and which of those side by side. */
  row: number; col: number; kind: RoadKind;
  /** The middle, the size along x and z, and how far from the middle nothing is in the way. */
  x: number; z: number; w: number; d: number; r: number;
  /** Index into `DungeonData.rooms`, so `roomOf` is this + 1. */
  room: number;
  /** Which rooms (index into `RoadSpec.rooms`) one may go on to, as the arms of the post say it, from the left of the picture to the right; and the gate of each (index into `DungeonData.gates`), in the same order. */
  arms: number[]; gates: number[];
  /** The gate she came in by, -1 at the start, and the one she goes out by when it is done: into the lane with the post, or after the last stretch to the hill. */
  in: number; out: number;
  /** Which lane is behind `out`; -1 after the last. */
  lane: number;
  /** Where she comes in, looking in. */
  enter: PointSpec;
  /** Where somebody waits by the wall, where the bench is, where the cart is, or whatever it is nobody knows. Looks into the room. */
  wait: PointSpec;
  /** Four spots at the edge out of which the dead come. */
  from: PointSpec[];
  /** By a narrow place: what, the lines on which it goes across, and the spots between them where nothing does. */
  narrow?: { what: Narrow; lines: RoadLine[]; safe: PointSpec[] };
}
export interface RoadLane { room: number; x: number; z: number; w: number; d: number; /** The finger post, turned as its arms are read. */ post: PointSpec; /** The rooms its arms point to, and the middle of the gate each points at. */ arms: number[]; to: PointSpec[] }
export interface RoadSpec {
  rooms: RoadRoom[]; lanes: RoadLane[];
  /** After the last gate: the way up, the gate at the top (index into `gates`; it is at the end of everything and only opens to look at), and the doors they go home to, one after another. */
  hill: { room: number; x: number; z: number; w: number; d: number; gate: number;
    /** Where somebody stands before each door, looking away from it. The house (fx/places/roadart.ts) has its middle DOOR to the left hand of whoever looks at the door, and its window beyond that: `arenaLamps[i]`, lit once somebody has gone in. */
    homes: PointSpec[] };
}
/** How much higher each two metres of the hill are than the last. */
export const STEP = 0.13;
