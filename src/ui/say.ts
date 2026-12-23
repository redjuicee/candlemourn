/** Words only the interface needs: hints and the list of keys. Everything else is in game/text.ts, and the same voice applies. */
import { HEAVY_UI } from '../game/words/heavy.ts';
import { Bar } from '../game/ids.ts';
import { FARTHING_UI } from '../game/words/farthing.ts';
import { SCHOOL_HINTS } from '../game/words/ropes.ts';
import { SNOW_HINTS } from '../game/words/doors.ts';
import { CLASSES, CLASS_SAYS, HINTS, HOUSE_UI, type ClassSays } from '../game/text.ts';

/**
 * In order of urgency: what hurts now, then what costs her something if nobody says it, then how things are done, then what is only
 * good to know. Shown at the moment it matters, until the thing has been done; one that has been shown twice lets all the others go first.
 * `key` is drawn as a key in front. `own`: the words are the class's (ClassSays.hints).
 */
export const HINT = {
  chrism: { key: '1', text: 'heals you.' },
  wickstep: { key: 'Space', text: 'gets you out of the way, straight through them.' },
  net: { key: '', text: 'Strike where you stand. Two blows open the net.' },
  arms: { key: 'Space', text: 'gets you out of their arms.' },
  lowFlame: { key: '', text: '', own: 'low' },
  arenaLamps: { key: '', text: 'Stand by the lamps to light them. Nobody is as strong in the light.' },
  slates: { key: '', text: SCHOOL_HINTS.slates },
  rung: { key: '', text: SCHOOL_HINTS.rung },
  errand: { key: '', text: HEAVY_UI.errand },
  walk: { key: '', text: HINTS.walk },
  reap: { key: '', text: '', own: 'main' },
  sign: { key: '', text: 'Where the floor lights up, a blow will land. Step out of it.' },
  rope: { key: 'F', text: SCHOOL_HINTS.rope },
  ink: { key: '', text: SCHOOL_HINTS.ink },
  neighbours: { key: '', text: SNOW_HINTS.neighbours },
  geese: { key: '', text: SNOW_HINTS.geese },
  coalman: { key: '', text: SNOW_HINTS.coalman },
  knock: { key: 'F', text: SNOW_HINTS.knock },
  dish: { key: '', text: 'Somebody left these for you. They last until the candle is out.' },
  bundle: { key: '', text: HINTS.bundle },
  bundleOnce: { key: '', text: HINTS.bundleOnce },
  loose: { key: '', text: HINTS.loose },
  doorUse: { key: '', text: 'Click the door to go home. The way back stays open.' },
  door: { key: '', text: HINTS.door },
  lamp: { key: '', text: 'Stay by the lamp until it takes.' },
  goal: { key: 'M', text: 'is the map. Three lamps to light, and then the last stair opens.' },
  lance: { key: '', text: '', own: 'second' },
  fullBag: { key: '', text: HINTS.fullBag },
  keepsake: { key: '', text: HINTS.keepsake },
  censer: { key: 'Q', text: '', own: 'q' },
  hounds: { key: '', text: HINTS.hounds },
  panel: { key: 'I', text: 'opens your keepsakes. Put something on.' },
  house: { key: '', text: HINTS.house },
  strengthen: { key: '', text: HINTS.strengthen },
  cupboard: { key: '', text: HINTS.cupboard },
  flame: { key: '', text: HINTS.flame },
  name: { key: '', text: 'Put one out and it tells you who it was.' },
  pennies: { key: '', text: HINTS.pennies },
  stand: { key: 'F', text: 'held down, keeps you standing while you swing.' },
  secondNight: { key: '', text: HINTS.secondNight },
  coats: { key: '', text: HINTS.coats },
  trade: { key: 'K', text: 'opens your trade. There is a point to spend.' },
  table: { key: '', text: 'Somebody sits at the long table. Ask, and they go in with you.' },
  board: { key: '', text: HINTS.board },
  jobs: { key: '', text: 'Small jobs, at the foot of the board. A few minutes, and it pays.' },
  scale: { key: '', text: 'A scale, under the board. Put a weight on, and they pay for it.' },
  leaf: { key: '', text: 'An almanack, beside the board. The same night for everybody today.' },
  remembered: { key: '', text: HINTS.remembered },
  farthing: { key: 'F', text: FARTHING_UI.hint },
  register: { key: 'B', text: 'opens the register. Somebody writes it all down.' },
} as const satisfies Record<string, { key: string; text: string; own?: keyof ClassSays['hints'] }>;
export type HintId = keyof typeof HINT;
export const HINT_IDS = Object.keys(HINT) as HintId[];
/** The words of a hint for whoever is out. */
export function hintText(id: HintId, cls: number): string { const h: { text: string; own?: keyof ClassSays['hints'] } = HINT[id]; return h.own ? CLASS_SAYS[cls]!.hints[h.own] : h.text; }
/** These push a calmer one aside, and never step back. */
export const URGENT: ReadonlySet<HintId> = new Set<HintId>(['chrism', 'wickstep', 'net', 'arms', 'lowFlame', 'arenaLamps', 'slates']);
/** Shown this often, a hint has had its say: it waits behind all that have not. */
export const ENOUGH = 2;
/** Only good to know. After any hint these wait a while (BREATH), so that nobody is read to while they are finding their feet. */
export const CALM: ReadonlySet<HintId> = new Set<HintId>(['flame', 'name', 'pennies', 'hounds', 'loose', 'panel', 'trade', 'register', 'remembered', 'secondNight', 'goal', 'stand', 'censer', 'coats', 'table', 'jobs', 'scale', 'leaf']);
export const BREATH = 9;
/** Which of those that are wanted now is shown next. `times`: how often each has been. `soon`: something has only just been said, so what is only good to know waits. */
export function nextHint(wanted: Readonly<Record<HintId, boolean>>, known: Readonly<Record<HintId, boolean>>, times: Readonly<Record<HintId, number>>, soon = false): HintId | '' {
  let late: HintId | '' = '';
  for (let i = 0; i < HINT_IDS.length; i++) {
    const id = HINT_IDS[i]!;
    if (!wanted[id] || known[id] || (soon && CALM.has(id))) continue;
    if (times[id] < ENOUGH || URGENT.has(id)) return id;
    if (late === '' || times[id] < times[late]) late = id;
  }
  return late;
}

