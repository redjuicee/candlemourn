/**
 * The small scenes of the Round, written like the abbey's (vignettes.ts, docs/ROOMS.md) and going by the abbey's places and names, as in the
 * abbey's hall of the same kind: world/snow.ts has the table of what they are called here. A village that was used to one man coming by.
 */
import { TOP, type Vignette } from './vignettes.ts';

export const SNOW_VIGNETTES: readonly Vignette[] = [
  // ------------------------------------------------------------------ The Top of the Lane (stair)
  {
    // The way in from the hill. The step is under there.
    id: 'lanetop_step', place: 'stair', w: 4, d: 3, against: 'wall', required: true, inscription: 'lanetop_step',
    pieces: [{ piece: 'stile', x: 0, z: -1, rot: 0 }, { piece: 'snow_lantern', x: 1.5, z: -0.9, rot: 20 }, { piece: 'snow_heap', x: -1.5, z: -0.9, rot: 40 }],
    lights: [{ x: 1.4, y: 1.7, z: -0.5, kind: 'flame', radius: 6, strength: 0.9 }],
  },
  {
    // Every arm says the same.
    id: 'lanetop_post', place: 'stair', w: 5, d: 4, against: 'wall', required: true, keepClear: true, inscription: 'lanetop_post',
    pieces: [{ piece: 'finger_post', x: 0, z: -0.8, rot: 25 }, { piece: 'snow_heap', x: 0.7, z: -1.3, rot: 0 }, { piece: 'holly', x: -1.8, z: -1.6, rot: 0, scale: 0.75 }],
    figures: [{ kind: 'tallowed', x: -1.2, z: 0.7, rot: 90, clip: 'walk', pace: 3 }],
  },
  {
    // The post box in the wall. Collected Thursdays.
    id: 'lanetop_box', place: 'stair', w: 7, d: 4, against: 'wall', inscription: 'lanetop_box',
    pieces: [{ piece: 'post_box', x: 0, z: -1.7, rot: 0 }, { piece: 'snow_lantern', x: 1.2, z: -1.5, rot: 0 }, { piece: 'sledge', x: -2.2, z: -1.2, rot: 74 }],
    lights: [{ x: 1.1, y: 1.7, z: -1.1, kind: 'flame', radius: 5, strength: 0.7 }],
    figures: [{ kind: 'tallowed', x: 2.6, z: 1.4, rot: 180, clip: 'idle' }],
  },
  {
    id: 'lanetop_tracks', place: 'stair', w: 4, d: 3, against: 'wall', required: true, inscription: 'lanetop_tracks',
    pieces: [{ piece: 'log_pile', x: 0, z: -1.1, rot: 0 }, { piece: 'broom', x: 1.2, z: -1.2, rot: 10 }],
  },

  // ------------------------------------------------------------------ The Green (well)
  {
    // The pond, and one bench that faces it. The ice is laid by the plan.
    id: 'green_bench', place: 'well', w: 4, d: 2.4, against: 'open', required: true, inscription: 'green_bench',
    pieces: [{ piece: 'snow_seat', x: 0, z: 0, rot: 0 }, { piece: 'snow_lantern', x: 1.3, z: 0.1, rot: -20 }],
    lights: [{ x: 1.3, y: 1.7, z: 0.4, kind: 'flame', radius: 6.5, strength: 1 }],
    figures: [{ kind: 'tallowed', x: -1.4, z: 0.9, rot: 170, clip: 'idle' }],
  },
  {
    // The gate over to the last lane.
    id: 'green_gate', place: 'well', w: 8, d: 5, against: 'wall', required: true, keepClear: true,
    pieces: [
      { piece: 'lane_arch', x: 0, z: -2.5, rot: 0, lit: false }, { piece: 'snow_gate', x: 0, z: -2.5, rot: 0 }, { piece: 'brazier', x: -2.6, z: -0.6, rot: 0, lit: false },
      { piece: 'brazier', x: 0, z: 0.9, rot: 0, lit: false }, { piece: 'brazier', x: 2.6, z: -0.6, rot: 0, lit: false },
    ],
    lights: [{ x: 0, y: 2, z: -4, kind: 'night', radius: 5, strength: 0.6 }],
  },
  {
    // Somebody made him, somebody gave him a hat, and somebody turned him round.
    id: 'green_man', place: 'well', w: 5, d: 4, against: 'wall', required: true, inscription: 'green_man',
    pieces: [{ piece: 'snowman', x: 0, z: -0.5, rot: 14 }, { piece: 'snow_heap', x: 1.2, z: -1.1, rot: 60 }, { piece: 'sledge', x: -1.5, z: -0.9, rot: 65 }],
    lights: [{ x: 0.3, y: 1.6, z: 0.9, kind: 'night', radius: 4.5, strength: 0.7 }],
    figures: [{ kind: 'tallowed', x: 1.3, z: 1, rot: 200, clip: 'idle' }],
  },
  {
    id: 'green_geese', place: 'well', w: 5, d: 3, against: 'wall', required: true, inscription: 'green_geese',
    pieces: [{ piece: 'garden_wall', x: -0.9, z: -0.9, rot: 0 }, { piece: 'barrel', x: 1, z: -0.9, rot: 0, scale: 0.8 }, { piece: 'holly', x: 2, z: -0.9, rot: 30, scale: 0.8 }],
    figures: [{ kind: 'tallowed', x: -0.6, z: 0.7, rot: 180, clip: 'idle' }],
  },

  // ------------------------------------------------------------------ The Smithy Yard (pouring)
  {
    id: 'smithy_lamp', place: 'pouring', w: 6, d: 5, against: 'wall', required: true, keepClear: true, inscription: 'smithy_lamp',
    pieces: [{ piece: 'vigil_lamp', x: 0, z: 0, rot: 0, lit: false }, { piece: 'log_pile', x: -2, z: -2, rot: 0 }, { piece: 'horseshoes', x: 1.9, z: -2.3, rot: 0 }],
    lights: [{ x: 0, y: 3, z: -1.2, kind: 'night', radius: 6, strength: 0.6 }],
  },
  {
    // Still warm. The anvil has had the snow knocked off it.
    id: 'smithy_forge', place: 'pouring', w: 9, d: 4, against: 'open', required: true, inscription: 'smithy_kettle',
    pieces: [
      { piece: 'forge', x: 0, z: -0.6, rot: 0 }, { piece: 'anvil', x: 1.6, z: 0.9, rot: 25 }, { piece: 'barrel', x: 2.5, z: -0.8, rot: 0, scale: 0.9 },
      { piece: 'bench', x: -2.3, z: 0.4, rot: 80 }, { piece: 'crate', x: -2.4, z: -1.3, rot: 8, scale: 0.8 },
    ],
    lights: [{ x: 0, y: 1.5, z: 0.6, kind: 'flame', radius: 9, strength: 1.5 }],
    figures: [{ kind: 'tallowed', x: -0.9, z: 1.2, rot: 170, clip: 'idle' }, { kind: 'tallowed', x: 0.4, z: 1.4, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -1.6, z: 1.5, rot: 150, clip: 'idle' }, { kind: 'chandler', x: 3.2, z: 1.3, rot: 230, clip: 'idle' }],
  },
  {
    // Forty shoes on nails, by size.
    id: 'smithy_shoes', place: 'pouring', w: 5, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'smithy_shoes',
    pieces: [{ piece: 'horseshoes', x: -0.9, z: -1.25, rot: 0 }, { piece: 'horseshoes', x: 1.2, z: -1.25, rot: 0 }, { piece: 'snow_lantern', x: 0.1, z: -0.8, rot: 0 }],
    lights: [{ x: 0.1, y: 1.7, z: -0.4, kind: 'flame', radius: 5, strength: 0.7 }],
  },
  {
    // Up on blocks, wanting one wheel.
    id: 'smithy_cart', place: 'pouring', w: 7, d: 2.4, against: 'wall', required: true, inscription: 'smithy_cart',
    pieces: [{ piece: 'cart_blocks', x: -1.2, z: -0.3, rot: 0 }, { piece: 'crate', x: 1.4, z: -0.7, rot: 12, scale: 0.8 }],
    figures: [{ kind: 'tallowed', x: 2.2, z: 0.6, rot: 200, clip: 'idle' }],
  },
  {
    id: 'smithy_coal', place: 'pouring', w: 5, d: 4, against: 'wall', inscription: 'smithy_coal',
    pieces: [{ piece: 'crate', x: -1.4, z: -1.5, rot: 4 }, { piece: 'crate', x: -0.4, z: -1.5, rot: -6, scale: 0.9 }, { piece: 'barrel', x: 0.7, z: -1.5, rot: 0 }, { piece: 'sledge', x: 1.4, z: -0.4, rot: 20 }],
    figures: [{ kind: 'tallowed', x: 0.2, z: 0.7, rot: 180, clip: 'idle' }],
  },

  // ------------------------------------------------------------------ The Back Gardens (belfry)
  {
    id: 'gardens_lamp', place: 'belfry', w: 7.6, d: 7.6, against: 'open', required: true, keepClear: true, inscription: 'gardens_lamp',
    pieces: [
      { piece: 'vigil_lamp', x: 0, z: 0, rot: 0, lit: false }, { piece: 'garden_wall', x: -2.6, z: -2.6, rot: 45 }, { piece: 'garden_wall', x: 2.6, z: -2.6, rot: -45 }, { piece: 'garden_wall', x: -2.6, z: 2.6, rot: 135 }, { piece: 'garden_wall', x: 2.6, z: 2.6, rot: -135 },
      { piece: 'candles_a', x: 3.3, z: -1.4, rot: 0, scale: 0.6 }, { piece: 'candles_a', x: -3.3, z: 0.9, rot: 90, scale: 0.6 },
    ],
    lights: [{ x: 1, y: 1.2, z: 0, kind: 'flame', radius: 6, strength: 0.5 }],
  },
  {
    // In a row, each with its cap. The last has a real one.
    id: 'gardens_row', place: 'belfry', w: 6, d: 6, against: 'open', required: true, inscription: 'gardens_row',
    pieces: [
      { piece: 'cabbages', x: 0, z: -1.7, rot: 0 }, { piece: 'cabbages', x: 0.2, z: 0, rot: 180 }, { piece: 'cabbages', x: -0.1, z: 1.7, rot: 0 }, { piece: 'snow_lantern', x: 2.3, z: -0.9, rot: 15 },
    ],
    lights: [{ x: 2.1, y: 1.7, z: -0.6, kind: 'flame', radius: 6, strength: 0.8 }],
  },
  {
    // A shirt with both arms out. Four of them have come out to look at it.
    id: 'gardens_shirt', place: 'belfry', w: 7, d: 5, against: 'wall', required: true, inscription: 'gardens_shirt',
    pieces: [{ piece: 'wash_row_b', x: 0, z: -1.6, rot: 0 }, { piece: 'barrel', x: 2.7, z: -1.9, rot: 0, scale: 0.8 }],
    figures: [{ kind: 'tallowed', x: -2, z: -0.4, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -0.8, z: -0.3, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 0.5, z: -0.4, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 1.8, z: -0.2, rot: 180, clip: 'idle' }],
  },
  {
    // She never let the post in once.
    id: 'gardens_dog', place: 'belfry', w: 5, d: 4, against: 'wall', required: true, inscription: 'gardens_dog',
    pieces: [{ piece: 'dog_stone', x: 0.1, z: -1.2, rot: 0 }, { piece: 'bones', x: 0.9, z: -0.9, rot: 30 }, { piece: 'holly', x: -1.6, z: -1.2, rot: 10 }],
    figures: [{ kind: 'hound', x: -0.9, z: 0.3, rot: 180, clip: 'idle' }, { kind: 'hound', x: 0.9, z: 0.4, rot: 170, clip: 'idle' }],
  },
  {
    id: 'gardens_privy', place: 'belfry', w: 7, d: 3, against: 'wall', required: true, inscription: 'gardens_privy',
    pieces: [{ piece: 'privy', x: -1.4, z: -0.7, rot: 0 }, { piece: 'log_pile', x: 1.2, z: -1.1, rot: 0 }, { piece: 'broom', x: -0.4, z: -1.1, rot: 0 }],
  },

  // ------------------------------------------------------------------ The Row (names)
  {
    // The end of the street: the lamp, and the low walls of the last two gardens on both sides, with people at them.
    id: 'row_end', place: 'names', w: 11, d: 13, against: 'wall', required: true, inscription: 'row_lamp',
    pieces: [
      { piece: 'vigil_lamp', x: 0, z: -4, rot: 0, lit: false }, { piece: 'snow_seat', x: -2.9, z: -5.2, rot: 10 }, { piece: 'holly', x: 3.1, z: -5.4, rot: 0 }, { piece: 'log_pile', x: 4.6, z: -5.8, rot: 0 },
      { piece: 'garden_wall', x: -3.1, z: 1, rot: 180 }, { piece: 'garden_wall', x: -5, z: 1, rot: 180 }, { piece: 'garden_wall', x: 3.1, z: 1, rot: 180 }, { piece: 'garden_wall', x: 5, z: 1, rot: 180 },
      { piece: 'garden_wall', x: -3.1, z: 4.6, rot: 180 }, { piece: 'garden_wall', x: 3.1, z: 4.6, rot: 180 },
    ],
    lights: [{ x: 0, y: 4, z: -3.5, kind: 'night', radius: 9, strength: 0.8 }],
    figures: [
      { kind: 'tallowed', x: -3.4, z: 0, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 3.4, z: 0, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -4.6, z: 0, rot: 176, clip: 'idle' }, { kind: 'tallowed', x: 4.6, z: 0, rot: 184, clip: 'idle' },
      { kind: 'tallowed', x: -3, z: 3, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 3, z: 3, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -4.4, z: 3, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 4.4, z: 3, rot: 180, clip: 'idle' },
    ],
  },
  {
    // Boots, outside. They have only just done the floor.
    id: 'row_boots', place: 'names', w: 4, d: 2.6, against: 'wall', required: true, inscription: 'row_boots',
    pieces: [{ piece: 'bench', x: 0, z: -0.95, rot: 0 }, { piece: 'shoes', x: 0.3, z: -0.4, rot: 180 }, { piece: 'shoes', x: -0.5, z: -0.35, rot: 170 }],
    figures: [{ kind: 'hound', x: 0.2, z: 0.5, rot: 180, clip: 'idle' }],
  },
  {
    // It has the wrong name on it, and it has been kept dry.
    id: 'row_letter', place: 'names', w: 5, d: 3.6, against: 'wall', required: true, keepClear: true, inscription: 'row_letter',
    pieces: [{ piece: 'cot_wall_b', x: 0, z: -1.8, rot: 0 }, { piece: 'snow_seat', x: 1.7, z: -1.3, rot: 0 }, { piece: 'snow_lantern', x: -1.6, z: -1.2, rot: 0 }],
    lights: [{ x: 0, y: 1.6, z: -0.6, kind: 'flame', radius: 6, strength: 1 }],
  },
  {
    // All six.
    id: 'row_six', place: 'names', w: 5, d: 3.6, against: 'wall', required: true, inscription: 'row_six',
    pieces: [{ piece: 'broom', x: 1.5, z: -1.6, rot: 0 }, { piece: 'sledge', x: -1.3, z: -0.8, rot: 60 }],
    figures: [{ kind: 'chandler', x: 0.1, z: 0.6, rot: 180, clip: 'idle' }],
  },
  {
    id: 'row_thursday', place: 'names', w: 4, d: 4, against: 'open', required: true, inscription: 'row_thursday',
    pieces: [{ piece: 'garden_wall', x: 0, z: 0, rot: 0 }, { piece: 'holly', x: 1.5, z: 0.1, rot: 0, scale: 0.8 }],
  },

  // ------------------------------------------------------------------ The Stepping Stones (ninth)
  {
    id: 'stones_chrism', place: 'ninth', w: 4, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'stones_chrism',
    pieces: [{ piece: 'table', x: 0, z: -0.8, rot: 0 }, { piece: 'chest_open', x: 0.2, z: -0.8, y: TOP.table, rot: 0, scale: 0.5 }, { piece: 'snow_lantern', x: -1.3, z: -0.8, rot: 0 }],
    lights: [{ x: -1.1, y: 1.7, z: -0.4, kind: 'flame', radius: 5, strength: 0.9 }],
  },
  {
    // Hold on to somebody.
    id: 'stones_hold', place: 'ninth', w: 4, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'stones_hold',
    pieces: [{ piece: 'snow_seat', x: 0, z: -0.95, rot: 0 }, { piece: 'broom', x: 1.2, z: -1.2, rot: 0 }],
    lights: [{ x: 0, y: 1.8, z: -0.4, kind: 'night', radius: 4, strength: 0.6 }],
  },

  // ------------------------------------------------------------------ The Last House (keeping)
  {
    // The gate before the house, in the wall. It has been oiled.
    id: 'last_gate', place: 'keeping', w: 5, d: 2.4, against: 'wall', required: true, keepClear: true, inscription: 'lastlane_gate',
    pieces: [{ piece: 'garden_gate', x: 0, z: -0.95, rot: 0 }],
    lights: [{ x: 0, y: 2.2, z: -0.4, kind: 'flame', radius: 12, strength: 1.7 }],
  },
  {
    id: 'last_seat', place: 'keeping', w: 5, d: 3.4, against: 'wall', required: true, inscription: 'lastlane_box',
    pieces: [{ piece: 'snow_seat', x: 0, z: -1.25, rot: 0 }],
  },
  {
    id: 'last_brazier', place: 'keeping', w: 3, d: 3, against: 'open', required: true, count: 4, keepClear: true,
    pieces: [{ piece: 'brazier', x: 0, z: 0, rot: 0, scale: 1.4 }],
    lights: [{ x: 0, y: 2, z: 0, kind: 'flame', radius: 9, strength: 1.5 }],
  },
];
