/**
 * Small scenes made of dungeon kit pieces. The generator puts them in rooms; docs/ROOMS.md says
 * what each one is for. Piece names are the node names in kit.glb (docs/ART.md).
 *
 * Coordinates are local to the scene, in metres. The middle of the footprint is 0, 0. x runs along
 * the width `w` (-w/2 to w/2) and z along the depth `d`. +z is the open side, the way a player comes
 * in; if `against` is 'wall' the wall face stands at z = -d/2.
 * `rot` is in degrees about y, counter-clockwise seen from above, the same as three.js rotation.y:
 * a piece at rot 0 faces +z, at rot 90 it faces +x, at rot -90 it faces -x.
 */
import type { FinishedKind, PlaceId } from '../text.ts';
import type { FieldPiece, SchoolPiece, SnowPiece, WeirPiece } from '../../world/kit.ts';

export type KitPiece =
  | 'floor_a' | 'floor_b' | 'floor_c' | 'floor_grate'
  | 'wall_a' | 'wall_b' | 'wall_c' | 'wall_low' | 'wall_arch' | 'wall_niches'
  | 'corner' | 'corner_low' | 'pillar' | 'pillar_broken' | 'arch' | 'gate' | 'stairs'
  | 'brazier' | 'vigil_lamp' | 'candles_a' | 'candles_b' | 'candles_c' | 'candelabrum' | 'wall_torch'
  | 'sarcophagus' | 'sarcophagus_open' | 'mould_rack' | 'vat' | 'bell_fallen'
  | 'bench' | 'lectern' | 'table' | 'rubble_a' | 'rubble_b' | 'chain' | 'drip_a' | 'drip_b'
  | 'stool' | 'cupboard' | 'coat_pegs' | 'shelf_clothes' | 'table_laid' | 'chest' | 'chest_open' | 'shoes' | 'great_candle' | 'banner' | 'bones' | 'crate' | 'barrel' | WeirPiece | FieldPiece | SchoolPiece | SnowPiece;

export interface VignettePiece {
  readonly piece: KitPiece;
  readonly x: number;
  readonly z: number;
  readonly y?: number;
  readonly rot: number;
  readonly scale?: number;
  /** false: the piece has wicks, but nobody has lit them. Leave it out for pieces that burn. */
  readonly lit?: false;
}

export interface VignetteLight {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** flame: warm and moving. wax: low, orange, steady, from molten wax. night: cold and still. */
  readonly kind: 'flame' | 'wax' | 'night';
  /** Metres. */
  readonly radius: number;
  /** 1 is a wall torch. */
  readonly strength: number;
}

/** Somebody who is already here, and what they are doing until they notice you. */
export interface VignetteFigure {
  readonly kind: FinishedKind;
  readonly x: number;
  readonly z: number;
  readonly rot: number;
  /** A clip every one of that kind has (docs/ART.md). Never 'sit': that is kept for the ending. */
  readonly clip: 'idle' | 'walk' | 'attack' | 'circle' | 'stuck';
  /** Metres to walk forward before turning round and coming back. Only with 'walk'. */
  readonly pace?: number;
}

export interface Vignette {
  readonly id: string;
  readonly place: PlaceId;
  /** Footprint in metres. */
  readonly w: number;
  readonly d: number;
  readonly against: 'wall' | 'open';
  readonly pieces: readonly VignettePiece[];
  readonly lights?: readonly VignetteLight[];
  readonly figures?: readonly VignetteFigure[];
  /** Nothing else may be placed in the footprint, and no enemy may be spawned in it. */
  readonly keepClear?: boolean;
  /** Every level has this one. The others are picked to fill a room, each at most once. */
  readonly required?: boolean;
  /** How many of a required scene to place. 1 if left out. */
  readonly count?: number;
  /** An inscription id from text.ts that belongs with this scene. */
  readonly inscription?: string;
}

/**
 * How high the top of a piece is, for things standing on it. If a model comes out at another
 * height, change it here and everything on top follows.
 */
export const TOP = {
  table: 0.8,
  bench: 0.45,
  crate: 0.7,
  barrel: 0.95,
  sarcophagus: 0.9,
  lectern: 1.15,
} as const;