/** What the keys do, for the page behind Esc. The skills are those of whoever is out. `own`: she has given the keys out anew, so the second ones they had at first are not promised. */
export function keysOf(cls: number, dog = false, two = false, own = false): readonly (readonly [keys: string, what: string])[] {
  const s = CLASSES[cls]!.skills, name = (at: number) => s[at]!.name;
  return [
    ['Left click', `walk, or ${name(Bar.Main)} whoever is there`],
    ['Right click', name(Bar.Second)],
    ['Q', name(Bar.Q)], ['W', name(Bar.W)], ['E', name(Bar.E)], ['R', name(Bar.R)],
    ['Space', name(Bar.Step)],
    ['1', 'Chrism'],
    ['Hold F', own ? 'stand still and swing' : 'stand still and swing (or Shift)'],
    [own ? 'I' : 'I, Tab or C', 'keepsakes'],
    ['K', 'your years in the trade'], ['B', 'the register'],
    ['F', 'by a lamp: take the nearest dish'], ['F', 'by a bell rope: pull it (or click it)'], ...(dog ? [['F', 'by Farthing: say hello to him'] as const] : []), ...(two ? [['F', 'by whoever came along, when they have sat down: up with them'] as const] : []),
    ['G', 'names on the floor, on or off'],
    ['M', 'map'],
    ['N', 'sound, on or off'],
    ['P', 'nothing but the picture, to keep one'],
    ['Wheel', 'closer, or further off'],
    ['Esc', 'pause'],
  ];
}

/** On the title page, for whoever comes back: ~ is who, # which night, + where. `where` goes by AreaId. */
export const LEFT = {
  night: '~, night #, +.', bundle: '~, night #, +. What you dropped is waiting there.', over: '~. Night # is over, and the candle is out.', job: '~, out on a small job: +.',
  where: ['in the abbey', 'at the Weir', 'in the Long Field', 'at the Ferry School', 'on the Round'],
} as const;

/** Under the name of the first things found, which went straight on. ~: what it gives. */
export const ON_ALREADY = '~. You have put it on already.';

