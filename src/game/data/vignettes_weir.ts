/**
 * The small scenes of the Weir, written like the abbey's (vignettes.ts, docs/ROOMS.md). In every hall as many of the dead are busy as in
 * the abbey's hall of the same kind. Who they were is one table in world/weir.ts: here they go by the abbey's names.
 */
import { TOP, type Vignette } from './vignettes.ts';

export const WEIR_VIGNETTES: readonly Vignette[] = [
  // ------------------------------------------------------------------ The Landing
  {
    // The ferry stage. A bell to ring, a bench to wait on, and a light, so that he would see there was somebody.
    id: 'landing_ferry', place: 'landing', w: 4, d: 3, against: 'wall', required: true, inscription: 'landing_ferry',
    pieces: [
      { piece: 'ferry_bell', x: 1.3, z: -0.9, rot: -12 }, { piece: 'bench', x: -0.6, z: -0.95, rot: 3 },
      { piece: 'crate', x: -1.7, z: 0.2, rot: 14, scale: 0.8 }, { piece: 'oars', x: 0.4, z: -1.3, rot: 0 },
    ],
    lights: [{ x: 1.3, y: 1.6, z: -0.6, kind: 'flame', radius: 4.5, strength: 0.4 }],
  },
  {
    // Still sweeping the river off the step.
    id: 'landing_swept', place: 'landing', w: 5, d: 4, against: 'wall', required: true, keepClear: true,
    pieces: [
      { piece: 'boot_rack', x: 1.5, z: -1.45, rot: 0 }, { piece: 'reeds_a', x: -2.1, z: -1.6, rot: 40, scale: 0.55 },
      { piece: 'sacks', x: -1.5, z: -1.4, rot: 8, scale: 0.8 },
    ],
    figures: [{ kind: 'tallowed', x: -1.5, z: 0.2, rot: 90, clip: 'walk', pace: 3 }],
  },
  {
    // Everything one family owned, in the order they would want it on the other side. One of them is still minding it.
    id: 'landing_left', place: 'landing', w: 7, d: 4, against: 'wall', inscription: 'landing_sam',
    pieces: [
      { piece: 'crate', x: -2.7, z: -1, rot: 4 }, { piece: 'crate', x: -2.65, z: -1, y: TOP.crate, rot: 30, scale: 0.7 }, { piece: 'barrel', x: -1.7, z: -1.1, rot: 0 },
      { piece: 'table', x: 0, z: -1, rot: 2 }, { piece: 'stool', x: -0.4, z: -1, y: TOP.table, rot: 20 }, { piece: 'stool', x: 0.45, z: -0.9, y: TOP.table, rot: 70 },
      { piece: 'sacks', x: 1.8, z: -0.8, rot: -10 }, { piece: 'eel_traps', x: 2.9, z: -1.1, rot: 5, scale: 0.8 },
    ],
    figures: [{ kind: 'tallowed', x: 2.6, z: 1.6, rot: 180, clip: 'idle' }],
  },
  {
    // Boots on a rack to dry, a bench to take them off on. The water has been over both.
    id: 'landing_boots', place: 'landing', w: 4, d: 3, against: 'wall', inscription: 'landing_boots',
    pieces: [{ piece: 'boot_rack', x: 0, z: -1.05, rot: 0 }, { piece: 'bench', x: 0.2, z: 0.1, rot: 176 }, { piece: 'reeds_b', x: 1.6, z: -1.1, rot: 0, scale: 0.6 }],
  },

  // ------------------------------------------------------------------ The Towpath
  {
    // The willow in the middle of the towpath. They cut the height of every flood into it, and then there was one that did not go down.
    id: 'towpath_willow', place: 'towpath', w: 5, d: 5, against: 'open', required: true, keepClear: true, inscription: 'towpath_flood',
    pieces: [
      { piece: 'willow', x: 0, z: 0, rot: 20, scale: 0.92 }, { piece: 'bench', x: 0, z: 1.25, rot: 0 }, { piece: 'bench', x: 1.25, z: 0, rot: 90 },
      { piece: 'reeds_a', x: -1.3, z: -0.8, rot: 0, scale: 0.6 }, { piece: 'wall_lantern', x: 0.3, z: 0.34, rot: 25 },
    ],
    lights: [{ x: 0.6, y: 2.1, z: 0.8, kind: 'flame', radius: 6.5, strength: 0.8 }],
    figures: [{ kind: 'tallowed', x: -2.2, z: 1.9, rot: 130, clip: 'idle' }],
  },
  {
    // Supper for the bargemen, laid out where the boats would stop.
    id: 'towpath_supper', place: 'towpath', w: 5, d: 4, against: 'wall', required: true, inscription: 'towpath_supper',
    pieces: [
      { piece: 'table', x: -0.9, z: 0, rot: 0 }, { piece: 'table', x: 0.95, z: 0.05, rot: 2 }, { piece: 'bench', x: -0.95, z: -0.95, rot: 0 }, { piece: 'bench', x: 0.95, z: -0.95, rot: 0 },
      { piece: 'bench', x: -0.95, z: 0.95, rot: 180 }, { piece: 'barrel', x: 2.1, z: -1.2, rot: 0 },
      { piece: 'candles_a', x: 0.1, z: 0, y: TOP.table, rot: 75, scale: 0.6 }, { piece: 'candles_a', x: 1.4, z: -0.1, y: TOP.table, rot: 190, scale: 0.5, lit: false },
    ],
    lights: [{ x: 0, y: 1.6, z: 0.1, kind: 'flame', radius: 6, strength: 0.9 }],
    figures: [{ kind: 'tallowed', x: -2, z: 1.5, rot: 120, clip: 'idle' }],
  },
  {
    // The washing. It has been wet for eleven years, and somebody still feels it every morning.
    id: 'towpath_washing', place: 'towpath', w: 6, d: 3, against: 'wall', inscription: 'towpath_wash',
    pieces: [{ piece: 'washing', x: -0.4, z: -0.8, rot: 3 }, { piece: 'barrel', x: 2.3, z: -0.6, rot: 0, scale: 0.9 }, { piece: 'bench', x: -1.2, z: 0.5, rot: -6 }],
    figures: [{ kind: 'tallowed', x: -2.3, z: 0, rot: 90, clip: 'walk', pace: 3.2 }],
  },
  {
    // The way to the wheel, shut with the first of her sluices. A brazier for each lamp.
    id: 'towpath_last_door', place: 'towpath', w: 8, d: 5, against: 'wall', required: true, keepClear: true,
    pieces: [
      { piece: 'gateway', x: 0, z: -2.5, rot: 0, lit: false }, { piece: 'sluice_gate', x: 0, z: -2.5, rot: 0 },
      { piece: 'brazier', x: -2.6, z: -0.6, rot: 0, lit: false }, { piece: 'brazier', x: 0, z: 0.9, rot: 0, lit: false }, { piece: 'brazier', x: 2.6, z: -0.6, rot: 0, lit: false },
      { piece: 'reeds_b', x: -3.5, z: -2, rot: 10, scale: 0.7 }, { piece: 'reeds_a', x: 3.5, z: -2, rot: 60, scale: 0.7 },
    ],
    lights: [{ x: 0, y: 2, z: -4, kind: 'night', radius: 5, strength: 0.6 }],
  },

  // ------------------------------------------------------------------ The Net Loft
  {
    // Left burning for the ninth boat.
    id: 'nets_lamp', place: 'nets', w: 6, d: 5, against: 'wall', required: true, keepClear: true, inscription: 'nets_lamp',
    pieces: [
      { piece: 'vigil_lamp', x: 0, z: 0, rot: 0, lit: false }, { piece: 'sluice', x: -2.2, z: -2.1, rot: 6 }, { piece: 'net_floats', x: 2.4, z: -1.95, rot: 0 },
      { piece: 'oars', x: 0.4, z: -2.35, rot: 0 }, { piece: 'reeds_a', x: -3.4, z: -2.1, rot: 0, scale: 0.6 },
    ],
    lights: [{ x: 0, y: 3, z: -1.2, kind: 'night', radius: 6, strength: 0.6 }],
  },
  {
    // The long net, the one for the whole river. She keeps asking for it finer.
    id: 'nets_long', place: 'nets', w: 9, d: 4, against: 'open', required: true, inscription: 'nets_mend',
    pieces: [
      { piece: 'net_rack', x: -3.3, z: 0, rot: 90 }, { piece: 'table', x: -1, z: 0, rot: 90 }, { piece: 'net_rack', x: 0.95, z: -0.6, rot: 4 }, { piece: 'net_rack', x: 0.95, z: 0.85, rot: -3 },
      { piece: 'net_floats', x: 3.2, z: -0.7, rot: 6 }, { piece: 'crate', x: 3.25, z: 0.6, rot: -9 }, { piece: 'candles_a', x: -1, z: 0.4, y: TOP.table, rot: 0, scale: 0.6 },
    ],
    lights: [{ x: -1, y: 1.5, z: 0.4, kind: 'flame', radius: 7, strength: 1.1 }],
    figures: [{ kind: 'chandler', x: -3.2, z: 1.7, rot: 180, clip: 'attack' }, { kind: 'chandler', x: 1, z: -1.65, rot: 0, clip: 'idle' }, { kind: 'tallowed', x: 2.3, z: 1.6, rot: 90, clip: 'walk', pace: 2 }],
  },
  {
    // A cap out of the river, dried and brushed. Not the right one. They kept it in case somebody else was asking.
    id: 'nets_catch', place: 'nets', w: 4, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'nets_catch',
    pieces: [{ piece: 'table', x: 0, z: -0.95, rot: 0, scale: 0.8 }, { piece: 'boy_cap', x: 0.05, z: -0.95, y: 0.64, rot: 20 }, { piece: 'candles_a', x: -0.5, z: -1, y: 0.64, rot: 0, scale: 0.45 }, { piece: 'net_floats', x: 1.4, z: -1, rot: 60, scale: 0.7 }],
    lights: [{ x: -0.3, y: 1.3, z: -0.6, kind: 'flame', radius: 3.8, strength: 0.7 }],
  },
  {
    // The glass floats, sorted for a girl who liked the green ones.
    id: 'nets_floats', place: 'nets', w: 10, d: 2.4, against: 'wall', inscription: 'nets_floats',
    pieces: [
      { piece: 'net_floats', x: -4, z: -0.6, rot: 0 }, { piece: 'net_floats', x: -2.4, z: -0.6, rot: 90, scale: 0.85 }, { piece: 'net_floats', x: -1, z: -0.65, rot: 180, scale: 0.7 },
      { piece: 'net_floats', x: 0.2, z: -0.7, rot: 30, scale: 0.55 }, { piece: 'net_rack', x: 2.6, z: -0.6, rot: 0 }, { piece: 'crate', x: 4.3, z: -0.6, rot: 7 }, { piece: 'candles_b', x: 4.3, z: -0.6, y: TOP.crate, rot: 0, scale: 0.6 },
    ],
    lights: [{ x: 4.1, y: 1.4, z: -0.2, kind: 'flame', radius: 5, strength: 0.7 }],
    figures: [{ kind: 'tallowed', x: 1.4, z: 0.5, rot: 180, clip: 'idle' }],
  },
  {
    // Eight boats turned over for the winter, and the place where the ninth goes.
    id: 'nets_boats', place: 'nets', w: 5, d: 4, against: 'wall', inscription: 'nets_count',
    pieces: [{ piece: 'hull', x: 0, z: -0.9, rot: 3 }, { piece: 'oars', x: -1.6, z: -1.9, rot: 0 }, { piece: 'ferry_lantern', x: 2.2, z: 0.6, rot: 0, lit: false }],
    figures: [{ kind: 'chandler', x: -2, z: 0.7, rot: 90, clip: 'idle' }],
  },

  // ------------------------------------------------------------------ The Eel House
  {
    // The lamp for the night catch, with the traps set round it as they were that evening.
    id: 'eels_lamp', place: 'eels', w: 7.6, d: 7.6, against: 'open', required: true, keepClear: true, inscription: 'eels_lamp',
    pieces: [
      { piece: 'vigil_lamp', x: 0, z: 0, rot: 0, lit: false }, { piece: 'sluice', x: -2.4, z: -2.6, rot: 0 }, { piece: 'eel_traps', x: 2.6, z: -2.7, rot: -8 }, { piece: 'eel_traps', x: -3, z: 2.4, rot: 82, scale: 0.85 },
      { piece: 'hatch', x: 2.7, z: 2.3, rot: 0 }, { piece: 'candles_a', x: 3.3, z: -1.6, rot: 0, scale: 0.6 }, { piece: 'candles_a', x: -3.3, z: 0.9, rot: 90, scale: 0.6 },
    ],
    lights: [{ x: 1, y: 1.2, z: 0, kind: 'flame', radius: 6, strength: 0.5 }],
  },
  {
    // Alderman. He was only ever going to be looked at.
    id: 'eels_alderman', place: 'eels', w: 6, d: 6, against: 'open', required: true, inscription: 'eels_big',
    pieces: [{ piece: 'eel_tank', x: 0, z: -0.3, rot: 7, scale: 1.4 }, { piece: 'bench', x: 0.3, z: -2.1, rot: 6 }, { piece: 'sacks', x: -2.1, z: -1.5, rot: 70, scale: 0.8 }],
    lights: [{ x: 0, y: 1.5, z: 0, kind: 'night', radius: 5, strength: 0.8 }],
    figures: [{ kind: 'tollman', x: 0, z: 2.4, rot: 180, clip: 'idle' }],
  },
  {
    // The windlass wants four. There are three, and each of them is waiting for the fourth.
    id: 'eels_windlass', place: 'eels', w: 6, d: 5, against: 'wall', inscription: 'eels_wind',
    pieces: [{ piece: 'windlass', x: 0, z: -0.6, rot: 0 }, { piece: 'hatch', x: 0, z: -1.7, rot: 0 }, { piece: 'chain', x: 0, z: -1.7, rot: 0, y: 1.2 }, { piece: 'barrel', x: 2.4, z: -1.9, rot: 0, scale: 0.8 }, { piece: 'wall_lantern', x: -2.4, z: -2.45, rot: 0 }],
    lights: [{ x: -2.3, y: 2, z: -1.9, kind: 'flame', radius: 5.5, strength: 0.9 }],
    figures: [{ kind: 'tallowed', x: -1.4, z: 0.5, rot: 150, clip: 'idle' }, { kind: 'tallowed', x: 1.4, z: 0.5, rot: 210, clip: 'idle' }, { kind: 'tallowed', x: 1.6, z: -1.1, rot: 270, clip: 'idle' }],
  },
  {
    // Where the dogs got what was left. Nobody has been round with the bucket.
    id: 'eels_dogs', place: 'eels', w: 5, d: 4, against: 'wall', required: true, inscription: 'eels_fed',
    pieces: [{ piece: 'sacks', x: -1.2, z: -1.2, rot: 5 }, { piece: 'bones', x: 0.7, z: -0.7, rot: 30, scale: 0.7 }, { piece: 'bones', x: 1.6, z: -0.2, rot: 140, scale: 0.6 }, { piece: 'barrel', x: 0.9, z: -1.6, rot: 0, scale: 0.8 }],
    figures: [{ kind: 'hound', x: 1.9, z: 0.9, rot: 200, clip: 'circle' }, { kind: 'hound', x: -0.9, z: 1.2, rot: 90, clip: 'circle' }],
  },
  {
    // Three tanks in order of size, lids on, and one feeding them that has nothing in the bucket.
    id: 'eels_tanks', place: 'eels', w: 7, d: 3, against: 'wall', inscription: 'eels_lids',
    pieces: [{ piece: 'eel_tank', x: -2, z: -0.6, rot: 0 }, { piece: 'eel_tank', x: 0.6, z: -0.7, rot: 2, scale: 0.85 }, { piece: 'eel_tank', x: 2.7, z: -0.8, rot: -3, scale: 0.65 }],
    lights: [{ x: -0.2, y: 1.5, z: 0, kind: 'night', radius: 6, strength: 0.7 }],
    figures: [{ kind: 'chandler', x: 0.2, z: 0.9, rot: 180, clip: 'attack' }],
  },
  {
    // The eel man's hut, open to the tank. He lived by himself, and had company on the days there was no school.
    id: 'eels_hut', place: 'eels', w: 4, d: 5, against: 'wall', required: true, keepClear: true, inscription: 'eels_hut',
    pieces: [
      { piece: 'cupboard', x: 1.05, z: -2.05, rot: 0 }, { piece: 'eel_traps', x: -0.95, z: -2, rot: 4, scale: 0.7 }, { piece: 'bench', x: 1.6, z: 1, rot: -90 }, { piece: 'sacks', x: 1.6, z: 0.55, y: TOP.bench, rot: 90, scale: 0.4 },
      { piece: 'table', x: 0.95, z: -0.7, rot: 90, scale: 0.8 }, { piece: 'candles_a', x: 0.95, z: -1.1, y: 0.64, rot: 40, scale: 0.55 },
      { piece: 'stool', x: 0.05, z: -1.05, rot: 20 }, { piece: 'stool', x: 0.05, z: -0.3, rot: 70, scale: 0.68 },
    ],
    lights: [{ x: 0.7, y: 1.5, z: -0.9, kind: 'flame', radius: 4.5, strength: 0.9 }],
  },

  // ------------------------------------------------------------------ The Drowned Lane
  {
    // The whole lane, out on the step at the end with what they could carry, waiting for the ferry. It takes six.
    id: 'lane_lamp', place: 'lane', w: 11, d: 13, against: 'wall', required: true, inscription: 'lane_lamp',
    pieces: [
      { piece: 'cottage_b', x: -4, z: -6.5, rot: 0 }, { piece: 'cottage_c', x: -2, z: -6.5, rot: 0 }, { piece: 'cottage_a', x: 0, z: -6.5, rot: 0 }, { piece: 'cottage_c', x: 2, z: -6.5, rot: 0 }, { piece: 'cottage_b', x: 4, z: -6.5, rot: 0 },
      { piece: 'vigil_lamp', x: 0, z: -4, rot: 0, lit: false }, { piece: 'sluice', x: -2.7, z: -4.6, rot: 25 },
      { piece: 'crate', x: 2.7, z: -4.9, rot: 9 }, { piece: 'crate', x: 2.7, z: -4.9, y: TOP.crate, rot: 32, scale: 0.75 }, { piece: 'sacks', x: -4.2, z: -1.4, rot: 80 },
      { piece: 'table', x: 4.3, z: -0.8, rot: 86 }, { piece: 'barrel', x: 4.4, z: 1.4, rot: 0 }, { piece: 'bench', x: -4.2, z: 1.6, rot: 92 }, { piece: 'hull', x: 4, z: 4.6, rot: 84, scale: 0.85 }, { piece: 'sacks', x: -4.1, z: 4.2, rot: 95, scale: 0.9 },
    ],
    lights: [{ x: 0, y: 4, z: -3.5, kind: 'night', radius: 9, strength: 0.8 }],
    figures: [
      { kind: 'tallowed', x: -1.3, z: -0.2, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 1.2, z: 0, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -1.4, z: 1.3, rot: 176, clip: 'idle' }, { kind: 'tallowed', x: 1.4, z: 1.4, rot: 184, clip: 'idle' },
      { kind: 'tallowed', x: -1.2, z: 2.8, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 1.3, z: 2.9, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -1.4, z: 4.4, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 1.5, z: 4.6, rot: 0, clip: 'idle' },
    ],
  },
  {
    // Somebody knocking. The door has been open the whole time.
    id: 'lane_door', place: 'lane', w: 5, d: 3.6, against: 'wall', required: true, inscription: 'lane_door',
    pieces: [{ piece: 'cottage_c', x: 0, z: -1.8, rot: 0 }, { piece: 'sacks', x: 1.6, z: -1.2, rot: 0, scale: 0.8 }, { piece: 'barrel', x: -1.7, z: -1.2, rot: 0, scale: 0.9 }],
    figures: [{ kind: 'tallowed', x: 0, z: -0.8, rot: 180, clip: 'attack' }],
  },
  {
    // The one lit window in the lane, with the milk put out on the sill.
    id: 'lane_milk', place: 'lane', w: 6, d: 3.6, against: 'wall', required: true, keepClear: true, inscription: 'lane_milk',
    pieces: [
      { piece: 'cottage_b', x: -2, z: -1.8, rot: 0 }, { piece: 'cottage_c', x: 0, z: -1.8, rot: 0 }, { piece: 'cottage_b', x: 2, z: -1.8, rot: 0 }, { piece: 'wall_lantern', x: 1, z: -1.76, rot: 0 },
      { piece: 'bench', x: -1.9, z: -1.2, rot: 0 }, { piece: 'candles_a', x: -1.9, z: -1.2, y: TOP.bench, rot: 0, scale: 0.6 }, { piece: 'reeds_a', x: 2.6, z: -1.3, rot: 0, scale: 0.5 },
    ],
    lights: [{ x: 0.4, y: 1.8, z: -0.8, kind: 'flame', radius: 5.5, strength: 1.2 }],
  },
  {
    // They left it tidy for the river: chairs on the table, table on the bench.
    id: 'lane_chairs', place: 'lane', w: 6, d: 4, against: 'open', inscription: 'lane_chair',
    pieces: [
      { piece: 'table', x: -1, z: 0, rot: 8 }, { piece: 'stool', x: -1.4, z: 0.1, y: TOP.table, rot: 0 }, { piece: 'stool', x: -0.6, z: -0.05, y: TOP.table, rot: 40 }, { piece: 'cupboard', x: 1.4, z: -0.6, rot: 14 },
      { piece: 'crate', x: 1.6, z: 0.8, rot: 20 }, { piece: 'candles_c', x: 1.6, z: 0.8, y: TOP.crate, rot: 0, scale: 0.6, lit: false },
    ],
    figures: [{ kind: 'tallowed', x: -2.5, z: -1.2, rot: 90, clip: 'idle' }, { kind: 'tallowed', x: 2.5, z: 1.6, rot: 230, clip: 'idle' }],
  },
  {
    // A dog on somebody's step. Not their dog.
    id: 'lane_dog', place: 'lane', w: 3, d: 2.6, against: 'wall',
    pieces: [{ piece: 'cottage_c', x: 0, z: -1.3, rot: 0 }, { piece: 'bones', x: 0.9, z: 0.1, rot: 40, scale: 0.6 }],
    figures: [{ kind: 'hound', x: 0.2, z: 0.7, rot: 180, clip: 'idle' }],
  },
  {
    // The school porch. Coats on the rail (weir.ts hangs them), and one cap that came by water when it had been told not to.
    id: 'lane_cap', place: 'lane', w: 4, d: 4, against: 'wall', required: true, keepClear: true, inscription: 'lane_cap',
    pieces: [
      { piece: 'cottage_a', x: 1, z: -2, rot: 0 }, { piece: 'post_low', x: -0.45, z: -1.4, rot: 0 }, { piece: 'boy_cap', x: -0.45, z: -1.4, y: 0.93, rot: 20 },
      { piece: 'bench', x: 1.05, z: -1.1, rot: 0, scale: 0.75 }, { piece: 'candles_a', x: 1.5, z: -1.1, y: 0.34, rot: 0, scale: 0.5 },
    ],
    lights: [{ x: 0.6, y: 1.5, z: -0.8, kind: 'flame', radius: 4.2, strength: 0.9 }, { x: -0.45, y: 0.5, z: -1, kind: 'night', radius: 1.6, strength: 1 }],
  },

  // ------------------------------------------------------------------ The Race
  {
    // The free Chrism. The bargemen left one for whoever had to go and ask her.
    id: 'race_chrism', place: 'race', w: 4, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'race_past',
    pieces: [{ piece: 'table', x: 0, z: -0.8, rot: 0 }, { piece: 'chest_open', x: 0.2, z: -0.8, y: TOP.table, rot: 0, scale: 0.5 }, { piece: 'candles_a', x: -0.6, z: -0.75, y: TOP.table, rot: 0, scale: 0.6 }],
    lights: [{ x: -0.5, y: 1.4, z: -0.5, kind: 'flame', radius: 4, strength: 0.8 }],
  },
  {
    // Shut one. Shut two.
    id: 'race_shut', place: 'race', w: 5, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'race_shut',
    pieces: [{ piece: 'sluice', x: -1.4, z: -1, rot: 0 }, { piece: 'sluice', x: 1.2, z: -1, rot: 0 }],
    lights: [{ x: 0, y: 2.6, z: -0.6, kind: 'night', radius: 4, strength: 0.5 }],
  },
  {
    // The cap, on a nail, at the height of a boy. Somebody dries it.
    id: 'race_hat', place: 'race', w: 3, d: 3, against: 'wall', required: true, keepClear: true, inscription: 'race_hat',
    pieces: [{ piece: 'post_low', x: 0, z: -1, rot: 0 }, { piece: 'boy_cap', x: 0, z: -1, y: 0.93, rot: 15 }, { piece: 'candles_a', x: 0.7, z: -0.8, rot: 0, scale: 0.6 }, { piece: 'candles_a', x: -0.75, z: -1, rot: 120, scale: 0.45, lit: false }],
    lights: [{ x: 0.5, y: 1.3, z: -0.5, kind: 'flame', radius: 3.6, strength: 0.8 }],
  },

  // ------------------------------------------------------------------ The Wheelhouse
  {
    // The great wheel, in the river behind its wall. It has not ground anything in eleven years, and it has not stopped.
    id: 'wheel_wheel', place: 'wheelhouse', w: 9, d: 4, against: 'wall', required: true, keepClear: true, inscription: 'wheel_flour',
    pieces: [
      { piece: 'mill_gear', x: 0, z: -0.9, rot: 0 }, { piece: 'sluice', x: -3.2, z: -1.1, rot: 0 }, { piece: 'sluice', x: 3.2, z: -1.1, rot: 0 },
      { piece: 'candles_b', x: -1.8, z: -0.7, rot: 30 }, { piece: 'candles_b', x: 1.8, z: -0.7, rot: 200 }, { piece: 'candles_c', x: -1.4, z: 0.3, rot: 0 }, { piece: 'candles_c', x: 1.5, z: 0.2, rot: 120 },
    ],
    lights: [{ x: 0, y: 3.4, z: 0.4, kind: 'flame', radius: 16, strength: 1.9 }],
  },
  {
    // The stone she sits at, and does not sit.
    id: 'wheel_stone', place: 'wheelhouse', w: 4, d: 3.4, against: 'open', required: true, inscription: 'wheel_face',
    pieces: [{ piece: 'millstone', x: 0, z: 0.2, rot: 0 }, { piece: 'stool', x: -1.1, z: 0.6, rot: 40 }, { piece: 'candles_a', x: 0.2, z: 0.1, y: 0.42, rot: 0, scale: 0.6, lit: false }],
  },
  {
    // Flour for eleven winters, sewn up and never sent for.
    id: 'wheel_sacks', place: 'wheelhouse', w: 6, d: 3.4, against: 'wall', required: true, inscription: 'wheel_height',
    pieces: [{ piece: 'sacks', x: -2.1, z: -1.1, rot: 0 }, { piece: 'sacks', x: -0.5, z: -1.15, rot: 176 }, { piece: 'sacks', x: -1.3, z: -1.2, y: 0.55, rot: 8, scale: 0.9 }, { piece: 'crate', x: 1.4, z: -1, rot: 20 }, { piece: 'millstone', x: 2.4, z: -0.6, rot: 0, scale: 0.8 }],
  },
  {
    // One of the four lamps of the fight.
    id: 'wheel_arena_lamp', place: 'wheelhouse', w: 3, d: 3, against: 'open', required: true, count: 4, keepClear: true,
    pieces: [{ piece: 'brazier', x: 0, z: 0, rot: 0, scale: 1.4 }, { piece: 'candles_a', x: 0, z: -0.9, rot: 0, scale: 0.6, lit: false }],
    lights: [{ x: 0, y: 2, z: 0, kind: 'flame', radius: 9, strength: 1.5 }],
  },
];
