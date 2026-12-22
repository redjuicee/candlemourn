import type { Item } from '../game/game.ts';

/**
 * The few things the main loop and the interface tell each other.
 *
 * - The main loop must not step the simulation while `shell.paused` is true.
 * - Input must not reach the game while `shell.blocked` is true (a page is open or a scene is on),
 *   and must ignore the pointer while `shell.overPanel` is true.
 */
export const shell = {
  paused: false,
  blocked: false,
  overPanel: false,
  /** Alt is down: show every loot name. */
  showLoot: false,
  /** Turns the item index of a Loot entity into the item. Set by whoever wires the game together. */
  lootItem: null as ((index: number) => Item | null | undefined) | null,
  /** Set by the audio: plays an interface sound that is not caused by the simulation. c: UiSound. */
  sound: null as ((ui: number) => void) | null,
};
export const uiSound = (c: number) => { shell.sound?.(c); };