export const DEED_LINES = 'Lines from the register';
export const DEED_LINES_NOTE = 'Said once it is quiet. [B] opens it.';
export const LOOT_NAMES = 'Names on the floor';
export const LOOT_NAMES_NOTE = '[G] turns them on and off.';
export const QUALITY_NOTE = 'Takes hold the next time you go in.';
export const NAME = 'Linnet';
/** When the door will not open and it is not the browser's fault. */
/** The map. */
export const MAP_WORDS = { open: 'Map', keys: [['M', 'shuts it'], ['Wheel', 'closer, or further off']] } as const;
export const MINIMAP = 'Map in the corner';
export const MINIMAP_NOTE = '[M] opens the large one.';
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
/** Stays in the corner for as long as it is true. */
export const NOT_KEPT_MARK = 'This night is not being kept';
/** What the slips over the skills say. */
export const HUD_WORDS = {
  leftClick: 'Left click', rightClick: 'Right click', pennies: 'Pennies', sins: 'What you carry: how much harder you hit, and how much harder you are hit', opens: 'Opens at level',
  burning: 'Alight', slowed: 'Stuck in wax', /** In the Ferry School, where it is ink and other people's hands. */ slowedAtSchool: 'Held back', stunned: 'Seeing stars',
  facts: { damage: 'damage', flame: 'Flame', burn: 'more over', turn: 'each turn', held: 'Flame a second', second: 'a second', stands: 'stands', finishes: 'finishes below', least: 'at least', steps: 'steps', health: 'health', left: 'left', costs: 'Costs', rest: 'between' },
} as const;
export const READING = 'Reading';
export const MAP_SIZES = ['Small', 'Middling', 'Large'] as const;
export const DROPPED = 'What was in the bag lies where you fell. It can be fetched once.', DROPPED_OUTSIDE = 'What was in the bag lies at the top of the last stair. It can be fetched once.';
export const NIGHT_NAME = (n: number) => `${NIGHT} ${n}`; // alloc-ok: once when a night ends
export const COMFORT = 'Easier on the eyes';

export const MUTED = 'No sound', MUTED_NOTE = '[N] turns it off and on at any time.', SOUND_OFF = 'Sound off. [N] brings it back.', SOUND_ON = 'Sound on.', SOUND_NONE = 'No sound here. The address of this page asks for none.';
export const KEPT_NOTE = 'If you stop here, the night starts over. What you wear, carry and have put away is kept.';
/** The page where one of the six is picked. */
export const WHO_WORDS = { does: 'What they do', mouse: ['Left click', 'Right click'], opens: 'Opens at level', cannot: 'The coat will not come off its peg. Nothing has changed.',
  /** By ClassId, under whoever has never been out: which to begin with, and what to expect of the others, in a word. */
  begin: ['A good one to begin with', 'Slow and heavy', 'Patient', 'From afar', 'In company', 'For the brave'] } as const;

/** The controller has been unplugged, or its battery has run down. */
export const PAD_LOST = 'The controller is gone. The night waits for you.';
/** What a hint says instead while a controller is held: whole sentences, without a cap in front. The others are the same for everybody. */
export const PAD_HINTS: Partial<Record<HintId, string>> = {
  walk: 'The left stick walks you. The right one points.', stand: 'Hold A, and you stand and swing.',
  net: 'Hold A where you stand. Two blows open the net.', doorUse: 'A by the door takes you home. The way back stays open.', house: 'A by one of them, to talk. The door on the mat takes you back.', keepsake: 'A picks it up.',
};
/** The hint for whoever holds a controller. What a class says of its two hands stays its own; only the hand is called by its button. */
export const padHint = (id: HintId, cls: number) => PAD_HINTS[id] ?? hintText(id, cls).replace(/^Click one of them/, 'Press A').replace(/^Right click/, 'Press X'); // alloc-ok: when a hint comes up
/** The leaf with the keys and the controller. */
export const KEYS_UI = {
  title: 'Keys and controller', keys: 'Keys', pad: 'Controller', press: 'Press a key', change: 'Press one, and then the key you would like. If the key had another use, the two change places.',
  walk: 'Walk with the keys', walkNote: 'W A S D walks, and the skills move up beside it.', first: 'Back to the first ones', no: 'That key has to stay what it is.',
  rumble: 'Shaking in the hands', rumbleNote: 'As strong as the shaking of the picture.', none: 'Plug one in and press a button on it.', here: 'It is plugged in.',
  drink: 'Chrism', stand: 'Stand still and swing, and take what is beside you', keepsakes: 'Keepsakes', trade: 'Years in the trade', register: 'The register', map: 'Map', names: 'Names on the floor', sound: 'Sound', photo: 'Take a picture',
  up: 'Walk up', left: 'Walk left', down: 'Walk down', right: 'Walk right',
} as const;
/** What the controller does, for the page behind the pause. The caps are names of ui/caps.ts. */
export function padKeysOf(cls: number): readonly (readonly [cap: string, what: string])[] {
  const s = CLASSES[cls]!.skills, name = (at: number) => s[at]!.name;
  return [
    ['walk', 'walk'], ['aim', 'point somewhere else'], ['Click', `${name(Bar.Main)}, take, open, talk`], ['Right click', name(Bar.Second)], ['Space', name(Bar.Step)],
    ['Q', name(Bar.Q)], ['W', name(Bar.W)], ['E', name(Bar.E)], ['R', name(Bar.R)], ['1', 'Chrism, also up on the cross'],
    ['I', 'keepsakes'], ['K', 'your years in the trade'], ['B', 'the register'], ['M', 'map'], ['pause', 'pause'],
    ['Esc', 'on a page: back'], ['LB', 'on a page: turn the leaf, with the one opposite'],
  ];
}
