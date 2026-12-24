import type { Place } from '../game/ids.ts';
import type { NoticeSpec } from './hallnet.ts';
import type { RoadSpec } from './roadnet.ts';

/** Everything the generator hands over. Produced in the worker, transferred once, then read-only except `tile` under gates. */
export const Tile = { Void: 0, Floor: 1, Wall: 2, Gate: 3, Pit: 4 } as const;

export interface RoomInfo { id: number; place: Place; x: number; z: number; w: number; d: number }
/** One placed kit piece. `piece` indexes `DungeonData.pieceNames`. y is up, rot in radians. */
export interface PieceList {
  count: number; piece: Uint8Array | Uint16Array; x: Float32Array; y: Float32Array; z: Float32Array; rot: Float32Array; scale: Float32Array;
  /** 0 where a piece has wicks and nobody has lit them. 1 for everything else. */
  lit?: Uint8Array;
}
export interface LightSpec { x: number; y: number; z: number; r: number; g: number; b: number; radius: number; kind: 'torch' | 'candle' | 'brazier' | 'vat' | 'cold' | 'lamp' }
/** An opening above through which the key light falls. Drawn into the light cookie; w, d in metres; shape 0 rectangle, 1 lancet window, 2 round, 3 grate, 4 a gap in the clouds, 5 one tall pointed window, 6 a sash window with its glazing bars. */
export interface SkyHole { x: number; z: number; w: number; d: number; rot: number; shape: 0 | 1 | 2 | 3 | 4 | 5 | 6; strength: number }
export interface SpawnSpec { model: number; x: number; z: number; rot: number; pack: number; room: number; /** what it is doing before it notices the player */ pose: 'idle' | 'wander' | 'lying'; /** the clip it is busy with, when that is not plain idling */ clip?: 'attack' | 'circle' | 'stuck' | /** a Slate with an inkwell (enemies/school.ts) */ 'ink'; /** metres it walks to and fro, with 'wander' */ pace?: number }
/** One pack of spawns, `id` being SpawnSpec.pack. Its spawns stand together in `DungeonData.spawns`, from `first`. */
export interface PackSpec {
  id: number; room: number; first: number; count: number; x: number; z: number;
  /** Comes in only once this many lamps are lit. */
  minLamps: number;
  /** Index of the vigil lamp whose lighting calls this pack, or -1 when it is simply there. */
  wave: number;
  /** Always there in full. Others come in smaller numbers while few lamps are lit. */
  fixed: boolean;
}
export interface GateSpec { x: number; z: number; rot: number; /** opens after this many lamps are lit, or -1 when a script opens it */ lamps: number; cells: Int32Array }
export interface PointSpec { x: number; z: number; rot: number; place: Place }
export interface InscriptionSpec { x: number; z: number; place: Place; index: number }

/** A room that is only there on some nights (data/extras.ts): its middle, which way its doorway lies (`rot`), whether its own x runs along the world's z (`t`), and where she stands to do what is to be done there. */
export interface ExtraSpec { kind: number; room: number; x: number; z: number; rot: number; t: 0 | 1; at: { x: number; z: number } }

