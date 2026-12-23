/**
 * The small scenes of the Long Field, written like the abbey's (vignettes.ts, docs/ROOMS.md). In every hall as many of the dead are busy
 * as in the abbey's hall of the same kind. Who they were is one table in world/field.ts: here they go by the abbey's names.
 */
import { TOP, type Vignette } from './vignettes.ts';

export const FIELD_VIGNETTES: readonly Vignette[] = [
  // ------------------------------------------------------------------ The Gap in the Hedge
  {
    // Where the hands came in, and were given a drink first.
    id: 'gap_stile', place: 'gap', w: 4, d: 3, against: 'wall', required: true, inscription: 'gap_bottle',
    pieces: [{ piece: 'bench', x: -0.5, z: -0.9, rot: 3 }, { piece: 'cider', x: 1.1, z: -0.7, rot: 20 }, { piece: 'poppies', x: -1.7, z: -0.9, rot: 0 }, { piece: 'straw_hat', x: -0.9, z: -0.88, y: TOP.bench, rot: 30 }],
    lights: [{ x: 1, y: 1.4, z: -0.2, kind: 'flame', radius: 4, strength: 0.35 }],
  },
  {
    // Still raking.
    id: 'gap_rake', place: 'gap', w: 5, d: 4, against: 'wall', required: true, keepClear: true,
    pieces: [{ piece: 'straw_heap', x: 1.6, z: -1.1, rot: 0, scale: 0.9 }, { piece: 'sheaf', x: -1.9, z: -1.3, rot: 24 }, { piece: 'grass_tuft', x: -0.6, z: -1.7, rot: 0 }],
    figures: [{ kind: 'tallowed', x: -1.5, z: 0.2, rot: 90, clip: 'walk', pace: 3 }],
  },
  {
    // The cart, where the wheel came off. One stayed to mind it.
    id: 'gap_cart', place: 'gap', w: 7, d: 4, against: 'wall', inscription: 'gap_wheel',
    pieces: [{ piece: 'cart', x: -0.6, z: -0.5, rot: 4 }, { piece: 'cart_wheel', x: 2.5, z: -0.9, rot: 40 }, { piece: 'sheaf', x: 1.6, z: 0.9, rot: 200 }, { piece: 'poppies', x: -2.9, z: -1.4, rot: 0 }],
    figures: [{ kind: 'tallowed', x: 2.6, z: 1.6, rot: 180, clip: 'idle' }],
  },
  {
    // The sign for the hands, and what the last of them put down under it.
    id: 'gap_wages', place: 'gap', w: 4, d: 3, against: 'wall', inscription: 'gap_wages',
    pieces: [{ piece: 'crow_post', x: 0, z: -1.05, rot: 0 }, { piece: 'corn_sacks', x: 1.2, z: -0.9, rot: -8, scale: 0.85 }, { piece: 'poppies', x: -1.2, z: -0.9, rot: 70 }],
  },
  {
    // Dinner under the hedge. Six plates, and a hat put down beside five of them.
    id: 'gap_dinner', place: 'gap', w: 4, d: 2.4, against: 'wall', required: true, inscription: 'gap_dinner',
    pieces: [
      { piece: 'plates', x: -1.2, z: -0.65, y: 0.02, rot: 10 }, { piece: 'plates', x: 0, z: -0.7, y: 0.02, rot: 80 }, { piece: 'plates', x: 1.2, z: -0.65, y: 0.02, rot: 200 },
      { piece: 'plates', x: -1.2, z: 0.35, y: 0.02, rot: 140 }, { piece: 'plates', x: 0, z: 0.4, y: 0.02, rot: 300 }, { piece: 'plates', x: 1.2, z: 0.35, y: 0.02, rot: 40 },
      { piece: 'straw_hat', x: -1.7, z: -0.7, y: 0.02, rot: 20 }, { piece: 'straw_hat', x: -0.5, z: -0.85, y: 0.02, rot: 130 }, { piece: 'straw_hat', x: 1.7, z: -0.75, y: 0.02, rot: 250 },
      { piece: 'straw_hat', x: -1.7, z: 0.45, y: 0.02, rot: 310 }, { piece: 'straw_hat', x: 0.5, z: 0.6, y: 0.02, rot: 75 }, { piece: 'cider', x: 0.6, z: -0.15, rot: 30, scale: 0.8 },
    ],
    lights: [{ x: 0, y: 1.5, z: 0.2, kind: 'flame', radius: 4, strength: 0.4 }],
  },

  // ------------------------------------------------------------------ The Headland
  {
    // The old thorn, with the seat round it. Two letters in the bark.
    id: 'headland_thorn', place: 'headland', w: 5, d: 5, against: 'open', required: true, keepClear: true, inscription: 'headland_thorn',
    pieces: [
      { piece: 'hawthorn', x: 0, z: 0, rot: 20, scale: 1 }, { piece: 'bench', x: 0, z: 1.25, rot: 0 }, { piece: 'bench', x: 1.25, z: 0, rot: 90 },
      { piece: 'poppies', x: -1.4, z: -0.8, rot: 0 }, { piece: 'grass_tuft', x: 1.3, z: 1.3, rot: 0 }, { piece: 'wall_lamp', x: 0.24, z: 0.28, rot: 25, scale: 0.85 },
    ],
    lights: [{ x: 0.6, y: 1.8, z: 0.8, kind: 'flame', radius: 6, strength: 0.7 }],
    figures: [{ kind: 'tallowed', x: -2.2, z: 1.9, rot: 130, clip: 'idle' }],
  },
  {
    // The harvest supper, laid out on the headland as it always was.
    id: 'headland_table', place: 'headland', w: 5, d: 4, against: 'wall', required: true, inscription: 'headland_table',
    pieces: [
      { piece: 'table', x: -0.9, z: 0, rot: 0 }, { piece: 'table', x: 0.95, z: 0.05, rot: 2 }, { piece: 'bench', x: -0.95, z: -0.95, rot: 0 }, { piece: 'bench', x: 0.95, z: -0.95, rot: 0 },
      { piece: 'bench', x: -0.95, z: 0.95, rot: 180 }, { piece: 'barrel', x: 2.1, z: -1.2, rot: 0 }, { piece: 'plates', x: -1.3, z: 0.05, y: TOP.table, rot: 0 }, { piece: 'plates', x: 0.7, z: 0, y: TOP.table, rot: 15 },
      { piece: 'candles_a', x: 0.1, z: 0, y: TOP.table, rot: 75, scale: 0.6 }, { piece: 'cider', x: 1.45, z: -0.1, y: TOP.table, rot: 190, scale: 0.8 },
    ],
    lights: [{ x: 0, y: 1.6, z: 0.1, kind: 'flame', radius: 5, strength: 0.7 }],
    figures: [{ kind: 'tallowed', x: -2, z: 1.5, rot: 120, clip: 'idle' }],
  },
  {
    // A peg for everything. The one with nothing on it is Harvey's.
    id: 'headland_tools', place: 'headland', w: 6, d: 3, against: 'wall', inscription: 'headland_pegs',
    pieces: [{ piece: 'tools_rack', x: -0.6, z: -0.95, rot: 0 }, { piece: 'grindstone', x: 1.9, z: -0.6, rot: 12 }, { piece: 'poppies', x: -2.5, z: -1, rot: 200 }],
    figures: [{ kind: 'tallowed', x: -2.3, z: 0, rot: 90, clip: 'walk', pace: 3.2 }],
  },
  {
    // The scarecrow has the good jacket on. Whoever it belongs to is at work in the other one. world/field.ts stands it in the middle.
    id: 'headland_jacket', place: 'headland', w: 2.6, d: 2.4, against: 'open', required: true, inscription: 'headland_jacket',
    pieces: [{ piece: 'poppies', x: 0.8, z: -0.7, rot: 40 }, { piece: 'grass_tuft', x: -0.8, z: -0.6, rot: 0 }],
  },
  {
    // The way up to the last of it, shut with a field gate. A brazier for each lamp.
    id: 'headland_last_gate', place: 'headland', w: 8, d: 5, against: 'wall', required: true, keepClear: true,
    pieces: [
      { piece: 'gateposts', x: 0, z: -2.5, rot: 0, lit: false }, { piece: 'field_gate', x: 0, z: -2.5, rot: 0 },
      { piece: 'brazier', x: -2.6, z: -0.6, rot: 0, lit: false }, { piece: 'brazier', x: 0, z: 0.9, rot: 0, lit: false }, { piece: 'brazier', x: 2.6, z: -0.6, rot: 0, lit: false },
      { piece: 'poppies', x: -3.5, z: -2, rot: 10 }, { piece: 'grass_tuft', x: 3.5, z: -2, rot: 60 },
    ],
  },

  // ------------------------------------------------------------------ The Threshing Barn
  {
    // One flame allowed.
    id: 'barn_lamp', place: 'barn', w: 6, d: 5, against: 'wall', required: true, keepClear: true, inscription: 'barn_lamp',
    pieces: [
      { piece: 'vigil_lamp', x: 0, z: 0, rot: 0, lit: false }, { piece: 'corn_sacks', x: -2.2, z: -2, rot: 6 }, { piece: 'corn_sacks', x: 2.3, z: -1.95, rot: -12 },
      { piece: 'straw_heap', x: 0.6, z: -2.1, rot: 0, scale: 0.6 },
    ],
  },
  {
    // The threshing floor. It is all back in the ear by the morning.
    id: 'barn_floor', place: 'barn', w: 9, d: 4, against: 'open', required: true, inscription: 'barn_floor',
    pieces: [
      { piece: 'winnower', x: -3, z: 0, rot: 0 }, { piece: 'grain_heap', x: -0.7, z: 0.2, rot: 0 }, { piece: 'sheaf', x: 1, z: -0.8, rot: 100 }, { piece: 'sheaf', x: 1.3, z: 0.7, rot: 60 },
      { piece: 'straw_heap', x: 3.2, z: -0.5, rot: 0, scale: 0.85 }, { piece: 'crate', x: 3.3, z: 1, rot: -9 }, { piece: 'candles_a', x: 3.3, z: 1, y: TOP.crate, rot: 0, scale: 0.6 },
    ],
    lights: [{ x: 3.2, y: 1.6, z: 1.1, kind: 'flame', radius: 7, strength: 0.9 }],
    figures: [{ kind: 'chandler', x: -3.2, z: 1.7, rot: 180, clip: 'attack' }, { kind: 'chandler', x: 1, z: -1.75, rot: 0, clip: 'idle' }, { kind: 'tallowed', x: 2.3, z: 1.6, rot: 90, clip: 'walk', pace: 2 }],
  },
  {
    // His dinner, between two plates.
    id: 'barn_plates', place: 'barn', w: 4, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'barn_plates',
    pieces: [{ piece: 'table', x: 0, z: -0.95, rot: 0, scale: 0.8 }, { piece: 'plates', x: 0.05, z: -0.95, y: 0.64, rot: 8 }, { piece: 'candles_a', x: -0.5, z: -1, y: 0.64, rot: 0, scale: 0.45 }, { piece: 'stool', x: 0.75, z: -0.3, rot: 60 }],
    lights: [{ x: -0.3, y: 1.3, z: -0.6, kind: 'flame', radius: 3.8, strength: 0.8 }],
  },
  {
    // Forty sacks, or as many of them as there was room for.
    id: 'barn_sacks', place: 'barn', w: 10, d: 2.4, against: 'wall', inscription: 'barn_sacks',
    pieces: [
      { piece: 'corn_sacks', x: -4, z: -0.6, rot: 0 }, { piece: 'corn_sacks', x: -2.4, z: -0.6, rot: 170, scale: 0.95 }, { piece: 'corn_sacks', x: -0.9, z: -0.65, rot: 5 },
      { piece: 'tools_rack', x: 1.9, z: -0.85, rot: 0 }, { piece: 'crate', x: 4.3, z: -0.6, rot: 7 }, { piece: 'candles_b', x: 4.3, z: -0.6, y: TOP.crate, rot: 0, scale: 0.6 },
    ],
    lights: [{ x: 4.1, y: 1.4, z: -0.2, kind: 'flame', radius: 5, strength: 0.7 }],
    figures: [{ kind: 'tallowed', x: 1.4, z: 0.5, rot: 180, clip: 'idle' }],
  },
  {
    // The way up to the loft, and what would not go up it.
    id: 'barn_loft', place: 'barn', w: 5, d: 4, against: 'wall', inscription: 'barn_owl',
    pieces: [{ piece: 'ladder', x: 1.2, z: -1.95, rot: 0 }, { piece: 'straw_heap', x: -0.7, z: -1, rot: 0, scale: 1.15 }, { piece: 'sheaf', x: 0.7, z: -0.3, rot: 40 }],
    figures: [{ kind: 'chandler', x: -2, z: 0.7, rot: 90, clip: 'idle' }],
  },

  // ------------------------------------------------------------------ The Stackyard
  {
    // The lamp for the last cart.
    id: 'stack_lamp', place: 'stackyard', w: 7.6, d: 7.6, against: 'open', required: true, keepClear: true, inscription: 'stack_lamp',
    pieces: [
      { piece: 'vigil_lamp', x: 0, z: 0, rot: 0, lit: false }, { piece: 'trough', x: -2.4, z: -2.6, rot: 0 }, { piece: 'stook', x: 2.6, z: -2.6, rot: -8 }, { piece: 'cart_wheel', x: -3, z: 2.4, rot: 82 },
      { piece: 'straw_heap', x: 2.8, z: 2.5, rot: 0, scale: 0.7 }, { piece: 'candles_a', x: 3.3, z: -1.4, rot: 0, scale: 0.6 }, { piece: 'candles_a', x: -3.3, z: 0.9, rot: 90, scale: 0.6 },
    ],
    lights: [{ x: 1, y: 1.2, z: 0, kind: 'flame', radius: 6, strength: 0.4 }],
  },
  {
    // The tenth rick. Nobody has seen who builds it.
    id: 'stack_tenth', place: 'stackyard', w: 6, d: 6, against: 'open', required: true, inscription: 'stack_count',
    pieces: [{ piece: 'rick_half', x: 0, z: -0.5, rot: 7 }, { piece: 'sheaf', x: 2, z: -1.4, rot: 6 }, { piece: 'sheaf', x: 1.9, z: 0.3, rot: 120 }, { piece: 'grass_tuft', x: -2.1, z: -1.5, rot: 70 }],
    figures: [{ kind: 'tollman', x: 0, z: 2.4, rot: 180, clip: 'idle' }],
  },
  {
    // Three to hold the ladder. There is nobody up it.
    id: 'stack_ladder', place: 'stackyard', w: 6, d: 5, against: 'wall', inscription: 'stack_thatch',
    pieces: [{ piece: 'ladder', x: 0, z: -2.3, rot: 0 }, { piece: 'sheaf', x: -1.9, z: -1.5, rot: 10 }, { piece: 'corn_sacks', x: 2.3, z: -1.9, rot: 0, scale: 0.85 }, { piece: 'stake_lantern', x: -2.5, z: -2, rot: 0 }],
    lights: [{ x: -2.1, y: 1.7, z: -1.8, kind: 'flame', radius: 5.5, strength: 0.9 }],
    figures: [{ kind: 'tallowed', x: -1.4, z: 0.1, rot: 160, clip: 'idle' }, { kind: 'tallowed', x: 1.4, z: 0.1, rot: 200, clip: 'idle' }, { kind: 'tallowed', x: 0, z: 0.7, rot: 180, clip: 'idle' }],
  },
  {
    // The rat dogs, waiting to be told they are good.
    id: 'stack_dogs', place: 'stackyard', w: 5, d: 4, against: 'wall', required: true, inscription: 'stack_rats',
    pieces: [{ piece: 'straw_heap', x: -1.2, z: -1.2, rot: 5, scale: 0.8 }, { piece: 'bones', x: 0.7, z: -0.7, rot: 30, scale: 0.7 }, { piece: 'bones', x: 1.6, z: -0.2, rot: 140, scale: 0.6 }, { piece: 'barrel', x: 0.9, z: -1.6, rot: 0, scale: 0.8 }],
    figures: [{ kind: 'hound', x: 1.9, z: 0.9, rot: 200, clip: 'circle' }, { kind: 'hound', x: -0.9, z: 1.2, rot: 90, clip: 'circle' }],
  },
  {
    // Sheaves for the next one, and somebody pitching them who has no fork.
    id: 'stack_sheaves', place: 'stackyard', w: 7, d: 3, against: 'wall', inscription: 'stack_smoke',
    pieces: [{ piece: 'stook', x: -2, z: -0.6, rot: 0 }, { piece: 'stook', x: 0.6, z: -0.7, rot: 4 }, { piece: 'sheaf', x: 2.7, z: -0.8, rot: -3 }],
    figures: [{ kind: 'chandler', x: 0.2, z: 0.9, rot: 180, clip: 'attack' }],
  },

  // ------------------------------------------------------------------ The Standing Corn
  {
    // Everybody who found the lamp, standing where one can be found.
    id: 'corn_lamp', place: 'corn', w: 11, d: 13, against: 'wall', required: true, inscription: 'corn_lamp',
    pieces: [
      { piece: 'vigil_lamp', x: 0, z: -4, rot: 0, lit: false }, { piece: 'stook', x: -2.8, z: -4.7, rot: 25 }, { piece: 'stook', x: 2.9, z: -4.9, rot: -14 }, { piece: 'sheaf', x: 4.3, z: -2, rot: 80 },
      { piece: 'corn_sacks', x: -4.3, z: -1.4, rot: 80 }, { piece: 'cart_wheel', x: 4.3, z: 1.2, rot: 0 }, { piece: 'poppies', x: -4.4, z: 1.6, rot: 92 }, { piece: 'stook', x: 4.2, z: 4.4, rot: 84 }, { piece: 'sheaf', x: -4.1, z: 4.2, rot: 95 },
    ],
    figures: [
      { kind: 'tallowed', x: -1.3, z: -0.2, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 1.2, z: 0, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -1.4, z: 1.3, rot: 176, clip: 'idle' }, { kind: 'tallowed', x: 1.4, z: 1.4, rot: 184, clip: 'idle' },
      { kind: 'tallowed', x: -1.2, z: 2.8, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 1.3, z: 2.9, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -1.4, z: 4.4, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 1.5, z: 4.6, rot: 0, clip: 'idle' },
    ],
  },
  {
    // Two sticks and half a coat, and somebody telling it off.
    id: 'corn_crow', place: 'corn', w: 5, d: 3.6, against: 'wall', required: true, inscription: 'corn_crow',
    pieces: [{ piece: 'crow_post', x: 0, z: -1, rot: 0 }, { piece: 'poppies', x: 1.3, z: -1.1, rot: 0 }, { piece: 'grass_tuft', x: -1.4, z: -1.2, rot: 0 }],
    figures: [{ kind: 'tallowed', x: 0, z: 0.3, rot: 180, clip: 'attack' }],
  },
  {
    // Nan's chair. She brought it out so as to see him.
    id: 'corn_chair', place: 'corn', w: 6, d: 3.6, against: 'wall', required: true, keepClear: true, inscription: 'corn_chair',
    pieces: [{ piece: 'nan_chair', x: 0, z: -0.9, rot: 8 }, { piece: 'cider', x: 0.75, z: -0.9, rot: 0, scale: 0.8 }, { piece: 'poppies', x: -1.1, z: -1.1, rot: 30 }, { piece: 'poppies', x: 1.9, z: -1.3, rot: 130 }, { piece: 'candles_a', x: -0.6, z: -0.7, rot: 0, scale: 0.5 }],
    lights: [{ x: -0.5, y: 1, z: -0.3, kind: 'flame', radius: 4.5, strength: 0.9 }],
  },
  {
    // They were told to stand still and wait to be found.
    id: 'corn_lost', place: 'corn', w: 6, d: 4, against: 'open', inscription: 'corn_lost',
    pieces: [{ piece: 'stook', x: -0.6, z: 0, rot: 8 }, { piece: 'straw_hat', x: 1.4, z: 0.4, y: 0.02, rot: 14 }, { piece: 'poppies', x: 1.6, z: -0.9, rot: 20 }],
    figures: [{ kind: 'tallowed', x: -2.5, z: -1.2, rot: 90, clip: 'idle' }, { kind: 'tallowed', x: 2.5, z: 1.6, rot: 230, clip: 'idle' }],
  },
  {
    // A dog that ran in after something.
    id: 'corn_dog', place: 'corn', w: 3, d: 2.6, against: 'wall',
    pieces: [{ piece: 'bones', x: 0.9, z: 0.1, rot: 40, scale: 0.6 }, { piece: 'grass_tuft', x: -0.8, z: -0.8, rot: 0 }],
    figures: [{ kind: 'hound', x: 0.2, z: 0.7, rot: 180, clip: 'idle' }],
  },

  // ------------------------------------------------------------------ The Last Row
  {
    // The free Chrism. The hands clubbed together for it.
    id: 'lastrow_chrism', place: 'lastrow', w: 4, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'lastrow_ask',
    pieces: [{ piece: 'table', x: 0, z: -0.8, rot: 0 }, { piece: 'chest_open', x: 0.2, z: -0.8, y: TOP.table, rot: 0, scale: 0.5 }, { piece: 'candles_a', x: -0.6, z: -0.75, y: TOP.table, rot: 0, scale: 0.6 }],
    lights: [{ x: -0.5, y: 1.4, z: -0.5, kind: 'flame', radius: 4, strength: 0.8 }],
  },
  {
    // Where he sits to put an edge on it.
    id: 'lastrow_stone', place: 'lastrow', w: 5, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'lastrow_stone',
    pieces: [{ piece: 'grindstone', x: -1.1, z: -0.8, rot: 0 }, { piece: 'stool', x: -0.1, z: -0.5, rot: 20 }, { piece: 'poppies', x: 1.3, z: -0.9, rot: 0 }, { piece: 'sheaf', x: 1.6, z: -0.3, rot: 10 }],
  },
  {
    // The good hat, on its nail.
    id: 'lastrow_hat', place: 'lastrow', w: 3, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'lastrow_hat',
    pieces: [{ piece: 'post_stub', x: 0, z: -1, rot: 0 }, { piece: 'straw_hat', x: 0.02, z: -0.86, y: 1.05, rot: 15 }, { piece: 'candles_a', x: 0.7, z: -0.8, rot: 0, scale: 0.6 }, { piece: 'candles_a', x: -0.75, z: -1, rot: 120, scale: 0.45, lit: false }],
    lights: [{ x: 0.5, y: 1.3, z: -0.5, kind: 'flame', radius: 3.6, strength: 0.8 }],
  },

  // ------------------------------------------------------------------ The Top Field
  {
    // The row. Candles at both ends of it, as if it were laid out.
    id: 'top_row', place: 'topfield', w: 9, d: 4, against: 'wall', required: true, keepClear: true, inscription: 'top_row',
    pieces: [
      { piece: 'candles_b', x: -3.9, z: 1.5, rot: 30 }, { piece: 'candles_b', x: 3.9, z: 1.5, rot: 200 }, { piece: 'candles_c', x: -2.1, z: 1.6, rot: 0 }, { piece: 'candles_c', x: 2.2, z: 1.6, rot: 120 }, { piece: 'poppies', x: 0.6, z: 1.3, rot: 0 },
    ],
    lights: [{ x: 0, y: 2.6, z: 1.6, kind: 'flame', radius: 14, strength: 1.3 }],
  },
  {
    // A chair she never brought up here. He has put it where it would have stood.
    id: 'top_seat', place: 'topfield', w: 4, d: 3.4, against: 'open', required: true, inscription: 'top_window',
    pieces: [{ piece: 'nan_chair', x: 0, z: 0.2, rot: 30 }, { piece: 'cider', x: -0.9, z: 0.5, rot: 40 }],
  },
  {
    // Sheaves enough for one more cart.
    id: 'top_sheaves', place: 'topfield', w: 6, d: 3.4, against: 'wall', required: true, inscription: 'top_sheaves',
    pieces: [{ piece: 'stook', x: -2.1, z: -0.9, rot: 0 }, { piece: 'stook', x: -0.4, z: -1, rot: 176 }, { piece: 'sheaf', x: 1, z: -0.8, rot: 20 }, { piece: 'cart_wheel', x: 2.2, z: -0.8, rot: 0 }],
  },
  {
    // One of the four lamps of the fight.
    id: 'top_arena_lamp', place: 'topfield', w: 3, d: 3, against: 'open', required: true, count: 4, keepClear: true,
    pieces: [{ piece: 'brazier', x: 0, z: 0, rot: 0, scale: 1.4 }, { piece: 'candles_a', x: 0, z: -0.9, rot: 0, scale: 0.6, lit: false }],
    lights: [{ x: 0, y: 2, z: 0, kind: 'flame', radius: 9, strength: 1.5 }],
  },
];
