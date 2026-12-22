/** Words only the interface needs: hints and the list of keys. Everything else is in game/text.ts, and the same voice applies. */
import { HINTS, HOUSE_UI } from '../game/text.ts';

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
  door: { key: '', text: HINTS.door },
  doorUse: { key: '', text: 'Click the door to go home. The way back stays open.' },
  house: { key: '', text: HINTS.house },
  pennies: { key: '', text: HINTS.pennies },
  fullBag: { key: '', text: HINTS.fullBag },
  strengthen: { key: '', text: HINTS.strengthen },
  cupboard: { key: '', text: HINTS.cupboard },
  bundle: { key: '', text: HINTS.bundle },
  bundleOnce: { key: '', text: HINTS.bundleOnce },
  stand: { key: 'F', text: 'held down, keeps you standing while you swing.' },
  loose: { key: '', text: HINTS.loose },
  secondNight: { key: '', text: HINTS.secondNight },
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
  ['M', 'map'],
  ['N', 'sound, on or off'],
  ['Wheel', 'closer, or further off'],
  ['Esc', 'pause'],
];

export const LOOT_NAMES = 'Names on the floor';
export const LOOT_NAMES_NOTE = 'G turns them on and off.';
export const QUALITY_NOTE = 'Takes hold the next time you go in.';
export const NAME = 'Linnet';
/** When the door will not open and it is not the browser's fault. */
export const BROKEN = 'The candle would not light. Reload the page and try again.';
/** The map. */
export const MAP_WORDS = { open: 'Map', keys: [['M', 'shuts it'], ['Wheel', 'closer, or further off']] } as const;
export const MINIMAP = 'Map in the corner';
export const MINIMAP_NOTE = 'M opens the large one.';
export const MAP_SIZE = 'Size of the corner map';
export const FORGET = 'Begin again from nothing';
export const FORGET_SURE = ['Everything you have and every night, gone?', 'Really gone. Press once more.'] as const;
export const NIGHT = 'Night';
export const ANOTHER_NIGHT = 'Another night';
export const CARRIES = 'Your things, the cupboard and your pennies come with you. The dead will be heavier.';
/** By NpcId: what each of them is for, under the name over their head. */
export const TRADES = ['', 'keeps things safe', 'clothes, bought and sold', 'small things, bought and sold', 'makes things stronger'] as const;
/** By SaveTrouble. */
export const NOT_KEPT = ['', HOUSE_UI.saveFailed, 'A newer night is already kept in this browser. This one will not be.', 'You have gone in again in another window. That night is kept, not this one.'] as const;
/** What the slips over the skills say. */
export const HUD_WORDS = {
  leftClick: 'Left click', rightClick: 'Right click', pennies: 'Pennies', opens: 'Opens at level',
  burning: 'Alight', slowed: 'Stuck in wax', stunned: 'Seeing stars',
  facts: { damage: 'damage', flame: 'Flame', burn: 'more over', turn: 'each turn', held: 'Flame a second', second: 'a second', stands: 'stands', finishes: 'finishes below', least: 'at least', steps: 'steps', health: 'health', left: 'left', costs: 'Costs', rest: 'between' },
} as const;
export const READING = 'Reading';
export const MAP_SIZES = ['Small', 'Middling', 'Large'] as const;
export const DROPPED = 'What was in the bag lies where you fell. It can be fetched once.';
export const NIGHT_NAME = (n: number) => `${NIGHT} ${n}`; // alloc-ok: once when a night ends
export const COMFORT = 'Easier on the eyes';

export const MUTED = 'No sound', MUTED_NOTE = 'N turns it off and on at any time.', SOUND_OFF = 'Sound off. N brings it back.', SOUND_ON = 'Sound on.';
export const KEPT_NOTE = 'If you stop here, the night starts over. What you wear, carry and have put away is kept.';
