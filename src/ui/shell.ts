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
  /** A page is up that a controller walks over instead of the floor (walk.ts). True until the interface has said otherwise. */
  page: true,
  /** She is asked something she can answer walking about: the arms of a post, a bench, a cart, two things held out on the Night of the Notice. */
  asks: false,
  /** Set by the interface: does what one of its keys does, for the controller. False when there was nothing to do. 'lost': the cable was pulled. */
  act: null as ((what: 'pause' | 'map' | 'keepsakes' | 'trade' | 'register' | 'take' | 'lost') => boolean) | null,
  /** Set by the main loop: nothing but the picture, and time stands still (engine/photo.ts). */
  photo: null as (() => void) | null,
  /** Her keepsakes are open in the abbey: the night waits, but goes on for a step whenever something was asked of it. */
  reading: false,
  /** Turns the item index of a Loot entity into the item. Set by whoever wires the game together. */
  lootItem: null as ((index: number) => Item | null | undefined) | null,
  /** Set by the audio: plays an interface sound that is not caused by the simulation. c: UiSound. */
  sound: null as ((ui: number) => void) | null,
  /** Set by whoever keeps the save: throws it away and starts at the first night. While null, the settings do not offer it. */
  forget: null as (() => void) | null,
  /** Set by whoever keeps the save: somebody else goes in (ClassId). False when it could not be done, and then nothing has changed. */
  becomes: null as ((cls: number) => boolean) | null,
  /** Set by whoever draws: brings the body of somebody who comes along tonight (ClassId), and settles when it can be drawn. */
  /** Somebody on the page of the six is being looked at, before anybody has gone in: their body may as well be sent for. */
  eyes: null as ((cls: number) => void) | null,
  fetches: null as ((cls: number) => Promise<void>) | null,
  /** Set by the audio: Osmer says a line in a scene of ours. The music makes way. */
  murmur: null as (() => void) | null,
  /** Set by the audio: a page of the story is up and has its own music, whatever the night is doing. '' gives it back. */
  tune: null as ((t: '' | 'after' | 'song') => void) | null,
  /** Set by the audio: keeps that music going while nothing else calls for it. Called by the frame. */
  hum: null as (() => void) | null,
};
export const uiSound = (c: number) => { shell.sound?.(c); };

let over = 0;
/** One bit for each part of the interface that takes the pointer. */
export function pointerOver(part: number, on: boolean) { over = on ? over | part : over & ~part; shell.overPanel = over !== 0; }