export interface DungeonData {
  seed: number;
  /** AreaId. Missing: the abbey. */
  area?: number;
  /** Size in 1 m cells. Cell (cx, cz) covers x in [cx, cx+1), z in [cz, cz+1). */
  w: number; h: number;
  /** Tile per cell, row-major. */
  tile: Uint8Array;
  /** 1 where movement is blocked: walls, pits, closed gates and the footprints of solid props. */
  blocked: Uint8Array;
  /** 1 where light is blocked: full-height walls and closed gates' solid parts only. */
  opaque: Uint8Array;
  /** Room id + 1 per cell, 0 outside. */
  roomOf: Uint8Array;
  rooms: RoomInfo[];
  pieceNames: string[];
  pieces: PieceList;
  /** x, z, half width, half depth, rot for each solid prop; half depth 0 means a circle. Movement uses these, `blocked` only has them by whole cells. */
  solids?: Float32Array;
  /** Height of the floor per cell, 0 but on the eight steps and under water. Movement adds it to Transform.y. */
  ground?: Float32Array;
  /**
   * The Weir: which water stands on a cell, 0 none. 1 to 3 run out when that lamp (0 to 2) is lit, 4 goes down by a third with each
   * lamp, 5 stays until the end. How much of it is left: `level.water` (game/water.ts). The floor there is SUNK lower (world/kit.ts).
   */
  water?: Uint8Array;
  /** 1 where a net hangs or corn stands: nobody notices anybody through it (`Nav.spies`). Light, bodies and blows go through. */
  veil?: Uint8Array;
  /**
   * The Long Field: which corn stands on a cell, 0 none, as CORN in game/corn.ts names them. How high each zone stands is
   * `level.corn`, what has gone down `level.mown`. `veil` follows both: it is the one thing in here that changes.
   */
  corn?: Uint8Array;
  /** The Long Field: the last row, its middle and its size along x and z. */
  row?: { x: number; z: number; w: number; d: number };
  /** The Long Field: scarecrows that are only scarecrows. They look like a Crowman to the last button (enemies/field.ts puts them up). */
  scarecrows?: PointSpec[];
  /** The Ferry School: the bell rope of each hall, by the way in, in the order of `lamps` (systems/ropes.ts). */
  ropes?: PointSpec[];
  /** The Round: the door of each hall that opens to a knock, in the order of `lamps`, looking into the room (systems/knock.ts). */
  doors5?: PointSpec[];
  /** The Round: 1 where the pond and the brook's edge are frozen. */
  ice?: Uint8Array;
  /** The Round: the six garden gates evenly round the last floor, each looking at its middle, in the order he comes by them. */
  gates5?: PointSpec[];
  /** The ground of a small job (world/jobs.ts): which, its middle and how far it goes, and the spots the job knows by their number. */
  job?: { id: number; x: number; z: number; r: number; marks: PointSpec[] };
  /** The Long Way Home (world/longway.ts): its rooms, lanes, gates and posts. `job` is there too. */
  road?: RoadSpec;
  /** x, z, radius for each round light blocker (pillars, statues). */
  pillars: Float32Array;
  lights: LightSpec[];
  skyHoles: SkyHole[];
  /** The Night of the Notice (world/notice.ts): its rooms, doors, niches and candles, and where everybody stands. `job` is there too. */
  notice?: NoticeSpec;
  spawns: SpawnSpec[];
  packs?: PackSpec[];
  gates: GateSpec[];
  lamps: PointSpec[];
  arenaLamps: PointSpec[];
  /** The three dead braziers before the last door, left to right. The nth burns once n lamps are lit. */
  gateBraziers?: PointSpec[];
  chests: PointSpec[];
  inscriptions: InscriptionSpec[];
  start: PointSpec;
  boss: PointSpec;
  /** The rooms that are only there on some nights, at most two. */
  extras?: ExtraSpec[];
  /** The Late House (docs/HOME.md): in the same grid, out of reach on foot. */
  home?: HomeSpec;
  chrism: PointSpec;
}

/** `people` by NpcId (0 unused), each facing where they look; `stand` is where she stops to talk to them. `doors` are the abbey's, one beside each vigil lamp, in the order of `lamps`. */
export interface HomeSpec { room: number; mat: PointSpec; door: PointSpec; hearth: PointSpec; /** The six coats on their pegs, and where she stops to look at them. */ pegs: PointSpec; coats: PointSpec; people: PointSpec[]; stand: PointSpec[]; doors: PointSpec[] }

/** Main-thread view of the navigation worker (world/nav.ts). Nothing here allocates per call. */
export interface Nav {
  /** Whether a circle fits. */
  free(x: number, z: number, radius: number): boolean;
  /** Straight walk without touching a wall. */
  lineClear(x0: number, z0: number, x1: number, z1: number, radius: number): boolean;
  /** Straight sight: only full walls block. */
  sight(x0: number, z0: number, x1: number, z1: number): boolean;
  /** Sight for noticing somebody: nets are in the way too. */
  spies(x0: number, z0: number, x1: number, z1: number): boolean;
  /** Asks the worker for a path into `slot` (0..7). The answer replaces `path(slot)` a frame or so later and bumps its version. */
  requestPath(slot: number, x0: number, z0: number, x1: number, z1: number, radius: number): void;
  path(slot: number): { version: number; count: number; points: Float32Array };
  /** Sets where the flow field leads (the player). Recomputed in the worker at most every 100 ms. */
  setGoal(x: number, z: number): void;
  /** Writes the unit direction towards the goal into out[0], out[1]. Returns walking distance in metres, or -1 when unreachable. */
  flow(x: number, z: number, out: Float32Array): number;
  /** Moves a circle out of whatever it overlaps, by the shortest way. Writes the spot to out[0], out[1]; true when it had to move. */
  resolve(x: number, z: number, radius: number, out: Float32Array): boolean;
  /** Nearest free spot, written to out[0], out[1]. */
  nearestFree(x: number, z: number, radius: number, out: Float32Array): boolean;
  /** Opens or closes a gate for movement and light. */
  setGate(index: number, open: boolean): void;
}
