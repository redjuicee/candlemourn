import type { Rgb } from '../palette.ts';

/** What burns on the dishes. Everybody's: what fills her up, what happens by itself, what waits for the right moment. */
export const GENTLE: readonly Rgb[] = [[2.3, 1.2, 0.36], [2.1, 0.85, 0.72], [1.35, 1.15, 1.75]];
/** And each class's own, by ClassId: madder, verdigris, moss, honey, white, sour plum. */
export const OWN_LIGHT: readonly Rgb[] = [[2.4, 0.5, 0.62], [0.5, 1.95, 1.25], [1.05, 1.85, 0.4], [2.1, 1.55, 0.26], [1.1, 1.4, 1.95], [1.7, 0.5, 1.5]];
/** Her coat on the chair, by ClassId. */
export const COATS: readonly Rgb[] = [[0.17, 0.02, 0.02], [0.03, 0.11, 0.09], [0.065, 0.085, 0.03], [0.21, 0.14, 0.045], [0.3, 0.3, 0.3], [0.085, 0.06, 0.085]];
export const STUB: Rgb = [0.72, 0.62, 0.44];

/** Kindnesses: hearth and lamp light, paler than a warning. Only the milk is cold. */
export const HERS: Rgb = [2.1, 1.35, 0.58], PALE_GOLD: Rgb = [1.9, 1.6, 0.95], MILK: Rgb = [0.75, 0.92, 1.1], NETTLE: Rgb = [0.85, 1.6, 0.35], DOG: Rgb = [0.5, 0.95, 1.5], WINDOW: Rgb = [1.9, 1.3, 0.62];

/** The crown of each trait, in the order of TRAIT_IDS. None is the orange of a warning. */
export const CROWNS: readonly Rgb[] = [
  [1.4, 1.35, 1.1], // none
  [1.25, 1.35, 1.5], // plates: pewter white
  [1.3, 0.75, 2.1], // twice: lilac
  [2.3, 0.16, 0.05], // stove: the red of a hob
  [0.3, 0.95, 2.4], // cold: blue
  [0.55, 1.35, 0.42], // backDoor: green, from the garden
  [2.0, 1.65, 0.75], // lookedAfter: pale gold
  [1.0, 1.95, 1.65], // twins: two of the same pale mint
  [2.1, 0.32, 1.15], // toldNot: beetroot
  [1.75, 1.85, 0.55], // late: straw
  [0.85, 0.85, 2.3], // knewAll: evening blue
  [0.18, 1.05, 0.75], // letGo: deep water
  [2.2, 0.8, 0.85], // temper: raw pink, not the orange of a warning
];

/** Those who were asked after (data/asked.ts, same order): the light somebody at home would know them by, brighter than any crown. */
export const ASKED_LIGHTS: readonly Rgb[] = [
  [2.4, 1.1, 1.5], [1.1, 1.3, 2.5], [2.3, 1.9, 0.5], // a pink glove, nine o'clock, brass buttons
  [2.4, 1.3, 0.35], [0.4, 2.1, 1.6], [2.2, 2.2, 2.0], // a supper kept warm, a wet net, the back lamp
  [2.5, 0.7, 0.6], [1.6, 1.2, 2.3], [1.3, 2.3, 0.5], // a Sunday dress, dusk on the far field, cut grass
  [2.5, 2.1, 0.9], [2.1, 0.7, 2.2], [0.7, 1.8, 2.4], // the sun out, a party hat, a desk lamp's green glass
  [2.3, 0.9, 1.1], [2.5, 1.7, 0.4], [2.4, 0.8, 0.3], // a red scarf in the snow, a match, a coal
];