export const VIGNETTES: readonly Vignette[] = [
  // ------------------------------------------------------------------ The Lychgate Stair
  {
    // The pay table. Mourners are paid at the door. The box is open, and nobody took the money.
    id: 'stair_pay_table', place: 'stair', w: 4, d: 3, against: 'wall', required: true, inscription: 'stair_paid',
    pieces: [
      { piece: 'table', x: 0, z: 0, rot: 0 },
      { piece: 'bench', x: 0.35, z: -0.95, rot: 8 },
      { piece: 'candles_a', x: -0.55, z: 0.05, y: TOP.table, rot: 40, scale: 0.7 },
      { piece: 'chest_open', x: 1.45, z: -0.3, rot: -20, scale: 0.7 },
      { piece: 'crate', x: -1.5, z: -0.9, rot: 12 },
    ],
    lights: [{ x: -0.55, y: 1.3, z: 0.1, kind: 'flame', radius: 5, strength: 0.8 }],
  },
  {
    // A clean half circle of floor. The rubble has been swept to the edge of it, and will be again.
    id: 'stair_still_swept', place: 'stair', w: 5, d: 4, against: 'wall', required: true, keepClear: true,
    pieces: [
      { piece: 'rubble_a', x: -2, z: -1.3, rot: 0, scale: 0.6 },
      { piece: 'rubble_b', x: -1.1, z: -1.6, rot: 70, scale: 0.5 },
      { piece: 'bones', x: -0.2, z: -1.65, rot: 90, scale: 0.8 },
      { piece: 'rubble_a', x: 0.8, z: -1.6, rot: 160, scale: 0.5 },
      { piece: 'rubble_b', x: 1.9, z: -1.2, rot: 215, scale: 0.6 },
      { piece: 'candles_a', x: 0.3, z: -1.75, rot: 0, scale: 0.6 },
    ],
    lights: [{ x: 0.3, y: 0.5, z: -1.6, kind: 'flame', radius: 4, strength: 0.5 }],
    figures: [{ kind: 'tallowed', x: -1.5, z: 0.2, rot: 90, clip: 'walk', pace: 3 }],
  },
  {
    // Four in the queue to be carried down. The fourth got tired of waiting.
    id: 'stair_queue', place: 'stair', w: 7, d: 4, against: 'wall', inscription: 'stair_wait',
    pieces: [
      { piece: 'sarcophagus', x: -2.5, z: -0.6, rot: 0 },
      { piece: 'sarcophagus', x: -0.9, z: -0.55, rot: 3 },
      { piece: 'sarcophagus', x: 0.75, z: -0.5, rot: -4 },
      { piece: 'sarcophagus_open', x: 2.5, z: -0.25, rot: -14 },
      { piece: 'candles_b', x: -2.5, z: -0.9, y: TOP.sarcophagus, rot: 0, scale: 0.7 },
      { piece: 'candles_a', x: -0.9, z: -0.8, y: TOP.sarcophagus, rot: 110, scale: 0.7 },
      { piece: 'candles_a', x: 0.8, z: -0.8, y: TOP.sarcophagus, rot: 200, scale: 0.5, lit: false },
    ],
    lights: [{ x: -1.8, y: 1.6, z: -0.6, kind: 'flame', radius: 5, strength: 0.7 }],
    figures: [{ kind: 'tallowed', x: 2.6, z: 1.6, rot: 180, clip: 'idle' }],
  },
  {
    // Two benches for the bearers, facing. One side has been sat on for so long that it has set.
    id: 'stair_bearers', place: 'stair', w: 4, d: 3, against: 'open', inscription: 'stair_carry',
    pieces: [
      { piece: 'bench', x: 0, z: -0.95, rot: 0 },
      { piece: 'bench', x: 0, z: 0.95, rot: 180 },
      { piece: 'candles_c', x: -0.4, z: -0.95, y: TOP.bench, rot: 15, scale: 0.6 },
      { piece: 'candles_b', x: 0.4, z: -0.9, y: TOP.bench, rot: 130, scale: 0.6 },
      { piece: 'banner', x: 1.6, z: -1.1, rot: -35 },
    ],
    lights: [{ x: 0, y: 1, z: -0.8, kind: 'flame', radius: 4.5, strength: 0.6 }],
  },

  // ------------------------------------------------------------------ The Cloister Well
  {
    // The well: a grating with a kerb round it and a chain going down into the dark.
    id: 'well_head', place: 'well', w: 5, d: 5, against: 'open', required: true, keepClear: true, inscription: 'well_drop',
    pieces: [
      { piece: 'floor_grate', x: 0, z: 0, rot: 0 },
      { piece: 'wall_low', x: 0, z: 1.3, rot: 0 },
      { piece: 'wall_low', x: 1.3, z: 0, rot: 90 },
      { piece: 'wall_low', x: 0, z: -1.3, rot: 180 },
      { piece: 'wall_low', x: -1.3, z: 0, rot: -90 },
      { piece: 'corner_low', x: 1.1, z: 1.1, rot: 0 },
      { piece: 'corner_low', x: 1.1, z: -1.1, rot: 0 },
      { piece: 'corner_low', x: -1.1, z: -1.1, rot: 0 },
      { piece: 'corner_low', x: -1.1, z: 1.1, rot: 0 },
      { piece: 'chain', x: 0, z: 0, rot: 20 },
      { piece: 'barrel', x: 2, z: 1.7, rot: 0, scale: 0.7 },
    ],
    lights: [{ x: 0, y: 3.5, z: 0, kind: 'night', radius: 8, strength: 0.9 }],
    figures: [
      { kind: 'tallowed', x: -2.2, z: 1.9, rot: 130, clip: 'idle' },
    ],
  },
  {
    // Supper, laid for five. One bench is pushed back, as if for the door. Wax over all of it.
    id: 'well_supper', place: 'well', w: 5, d: 4, against: 'wall', required: true, inscription: 'well_supper',
    pieces: [
      { piece: 'table', x: -0.9, z: 0, rot: 0 },
      { piece: 'table', x: 0.95, z: 0.05, rot: 2 },
      { piece: 'bench', x: -0.95, z: -0.95, rot: 0 },
      { piece: 'bench', x: 0.95, z: -0.95, rot: 0 },
      { piece: 'bench', x: -0.95, z: 0.95, rot: 180 },
      { piece: 'bench', x: 1.45, z: 1.4, rot: 142 },
      { piece: 'candles_c', x: 0, z: 0, y: TOP.table, rot: 0, scale: 0.8 },
      { piece: 'candles_a', x: -1.35, z: 0.1, y: TOP.table, rot: 75, scale: 0.6, lit: false },
      { piece: 'candles_a', x: 1.4, z: -0.1, y: TOP.table, rot: 190, scale: 0.6, lit: false },
    ],
    lights: [{ x: 0, y: 1.6, z: 0.1, kind: 'flame', radius: 6, strength: 1 }],
    figures: [{ kind: 'tallowed', x: -2, z: 1.5, rot: 120, clip: 'idle' }],
  },
  {
    // Monday's washing, still up. The bath is a barrel and the soap is a crate of candle ends.
    id: 'well_washing', place: 'well', w: 6, d: 3, against: 'wall', inscription: 'well_week',
    pieces: [
      { piece: 'banner', x: -1.9, z: -0.8, rot: 4 },
      { piece: 'banner', x: -0.6, z: -0.75, rot: -3 },
      { piece: 'banner', x: 0.7, z: -0.8, rot: 6, scale: 0.7 },
      { piece: 'barrel', x: 2.1, z: -0.4, rot: 0 },
      { piece: 'crate', x: 2.2, z: 0.8, rot: 25, scale: 0.8 },
      { piece: 'bench', x: -1.2, z: 0.6, rot: -6 },
    ],
    figures: [{ kind: 'tallowed', x: -2.3, z: 0, rot: 90, clip: 'walk', pace: 3.2 }],
  },
  {
    // The door to the last stair, with a brazier for each lamp. The game lights them one by one.
    id: 'well_last_door', place: 'well', w: 8, d: 5, against: 'wall', required: true, keepClear: true,
    pieces: [
      { piece: 'arch', x: 0, z: -2.5, rot: 0 },
      { piece: 'gate', x: 0, z: -2.5, rot: 0 },
      { piece: 'brazier', x: -2.6, z: -0.6, rot: 0, lit: false },
      { piece: 'brazier', x: 0, z: 0.9, rot: 0, lit: false },
      { piece: 'brazier', x: 2.6, z: -0.6, rot: 0, lit: false },
      { piece: 'drip_a', x: -3, z: -2.45, rot: 0 },
      { piece: 'drip_b', x: 3, z: -2.45, rot: 0 },
      { piece: 'candles_b', x: 3.3, z: -1.9, rot: 60, lit: false },
    ],
    lights: [{ x: 0, y: 1.2, z: -4, kind: 'wax', radius: 5, strength: 0.6 }],
  },

  // ------------------------------------------------------------------ The Pouring Hall
  {
    // Lamp one, at the head of the room where the brother in charge stood. His list is still up.
    id: 'pouring_lamp', place: 'pouring', w: 6, d: 5, against: 'wall', required: true, keepClear: true, inscription: 'pouring_lamp',
    pieces: [
      { piece: 'vigil_lamp', x: 0, z: 0, rot: 0, lit: false },
      { piece: 'lectern', x: -1.7, z: -1.3, rot: 30 },
      { piece: 'mould_rack', x: 1.9, z: -1.8, rot: -10 },
      { piece: 'candles_a', x: -2.3, z: -1.9, rot: 0, lit: false },
      { piece: 'candles_a', x: -1.1, z: -2, rot: 50, scale: 0.8, lit: false },
      { piece: 'drip_a', x: 0, z: -2.45, rot: 0 },
    ],
    lights: [{ x: 0, y: 3, z: -1.2, kind: 'night', radius: 6, strength: 0.5 }],
  },
  {
    // The line, still running. Vat, table, moulds, crate. It has never been told to stop.
    id: 'pouring_line', place: 'pouring', w: 9, d: 4, against: 'open', required: true, inscription: 'pouring_one',
    pieces: [
      { piece: 'vat', x: -3.3, z: 0, rot: 0 },
      { piece: 'table', x: -1, z: 0, rot: 90 },
      { piece: 'mould_rack', x: 0.9, z: -0.7, rot: 0 },
      { piece: 'mould_rack', x: 0.9, z: 0.8, rot: 0 },
      { piece: 'crate', x: 3.42, z: -0.7, rot: 6 },
      { piece: 'crate', x: 3.47, z: 0.45, rot: -9 },
      { piece: 'candles_b', x: 3.42, z: -0.7, y: TOP.crate, rot: 0, scale: 0.6, lit: false },
      { piece: 'candles_a', x: 3.47, z: 0.45, y: TOP.crate, rot: 90, scale: 0.7, lit: false },
      { piece: 'candles_a', x: -1, z: 0.4, y: TOP.table, rot: 0, scale: 0.6 },
    ],
    lights: [{ x: -3.3, y: 1.3, z: 0, kind: 'wax', radius: 7, strength: 1.4 }],
    figures: [
      { kind: 'chandler', x: -3.2, z: 1.5, rot: 180, clip: 'attack' },
      { kind: 'chandler', x: 1, z: -1.65, rot: 0, clip: 'idle' },
      { kind: 'tallowed', x: 2.3, z: 1.6, rot: 90, clip: 'walk', pace: 2 },
    ],
  },
  {
    // The low shelf. The only clean corner in the hall. The moulds are half the size.
    id: 'pouring_low_shelf', place: 'pouring', w: 4, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'pouring_small',
    pieces: [
      { piece: 'mould_rack', x: -0.6, z: -0.95, rot: 0, scale: 0.5 },
      { piece: 'mould_rack', x: 0.45, z: -0.95, rot: 0, scale: 0.5 },
      { piece: 'bench', x: 0, z: 0.2, rot: 180, scale: 0.8 },
      { piece: 'candles_a', x: 1.3, z: -1, rot: 0, scale: 0.5 },
    ],
    lights: [{ x: 1.2, y: 0.8, z: -0.7, kind: 'flame', radius: 3.5, strength: 0.6 }],
  },
  {
    // Short again. A row of finished candles by the way out, thinner the nearer it gets to the door.
    id: 'pouring_short_row', place: 'pouring', w: 10, d: 2.4, against: 'wall', inscription: 'pouring_short',
    pieces: [
      { piece: 'lectern', x: -4.4, z: -0.2, rot: 60 },
      { piece: 'candles_b', x: -3.3, z: -0.8, rot: 0, scale: 0.8 },
      { piece: 'candles_b', x: -2.5, z: -0.8, rot: 90, scale: 0.8 },
      { piece: 'candles_b', x: -1.7, z: -0.8, rot: 180, scale: 0.8 },
      { piece: 'candles_a', x: -0.9, z: -0.8, rot: 270, scale: 0.8 },
      { piece: 'candles_a', x: 0.7, z: -0.8, rot: 45, scale: 0.8, lit: false },
      { piece: 'candles_a', x: 3.1, z: -0.8, rot: 135, scale: 0.6, lit: false },
    ],
    lights: [{ x: -2.4, y: 0.9, z: -0.5, kind: 'flame', radius: 5, strength: 0.8 }],
    figures: [{ kind: 'tallowed', x: 1.4, z: 0.5, rot: 180, clip: 'idle' }],
  },
  {
    // A vat nobody told to stop. It has filled the barrels, then the floor, then set round them.
    id: 'pouring_overflow', place: 'pouring', w: 5, d: 4, against: 'wall',
    pieces: [
      { piece: 'vat', x: -0.6, z: -0.8, rot: 0 },
      { piece: 'drip_b', x: 1.4, z: -1.95, rot: 0 },
      { piece: 'barrel', x: 1, z: -0.4, y: -0.25, rot: 0 },
      { piece: 'barrel', x: 1.75, z: 0.3, y: -0.45, rot: 40 },
      { piece: 'bench', x: -0.9, z: 1.35, y: -0.2, rot: 17 },
      { piece: 'candles_c', x: 0.75, z: 0.75, rot: 0, lit: false },
      { piece: 'candles_c', x: -1.9, z: 0.4, rot: 140, lit: false },
    ],
    lights: [{ x: -0.6, y: 1.3, z: -0.6, kind: 'wax', radius: 6, strength: 1.2 }],
    figures: [{ kind: 'chandler', x: -2, z: -0.7, rot: 90, clip: 'idle' }],
  },

  {
    // Dinner kept back for Sister Maud, who left the week before. The others have been covering for her.
    id: 'pouring_kept_back', place: 'pouring', w: 4, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'pouring_kept',
    pieces: [
      { piece: 'table_laid', x: 0, z: -0.6, rot: 0 },
      { piece: 'candles_a', x: 0.05, z: -0.65, y: 0.75, rot: 20, scale: 0.6 },
      { piece: 'stool', x: -0.5, z: 0.25, rot: 12 },
      { piece: 'barrel', x: 1.5, z: -1, rot: 0, scale: 0.8 },
      { piece: 'drip_b', x: -1.3, z: -1.45, rot: 0 },
    ],
    lights: [{ x: 0, y: 1.5, z: -0.4, kind: 'flame', radius: 3.6, strength: 0.9 }],
  },

  // ------------------------------------------------------------------ The Dumb Belfry
  {
    // The lamp stands in the middle of a clock of candles. Nine is out. The lamp lights it too.
    // Twelve is at -z. Positions are 3 m from the lamp, every 30 degrees, clockwise from above.
    id: 'belfry_hours', place: 'belfry', w: 7.6, d: 7.6, against: 'open', required: true, keepClear: true, inscription: 'belfry_lamp',
    pieces: [
      { piece: 'vigil_lamp', x: 0, z: 0, rot: 0, lit: false },
      { piece: 'candles_b', x: 0, z: -3, rot: 0, scale: 0.8 },
      { piece: 'candles_a', x: 1.5, z: -2.6, rot: 30, scale: 0.6 },
      { piece: 'candles_a', x: 2.6, z: -1.5, rot: 60, scale: 0.6 },
      { piece: 'candles_a', x: 3, z: 0, rot: 90, scale: 0.8 },
      { piece: 'candles_a', x: 2.6, z: 1.5, rot: 120, scale: 0.6 },
      { piece: 'candles_a', x: 1.5, z: 2.6, rot: 150, scale: 0.6 },
      { piece: 'candles_a', x: 0, z: 3, rot: 180, scale: 0.8 },
      { piece: 'candles_a', x: -1.5, z: 2.6, rot: 210, scale: 0.6 },
      { piece: 'candles_a', x: -2.6, z: 1.5, rot: 240, scale: 0.6 },
      { piece: 'candles_a', x: -3, z: 0, rot: 270, scale: 0.8, lit: false },
      { piece: 'candles_a', x: -2.6, z: -1.5, rot: 300, scale: 0.6 },
      { piece: 'candles_a', x: -1.5, z: -2.6, rot: 330, scale: 0.6 },
    ],
    lights: [{ x: 1, y: 1.2, z: 0, kind: 'flame', radius: 6, strength: 0.5 }],
  },
  {
    // Noon, where it came down. Nobody has moved it. They walk round it, and have worn a path.
    id: 'belfry_noon', place: 'belfry', w: 6, d: 6, against: 'open', required: true, inscription: 'belfry_noon',
    pieces: [
      { piece: 'bell_fallen', x: 0, z: 0, rot: 25, scale: 1.4 },
      { piece: 'rubble_a', x: -2, z: -1.4, rot: 10 },
      { piece: 'rubble_b', x: 1.6, z: -1.2, rot: 100, scale: 0.8 },
      { piece: 'rubble_a', x: 1.2, z: 1.7, rot: 220, scale: 0.6 },
      { piece: 'chain', x: 0.2, z: -0.2, y: 2.2, rot: 0 },
    ],
    lights: [{ x: 0, y: 1.4, z: 0, kind: 'wax', radius: 5, strength: 0.7 }],
    figures: [{ kind: 'tollman', x: -2.2, z: 2, rot: 135, clip: 'idle' }],
  },
  {
    // Practice night. Four ropes in a square, a bench for the ones who came to listen.
    id: 'belfry_practice', place: 'belfry', w: 6, d: 5, against: 'wall', inscription: 'belfry_shout',
    pieces: [
      { piece: 'chain', x: -1.3, z: -1.2, rot: 0 },
      { piece: 'chain', x: 1.3, z: -1.2, rot: 45 },
      { piece: 'chain', x: -1.3, z: 0.8, rot: 90 },
      { piece: 'chain', x: 1.3, z: 0.8, rot: 135 },
      { piece: 'bench', x: 0, z: -2.1, rot: 0 },
      { piece: 'candelabrum', x: -2.5, z: -2, rot: 0 },
      { piece: 'barrel', x: 2.4, z: -1.9, rot: 0, scale: 0.8 },
    ],
    lights: [{ x: -2.4, y: 1.8, z: -1.8, kind: 'flame', radius: 5, strength: 0.8 }],
    figures: [
      { kind: 'tallowed', x: -1.3, z: 1.4, rot: 180, clip: 'idle' },
      { kind: 'tallowed', x: 1.3, z: 1.4, rot: 180, clip: 'idle' },
      { kind: 'tallowed', x: 1.3, z: -0.6, rot: 180, clip: 'idle' },
    ],
  },
  {
    // The dogs' corner. A big bell kept the wind off, and somebody used to leave the banner down.
    id: 'belfry_dogs', place: 'belfry', w: 5, d: 4, against: 'wall', required: true,
    pieces: [
      { piece: 'bell_fallen', x: -1.1, z: -0.8, rot: 200, lit: false },
      { piece: 'banner', x: 0.8, z: -1.9, rot: 0 },
      { piece: 'bones', x: 0.7, z: -0.7, rot: 30, scale: 0.7 },
      { piece: 'bones', x: 1.6, z: -0.2, rot: 140, scale: 0.6 },
      { piece: 'candles_c', x: 0.4, z: 0.4, rot: 0, scale: 0.8, lit: false },
    ],
    figures: [
      { kind: 'hound', x: 1.9, z: 0.9, rot: 200, clip: 'circle' },
      { kind: 'hound', x: -0.9, z: 1.2, rot: 90, clip: 'circle' },
    ],
  },
  {
    // Three bells in order of size, mouths up, full of wax. Somebody still put them in order.
    id: 'belfry_scale', place: 'belfry', w: 7, d: 3, against: 'wall', inscription: 'belfry_order',
    pieces: [
      { piece: 'bell_fallen', x: -2.1, z: -0.3, rot: 0, scale: 1.1 },
      { piece: 'bell_fallen', x: 0.1, z: -0.4, rot: 80, scale: 0.8 },
      { piece: 'bell_fallen', x: 1.8, z: -0.5, rot: 150, scale: 0.55 },
      { piece: 'candles_a', x: 2.8, z: -0.9, rot: 0, scale: 0.7 },
      { piece: 'drip_a', x: -2.1, z: -1.45, rot: 0 },
    ],
    lights: [{ x: -0.2, y: 1.4, z: 0, kind: 'wax', radius: 6, strength: 0.7 }],
    figures: [{ kind: 'chandler', x: 0.2, z: 0.9, rot: 180, clip: 'attack' }],
  },

  // ------------------------------------------------------------------ The Row of Names
  {
    // A service. Benches in rows, a lamp at the front, everyone facing it. It has not started.
    id: 'names_congregation', place: 'names', w: 11, d: 13, against: 'wall', required: true, inscription: 'names_lamp',
    pieces: [
      { piece: 'vigil_lamp', x: 0, z: -4, rot: 0, lit: false },
      { piece: 'lectern', x: -2.2, z: -4.2, rot: 25 },
      { piece: 'candelabrum', x: 2.4, z: -4.6, rot: 0, lit: false },
      { piece: 'wall_niches', x: -4, z: -6.5, rot: 0 },
      { piece: 'wall_niches', x: -2, z: -6.5, rot: 0 },
      { piece: 'wall_arch', x: 0, z: -6.5, rot: 0 },
      { piece: 'wall_niches', x: 2, z: -6.5, rot: 0 },
      { piece: 'wall_niches', x: 4, z: -6.5, rot: 0 },
      { piece: 'bench', x: -3.2, z: -0.5, rot: 180 },
      { piece: 'bench', x: 3.2, z: -0.5, rot: 180 },
      { piece: 'bench', x: -3.2, z: 1.5, rot: 180 },
      { piece: 'bench', x: 3.2, z: 1.5, rot: 176 },
      { piece: 'bench', x: -3.2, z: 3.5, rot: 183 },
      { piece: 'bench', x: 3.3, z: 3.6, rot: 165 },
      { piece: 'bones', x: 3.4, z: 5.4, rot: 20 },
    ],
    lights: [{ x: 0, y: 4, z: -3.5, kind: 'night', radius: 9, strength: 0.8 }],
    figures: [
      { kind: 'tallowed', x: -3.7, z: 0.3, rot: 180, clip: 'idle' },
      { kind: 'tallowed', x: -2.6, z: 0.3, rot: 180, clip: 'idle' },
      { kind: 'tallowed', x: 3.1, z: 0.3, rot: 180, clip: 'idle' },
      { kind: 'tallowed', x: -3.1, z: 2.3, rot: 180, clip: 'idle' },
      { kind: 'tallowed', x: 2.6, z: 2.3, rot: 180, clip: 'idle' },
      { kind: 'tallowed', x: 3.8, z: 2.3, rot: 180, clip: 'idle' },
      { kind: 'tallowed', x: -3.6, z: 4.3, rot: 180, clip: 'idle' },
      { kind: 'tallowed', x: 3, z: 4.6, rot: 0, clip: 'idle' },
    ],
  },
  {
    // The mason's corner. He cut the names, then he was told to scrape them. Same bench, same tools.
    id: 'names_mason', place: 'names', w: 5, d: 3.6, against: 'wall', required: true, inscription: 'names_mason',
    pieces: [
      { piece: 'table', x: -0.8, z: -1, rot: 0 },
      { piece: 'candles_a', x: -1.4, z: -1, y: TOP.table, rot: 0, scale: 0.7 },
      { piece: 'floor_c', x: 1.5, z: -1, y: 0.02, rot: 20, scale: 0.55 },
      { piece: 'rubble_b', x: 0.6, z: 0.3, rot: 0, scale: 0.5 },
      { piece: 'rubble_a', x: 1.5, z: 0.7, rot: 80, scale: 0.7 },
      { piece: 'bench', x: -0.9, z: 0.05, rot: 172 },
    ],
    lights: [{ x: -1.3, y: 1.4, z: -0.7, kind: 'flame', radius: 4.5, strength: 0.8 }],
    figures: [{ kind: 'tallowed', x: 0.7, z: -1, rot: 180, clip: 'attack' }],
  },
  {
    // The wrong niche. Every candle he brings her goes here, and it was somebody else's.
    id: 'names_wrong_niche', place: 'names', w: 6, d: 3.6, against: 'wall', required: true, keepClear: true, inscription: 'names_wrong',
    pieces: [
      { piece: 'wall_niches', x: -2, z: -1.8, rot: 0 },
      { piece: 'wall_arch', x: 0, z: -1.8, rot: 0 },
      { piece: 'wall_niches', x: 2, z: -1.8, rot: 0 },
      { piece: 'candelabrum', x: -0.95, z: -1.1, rot: 0 },
      { piece: 'candelabrum', x: 0.95, z: -1.1, rot: 0 },
      { piece: 'candles_a', x: 0, z: -1.2, rot: 0, scale: 0.8 },
      { piece: 'bench', x: 0, z: 0.5, rot: 180 },
    ],
    lights: [{ x: 0, y: 1.7, z: -0.8, kind: 'flame', radius: 5, strength: 1.1 }],
  },
  {
    // Two that were pushed together. There are drag marks from both sides.
    id: 'names_moved_closer', place: 'names', w: 6, d: 4, against: 'open', inscription: 'names_room',
    pieces: [
      { piece: 'sarcophagus_open', x: -0.62, z: 0, rot: 3 },
      { piece: 'sarcophagus_open', x: 0.62, z: 0.05, rot: -3 },
      { piece: 'rubble_a', x: -2.2, z: 0.4, rot: 90, scale: 0.4 },
      { piece: 'rubble_b', x: -1.6, z: -0.5, rot: 85, scale: 0.35 },
      { piece: 'rubble_a', x: 2.2, z: 0.5, rot: 275, scale: 0.4 },
      { piece: 'candles_a', x: 0.02, z: -1.5, rot: 0, scale: 0.7 },
    ],
    lights: [{ x: 0, y: 0.8, z: -1.3, kind: 'flame', radius: 4, strength: 0.7 }],
    figures: [
      { kind: 'tallowed', x: -2.5, z: -1.2, rot: 0, clip: 'idle' },
      { kind: 'tallowed', x: 2.5, z: 1.4, rot: 180, clip: 'idle' },
    ],
  },
  {
    // Good dog. A low place behind a pillar, dug by somebody who had to be quick.
    id: 'names_dog', place: 'names', w: 3, d: 2.6, against: 'wall', inscription: 'names_dog',
    pieces: [
      { piece: 'bones', x: 0, z: -0.8, rot: 90, scale: 0.6 },
      { piece: 'rubble_b', x: -0.75, z: -0.9, rot: 0, scale: 0.4 },
      { piece: 'rubble_a', x: 0.75, z: -0.85, rot: 200, scale: 0.4 },
      { piece: 'candles_a', x: 0, z: -0.15, rot: 0, scale: 0.4 },
    ],
    lights: [{ x: 0, y: 0.4, z: 0, kind: 'flame', radius: 2.5, strength: 0.4 }],
    figures: [{ kind: 'hound', x: 0.8, z: 0.7, rot: 210, clip: 'idle' }],
  },

  {
    // The vestry. Everybody's coats on their pegs, clean linen on the shelf, a bench to change your boots on.
    id: 'names_vestry', place: 'names', w: 4, d: 3.6, against: 'wall', required: true, keepClear: true, inscription: 'names_coats',
    pieces: [
      { piece: 'coat_pegs', x: 0.25, z: -1.8, rot: 0 },
      { piece: 'shelf_clothes', x: -1.7, z: -0.2, rot: 90 },
      { piece: 'stool', x: 1.6, z: -1.3, rot: 25 },
      { piece: 'candles_a', x: 1.6, z: -1.3, y: 0.45, rot: 70, scale: 0.6 },
      { piece: 'bench', x: 1.65, z: 0.3, rot: -90, scale: 0.8 },
    ],
    lights: [{ x: 1.2, y: 1.3, z: -0.9, kind: 'flame', radius: 3.8, strength: 0.9 }],
  },

  // ------------------------------------------------------------------ The Ninth Stair
  {
    // The shoes. Side by side, toes to the wall, the way you are told to leave them.
    id: 'ninth_shoes', place: 'ninth', w: 3, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'ninth_shoes',
    pieces: [
      { piece: 'shoes', x: 0, z: -1.15, rot: 180 },
      { piece: 'candles_a', x: 0.75, z: -1.1, rot: 0, scale: 0.5 },
    ],
    lights: [{ x: 0.6, y: 0.7, z: -0.8, kind: 'flame', radius: 3, strength: 0.9 }],
  },
  {
    // The step that was taken out. It was kept, and laid by the wall, in case she learned.
    id: 'ninth_step', place: 'ninth', w: 4, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'ninth_step',
    pieces: [
      { piece: 'floor_b', x: 0, z: -0.8, y: 0.05, rot: 4, scale: 0.6 },
      { piece: 'crate', x: 1.4, z: -0.9, rot: -12, scale: 0.8 },
      { piece: 'rubble_b', x: -1.2, z: -1, rot: 0, scale: 0.35 },
    ],
  },
  {
    // Where he sat before he went in for good. Wax on both sides, and a gap one man wide.
    id: 'ninth_tomorrow', place: 'ninth', w: 5, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'ninth_tomorrow',
    pieces: [
      { piece: 'bench', x: 0, z: -0.9, rot: 0 },
      { piece: 'candles_c', x: -1.35, z: -0.8, rot: 0, scale: 0.9, lit: false },
      { piece: 'candles_c', x: 1.35, z: -0.85, rot: 170, scale: 0.9, lit: false },
      { piece: 'candles_b', x: -1.6, z: 0.2, rot: 80, scale: 0.7, lit: false },
      { piece: 'drip_b', x: 0, z: -1.45, rot: 0 },
    ],
    lights: [{ x: 0, y: 2.6, z: -0.6, kind: 'night', radius: 4, strength: 0.4 }],
  },
  {
    // The free Chrism. Somebody put it out for whoever came, with a light so they would see it.
    id: 'ninth_chrism', place: 'ninth', w: 4, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'ninth_turn',
    pieces: [
      { piece: 'table', x: 0, z: -0.8, rot: 0 },
      { piece: 'chest_open', x: 0.2, z: -0.8, y: TOP.table, rot: 0, scale: 0.5 },
      { piece: 'candles_a', x: -0.6, z: -0.75, y: TOP.table, rot: 0, scale: 0.6 },
      { piece: 'bench', x: 0, z: 0.35, rot: 180 },
    ],
    lights: [{ x: -0.5, y: 1.4, z: -0.5, kind: 'flame', radius: 4, strength: 0.8 }],
  },

  // ------------------------------------------------------------------ The Keeping
  {
    // The Great Candle, and the wax it stands in. The ring round it is other people.
    id: 'keeping_candle', place: 'keeping', w: 9, d: 8, against: 'wall', required: true, keepClear: true, inscription: 'keeping_blanket',
    pieces: [
      { piece: 'great_candle', x: 0, z: -1.6, rot: 0 },
      { piece: 'candles_c', x: -2.6, z: -0.9, rot: 0 },
      { piece: 'candles_c', x: 2.6, z: -1, rot: 120 },
      { piece: 'candles_c', x: -1.6, z: 0.9, rot: 60 },
      { piece: 'candles_b', x: 1.7, z: 0.9, rot: 200 },
      { piece: 'candles_b', x: -3.3, z: -2.3, rot: 30 },
      { piece: 'candles_b', x: 3.4, z: -2.4, rot: 300 },
      { piece: 'drip_a', x: -3.5, z: -3.95, rot: 0 },
      { piece: 'drip_b', x: 3.5, z: -3.95, rot: 0 },
    ],
    lights: [
      { x: 0, y: 7.6, z: -1.6, kind: 'flame', radius: 20, strength: 3 },
      { x: 0, y: 1.4, z: 0.8, kind: 'wax', radius: 7, strength: 0.8 },
    ],
  },
  {
    // The sitting-up bench. It faces the candle. Beside it is a list of names with a line through each.
    id: 'keeping_bench', place: 'keeping', w: 4, d: 3.4, against: 'open', required: true, inscription: 'keeping_guess',
    pieces: [
      { piece: 'bench', x: 0, z: 0.4, rot: 180 },
      { piece: 'lectern', x: -1.3, z: 0.2, rot: 150 },
      { piece: 'table', x: 1.45, z: 0.3, rot: 90, scale: 0.6 },
      { piece: 'candelabrum', x: 1.4, z: -1, rot: 0, lit: false },
    ],
  },
  {
    // The east row, brought in to be fed to her, by the crate. This was everyone Sallow had lost.
    id: 'keeping_east_row', place: 'keeping', w: 6, d: 3.4, against: 'wall', required: true, inscription: 'keeping_fed',
    pieces: [
      { piece: 'crate', x: -2.2, z: -1, rot: 0 },
      { piece: 'crate', x: -1.25, z: -1.05, rot: 7 },
      { piece: 'crate', x: -1.7, z: -1, y: TOP.crate, rot: -11 },
      { piece: 'crate', x: 1.7, z: -0.9, rot: 30 },
      { piece: 'barrel', x: 0.2, z: -1, rot: 0 },
      { piece: 'candles_b', x: 1.7, z: -0.9, y: TOP.crate, rot: 0, scale: 0.6, lit: false },
      { piece: 'candles_a', x: 0.8, z: -0.3, rot: 90, scale: 0.7, lit: false },
      { piece: 'candles_a', x: 2.4, z: 0.1, rot: 220, scale: 0.6, lit: false },
    ],
  },
  {
    // One of the four lamps of the fight. The generator places it four times, turned to the middle.
    id: 'keeping_arena_lamp', place: 'keeping', w: 3, d: 3, against: 'open', required: true, count: 4, keepClear: true,
    pieces: [
      { piece: 'brazier', x: 0, z: 0, rot: 0, scale: 1.4 },
      { piece: 'candles_a', x: 0, z: -0.9, rot: 0, scale: 0.6, lit: false },
    ],
    lights: [{ x: 0, y: 2, z: 0, kind: 'flame', radius: 9, strength: 1.5 }],
  },
];
