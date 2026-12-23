/**
 * The small scenes of the Ferry School, written like the abbey's (vignettes.ts, docs/ROOMS.md) and going by the abbey's places and names,
 * as in the abbey's hall of the same kind: world/school.ts has the table of what they are called here. Everything is set out for
 * nine who went home long ago, and one who was never in the boat.
 */
import { TOP, type Vignette } from './vignettes.ts';

export const SCHOOL_VIGNETTES: readonly Vignette[] = [
  // ------------------------------------------------------------------ The Far Landing (stair)
  {
    // The bell for the ferry on its red post, and a bench that faces the river and not the school.
    id: 'stage_bell', place: 'stair', w: 4, d: 3, against: 'wall', required: true, inscription: 'stage_bell',
    pieces: [{ piece: 'ferry_bell', x: 1.3, z: -0.9, rot: -12 }, { piece: 'bench', x: -0.6, z: -0.95, rot: 182 }, { piece: 'stool', x: -1.8, z: -0.3, rot: 30 }],
    lights: [{ x: 1.3, y: 1.6, z: -0.6, kind: 'flame', radius: 4.5, strength: 0.4 }],
  },
  {
    // The boards are to be dry by nine.
    id: 'stage_swept', place: 'stair', w: 5, d: 4, against: 'wall', required: true, keepClear: true,
    pieces: [{ piece: 'boot_rack', x: 1.5, z: -1.45, rot: 0 }, { piece: 'sacks', x: -1.5, z: -1.4, rot: 8, scale: 0.8 }],
    figures: [{ kind: 'tallowed', x: -1.5, z: 0.2, rot: 90, clip: 'walk', pace: 3 }],
  },
  {
    // Forgotten dinners, brought down after them, in a row by the boat. Somebody has stayed to see that each gets its own.
    id: 'stage_dinners', place: 'stair', w: 7, d: 4, against: 'wall', inscription: 'stage_dinners',
    pieces: [
      { piece: 'table', x: -2.1, z: -1, rot: 1 }, { piece: 'plates', x: -2.1, z: -1, y: TOP.table, rot: 0 }, { piece: 'table', x: 0, z: -1, rot: -2 }, { piece: 'cider', x: -0.3, z: -1, y: TOP.table, rot: 20 },
      { piece: 'crate', x: 1.7, z: -1.1, rot: 6, scale: 0.8 }, { piece: 'crate', x: 2.7, z: -1.1, rot: -9, scale: 0.7 },
    ],
    figures: [{ kind: 'tallowed', x: 2.6, z: 1.6, rot: 180, clip: 'idle' }],
  },
  {
    id: 'stage_boots', place: 'stair', w: 4, d: 3, against: 'wall', inscription: 'stage_boots',
    pieces: [{ piece: 'boot_rack', x: 0, z: -1.05, rot: 0 }, { piece: 'bench', x: 0.2, z: 0.1, rot: 176 }],
  },

  // ------------------------------------------------------------------ The Yard (well)
  {
    // The pump, and a trough to wash in, and a bench to stand on for whoever was too small to reach.
    id: 'yard_pump', place: 'well', w: 5, d: 5, against: 'open', required: true, keepClear: true, inscription: 'yard_pump',
    pieces: [{ piece: 'post_low', x: 0, z: -0.2, rot: 20 }, { piece: 'trough', x: 0, z: 0.45, rot: 0 }, { piece: 'bench', x: 0, z: 1.2, rot: 0 }, { piece: 'wall_lantern', x: 0.16, z: 0, rot: 25 }, { piece: 'boy_cap', x: 0.4, z: 1.2, y: TOP.bench, rot: 40 }],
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

  // ------------------------------------------------------------------ The Little Room (pouring)
  {
    id: 'infants_lamp', place: 'pouring', w: 6, d: 5, against: 'wall', required: true, keepClear: true, inscription: 'infants_lamp',
    pieces: [{ piece: 'vigil_lamp', x: 0, z: 0, rot: 0, lit: false }, { piece: 'nan_chair', x: -2.1, z: -1.8, rot: 20 }, { piece: 'cupboard', x: 2, z: -2.1, rot: 0 }, { piece: 'stool', x: -1.2, z: -1.7, rot: 0 }],
    lights: [{ x: 0, y: 3, z: -1.2, kind: 'night', radius: 6, strength: 0.6 }],
  },
  {
    // Low benches in a ring round the stove, and four of them warming their hands at it.
    id: 'infants_stove', place: 'pouring', w: 9, d: 4, against: 'open', required: true, inscription: 'infants_stove',
    pieces: [
      { piece: 'brazier', x: 0, z: 0, rot: 0, scale: 1.2 }, { piece: 'bench', x: -1.9, z: -0.7, rot: 60 }, { piece: 'bench', x: 1.9, z: -0.7, rot: -60 }, { piece: 'bench', x: 0, z: -1.6, rot: 0 },
      { piece: 'stool', x: -1.8, z: 1.1, rot: 0 }, { piece: 'stool', x: 1.8, z: 1.1, rot: 40 }, { piece: 'table', x: -3.4, z: 0.2, rot: 90, scale: 0.85 }, { piece: 'table', x: 3.4, z: 0.2, rot: 90, scale: 0.85 },
    ],
    lights: [{ x: 0, y: 1.5, z: 0.2, kind: 'flame', radius: 7, strength: 1 }],
    figures: [{ kind: 'tallowed', x: -1, z: 0.9, rot: 130, clip: 'idle' }, { kind: 'tallowed', x: 0, z: 1.3, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 1, z: 0.9, rot: 230, clip: 'idle' }, { kind: 'chandler', x: 2.6, z: 1.6, rot: 220, clip: 'idle' }],
  },
  {
    // Straw for an hour's lying down after dinner. It was called resting, and it was the teacher who rested.
    id: 'infants_rest', place: 'pouring', w: 5, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'infants_rest',
    pieces: [{ piece: 'straw_heap', x: -1.7, z: -0.6, rot: 0, scale: 0.7 }, { piece: 'straw_heap', x: -0.5, z: -0.7, rot: 50, scale: 0.65 }, { piece: 'straw_heap', x: 0.7, z: -0.6, rot: 110, scale: 0.7 }, { piece: 'straw_heap', x: 1.8, z: -0.7, rot: 200, scale: 0.6 }, { piece: 'candles_a', x: 0.1, z: 0.4, rot: 0, scale: 0.6 }],
    lights: [{ x: 0.1, y: 1, z: 0.4, kind: 'flame', radius: 4, strength: 0.5 }],
  },
  {
    // Mittens on the rail, in pairs, and one that is not.
    id: 'infants_mittens', place: 'pouring', w: 7, d: 2.4, against: 'wall', required: true, inscription: 'infants_mittens',
    pieces: [{ piece: 'boot_rack', x: -2.2, z: -0.8, rot: 0 }, { piece: 'bench', x: 0, z: -0.8, rot: 0 }, { piece: 'bench', x: 1.8, z: -0.8, rot: 0 }, { piece: 'boy_cap', x: -0.4, z: -0.8, y: TOP.bench, rot: 10 }, { piece: 'boy_cap', x: 0.4, z: -0.8, y: TOP.bench, rot: 200 }],
    figures: [{ kind: 'tallowed', x: 1.8, z: 0.6, rot: 180, clip: 'idle' }],
  },
  {
    id: 'infants_store', place: 'pouring', w: 5, d: 4, against: 'wall', inscription: 'infants_store',
    pieces: [{ piece: 'cupboard', x: -1.4, z: -1.6, rot: 0 }, { piece: 'crate', x: 0.3, z: -1.5, rot: 4 }, { piece: 'crate', x: 0.3, z: -1.5, y: TOP.crate, rot: 25, scale: 0.7 }, { piece: 'stool', x: 1.4, z: -1.4, rot: 0 }, { piece: 'stool', x: 1.4, z: -0.7, rot: 40 }],
    figures: [{ kind: 'tallowed', x: 0.4, z: 0.6, rot: 180, clip: 'idle' }],
  },

  // ------------------------------------------------------------------ The Coat Room (belfry)
  {
    id: 'cloaks_lamp', place: 'belfry', w: 7.6, d: 7.6, against: 'open', required: true, keepClear: true, inscription: 'cloaks_lamp',
    pieces: [
      { piece: 'vigil_lamp', x: 0, z: 0, rot: 0, lit: false }, { piece: 'bench', x: -2.6, z: -2.6, rot: 45 }, { piece: 'bench', x: 2.6, z: -2.6, rot: -45 }, { piece: 'bench', x: -2.6, z: 2.6, rot: 135 }, { piece: 'bench', x: 2.6, z: 2.6, rot: -135 },
      { piece: 'candles_a', x: 3.3, z: -1.4, rot: 0, scale: 0.6 }, { piece: 'candles_a', x: -3.3, z: 0.9, rot: 90, scale: 0.6 },
    ],
    lights: [{ x: 1, y: 1.2, z: 0, kind: 'flame', radius: 6, strength: 0.5 }],
  },
  {
    // Everything that was left behind, laid out on two tables to be asked for.
    id: 'cloaks_lost', place: 'belfry', w: 6, d: 6, against: 'open', required: true, inscription: 'cloaks_lost',
    pieces: [
      { piece: 'table', x: -0.95, z: 0, rot: 0 }, { piece: 'table', x: 0.95, z: 0, rot: 2 }, { piece: 'boy_cap', x: -1.3, z: 0, y: TOP.table, rot: 0 }, { piece: 'boy_cap', x: -0.6, z: 0.1, y: TOP.table, rot: 70 }, { piece: 'straw_hat', x: 0.9, z: 0, y: TOP.table, rot: 0 },
      { piece: 'bench', x: 0, z: -1.8, rot: 0 }, { piece: 'crate', x: 2.3, z: -1.6, rot: 12 }, { piece: 'crate', x: -2.3, z: 1.6, rot: -8, scale: 0.8 },
    ],
    lights: [{ x: 0, y: 1.6, z: 0, kind: 'flame', radius: 5, strength: 0.6 }],
  },
  {
    // Ten pegs with ten names. Nine are worn smooth. Four are looking for theirs.
    id: 'cloaks_pegs', place: 'belfry', w: 7, d: 5, against: 'wall', required: true, inscription: 'cloaks_pegs',
    pieces: [{ piece: 'boot_rack', x: -2, z: -2, rot: 0 }, { piece: 'boot_rack', x: 0, z: -2, rot: 0 }, { piece: 'bench', x: 2, z: -2, rot: 0 }, { piece: 'boy_cap', x: 2.2, z: -2, y: TOP.bench, rot: 30 }],
    figures: [{ kind: 'tallowed', x: -2, z: -0.6, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -0.8, z: -0.5, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 0.5, z: -0.6, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 1.8, z: -0.4, rot: 180, clip: 'idle' }],
  },
  {
    // He was not allowed in. There is a trough for him all the same.
    id: 'cloaks_dogs', place: 'belfry', w: 5, d: 4, against: 'wall', required: true, inscription: 'cloaks_dogs',
    pieces: [{ piece: 'trough', x: 0, z: -1.4, rot: 0 }, { piece: 'bones', x: 1.4, z: -0.8, rot: 30 }],
    figures: [{ kind: 'hound', x: -0.9, z: 0.3, rot: 180, clip: 'idle' }, { kind: 'hound', x: 0.9, z: 0.4, rot: 170, clip: 'idle' }],
  },
  {
    id: 'cloaks_boots', place: 'belfry', w: 7, d: 3, against: 'wall', required: true, inscription: 'cloaks_boots',
    pieces: [{ piece: 'boot_rack', x: -2.2, z: -1.1, rot: 0 }, { piece: 'boot_rack', x: 0, z: -1.1, rot: 0 }, { piece: 'cupboard', x: 2.2, z: -1, rot: 0 }],
  },

  // ------------------------------------------------------------------ The Long Room (names)
  {
    // The teacher's end: a high desk, a book on its stand, the lamp, and the front row, who have stood up because somebody has come in.
    id: 'longroom_desk', place: 'names', w: 11, d: 13, against: 'wall', required: true, inscription: 'longroom_desk',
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
    id: 'longroom_window', place: 'names', w: 5, d: 3.6, against: 'wall', required: true, keepClear: true, inscription: 'longroom_window',
    pieces: [{ piece: 'table', x: 0, z: -1.2, rot: 0 }, { piece: 'candles_c', x: -0.4, z: -1.2, y: TOP.table, rot: 0, scale: 0.7 }, { piece: 'candles_b', x: 0.4, z: -1.2, y: TOP.table, rot: 80, scale: 0.7, lit: false }, { piece: 'stool', x: 1.4, z: -1, rot: 0 }],
    lights: [{ x: 0, y: 1.8, z: -0.8, kind: 'flame', radius: 6, strength: 0.9 }],
  },
  {
    // The board. It has been ruled again for tomorrow.
    id: 'longroom_board', place: 'names', w: 5, d: 3.6, against: 'wall', required: true, inscription: 'longroom_board',
    pieces: [{ piece: 'lectern', x: 0, z: -1.1, rot: 0 }, { piece: 'cupboard', x: -1.6, z: -1.4, rot: 0 }],
    figures: [{ kind: 'chandler', x: 0.1, z: 0.4, rot: 180, clip: 'idle' }],
  },
  {
    id: 'longroom_dog', place: 'names', w: 4, d: 2.6, against: 'wall', required: true, inscription: 'longroom_dog',
    pieces: [{ piece: 'bench', x: 0, z: -0.95, rot: 0 }, { piece: 'bones', x: 1.3, z: -0.7, rot: 0 }],
    figures: [{ kind: 'hound', x: 0, z: 0.3, rot: 180, clip: 'idle' }],
  },
  {
    // Two who were made to sit apart, and have moved together again.
    id: 'longroom_apart', place: 'names', w: 4, d: 4, against: 'open', required: true, inscription: 'longroom_apart',
    pieces: [{ piece: 'stool', x: -0.3, z: 0, rot: 0 }, { piece: 'stool', x: 0.3, z: 0, rot: 90 }, { piece: 'boy_cap', x: 0.9, z: 0.3, rot: 20 }],
  },

  // ------------------------------------------------------------------ The Boards (ninth)
  {
    id: 'causeway_chrism', place: 'ninth', w: 4, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'causeway_chrism',
    pieces: [{ piece: 'table', x: 0, z: -0.8, rot: 0 }, { piece: 'chest_open', x: 0.2, z: -0.8, y: TOP.table, rot: 0, scale: 0.5 }, { piece: 'candles_a', x: -0.6, z: -0.75, y: TOP.table, rot: 0, scale: 0.6 }],
    lights: [{ x: -0.5, y: 1.4, z: -0.5, kind: 'flame', radius: 4, strength: 0.8 }],
  },
  {
    // Oil, wicks, matches in a tin: everything a lamp wants, enough for years.
    id: 'causeway_oil', place: 'ninth', w: 5, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'causeway_oil',
    pieces: [{ piece: 'barrel', x: -1.7, z: -1, rot: 0 }, { piece: 'barrel', x: -0.8, z: -1.05, rot: 40 }, { piece: 'barrel', x: 0.1, z: -1, rot: 80 }, { piece: 'crate', x: 1.3, z: -1, rot: 5 }],
  },
  {
    // Last before the river: a cap for whoever forgot theirs.
    id: 'causeway_cap', place: 'ninth', w: 4, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'causeway_cap',
    pieces: [{ piece: 'bench', x: 0, z: -0.95, rot: 0 }, { piece: 'boy_cap', x: 0.1, z: -0.95, y: TOP.bench, rot: 15 }],
    lights: [{ x: 0, y: 1.8, z: -0.4, kind: 'night', radius: 4, strength: 0.6 }],
  },

  // ------------------------------------------------------------------ The Lamp (keeping)
  {
    // The landing lamp on its post, in the middle of the deck. It has stood here since that afternoon, and it is still that afternoon.
    id: 'lamp_post', place: 'keeping', w: 3, d: 3, against: 'open', required: true, keepClear: true, inscription: 'lamp_post',
    pieces: [{ piece: 'ferry_lantern', x: 0, z: 0, rot: 0, scale: 1.4 }],
    lights: [{ x: 0, y: 3.4, z: 0.4, kind: 'flame', radius: 16, strength: 1.9 }],
  },
  {
    // Where she waits: her chair, turned to the river, and the register open on its stand.
    id: 'lamp_register', place: 'keeping', w: 9, d: 4, against: 'wall', required: true, keepClear: true, inscription: 'lamp_register',
    pieces: [{ piece: 'lectern', x: -0.7, z: -0.9, rot: 0 }, { piece: 'nan_chair', x: 0.8, z: -0.9, rot: 180 }, { piece: 'candles_b', x: -1.8, z: -1.1, rot: 30 }, { piece: 'candles_c', x: 1.9, z: -1, rot: 0 }],
    lights: [{ x: 0, y: 2, z: -0.4, kind: 'flame', radius: 6, strength: 0.7 }],
  },
  {
    // Dry things for the tenth, folded, with the cap on top.
    id: 'lamp_dry', place: 'keeping', w: 6, d: 3.4, against: 'wall', required: true, inscription: 'lamp_dry',
    pieces: [{ piece: 'boot_rack', x: -2, z: -1.1, rot: 0 }, { piece: 'bench', x: 0, z: -1.1, rot: 0 }, { piece: 'crate', x: 1.7, z: -1, rot: 8 }, { piece: 'boy_cap', x: 1.7, z: -1, y: TOP.crate, rot: 0 }],
  },
  {
    id: 'lamp_brazier', place: 'keeping', w: 3, d: 3, against: 'open', required: true, count: 4, keepClear: true,
    pieces: [{ piece: 'brazier', x: 0, z: 0, rot: 0, scale: 1.4 }],
    lights: [{ x: 0, y: 2, z: 0, kind: 'flame', radius: 9, strength: 1.5 }],
  },
  {
    // Two and two, the way they went down to the boat.
    id: 'lamp_line', place: 'keeping', w: 4, d: 3.4, against: 'open', required: true, inscription: 'lamp_line',
    pieces: [{ piece: 'stool', x: -0.4, z: -0.8, rot: 0 }, { piece: 'stool', x: 0.4, z: -0.8, rot: 30 }, { piece: 'stool', x: -0.4, z: 0.2, rot: 60 }, { piece: 'stool', x: 0.4, z: 0.2, rot: 10 }],
  },
];
