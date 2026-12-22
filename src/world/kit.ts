/** What the generator knows about the kit in docs/ART.md: names, and which pieces are in the way of a body. */
export const PIECES = [
  'floor_a', 'floor_b', 'floor_c', 'floor_grate',
  'wall_a', 'wall_b', 'wall_c', 'wall_low', 'wall_arch', 'wall_niches',
  'corner', 'corner_low', 'pillar', 'pillar_broken', 'arch', 'gate', 'stairs',
  'brazier', 'vigil_lamp', 'candles_a', 'candles_b', 'candles_c', 'candelabrum', 'wall_torch',
  'sarcophagus', 'sarcophagus_open', 'mould_rack', 'vat', 'bell_fallen',
  'bench', 'lectern', 'table', 'rubble_a', 'rubble_b', 'chain', 'drip_a', 'drip_b',
  'chest', 'chest_open', 'shoes', 'great_candle', 'banner', 'bones', 'crate', 'barrel',
  // The Late House, and the doors to it.
  'door_frame', 'door_light', 'house_floor', 'house_wall', 'house_wall_window', 'house_corner', 'house_wall_low', 'house_door',
  'hearth', 'armchair', 'counter', 'shelf_clothes', 'shelf_things', 'dipping_pot', 'cupboard', 'table_laid', 'stool', 'rug', 'beam', 'hanging_lamp', 'firewood', 'coat_pegs', 'kettle', 'dress_form',
  // What she drops when she goes out. One waits in every level; the game puts it where it is wanted.
  'bundle',
] as const;
/** The Weir's own (docs/ART.md, kit_weir.glb), numbered on after the abbey's. */
export const WEIR_PIECES = [
  'deck_a', 'deck_b', 'cobble_a', 'cobble_b', 'shingle_a', 'shingle_b', 'bed', 'kerb_stone', 'kerb_timber',
  'river_wall_a', 'river_wall_b', 'paling_a', 'paling_b', 'log_wall', 'mill_wall_a', 'mill_wall_b', 'cottage_a', 'cottage_b', 'cottage_c',
  'quay_stone', 'quay_rope', 'post_tall', 'post_low', 'gateway', 'sluice_gate',
  'willow', 'reeds_a', 'reeds_b', 'punt', 'hull',
  'net_curtain', 'net_rack', 'net_floats', 'eel_tank', 'eel_traps', 'windlass', 'hatch',
  'ferry_lantern', 'wall_lantern', 'great_wheel', 'mill_gear', 'millstone', 'sacks',
  'boot_rack', 'oars', 'ferry_bell', 'boy_cap', 'sluice', 'washing',
] as const;
export type WeirPiece = (typeof WEIR_PIECES)[number];
export type Piece = (typeof PIECES)[number] | WeirPiece;
export const ALL_PIECES: readonly Piece[] = [...PIECES, ...WEIR_PIECES];
/** How much lower the floor is under water. The surface stands a little under the dry floor. */
export const SUNK = 0.2;
/** Height of the river round everything. */
export const RIVER = -0.75;
export const PIECE_ID = Object.fromEntries(ALL_PIECES.map((p, i) => [p, i])) as { readonly [K in Piece]: number };

/** What one walks on, by PIECE_ID. */
export const FLOORS: ReadonlySet<number> = new Set((['floor_a', 'floor_b', 'floor_c', 'floor_grate', 'deck_a', 'deck_b', 'cobble_a', 'cobble_b', 'shingle_a', 'shingle_b', 'bed'] as const).map((p) => PIECE_ID[p]));

/** Half width and half depth of a solid box, or a radius when the second number is 0. Missing: walk through it. */
export const SOLID: Partial<Record<Piece, readonly [number, number]>> = {
  pillar: [0.52, 0], pillar_broken: [0.52, 0], brazier: [0.35, 0], vigil_lamp: [0.45, 0], candelabrum: [0.22, 0],
  sarcophagus: [0.55, 1.1], sarcophagus_open: [0.55, 1.1], mould_rack: [0.8, 0.35], vat: [0.9, 0], bell_fallen: [0.8, 0],
  bench: [0.8, 0.2], lectern: [0.32, 0], table: [0.9, 0.45], chest: [0.5, 0.32], chest_open: [0.5, 0.32],
  great_candle: [1.55, 0], crate: [0.4, 0.4], barrel: [0.36, 0], rubble_a: [0.6, 0], rubble_b: [0.6, 0],
  door_frame: [0.7, 0.2], hearth: [1.45, 0.6], armchair: [0.45, 0.42], counter: [1, 0.32], shelf_clothes: [0.85, 0.24], shelf_things: [0.85, 0.2], dipping_pot: [0.6, 0],
  cupboard: [0.8, 0.34], table_laid: [0.82, 0.45], stool: [0.2, 0], firewood: [0.45, 0.25], dress_form: [0.25, 0],
  hull: [2.1, 0.75], net_rack: [1, 0.3], net_floats: [0.55, 0], eel_tank: [1.2, 0.65], eel_traps: [0.7, 0.45], windlass: [0.75, 0.4], ferry_lantern: [0.18, 0], mill_gear: [0.9, 0.7],
  millstone: [0.65, 0], sacks: [0.65, 0.4], boot_rack: [0.8, 0.25], ferry_bell: [0.25, 0], sluice: [0.9, 0.3],
};
/** Pieces with a wick; everything else ignores the lit flag. */
export const WICKS: ReadonlySet<Piece> = new Set<Piece>(['brazier', 'vigil_lamp', 'candles_a', 'candles_b', 'candles_c', 'candelabrum', 'wall_torch', 'vat', 'bell_fallen', 'great_candle', 'hearth', 'dipping_pot', 'hanging_lamp', 'ferry_lantern', 'wall_lantern', 'gateway']);
