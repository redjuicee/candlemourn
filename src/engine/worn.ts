/**
 * What the hero has on shows on her: a cherished thing, somebody's belonging or a beloved one gives its part of the body its own colour.
 * A hood the hat or the hood, a shroud the lower edge of the cloth, gloves the hands, boots the feet, a lantern its frame and the light in
 * it. Plain things leave the body as it was made. All of it is in the vertices (engine/dresses.ts puts it there when something is put on),
 * so drawing it costs nothing; only the light's colour is a number the shader reads.
 *
 * No three.js in here: test/home/worn.test.ts asks it about every thing there is.
 */
import type { Item } from '../game/game.ts';
import { Rarity, Slot } from '../game/ids.ts';

/** Cloth and leather under lantern light, which bleaches: dark and full (docs/ART.md). */
export const DYES = {
  wool: [0.27, 0.225, 0.15], white: [0.42, 0.41, 0.38], soot: [0.016, 0.015, 0.018], slate: [0.07, 0.078, 0.095], rust: [0.2, 0.05, 0.012], straw: [0.24, 0.14, 0.022],
  leaf: [0.055, 0.13, 0.02], bottle: [0.01, 0.085, 0.06], blue: [0.012, 0.058, 0.25], plum: [0.1, 0.012, 0.075], brown: [0.095, 0.05, 0.024], rose: [0.28, 0.055, 0.075], red: [0.21, 0.012, 0.014],
} as const satisfies Record<string, readonly [number, number, number]>;
export type Dye = keyof typeof DYES;
/** What a lantern is made of, and what its light is like, times the ordinary one: small steps, since the whole room is lit by it. Never blue: that is a vigil's. */
export const GLASS = {
  honey: [[0.52, 0.3, 0.06], [1.08, 1.02, 0.7]], clear: [[0.5, 0.5, 0.52], [0.9, 1.08, 1.45]], rosy: [[0.45, 0.13, 0.11], [1.12, 0.84, 1.08]], green: [[0.06, 0.2, 0.12], [0.88, 1.11, 0.84]], low: [[0.13, 0.05, 0.03], [1.12, 0.84, 0.55]],
} as const satisfies Record<string, readonly [readonly [number, number, number], readonly [number, number, number]]>;
export type Glass = keyof typeof GLASS;

/** By what it is called in the words: 'id' for each thing, by its colour. Everything cherished and every belonging for these five slots is in here (the test counts). */
const by = <K extends string>(lists: Partial<Record<K, string>>): ReadonlyMap<string, K> => new Map(Object.entries(lists).flatMap(([k, ids]) => (ids as string).split(' ').map((id) => [id, k as K] as const)));
export const DYED: ReadonlyMap<string, Dye> = by<Dye>({
  wool: 'dale_cap lisle_cap holloway_blanket thornley_mitts winnie_gloves rook_gloves pike_rope tallis_gloves voss_gloves larder_gloves from_ringer sparrow_boots tasker_slippers quiet_boots',
  white: 'thorpe_cap quay_cap elwes_cap voss_apron pym_apron dray_gloves pellow_gloves fipps_gloves clean_plate goose_cloak',
  soot: 'rudge_hood slate_shawl jonas_gloves ferrier_boots from_sexton crewe_boots edwin_boots',
  slate: 'crispin_hood flint_cap wroe_cap shale_coat gabriel_coat',
  rust: 'tarn_plugs thorpe_gloves keeper_gloves tasker_cardigan holt_glove brand_boots last_boots',
  straw: 'from_teller edric_hood straw_bonnet mabb_gloves notice_bee duchess_boots lamb_coat',
  leaf: 'slate_gloves marsh_apron slate_clogs',
  bottle: 'tunny_hood tallis_boots lisle_coat',
  blue: 'tallis_cap tallis_jersey binns_coat eunice_boots ada_shroud',
  plum: 'cobb_hood best_coat hollis_gloves',
  brown: 'notice_earth bram_gloves wroe_boots harbin_glove carter_boots',
  rose: 'toby_hood quay_jacket',
  red: 'arrowby_shawl rook_boots',
});
export const GLAZED: ReadonlyMap<string, Glass> = by<Glass>({
  honey: 'turley_lamp attley_lamp oake_lamp wroe_lantern lisle_lamp quince_censer', clear: 'skerry_lamp grace_lantern voss_lantern tasker_lamp from_mourner', rosy: 'pellow_lamp rook_lamp quay_lamp marsh_lamp', green: 'silas_lantern slate_lantern tallis_lamp', low: 'tott_lamp notice_stub thorpe_lamp',
});

