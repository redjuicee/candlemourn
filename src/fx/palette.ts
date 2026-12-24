/**
 * Linear, HDR colours. Warm flame is the player's and the living rooms'. Danger from the dead is a
 * deeper, redder heat with a dark centre, so a warning never reads as one of your own fires.
 */
export type Rgb = readonly [number, number, number];
export const FLAME: Rgb = [2.5, 0.74, 0.12];
export const FLAME_HOT: Rgb = [3.6, 1.45, 0.36];
export const EMBER: Rgb = [3.0, 0.62, 0.07];
export const DANGER: Rgb = [2.5, 0.24, 0.035];
/** The lines of a warning: between ember and wax, brighter than any puddle. */
export const WARN: Rgb = [2.9, 0.5, 0.075];
/** The same where it comes up through the floor: it is seen at every heat, so its own is a little yellower. */
export const WARN_DEEP: Rgb = [2.7, 0.66, 0.085];
/** Round a thing that is pointed at: paler than any fire. */
export const HEARTH: Rgb = [1.5, 0.86, 0.36];
/** Health in the ring at the hero's feet: cold and pale, the one colour no fire, wax or warning has. White once there is little left. */
export const LIFE: Rgb = [0.5, 1.0, 1.3];
export const LIFE_LOW: Rgb = [1.35, 1.75, 1.95];
/** The wicks of the dead: tallow smokes and burns low, a hound's are pale and thin, the Chandler's is the red of the vat, the Tollman's a clear tall one. */
export const WICK_B: Rgb = [2.3, 0.5, 0.05];
export const WICK_HOUND: Rgb = [1.5, 1.5, 1.25];
export const WICK_CHANDLER: Rgb = [2.6, 0.26, 0.05];
export const WICK_TOLLMAN: Rgb = [2.8, 1.35, 0.42];
export const MOLTEN: Rgb = [2.2, 0.56, 0.075];
/** The small cold-white light of somebody finished. */
export const SOUL: Rgb = [1.2, 1.3, 1.15];
export const BLADE: Rgb = [0.95, 0.84, 0.66];
export const DAWN: Rgb = [2.9, 1.6, 0.62];
export const HEAL: Rgb = [1.9, 1.08, 0.34];
/** The light of the Late House, wherever one of its doors stands open: lamp oil and bread. */
export const HOME: Rgb = [2.0, 0.92, 0.27];
/** Pennies. Brighter than copper is, so that two of them show on a dark floor. */
export const COPPER: Rgb = [2.1, 0.86, 0.34];
/** Reflectances, multiplied by the light that falls on them. */
export const WAX: Rgb = [0.62, 0.52, 0.36];
export const SMOKE: Rgb = [0.2, 0.19, 0.18];
export const SOOT: Rgb = [0.05, 0.045, 0.045];
export const DUST: Rgb = [0.3, 0.27, 0.23];
export const RARITY: readonly Rgb[] = [[0.55, 0.52, 0.45], [1.7, 0.72, 0.16], [1.7, 1.55, 1.2], [2.0, 0.92, 1.05]];
/** Somebody's belongings, on the floor and on their label: the blue of an evening window, which no fire and no warning has. */
export const THEIRS: Rgb = [0.62, 0.9, 2.2];
