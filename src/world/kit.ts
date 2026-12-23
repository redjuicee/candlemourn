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
  // On the wall beside the door of the house.
  'notice_board',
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
/** The Long Field's own (docs/ART.md, kit_field.glb), numbered on after the Weir's. */
export const FIELD_PIECES = [
  'stubble_a', 'stubble_b', 'stubble_c', 'track_a', 'track_b', 'thresh_a', 'thresh_b', 'hedge_a', 'hedge_b', 'barn_wall_a', 'barn_wall_b',
  'barn_wall_c', 'barn_wall_d', 'rick_wall_a', 'rick_wall_b', 'hurdle_a', 'hurdle_b', 'bank_low', 'brick_low', 'post_corn', 'post_stub', 'gateposts', 'field_gate',
  'hawthorn', 'thorn_bush', 'poppies', 'grass_tuft', 'rick', 'rick_half', 'rick_long', 'stook', 'sheaf', 'straw_heap', 'cart',
  'cart_wheel', 'tools_rack', 'scythe', 'grindstone', 'winnower', 'corn_sacks', 'grain_heap', 'ladder', 'trough', 'plates', 'cider',
  'nan_chair', 'straw_hat', 'crow_post', 'stake_lantern', 'wall_lamp',
] as const;
export type FieldPiece = (typeof FIELD_PIECES)[number];
/** The Ferry School's own (docs/ART.md, kit_school.glb), numbered on after the Field's. */
export const SCHOOL_PIECES = [
  'board_a', 'board_b', 'sett_a', 'sett_b', 'stage_a', 'stage_b', 'stage_new', 'kerb_board', 'hopscotch',
  'lime_wall_a', 'lime_wall_b', 'window_wall', 'shed_wall', 'low_wall', 'quay_rail', 'corner_post', 'stub_post', 'doorway', 'school_gate',
  'form_desk', 'low_bench', 'high_desk', 'blackboard', 'globe', 'stove', 'coat_row_a', 'coat_row_b', 'pegs', 'mitten_line', 'towel_line',
  'school_cap', 'slate_pile', 'dinner', 'dog_dish', 'rest_mat', 'teacher_chair', 'boot_shelf',
  'pump', 'bell_post', 'landing_stage', 'ferry_boat', 'lamp_post', 'rushes', 'far_bank', 'far_bank_b', 'far_window', 'deck_lantern', 'hook_lamp',
] as const;
export type SchoolPiece = (typeof SCHOOL_PIECES)[number];
/** The Round's own (docs/ART.md, kit_snow.glb), numbered on after everything else, past 255: `PieceList.piece` has two bytes. */
export const SNOW_PIECES = [
  'snowbed_a', 'snowbed_b', 'lane_a', 'lane_b', 'yard_a', 'yard_b', 'ice_a', 'brook_a', 'brook_step', 'brook_swept',
  'cot_wall_a', 'cot_wall_b', 'cot_wall_c', 'holly_hedge', 'snow_wall', 'snow_corner', 'snow_stub', 'lane_arch', 'snow_gate',
  'cot_door_a', 'cot_door_b', 'cot_door_c', 'cot_door_d', 'cot_door_e', 'cot_door_f',
  'stile', 'finger_post', 'post_box', 'snow_seat', 'snowman', 'forge', 'anvil', 'cart_blocks', 'horseshoes', 'wash_row_a', 'wash_row_b', 'cabbages', 'privy', 'dog_stone',
  'garden_wall', 'garden_gate', 'log_pile', 'sledge', 'snow_heap', 'snow_lip', 'holly', 'broom', 'snow_lantern', 'eave_lamp',
  'snow_tree', 'far_cottage', 'snowfield', 'last_house', 'last_lamp', 'cot_hip_l', 'cot_hip_r', 'cot_nook_l', 'cot_nook_r',
] as const;
export type SnowPiece = (typeof SNOW_PIECES)[number];
/** What can be made better at the Late House (docs/HOME.md, "Mended"; data/house.ts), kit_mended.glb but for the bucket and the boards. No plan ever lays one: furnish.ts puts them there, and only those a level has got are named in its `pieceNames`. */
export const MENDED_PIECES = [
  'house_kettle', 'house_bucket', 'house_table', 'house_chair', 'house_cat', 'house_cat_up', 'house_dresser', 'house_plate', 'house_sign', 'house_boards', 'house_sill', 'house_ragrug', 'house_bed', 'house_quilt',
  'house_case', 'house_case_tall', 'house_clock', 'house_hand', 'house_pendulum', 'house_picture_abbey', 'house_picture_weir', 'house_picture_field', 'house_picture_school', 'house_picture_all', 'house_bell',
  'house_dips', 'house_plot', 'house_sprouts', 'house_beans', 'house_bloom', 'house_skeps',
] as const;
export type MendedPiece = (typeof MENDED_PIECES)[number];
export type Piece = (typeof PIECES)[number] | WeirPiece | FieldPiece | SchoolPiece | MendedPiece | SnowPiece;
/** What the Weir may be built of, the Long Field, and the Ferry School: a piece has one number everywhere. */
export const ALL_PIECES: readonly Piece[] = [...PIECES, ...WEIR_PIECES], FIELD_ALL: readonly Piece[] = [...ALL_PIECES, ...FIELD_PIECES], SCHOOL_ALL: readonly Piece[] = [...FIELD_ALL, ...SCHOOL_PIECES];
/** How much lower the floor is under water. The surface stands a little under the dry floor. */
export const SUNK = 0.2;
/** Height of the river round everything. */
export const RIVER = -0.75;
/** What the Round is built of. The mended things keep their numbers in between; no plan lays one. */
export const SNOW_ALL: readonly Piece[] = [...SCHOOL_ALL, ...MENDED_PIECES, ...SNOW_PIECES];
export const PIECE_ID = Object.fromEntries(SNOW_ALL.map((p, i) => [p, i])) as { readonly [K in Piece]: number };

