/**
 * Linear, HDR colours. Warm flame is the player's and the living rooms'. Danger from the dead is a
 * deeper, redder heat with a dark centre, so a warning never reads as one of your own fires.
 */
export type Rgb = readonly [number, number, number];
export const FLAME: Rgb = [3.4, 1.25, 0.28];
export const FLAME_HOT: Rgb = [5.2, 2.7, 0.95];
export const EMBER: Rgb = [4.2, 1.05, 0.14];
export const DANGER: Rgb = [3.6, 0.42, 0.06];
export const MOLTEN: Rgb = [3.2, 0.95, 0.16];
/** The small cold-white light of somebody finished. */
export const SOUL: Rgb = [1.9, 2.0, 1.75];
export const BLADE: Rgb = [1.35, 1.2, 0.95];
export const DAWN: Rgb = [4.6, 3.2, 1.7];
export const HEAL: Rgb = [2.6, 1.9, 0.7];
/** Reflectances, multiplied by the light that falls on them. */
export const WAX: Rgb = [0.62, 0.52, 0.36];
export const SMOKE: Rgb = [0.2, 0.19, 0.18];
export const SOOT: Rgb = [0.05, 0.045, 0.045];
export const DUST: Rgb = [0.3, 0.27, 0.23];
export const RARITY: readonly Rgb[] = [[0.55, 0.52, 0.45], [2.0, 1.05, 0.34], [2.3, 2.15, 1.75]];