/** The parts of a body that change, by the slot that changes them. */
export const PARTS = [Slot.Hood, Slot.Shroud, Slot.Gloves, Slot.Boots, Slot.Lantern] as const;
const DYE_LIST = Object.keys(DYES) as Dye[], GLASS_LIST = Object.keys(GLASS) as Glass[];
/** A number for how `it` looks: 0 as the body was made, else the place of its colour in the list and one more, and 32 on top for a beloved thing. */
export function lookOf(it: Item | null): number {
  if (!it || (it.rarity < Rarity.Cherished && !it.of)) return 0;
  const lamp = it.slot === Slot.Lantern, at = lamp ? GLASS_LIST.indexOf(GLAZED.get(it.base)!) : DYE_LIST.indexOf(DYED.get(it.base)!);
  return at < 0 ? 0 : at + 1 + (it.rarity === Rarity.Beloved ? 32 : 0);
}
export const lovedLook = (look: number) => look >= 32;
/** The colour of `look` on the part of the slot. */
export const colourOf = (slot: number, look: number): readonly [number, number, number] => (slot === Slot.Lantern ? GLASS[GLASS_LIST[(look & 31) - 1]!][0] : DYES[DYE_LIST[(look & 31) - 1]!]);
const ORDINARY = [1, 1, 1] as const;
/** What the light of a lantern that looks like that is, times the ordinary one. */
export const lightOf = (look: number): readonly [number, number, number] => (look === 0 ? ORDINARY : GLASS[GLASS_LIST[(look & 31) - 1]!][1]);

/** How large each of the six was made in the end (tools/art/heroes.py): heights below are from before. */
const SIZE = [1, 1.045, 1, 0.97, 1.08, 1.02] as const;
/** Where the hem ends and how far up the colour goes, and how far out the edge of the cape begins, in metres. 9: there is none. */
const HEM = [[0.14, 0.46], [0.4, 0.62], [0.33, 0.56], [0.14, 0.46], [0.27, 0.5], [0.42, 0.6]] as const;
const EDGE = [9, 0.37, 0.27, 0.36, 0.37, 0.42] as const;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Which part a point of the body belongs to (an index of PARTS, or -1), and in `share[0]` how much of its colour it takes. `bone` is the name of the bone that has most of it,
 * r g b its own colour as the body came and `glow` how much of it is a light.
 */
export function partOf(cls: number, bone: string, x: number, y: number, z: number, r: number, g: number, b: number, glow: number, share: Float32Array): number {
  const k = SIZE[cls]!; x /= k; y /= k; z /= k; share[0] = 1;
  const bright = Math.max(r, g, b);
  if (bone === 'handL' || bone === 'handR') return 2;
  if (bone.startsWith('foot') || (bone.startsWith('shin') && y < 0.36)) { share[0] = 1 - smooth(0.26, 0.36, y); return 3; }
  // The frame of the lantern, and never its panes and its candle.
  if (bone === 'lantern') return glow < 0.005 ? 4 : -1;
  if (bone === 'head' || bone === 'hood' || bone.startsWith('rib')) {
    const madder = r > 6 * g && r > 6 * b;
    const hat = cls === 0 ? madder && y > 1.5 : cls === 1 ? (y > 1.7 || Math.abs(x) > 0.115) && bright < 0.33 && r > 1.6 * g : cls === 2 ? y > 1.64 && (Math.sqrt(x * x + z * z) > 0.17 || y > 1.72) && g > 1.15 * r : cls === 3 ? r > 1.8 * g && b < 0.12 * r : cls === 4 ? bright > 0.3 && (y > 1.72 || bone !== 'head') : y > 1.69 && bright < 0.3;
    return hat ? 0 : -1;
  }
  if (bone.startsWith('hem') || bone.startsWith('tail') || bone.startsWith('side')) { const h = HEM[cls]!; share[0] = 1 - smooth(h[0] + 0.1, h[1], y); return share[0]! > 0.02 ? 1 : -1; }
  if ((bone === 'chest' || bone.startsWith('arm')) && y > 1.05 && y < 1.46) { share[0] = smooth(EDGE[cls]!, EDGE[cls]! + 0.05, Math.hypot(x, z * 1.55)); return share[0]! > 0.02 ? 1 : -1; }
  return -1;
}