/** What one walks on, by PIECE_ID. */
export const FLOORS: ReadonlySet<number> = new Set((['floor_a', 'floor_b', 'floor_c', 'floor_grate', 'deck_a', 'deck_b', 'cobble_a', 'cobble_b', 'shingle_a', 'shingle_b', 'bed',
  'stubble_a', 'stubble_b', 'stubble_c', 'track_a', 'track_b', 'thresh_a', 'thresh_b', 'board_a', 'board_b', 'sett_a', 'sett_b', 'stage_a', 'stage_b', 'stage_new',
  'snowbed_a', 'snowbed_b', 'lane_a', 'lane_b', 'yard_a', 'yard_b', 'ice_a', 'brook_a', 'brook_step', 'brook_swept'] as const).map((p) => PIECE_ID[p]));

/** Half width and half depth of a solid box, or a radius when the second number is 0. Missing: walk through it. */
export const SOLID: Partial<Record<Piece, readonly [number, number]>> = {
  pillar: [0.52, 0], pillar_broken: [0.52, 0], brazier: [0.35, 0], vigil_lamp: [0.45, 0], candelabrum: [0.22, 0],
  sarcophagus: [0.55, 1.1], sarcophagus_open: [0.55, 1.1], mould_rack: [0.8, 0.35], vat: [0.9, 0], bell_fallen: [0.8, 0],
  bench: [0.8, 0.2], lectern: [0.32, 0], table: [0.9, 0.45], chest: [0.5, 0.32], chest_open: [0.5, 0.32],
  great_candle: [1.55, 0], crate: [0.4, 0.4], barrel: [0.36, 0], rubble_a: [0.6, 0], rubble_b: [0.6, 0],
  door_frame: [0.7, 0.2], hearth: [1.45, 0.6], armchair: [0.45, 0.42], counter: [1, 0.32], shelf_clothes: [0.85, 0.24], shelf_things: [0.85, 0.2], dipping_pot: [0.6, 0],
  cupboard: [0.8, 0.34], table_laid: [0.82, 0.45], stool: [0.2, 0], firewood: [0.45, 0.25], dress_form: [0.25, 0],
  house_bucket: [0.17, 0], house_table: [1.25, 0.46], house_chair: [0.21, 0.21], house_dresser: [0.7, 0.24], house_bed: [1, 0.48], house_case_tall: [0.42, 0.22], house_dips: [0.82, 0.12],
  hull: [2.1, 0.75], net_rack: [1, 0.3], net_floats: [0.55, 0], eel_tank: [1.2, 0.65], eel_traps: [0.7, 0.45], windlass: [0.75, 0.4], ferry_lantern: [0.18, 0], mill_gear: [0.9, 0.7],
  millstone: [0.65, 0], sacks: [0.65, 0.4], boot_rack: [0.8, 0.25], ferry_bell: [0.25, 0], sluice: [0.9, 0.3],
  thorn_bush: [0.75, 0], rick: [1.35, 0], rick_half: [1.25, 0], rick_long: [2.05, 1], stook: [0.6, 0.45], cart: [1.35, 0.8], tools_rack: [1.2, 0.2], grindstone: [0.55, 0.3], winnower: [0.95, 0.42],
  corn_sacks: [0.65, 0.4], grain_heap: [0.75, 0], trough: [0.85, 0.32], cider: [0.25, 0], nan_chair: [0.28, 0], crow_post: [0.14, 0], stake_lantern: [0.12, 0],
  form_desk: [0.8, 0.38], low_bench: [0.62, 0.14], high_desk: [0.56, 0.38], blackboard: [0.95, 0.3], globe: [0.3, 0], stove: [0.5, 0], boot_shelf: [0.8, 0.18], teacher_chair: [0.26, 0], pump: [0.65, 0.5], bell_post: [0.2, 0], lamp_post: [0.62, 0], deck_lantern: [0.16, 0],
  stile: [0.9, 0.35], finger_post: [0.16, 0], post_box: [0.3, 0.25], snow_seat: [0.8, 0.22], snowman: [0.5, 0], forge: [1.1, 0.6], anvil: [0.35, 0], cart_blocks: [1.35, 0.8], horseshoes: [1, 0.12], cabbages: [1.3, 0.3], privy: [0.65, 0.65],
  dog_stone: [0.25, 0.12], garden_wall: [1, 0.22], log_pile: [0.9, 0.32], sledge: [0.6, 0.3], holly: [0.65, 0], snow_lantern: [0.16, 0],
};
/** Pieces with a wick; everything else ignores the lit flag. */
export const WICKS: ReadonlySet<Piece> = new Set<Piece>(['brazier', 'vigil_lamp', 'candles_a', 'candles_b', 'candles_c', 'candelabrum', 'wall_torch', 'vat', 'bell_fallen', 'great_candle', 'hearth', 'dipping_pot', 'hanging_lamp', 'ferry_lantern', 'wall_lantern', 'gateway', 'stake_lantern', 'wall_lamp', 'gateposts', 'doorway', 'stove', 'deck_lantern', 'hook_lamp', 'lamp_post', 'snow_lantern', 'eave_lamp', 'lane_arch', 'forge', 'last_lamp']);
