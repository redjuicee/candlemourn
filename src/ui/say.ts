/** Words only the interface needs: hints and the list of keys. Everything else is in game/text.ts, and the same voice applies. */
import { HINTS } from '../game/text.ts';

/** In order of urgency. Shown once each, at the moment it first matters. `key` is drawn as a key in front. */
export const HINT = {
  chrism: { key: '1', text: 'heals you.' },
  wickstep: { key: 'Space', text: 'steps through them, out of the way.' },
  lowFlame: { key: '', text: HINTS.lowFlame },
  walk: { key: '', text: HINTS.walk },
  reap: { key: '', text: HINTS.reap },
  lance: { key: '', text: HINTS.lance },
  lamp: { key: '', text: 'Stay by the lamp until it takes.' },
  arenaLamps: { key: '', text: 'Stand by the lamps to light them. He is weaker in the light.' },
  hounds: { key: '', text: HINTS.hounds },
  flame: { key: '', text: HINTS.flame },
  keepsake: { key: '', text: HINTS.keepsake },
  panel: { key: 'I', text: 'opens your keepsakes. Put something on.' },
  censer: { key: 'Q', text: 'held down, swings the lantern round.' },
  name: { key: '', text: 'Put one out and it tells you who it was.' },
  stand: { key: 'F', text: 'held down, keeps you standing while you swing.' },
} as const satisfies Record<string, { key: string; text: string }>;
export type HintId = keyof typeof HINT;

export const KEYS: readonly (readonly [keys: string, what: string])[] = [
  ['Left click', 'walk, or Reap whoever is there'],
  ['Right click', 'Cinder Lance'],
  ['Q  W  E  R', 'Censer, Vigil, Snuff, Dawnfall'],
  ['Space', 'Wickstep'],
  ['1', 'Chrism'],
  ['Hold F', 'stand still and swing (or Shift)'],
  ['I, Tab or C', 'keepsakes'],
  ['G', 'names on the floor, on or off'],
  ['Wheel', 'closer, or further off'],
  ['Esc', 'pause'],
];

export const LOOT_NAMES = 'Names on the floor';
export const LOOT_NAMES_NOTE = 'G turns them on and off.';
export const QUALITY_NOTE = 'Takes hold the next time you go in.';
export const NAME = 'Linnet';
/** When the door will not open and it is not the browser's fault. */
export const BROKEN = 'The candle would not light. Reload the page and try again.';
