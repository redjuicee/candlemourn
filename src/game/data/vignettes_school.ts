/**
 * The small scenes of the Ferry School, written like the abbey's (vignettes.ts, docs/ROOMS.md) and going by the abbey's places and names,
 * as in the abbey's hall of the same kind: world/school.ts has the table of what they are called here. Everything is set out for
 * children who are expected back any minute.
 */
import { TOP, type Vignette } from './vignettes.ts';

export const SCHOOL_VIGNETTES: readonly Vignette[] = [
  // ------------------------------------------------------------------ The School Path (stair)
  {
    // Where they were waited for. The bench has a place worn in it at each end and none in the middle.
    id: 'path_bench', place: 'stair', w: 4, d: 3, against: 'wall', required: true, inscription: 'path_bench',
    pieces: [{ piece: 'bench', x: -0.5, z: -0.95, rot: 2 }, { piece: 'stake_lantern', x: 1.4, z: -0.9, rot: 0 }, { piece: 'stool', x: -1.7, z: -0.4, rot: 30 }],
    lights: [{ x: 1.4, y: 1.6, z: -0.5, kind: 'flame', radius: 4.5, strength: 0.4 }],
  },
  {
    // The path has to be clear by nine.
    id: 'path_swept', place: 'stair', w: 5, d: 4, against: 'wall', required: true, keepClear: true,
    pieces: [{ piece: 'boot_rack', x: 1.5, z: -1.45, rot: 0 }, { piece: 'sacks', x: -1.5, z: -1.4, rot: 8, scale: 0.8 }],
    figures: [{ kind: 'tallowed', x: -1.5, z: 0.2, rot: 90, clip: 'walk', pace: 3 }],
  },
  {
    // Forgotten dinners, brought down after them, in a row by the gate. Somebody has stayed to see that each gets its own.
    id: 'path_dinners', place: 'stair', w: 7, d: 4, against: 'wall', inscription: 'path_dinners',
    pieces: [
      { piece: 'table', x: -2.1, z: -1, rot: 1 }, { piece: 'plates', x: -2.1, z: -1, y: TOP.table, rot: 0 }, { piece: 'table', x: 0, z: -1, rot: -2 }, { piece: 'cider', x: -0.3, z: -1, y: TOP.table, rot: 20 },
      { piece: 'crate', x: 1.7, z: -1.1, rot: 6, scale: 0.8 }, { piece: 'crate', x: 2.7, z: -1.1, rot: -9, scale: 0.7 },
    ],
    figures: [{ kind: 'tallowed', x: 2.6, z: 1.6, rot: 180, clip: 'idle' }],
  },
  {
    id: 'path_boots', place: 'stair', w: 4, d: 3, against: 'wall', inscription: 'path_boots',
    pieces: [{ piece: 'boot_rack', x: 0, z: -1.05, rot: 0 }, { piece: 'bench', x: 0.2, z: 0.1, rot: 176 }],
  },

  // ------------------------------------------------------------------ The Yard (well)
  {
    // The school bell on its post, and a bench on two sides to stand on for whoever was too small to reach.
    id: 'yard_bell', place: 'well', w: 5, d: 5, against: 'open', required: true, keepClear: true, inscription: 'yard_bell',
    pieces: [{ piece: 'ferry_bell', x: 0, z: 0, rot: 20, scale: 1.25 }, { piece: 'bench', x: 0, z: 1.1, rot: 0 }, { piece: 'bench', x: 1.1, z: 0, rot: 90 }, { piece: 'boy_cap', x: 0.4, z: 1.1, y: TOP.bench, rot: 40 }],
    lights: [{ x: 0.6, y: 2.1, z: 0.8, kind: 'flame', radius: 6.5, strength: 0.8 }],
    figures: [{ kind: 'tallowed', x: -2.2, z: 1.9, rot: 130, clip: 'idle' }],
  },
  {
    // The gate to the river. It was only ever shut while the boat was out.
    id: 'yard_gate', place: 'well', w: 8, d: 5, against: 'wall', required: true, keepClear: true,
    pieces: [
      { piece: 'gateposts', x: 0, z: -2.5, rot: 0, lit: false }, { piece: 'field_gate', x: 0, z: -2.5, rot: 0 },
      { piece: 'brazier', x: -2.6, z: -0.6, rot: 0, lit: false }, { piece: 'brazier', x: 0, z: 0.9, rot: 0, lit: false }, { piece: 'brazier', x: 2.6, z: -0.6, rot: 0, lit: false },
      { piece: 'grass_tuft', x: -3.5, z: -2, rot: 10 }, { piece: 'grass_tuft', x: 3.5, z: -2, rot: 60 },
    ],
    lights: [{ x: 0, y: 2, z: -4, kind: 'night', radius: 5, strength: 0.6 }],
  },
  {
    // Dinner out of doors, because it was fine.
    id: 'yard_dinner', place: 'well', w: 5, d: 4, against: 'wall', required: true, inscription: 'yard_dinner',
    pieces: [
      { piece: 'table', x: -0.9, z: 0, rot: 0 }, { piece: 'table', x: 0.95, z: 0.05, rot: 2 }, { piece: 'bench', x: -0.95, z: -0.95, rot: 0 }, { piece: 'bench', x: 0.95, z: -0.95, rot: 0 }, { piece: 'bench', x: -0.95, z: 0.95, rot: 180 },
      { piece: 'plates', x: -0.9, z: 0, y: TOP.table, rot: 0 }, { piece: 'plates', x: 0.95, z: 0, y: TOP.table, rot: 180 }, { piece: 'candles_a', x: 0.1, z: 0, y: TOP.table, rot: 75, scale: 0.6 },
    ],
    lights: [{ x: 0.1, y: 1.6, z: 0.3, kind: 'flame', radius: 5, strength: 0.6 }],
    figures: [{ kind: 'tallowed', x: 1.6, z: 1.5, rot: 180, clip: 'idle' }],
  },
  {
    // Towels. It is a school on a river.
    id: 'yard_towels', place: 'well', w: 5, d: 3, against: 'wall', required: true, inscription: 'yard_towels',
    pieces: [{ piece: 'washing', x: 0, z: -0.8, rot: 0 }, { piece: 'crate', x: 2, z: -0.4, rot: 12, scale: 0.8 }],
    figures: [{ kind: 'tallowed', x: -0.6, z: 0.6, rot: 180, clip: 'idle' }],
  },

  // ------------------------------------------------------------------ The Infants' Room (pouring)
  {
    id: 'infants_lamp', place: 'pouring', w: 6, d: 5, against: 'wall', required: true, keepClear: true, inscription: 'infants_lamp',
    pieces: [{ piece: 'vigil_lamp', x: 0, z: 0, rot: 0, lit: false }, { piece: 'nan_chair', x: -2.1, z: -1.8, rot: 20 }, { piece: 'cupboard', x: 2, z: -2.1, rot: 0 }, { piece: 'stool', x: -1.2, z: -1.7, rot: 0 }],
    lights: [{ x: 0, y: 3, z: -1.2, kind: 'night', radius: 6, strength: 0.6 }],
  },
  {
    // The long low table, a stool to each, and they are being shown their letters again.
    id: 'infants_table', place: 'pouring', w: 9, d: 4, against: 'open', required: true, inscription: 'infants_table',
    pieces: [
      { piece: 'table', x: -2.8, z: 0, rot: 0 }, { piece: 'table', x: -0.95, z: 0, rot: 0 }, { piece: 'table', x: 0.9, z: 0, rot: 0 }, { piece: 'table', x: 2.75, z: 0, rot: 0 },
      { piece: 'stool', x: -2.8, z: -0.85, rot: 0 }, { piece: 'stool', x: -0.95, z: -0.85, rot: 40 }, { piece: 'stool', x: 0.9, z: -0.85, rot: 10 }, { piece: 'stool', x: 2.75, z: -0.85, rot: 70 },
      { piece: 'candles_a', x: -1.9, z: 0, y: TOP.table, rot: 0, scale: 0.6 }, { piece: 'candles_a', x: 1.8, z: 0, y: TOP.table, rot: 90, scale: 0.5 },
    ],
    lights: [{ x: 0, y: 1.5, z: 0.2, kind: 'flame', radius: 6, strength: 0.8 }],
    figures: [{ kind: 'tallowed', x: -2.8, z: 1.2, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -0.9, z: 1.2, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 0.9, z: 1.2, rot: 180, clip: 'idle' }, { kind: 'chandler', x: 2.8, z: 1.3, rot: 180, clip: 'idle' }],
  },
  {
    // A sack each for the afternoon sleep, seven of them, drawn up close.
    id: 'infants_sleep', place: 'pouring', w: 5, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'infants_sleep',
    pieces: [{ piece: 'straw_heap', x: -1.7, z: -0.6, rot: 0, scale: 0.7 }, { piece: 'straw_heap', x: -0.5, z: -0.7, rot: 50, scale: 0.65 }, { piece: 'straw_heap', x: 0.7, z: -0.6, rot: 110, scale: 0.7 }, { piece: 'straw_heap', x: 1.8, z: -0.7, rot: 200, scale: 0.6 }, { piece: 'candles_a', x: 0.1, z: 0.4, rot: 0, scale: 0.6 }],
    lights: [{ x: 0.1, y: 1, z: 0.4, kind: 'flame', radius: 4, strength: 0.5 }],
  },
  {
    id: 'infants_caps', place: 'pouring', w: 7, d: 2.4, against: 'wall', required: true, inscription: 'infants_caps',
    pieces: [{ piece: 'boot_rack', x: -2.2, z: -0.8, rot: 0 }, { piece: 'bench', x: 0, z: -0.8, rot: 0 }, { piece: 'bench', x: 1.8, z: -0.8, rot: 0 }, { piece: 'boy_cap', x: -0.4, z: -0.8, y: TOP.bench, rot: 10 }, { piece: 'boy_cap', x: 0.4, z: -0.8, y: TOP.bench, rot: 200 }],
    figures: [{ kind: 'tallowed', x: 1.8, z: 0.6, rot: 180, clip: 'idle' }],
  },
  {
    id: 'infants_store', place: 'pouring', w: 5, d: 4, against: 'wall', inscription: 'infants_store',
    pieces: [{ piece: 'cupboard', x: -1.4, z: -1.6, rot: 0 }, { piece: 'crate', x: 0.3, z: -1.5, rot: 4 }, { piece: 'crate', x: 0.3, z: -1.5, y: TOP.crate, rot: 25, scale: 0.7 }, { piece: 'stool', x: 1.4, z: -1.4, rot: 0 }, { piece: 'stool', x: 1.4, z: -0.7, rot: 40 }],
    figures: [{ kind: 'tallowed', x: 0.4, z: 0.6, rot: 180, clip: 'idle' }],
  },

  // ------------------------------------------------------------------ The Dinner Room (belfry)
  {
    id: 'dinner_lamp', place: 'belfry', w: 7.6, d: 7.6, against: 'open', required: true, keepClear: true, inscription: 'dinner_lamp',
    pieces: [
      { piece: 'vigil_lamp', x: 0, z: 0, rot: 0, lit: false }, { piece: 'bench', x: -2.6, z: -2.6, rot: 45 }, { piece: 'bench', x: 2.6, z: -2.6, rot: -45 }, { piece: 'bench', x: -2.6, z: 2.6, rot: 135 }, { piece: 'bench', x: 2.6, z: 2.6, rot: -135 },
      { piece: 'candles_a', x: 3.3, z: -1.4, rot: 0, scale: 0.6 }, { piece: 'candles_a', x: -3.3, z: 0.9, rot: 90, scale: 0.6 },
    ],
    lights: [{ x: 1, y: 1.2, z: 0, kind: 'flame', radius: 6, strength: 0.5 }],
  },
  {
    // The big table, laid for all of them. It is laid again whenever the river comes in and moves it.
    id: 'dinner_table', place: 'belfry', w: 6, d: 6, against: 'open', required: true, inscription: 'dinner_table',
    pieces: [
      { piece: 'table', x: -0.95, z: -0.5, rot: 0 }, { piece: 'table', x: 0.95, z: -0.5, rot: 0 }, { piece: 'table', x: -0.95, z: 0.45, rot: 0 }, { piece: 'table', x: 0.95, z: 0.45, rot: 0 },
      { piece: 'bench', x: -0.95, z: -1.5, rot: 0 }, { piece: 'bench', x: 0.95, z: -1.5, rot: 0 }, { piece: 'bench', x: -0.95, z: 1.45, rot: 180 }, { piece: 'bench', x: 0.95, z: 1.45, rot: 180 },
      { piece: 'plates', x: -0.95, z: -0.3, y: TOP.table, rot: 0 }, { piece: 'plates', x: 0.95, z: 0.3, y: TOP.table, rot: 180 },
    ],
    lights: [{ x: 0, y: 1.6, z: 0, kind: 'flame', radius: 5, strength: 0.6 }],
  },
  {
    // Grace, said standing. They have not got to the end of it.
    id: 'dinner_grace', place: 'belfry', w: 7, d: 5, against: 'wall', required: true, inscription: 'dinner_grace',
    pieces: [{ piece: 'table', x: -1.6, z: -1.4, rot: 0 }, { piece: 'table', x: 0.25, z: -1.4, rot: 0 }, { piece: 'plates', x: -1.6, z: -1.4, y: TOP.table, rot: 0 }, { piece: 'lectern', x: 2.4, z: -1.6, rot: 0 }],
    figures: [{ kind: 'tallowed', x: -2, z: 0.2, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -0.8, z: 0.3, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 0.5, z: 0.2, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 1.8, z: 0.4, rot: 180, clip: 'idle' }],
  },
  {
    // Under the table there was always something for a dog.
    id: 'dinner_dogs', place: 'belfry', w: 5, d: 4, against: 'wall', required: true, inscription: 'dinner_dogs',
    pieces: [{ piece: 'trough', x: 0, z: -1.4, rot: 0 }, { piece: 'bones', x: 1.4, z: -0.8, rot: 30 }],
    figures: [{ kind: 'hound', x: -0.9, z: 0.3, rot: 180, clip: 'idle' }, { kind: 'hound', x: 0.9, z: 0.4, rot: 170, clip: 'idle' }],
  },
  {
    id: 'dinner_hatch', place: 'belfry', w: 7, d: 3, against: 'wall', required: true, inscription: 'dinner_hatch',
    pieces: [{ piece: 'cupboard', x: -2.2, z: -1, rot: 0 }, { piece: 'table', x: 0, z: -0.95, rot: 0 }, { piece: 'cider', x: 0.3, z: -0.95, y: TOP.table, rot: 0 }, { piece: 'corn_sacks', x: 2.2, z: -0.95, rot: 0 }],
  },

  // ------------------------------------------------------------------ The Big Room (names)
  {
    // The teacher's end: a desk, a book on its stand, the lamp, and the front row, who have stood up because somebody has come in.
    id: 'big_desk', place: 'names', w: 11, d: 13, against: 'wall', required: true, inscription: 'big_desk',
    pieces: [
      { piece: 'vigil_lamp', x: 0, z: -4, rot: 0, lit: false }, { piece: 'table', x: -2.9, z: -4.4, rot: 12 }, { piece: 'nan_chair', x: -2.9, z: -5.5, rot: 5 }, { piece: 'lectern', x: 2.6, z: -4.6, rot: -12 }, { piece: 'cupboard', x: 4.4, z: -6.1, rot: 0 },
      { piece: 'candles_a', x: -2.5, z: -4.4, y: TOP.table, rot: 0, scale: 0.6 }, { piece: 'boy_cap', x: -3.3, z: -4.3, y: TOP.table, rot: 60 },
      { piece: 'bench', x: -3.1, z: 1, rot: 180 }, { piece: 'bench', x: -4.7, z: 1, rot: 180 }, { piece: 'bench', x: 3.1, z: 1, rot: 180 }, { piece: 'bench', x: 4.7, z: 1, rot: 180 },
      { piece: 'bench', x: -3.1, z: 4, rot: 180 }, { piece: 'bench', x: -4.7, z: 4, rot: 180 }, { piece: 'bench', x: 3.1, z: 4, rot: 180 }, { piece: 'bench', x: 4.7, z: 4, rot: 180 },
    ],
    lights: [{ x: 0, y: 4, z: -3.5, kind: 'night', radius: 9, strength: 0.8 }],
    figures: [
      { kind: 'tallowed', x: -3.4, z: 0, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 3.4, z: 0, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -4.6, z: 0, rot: 176, clip: 'idle' }, { kind: 'tallowed', x: 4.6, z: 0, rot: 184, clip: 'idle' },
      { kind: 'tallowed', x: -3, z: 3, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 3, z: 3, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -4.4, z: 3, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 4.4, z: 3, rot: 180, clip: 'idle' },
    ],
  },
  {
    // The window over the river. The lamp stood here first, where they would see it from the boat.
    id: 'big_window', place: 'names', w: 5, d: 3.6, against: 'wall', required: true, keepClear: true, inscription: 'big_window',
    pieces: [{ piece: 'table', x: 0, z: -1.2, rot: 0 }, { piece: 'candles_c', x: -0.4, z: -1.2, y: TOP.table, rot: 0, scale: 0.7 }, { piece: 'candles_b', x: 0.4, z: -1.2, y: TOP.table, rot: 80, scale: 0.7, lit: false }, { piece: 'stool', x: 1.4, z: -1, rot: 0 }],
    lights: [{ x: 0, y: 1.8, z: -0.8, kind: 'flame', radius: 6, strength: 0.9 }],
  },
  {
    // The register: called every morning, and marked in pencil, so that it could be put right.
    id: 'big_register', place: 'names', w: 5, d: 3.6, against: 'wall', required: true, inscription: 'big_register',
    pieces: [{ piece: 'lectern', x: 0, z: -1.1, rot: 0 }, { piece: 'cupboard', x: -1.6, z: -1.4, rot: 0 }],
    figures: [{ kind: 'chandler', x: 0.1, z: 0.4, rot: 180, clip: 'idle' }],
  },
  {
    id: 'big_dog', place: 'names', w: 4, d: 2.6, against: 'wall', required: true, inscription: 'big_dog',
    pieces: [{ piece: 'bench', x: 0, z: -0.95, rot: 0 }, { piece: 'bones', x: 1.3, z: -0.7, rot: 0 }],
    figures: [{ kind: 'hound', x: 0, z: 0.3, rot: 180, clip: 'idle' }],
  },
  {
    // Two who were made to sit apart, and have moved together again.
    id: 'big_apart', place: 'names', w: 4, d: 4, against: 'open', required: true, inscription: 'big_apart',
    pieces: [{ piece: 'stool', x: -0.3, z: 0, rot: 0 }, { piece: 'stool', x: 0.3, z: 0, rot: 90 }, { piece: 'boy_cap', x: 0.9, z: 0.3, rot: 20 }],
  },

  // ------------------------------------------------------------------ The Boards (ninth)
  {
    id: 'boards_chrism', place: 'ninth', w: 4, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'boards_chrism',
    pieces: [{ piece: 'table', x: 0, z: -0.8, rot: 0 }, { piece: 'chest_open', x: 0.2, z: -0.8, y: TOP.table, rot: 0, scale: 0.5 }, { piece: 'candles_a', x: -0.6, z: -0.75, y: TOP.table, rot: 0, scale: 0.6 }],
    lights: [{ x: -0.5, y: 1.4, z: -0.5, kind: 'flame', radius: 4, strength: 0.8 }],
  },
  {
    // Oil, wicks, matches in a tin: everything a lamp wants, enough for years.
    id: 'boards_oil', place: 'ninth', w: 5, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'boards_oil',
    pieces: [{ piece: 'barrel', x: -1.7, z: -1, rot: 0 }, { piece: 'barrel', x: -0.8, z: -1.05, rot: 40 }, { piece: 'barrel', x: 0.1, z: -1, rot: 80 }, { piece: 'crate', x: 1.3, z: -1, rot: 5 }],
  },
  {
    // Last before the river: a cap for whoever forgot theirs.
    id: 'boards_cap', place: 'ninth', w: 4, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'boards_cap',
    pieces: [{ piece: 'bench', x: 0, z: -0.95, rot: 0 }, { piece: 'boy_cap', x: 0.1, z: -0.95, y: TOP.bench, rot: 15 }],
    lights: [{ x: 0, y: 1.8, z: -0.4, kind: 'night', radius: 4, strength: 0.6 }],
  },

  // ------------------------------------------------------------------ The Landing Stage (keeping)
  {
    // The lamp at the end of the boards, lit so that they would see where to put in.
    id: 'stage_lamp', place: 'keeping', w: 9, d: 4, against: 'wall', required: true, keepClear: true, inscription: 'stage_lamp',
    pieces: [
      { piece: 'ferry_lantern', x: 0, z: -1, rot: 0, scale: 1.4 }, { piece: 'ferry_bell', x: 2.6, z: -1.1, rot: -10 }, { piece: 'nan_chair', x: -1.6, z: -0.8, rot: 160 },
      { piece: 'candles_b', x: -0.8, z: -1.2, rot: 30 }, { piece: 'candles_b', x: 0.9, z: -1.2, rot: 200 }, { piece: 'candles_c', x: 0.4, z: -0.3, rot: 0 },
    ],
    lights: [{ x: 0, y: 3.4, z: 0.4, kind: 'flame', radius: 16, strength: 1.9 }],
  },
  {
    // Dry things for each of them, folded, with the smallest on top.
    id: 'stage_dry', place: 'keeping', w: 6, d: 3.4, against: 'wall', required: true, inscription: 'stage_dry',
    pieces: [{ piece: 'boot_rack', x: -2, z: -1.1, rot: 0 }, { piece: 'bench', x: 0, z: -1.1, rot: 0 }, { piece: 'crate', x: 1.7, z: -1, rot: 8 }, { piece: 'boy_cap', x: 1.7, z: -1, y: TOP.crate, rot: 0 }],
  },
  {
    id: 'stage_brazier', place: 'keeping', w: 3, d: 3, against: 'open', required: true, count: 4, keepClear: true,
    pieces: [{ piece: 'brazier', x: 0, z: 0, rot: 0, scale: 1.4 }],
    lights: [{ x: 0, y: 2, z: 0, kind: 'flame', radius: 9, strength: 1.5 }],
  },
  {
    // Two and two, in a line, the way they were to come off the boat.
    id: 'stage_line', place: 'keeping', w: 4, d: 3.4, against: 'open', required: true, inscription: 'stage_line',
    pieces: [{ piece: 'stool', x: -0.4, z: -0.8, rot: 0 }, { piece: 'stool', x: 0.4, z: -0.8, rot: 30 }, { piece: 'stool', x: -0.4, z: 0.2, rot: 60 }, { piece: 'stool', x: 0.4, z: 0.2, rot: 10 }],
  },
];
