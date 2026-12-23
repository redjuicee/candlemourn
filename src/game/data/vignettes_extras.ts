/**
 * The scenes of the rooms that are only there on some nights (data/extras.ts; docs/ROOMS.md, "Rooms one has not seen"). Each fills a room of
 * 8 by 8 metres: the back wall is at z -4 and the camera sees the one at x -4 as well, the doorway is in the middle of the side at z 4, so the
 * two near sides get nothing tall. What is made in code and not by a kit is put there by fx/places/extras.ts, and is `solid` in here.
 */
import type { Vignette } from './vignettes.ts';

export const EXTRA_VIGNETTES: readonly Vignette[] = [
  {
    // Five beds made, one turned down. The window will not stay shut by itself.
    id: 'infirmary', place: 'pouring', w: 8, d: 8, against: 'wall',
    pieces: [
      { piece: 'wall_arch', x: 1, z: -4, rot: 0 },
      { piece: 'stool', x: -2.05, z: -3.3, rot: 10 }, { piece: 'candles_a', x: -2.05, z: -3.3, y: 0.45, rot: 40, scale: 0.55 },
      { piece: 'stool', x: -3.4, z: 1.15, rot: 30 }, { piece: 'crate', x: 3.45, z: 3.4, rot: 8, scale: 0.8 },
      { piece: 'candles_b', x: 3.45, z: 3.4, y: 0.6, rot: 80, scale: 0.6 },
    ],
    lights: [{ x: -1.9, y: 1.2, z: -2.9, kind: 'flame', radius: 5, strength: 0.7 }, { x: 1, y: 2.6, z: -3.2, kind: 'night', radius: 6, strength: 1.1 }, { x: 3.2, y: 1.2, z: 3, kind: 'flame', radius: 4.5, strength: 0.55 }],
    figures: [{ kind: 'tallowed', x: -1.6, z: 0.9, rot: 230, clip: 'idle' }, { kind: 'tallowed', x: 0.6, z: 1.6, rot: 180, clip: 'walk', pace: 2.4 }, { kind: 'tallowed', x: 2.3, z: 0.6, rot: 160, clip: 'idle' }],
  },
  {
    // A year of candles hung up to dry over the floor, on one rope.
    id: 'loft', place: 'pouring', w: 8, d: 8, against: 'wall',
    pieces: [
      { piece: 'mould_rack', x: -3.4, z: -2.2, rot: 90 }, { piece: 'mould_rack', x: -3.4, z: -0.2, rot: 88 },
      { piece: 'mould_rack', x: -1.2, z: -3.5, rot: 0 }, { piece: 'crate', x: -3.3, z: 2.2, rot: 10 }, { piece: 'crate', x: -3.4, z: 3.2, rot: -6, scale: 0.9 },
      { piece: 'candles_b', x: -3.3, z: 2.2, y: 0.7, rot: 0, scale: 0.6, lit: false }, { piece: 'candles_a', x: 3.4, z: -3.3, rot: 20, scale: 0.8 },
      { piece: 'barrel', x: 3.5, z: 3.4, rot: 0, scale: 0.9 },
    ],
    lights: [{ x: 3, y: 1.3, z: -2.9, kind: 'flame', radius: 6, strength: 0.9 }, { x: 0, y: 1.2, z: 0.2, kind: 'wax', radius: 5, strength: 0.7 }],
    figures: [{ kind: 'chandler', x: 0.1, z: -0.7, rot: 0, clip: 'idle' }, { kind: 'tallowed', x: -1, z: 0.7, rot: 60, clip: 'idle' }, { kind: 'tallowed', x: 0.9, z: 0.9, rot: 200, clip: 'idle' }, { kind: 'tallowed', x: -0.4, z: 1.6, rot: 150, clip: 'idle' }],
  },
  {
    // Three tanks, and the baskets that were to go to market on the Thursday.
    id: 'eelhouse', place: 'pouring', w: 8, d: 8, against: 'wall',
    pieces: [
      { piece: 'eel_tank', x: -3.2, z: -1.9, rot: 90 }, { piece: 'eel_tank', x: -3.2, z: 0.9, rot: 90 }, { piece: 'eel_traps', x: -0.75, z: -3.35, rot: 0 }, { piece: 'eel_traps', x: 0.75, z: -3.35, rot: 180 },
      { piece: 'barrel', x: 2.7, z: -3.4, rot: 0 }, { piece: 'barrel', x: 3.5, z: -3.1, rot: 0, scale: 0.85 }, { piece: 'oars', x: -2.6, z: -3.85, rot: 0 }, { piece: 'crate', x: 3.45, z: 3.3, rot: 5, scale: 0.9 },
      { piece: 'candles_a', x: 2.7, z: -3.4, y: 0.9, rot: 0, scale: 0.6 },
    ],
    lights: [{ x: 2.5, y: 1.6, z: -2.8, kind: 'flame', radius: 6, strength: 0.9 }, { x: -2.6, y: 1.2, z: -0.4, kind: 'night', radius: 4.5, strength: 0.7 }],
    figures: [{ kind: 'chandler', x: -1.6, z: -0.6, rot: 270, clip: 'idle' }, { kind: 'tallowed', x: 1.5, z: -0.4, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 2.3, z: 1.1, rot: 200, clip: 'idle' }, { kind: 'tallowed', x: 0.4, z: 1.4, rot: 180, clip: 'idle' }],
  },
  {
    // The paddle that lets the top water into the lock. Nobody has been told to, for eleven years.
    id: 'lockhouse', place: 'pouring', w: 8, d: 8, against: 'wall',
    pieces: [
      { piece: 'windlass', x: 0, z: -3.2, rot: 0 }, { piece: 'sluice', x: -2.2, z: -3.6, rot: 0 }, { piece: 'sluice', x: 2.2, z: -3.6, rot: 0 }, { piece: 'boot_rack', x: -3.5, z: 0.4, rot: 90 },
      { piece: 'net_rack', x: -3.5, z: -1.9, rot: 90 }, { piece: 'barrel', x: 3.5, z: 3.4, rot: 0, scale: 0.8 }, { piece: 'ferry_lantern', x: 3.4, z: -2.6, rot: -40 },
    ],
    lights: [{ x: 3.2, y: 1.7, z: -2.4, kind: 'flame', radius: 6.5, strength: 1 }, { x: -2, y: 1.6, z: -3, kind: 'night', radius: 5, strength: 0.7 }],
    figures: [{ kind: 'tallowed', x: -1.5, z: 0.3, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 0.2, z: 0.8, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 1.7, z: 0.2, rot: 180, clip: 'idle' }, { kind: 'chandler', x: -0.4, z: 2.1, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 1.2, z: 2.0, rot: 180, clip: 'idle' }],
  },
  {
    // They are still threshing the same sheaf. The chaff lies a foot deep, and it is as dry as paper.
    id: 'chaff', place: 'pouring', w: 8, d: 8, against: 'wall',
    pieces: [
      { piece: 'winnower', x: -2.6, z: -3.3, rot: 8 }, { piece: 'tools_rack', x: 1.4, z: -3.75, rot: 0 }, { piece: 'corn_sacks', x: 3.3, z: -3.2, rot: -20 }, { piece: 'corn_sacks', x: 3.3, z: 3.3, rot: 100, scale: 0.9 },
      { piece: 'stake_lantern', x: -2.9, z: -0.4, rot: 90 }, { piece: 'sheaf', x: 0.6, z: 0.2, rot: 30 }, { piece: 'ladder', x: -3.85, z: 2.3, rot: 90 },
    ],
    lights: [{ x: -2.6, y: 1.4, z: -0.3, kind: 'flame', radius: 6.5, strength: 1 }],
    figures: [{ kind: 'tallowed', x: 0.6, z: -1.2, rot: 0, clip: 'attack' }, { kind: 'tallowed', x: 1.9, z: 0.5, rot: 270, clip: 'attack' }, { kind: 'tallowed', x: -0.7, z: 0.6, rot: 90, clip: 'attack' }, { kind: 'tallowed', x: 0.7, z: 1.6, rot: 180, clip: 'attack' }],
  },
  {
    // The well the reapers drank at. They lay down round it to wait for their turn.
    id: 'wellhouse', place: 'pouring', w: 8, d: 8, against: 'wall',
    pieces: [
      { piece: 'trough', x: -3.35, z: -1.2, rot: 90 }, { piece: 'cider', x: -3.3, z: 1.2, rot: 0 }, { piece: 'cider', x: -3.5, z: 1.9, rot: 60 }, { piece: 'plates', x: -3.3, z: 2.9, rot: 0 },
      { piece: 'poppies', x: 3.2, z: -3.2, rot: 0 }, { piece: 'grass_tuft', x: 1.7, z: -3.4, rot: 0 }, { piece: 'grass_tuft', x: -1.4, z: -3.5, rot: 70 }, { piece: 'stake_lantern', x: 2.5, z: -2.6, rot: 0 },
    ],
    lights: [{ x: 2.3, y: 1.4, z: -2.3, kind: 'flame', radius: 6, strength: 0.9 }, { x: 0, y: 1.6, z: -1.2, kind: 'night', radius: 4.5, strength: 0.7 }],
  },
  {
    // The whole river on one floor, painted by the top class. One may walk on it with clean feet.
    id: 'maproom', place: 'pouring', w: 8, d: 8, against: 'wall',
    pieces: [
      { piece: 'blackboard', x: -2.2, z: -3.5, rot: 0 }, { piece: 'globe', x: 1.3, z: -3.4, rot: 0 }, { piece: 'high_desk', x: 2.9, z: -3.3, rot: 0 }, { piece: 'low_bench', x: -3.6, z: 0.2, rot: 90 }, { piece: 'low_bench', x: -3.6, z: 1.8, rot: 90 },
      { piece: 'candles_a', x: 2.9, z: -3.3, y: 1, rot: 0, scale: 0.5 },
    ],
    lights: [{ x: 2.6, y: 1.9, z: -2.7, kind: 'flame', radius: 6.5, strength: 1 }, { x: 0, y: 3, z: 0.4, kind: 'night', radius: 6, strength: 0.6 }],
    figures: [{ kind: 'tallowed', x: -1, z: 0.4, rot: 200, clip: 'idle' }, { kind: 'tallowed', x: 1.5, z: 0.7, rot: 150, clip: 'idle' }, { kind: 'chandler', x: 0.4, z: 2.9, rot: 180, clip: 'idle' }],
  },
  {
    // Benches in rows, and a harmonium that knows five hymns and one that is not a hymn.
    id: 'music', place: 'pouring', w: 8, d: 8, against: 'wall',
    pieces: [
      { piece: 'low_bench', x: -1.9, z: 0.1, rot: 180 }, { piece: 'low_bench', x: 1.9, z: 0.1, rot: 180 }, { piece: 'low_bench', x: -1.9, z: 1.7, rot: 180 }, { piece: 'low_bench', x: 1.9, z: 1.7, rot: 180 },
      { piece: 'teacher_chair', x: 1.6, z: -2.9, rot: 200 }, { piece: 'slate_pile', x: 3.4, z: -3.4, rot: 10 },
    ],
    lights: [{ x: -0.6, y: 1.8, z: -2.9, kind: 'flame', radius: 6.5, strength: 1.05 }],
    figures: [{ kind: 'tallowed', x: -2.2, z: 0.75, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -1.3, z: 0.75, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 2.1, z: 0.75, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: -1.7, z: 2.35, rot: 180, clip: 'idle' }, { kind: 'chandler', x: 1.8, z: 2.35, rot: 180, clip: 'idle' }],
  },
  {
    // The chapel for whoever could not get through the snow to the church. The water has frozen in the font.
    id: 'font', place: 'pouring', w: 8, d: 8, against: 'wall',
    pieces: [
      { piece: 'bench', x: -2.05, z: 0.65, rot: 180 }, { piece: 'bench', x: 2.05, z: 0.65, rot: 180 }, { piece: 'bench', x: -2.05, z: 2.5, rot: 180 }, { piece: 'bench', x: 2.05, z: 2.5, rot: 180 },
      { piece: 'lectern', x: -2.2, z: -2.6, rot: 25 }, { piece: 'candelabrum', x: 2.2, z: -3.1, rot: 0 }, { piece: 'candles_b', x: -3.3, z: -3.3, rot: 0, scale: 0.8 }, { piece: 'snow_heap', x: 3.3, z: -3.5, rot: 0, scale: 0.7 },
    ],
    lights: [{ x: 2, y: 1.9, z: -2.7, kind: 'flame', radius: 6.5, strength: 1 }, { x: -3, y: 1.1, z: -2.9, kind: 'flame', radius: 4.5, strength: 0.6 }, { x: 0, y: 2, z: -1.3, kind: 'night', radius: 4, strength: 0.8 }],
    figures: [{ kind: 'tallowed', x: -2.05, z: 1.6, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 1.6, z: 1.6, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 2.5, z: 1.6, rot: 180, clip: 'idle' }, { kind: 'chandler', x: -1.7, z: 3.3, rot: 180, clip: 'idle' }],
  },
  {
    // The whole Round's wood for the winter, behind one peg.
    id: 'woodshed', place: 'pouring', w: 8, d: 8, against: 'wall',
    pieces: [
      { piece: 'log_pile', x: -3.5, z: -1.4, rot: 90 }, { piece: 'log_pile', x: -3.5, z: 0.6, rot: 90 }, { piece: 'sledge', x: -3.2, z: 2.8, rot: 60 }, { piece: 'broom', x: -2.9, z: -3.8, rot: 0 },
      { piece: 'snow_lantern', x: 3.4, z: -2.6, rot: 0 }, { piece: 'log_pile', x: 3.5, z: 2.6, rot: 90, scale: 0.8 },
    ],
    lights: [{ x: 3, y: 1.2, z: -2.3, kind: 'flame', radius: 6.5, strength: 1 }],
    figures: [{ kind: 'tallowed', x: -0.9, z: -0.4, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 0.6, z: -0.2, rot: 180, clip: 'idle' }, { kind: 'chandler', x: -0.1, z: 1.3, rot: 180, clip: 'idle' }, { kind: 'tallowed', x: 1.1, z: 1.7, rot: 180, clip: 'idle' }],
  },
];
/** What is made in code and is in the way of a body: by scene, x, z, half width, half depth (0: a circle), turned by degrees. */
export const EXTRA_SOLIDS: Readonly<Record<string, readonly (readonly [number, number, number, number, number])[]>> = {
  infirmary: [[-3.1, -2.75, 0.48, 1.02, 0], [-0.95, -2.75, 0.48, 1.02, 0], [3.1, -2.75, 0.48, 1.02, 0], [-2.75, 0.2, 0.48, 1.02, 90], [-2.75, 2.3, 0.48, 1.02, 90]],
  loft: [[2.6, -3.55, 0.12, 0, 0]],
  wellhouse: [[0, -1.35, 0.85, 0, 0]],
  music: [[-1, -3.3, 0.75, 0.38, 0]],
  font: [[0, -1.35, 0.55, 0, 0]],
  woodshed: [[0, -3.25, 1.5, 0.6, 0]],
};
