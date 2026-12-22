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
export type Piece = (typeof PIECES)[number];
export const PIECE_ID = Object.fromEntries(PIECES.map((p, i) => [p, i])) as { readonly [K in Piece]: number };

/** Half width and half depth of a solid box, or a radius when the second number is 0. Missing: walk through it. */
export const SOLID: Partial<Record<Piece, readonly [number, number]>> = {
  pillar: [0.52, 0], pillar_broken: [0.52, 0], brazier: [0.35, 0], vigil_lamp: [0.45, 0], candelabrum: [0.22, 0],
  sarcophagus: [0.55, 1.1], sarcophagus_open: [0.55, 1.1], mould_rack: [0.8, 0.35], vat: [0.9, 0], bell_fallen: [0.8, 0],
  bench: [0.8, 0.2], lectern: [0.32, 0], table: [0.9, 0.45], chest: [0.5, 0.32], chest_open: [0.5, 0.32],
  great_candle: [1.55, 0], crate: [0.4, 0.4], barrel: [0.36, 0], rubble_a: [0.6, 0], rubble_b: [0.6, 0],
  door_frame: [0.7, 0.2], hearth: [1.45, 0.6], armchair: [0.45, 0.42], counter: [1, 0.32], shelf_clothes: [0.85, 0.24], shelf_things: [0.85, 0.2], dipping_pot: [0.6, 0],
  cupboard: [0.8, 0.34], table_laid: [0.82, 0.45], stool: [0.2, 0], firewood: [0.45, 0.25], dress_form: [0.25, 0],
};
/** Pieces with a wick; everything else ignores the lit flag. */
export const WICKS: ReadonlySet<Piece> = new Set<Piece>(['brazier', 'vigil_lamp', 'candles_a', 'candles_b', 'candles_c', 'candelabrum', 'wall_torch', 'vat', 'bell_fallen', 'great_candle', 'hearth', 'dipping_pot', 'hanging_lamp']);
