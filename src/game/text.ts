import type { TwoId } from './data/askedgifts.ts';
import type { FindId, SetId } from './data/finds.ts';
import { BELONGINGS, FOUND } from './words/finds.ts';
import type { ClassKey } from './ids.ts';
import { BIDDER, BIDDER_SAYS } from './words/bidder.ts';
import { EATER, EATER_SAYS } from './words/eater.ts';
import { ALLBRIGHT } from './words/allbright.ts';
import { PERRIN } from './words/perrin.ts';
import { HARVEY } from './words/harvey.ts';
import { HESTER } from './words/hester.ts';
import { IDA_LATER } from './words/house.ts';
import { RINGER, RINGER_SAYS } from './words/ringer.ts';
import { SEXTON, SEXTON_SAYS } from './words/sexton.ts';
import { TELLER, TELLER_SAYS } from './words/teller.ts';
import { DEAD_NAMES_FIELD, FINISHED_FIELD } from './words/fielddead.ts';
import { DEAD_NAMES_WEIR, FINISHED_WEIR } from './words/weir.ts';
import { FINISHED_MORE } from './words/names.ts';
import { DEAD_NAMES_SCHOOL, FINISHED_SCHOOL } from './words/school_dead.ts';
import { DEAD_NAMES_SNOW, FINISHED_SNOW } from './words/snow_dead.ts';
import { FIELD_INSCRIPTIONS, FIELD_PLACES, type FieldPlace } from './words/field.ts';
import { SNOW_INSCRIPTIONS, SNOW_PLACES, type SnowPlace } from './words/snow.ts';
import { SCHOOL_INSCRIPTIONS, SCHOOL_PLACES, type SchoolPlace } from './words/school.ts';

/**
 * Every word the game shows. Plain data and a few pure helpers. What belongs to one of the four other classes alone is in words/.
 *
 * House rules (docs/LORE.md, "Voice"): plain, dry, tender, tradespeople. If a line could be in any
 * fantasy game, it does not belong here. Anything shown during play is at most 70 characters a line.
 *
 * Strings that appear in the middle of a fight are built once, when this module loads
 * (FINISHED_SHOWN), so that the game loop never has to join one.
 */

// ---------------------------------------------------------------------------------------------
// Shared ids
// ---------------------------------------------------------------------------------------------

export type PlaceId = 'stair' | 'well' | 'pouring' | 'belfry' | 'names' | 'ninth' | 'keeping' | 'house'
  | 'landing' | 'towpath' | 'nets' | 'lane' | 'eels' | 'race' | 'wheelhouse' | FieldPlace | SchoolPlace | SnowPlace;
export type FinishedKind = 'tallowed' | 'hound' | 'chandler' | 'tollman' | 'drowned' | 'eelwife' | 'lockman' | 'gleaner' | 'crowman' | 'mower' | 'monitor' | 'slate' | 'ferry_dog' | 'neighbour' | 'lamplighter' | 'coalman' | 'goose';
export type SlotId = 'snuffer' | 'shroud' | 'lantern' | 'ring' | 'hood' | 'gloves' | 'boots' | 'brooch';
export type RarityId = 'plain' | 'kept' | 'cherished';
export type SkillId = 'reap' | 'lance' | 'censer' | 'vigil' | 'snuff' | 'dawnfall' | 'wickstep' | 'chrism';

// ---------------------------------------------------------------------------------------------
// Names of the finished
// ---------------------------------------------------------------------------------------------

export interface Finished {
  readonly name: string;
  /** Reads after the name and a comma: "who whistled for dogs". No full stop. */
  readonly line: string;
  readonly kind: FinishedKind;
  /** People with the same tie knew each other. dealFinished() tries to put them in the same night. */
  readonly tie?: string;
}

export const FINISHED: readonly Finished[] = [
  // The ones who knew each other. Never point this out on screen.
  { name: 'Tam Oake', line: 'who went up first, to warm the bed', kind: 'tallowed', tie: 'bed' },
  { name: 'Berrit Oake', line: 'who said she would be up in a minute', kind: 'tallowed', tie: 'bed' },

  { name: 'Hale Birch', line: 'who whistled for dogs', kind: 'tallowed', tie: 'whistle' },
  { name: 'Button', line: 'who came to one whistle and no other', kind: 'hound', tie: 'whistle' },

  { name: 'Joss Marl', line: 'still owing Annis Tull for eggs', kind: 'tallowed', tie: 'eggs' },
  { name: 'Annis Tull', line: 'who said there was no hurry about the eggs', kind: 'tallowed', tie: 'eggs' },

  { name: 'Nib Farrow', line: 'who left the gate open', kind: 'tallowed', tie: 'gate' },
  { name: 'Wilm Farrow', line: 'who never said whose fault the gate was', kind: 'tallowed', tie: 'gate' },
  { name: 'Soot', line: 'who got out by the gate', kind: 'hound', tie: 'gate' },

  { name: 'Dilly Sedge', line: 'who overslept, and was married at noon anyway', kind: 'tallowed', tie: 'noon' },
  { name: 'Odo Crake', line: 'who rang noon late, once, for a wedding', kind: 'tollman', tie: 'noon' },
  { name: 'Harl Pike', line: 'blamed, ever after, for the late noon', kind: 'tollman', tie: 'noon' },

  { name: 'Perrin Lowe', line: 'whose letters were never signed', kind: 'tallowed', tie: 'letters' },
  { name: 'Agnes Thew', line: 'who knew very well whose letters they were', kind: 'tallowed', tie: 'letters' },

  { name: 'Colm Reddy', line: 'borrower of the abbey ladder', kind: 'tallowed', tie: 'ladder' },
  { name: 'Brother Stepney', line: 'who could have done with that ladder', kind: 'chandler', tie: 'ladder' },

  { name: 'Will Hobley', line: 'the younger twin, by an hour', kind: 'tallowed', tie: 'twins' },
  { name: 'Wen Hobley', line: 'who had one good hour to herself', kind: 'tallowed', tie: 'twins' },

  { name: 'Brother Cuddy', line: 'who salted the porridge twice', kind: 'chandler', tie: 'porridge' },
  { name: 'Brother Ansel', line: "who ate Cuddy's porridge and said thank you", kind: 'chandler', tie: 'porridge' },

  { name: 'Brother Ives', line: 'who blamed the dog for the missing tallow', kind: 'chandler', tie: 'tallow' },
  { name: 'Gravy', line: 'who did eat the tallow', kind: 'hound', tie: 'tallow' },

  { name: 'Aldo Rusk', line: 'who rang softer when the dog was asleep', kind: 'tollman', tie: 'bigbell' },
  { name: 'Tansy', line: 'who slept under the big bell', kind: 'hound', tie: 'bigbell' },

  { name: 'Grete Moss', line: 'who knitted all the left mittens first', kind: 'tallowed', tie: 'mittens' },
  { name: 'Pip Moss', line: 'who wore two left mittens and never said', kind: 'tallowed', tie: 'mittens' },

  { name: 'Rafe Tunny', line: 'who fell down the well and dined out on it', kind: 'tallowed', tie: 'wellstory' },
  { name: 'Sim Dunnock', line: 'who held the rope in the story about the well', kind: 'tallowed', tie: 'wellstory' },

  { name: 'Cass Arrowby', line: 'with one dance kept back for somebody', kind: 'tallowed', tie: 'dance' },
  { name: 'Ned Fallow', line: 'who practised the last dance in the barn', kind: 'tallowed', tie: 'dance' },

  { name: 'Milicent Orr', line: 'who had been to the sea, and mentioned it', kind: 'tallowed', tie: 'sea' },
  { name: 'Bart Orr', line: 'who could have described the sea by then', kind: 'tallowed', tie: 'sea' },

  // The ones who knew a certain child. Nobody says her name in this list until the end of the game.
  { name: 'Nan Ockley', line: 'who taught a girl to count, as far as eight', kind: 'tallowed', tie: 'child' },
  { name: 'Jory Last', line: 'who left growing room in small shoes', kind: 'tallowed', tie: 'child' },
  { name: 'Brother Aldous', line: 'who was told not to sing back to her', kind: 'chandler', tie: 'child' },
  { name: 'Brother Jerome', line: 'who asked the abbot if he was sure', kind: 'chandler', tie: 'child' },
  { name: 'Corm Yarrow', line: 'who cut his own bell down, being asked nicely', kind: 'tollman', tie: 'child' },

  // People of Sallow.
  { name: 'Marra Stead', line: 'who swept her step, then the street', kind: 'tallowed' },
  { name: 'Lettice Bram', line: 'who counted your change back twice, aloud', kind: 'tallowed' },
  { name: 'Hob Turley', line: 'whose cart squeaked, so you knew', kind: 'tallowed' },
  { name: 'Ede Marsh', line: 'who cut the bread thicker if you were sad', kind: 'tallowed' },
  { name: 'Tib Ravel', line: 'never known to get past a cat', kind: 'tallowed' },
  { name: 'Mercy Cobb', line: 'the loudest whisper in the valley', kind: 'tallowed' },
  { name: 'Rollo Penny', line: 'who laughed before he got to the end', kind: 'tallowed' },
  { name: 'Una Slate', line: 'who buried him Monday and planted beans Tuesday', kind: 'tallowed' },
  { name: 'Old Fen Tasker', line: 'who was Old Fen at thirty', kind: 'tallowed' },
  { name: 'Winnow Hythe', line: 'who saved string, and would not say what for', kind: 'tallowed' },
  { name: 'Barnaby Crewe', line: 'late for everything but this', kind: 'tallowed' },
  { name: 'Sukey Dray', line: 'who cried at weddings, to get it over with', kind: 'tallowed' },
  { name: 'Elm Carter', line: 'who always took the muddy side of the path', kind: 'tallowed' },
  { name: 'Petra Loom', line: 'whose hens were named after her sisters', kind: 'tallowed' },
  { name: 'Noll Gantry', line: "who mended the neighbour's side as well", kind: 'tallowed' },
  { name: 'Ivy Pellow', line: 'whose good plates were never used', kind: 'tallowed' },
  { name: 'Tace Brindle', line: 'a quiet man, except with the pig', kind: 'tallowed' },
  { name: 'Abel Stroud', line: 'giver of wrong directions, kindly meant', kind: 'tallowed' },
  { name: 'Hew Dapper', line: 'remembered chiefly for the hat', kind: 'tallowed' },
  { name: 'Rue Candless', line: 'who held her note until the kettle found it', kind: 'tallowed' },
  { name: 'Godwin Shale', line: 'who kept a spare coat by the door', kind: 'tallowed' },
  { name: 'Fern Attley', line: 'who read the last page first', kind: 'tallowed' },
  { name: 'Piers Holloway', line: 'whose chair was turned to face the road', kind: 'tallowed' },
  { name: 'Thea Rudge', line: 'who got up again to check the baby', kind: 'tallowed' },
  { name: 'Cole Barrow', line: 'gravedigger, who dug them a little wide', kind: 'tallowed' },
  { name: 'Marten Fipps', line: 'whose name was spelled wrong on everything', kind: 'tallowed' },
  { name: 'Bess Orchard', line: 'who swore the good apples were bruised', kind: 'tallowed' },
  { name: 'Nessa Quick', line: 'who was not, and had heard the joke', kind: 'tallowed' },
  { name: 'Walter Plum', line: 'winner, once, of a ham', kind: 'tallowed' },
  { name: 'Sorrel Inch', line: 'behind the counter, on a box', kind: 'tallowed' },
  { name: 'Emmot Dale', line: 'beaten by a goat, on purpose', kind: 'tallowed' },
  { name: 'Lorn Haskett', line: 'who slept in the chair after she went', kind: 'tallowed' },
  { name: 'Clemence Ward', line: 'still laying one place too many', kind: 'tallowed' },
  { name: 'Addy Thorpe', line: "who blew on everybody's soup", kind: 'tallowed' },
  { name: 'Tobias Rill', line: 'whose stone skipped seven times, unseen', kind: 'tallowed' },
  { name: 'Hanne Voss', line: 'midwife, who was first to meet most of these', kind: 'tallowed' },
  { name: 'Crispin Hay', line: 'whose sneeze carried to the mill', kind: 'tallowed' },
  { name: 'Ambrose Tench', line: 'third, and proud of the ribbon', kind: 'tallowed' },
  { name: 'Dorcas Pym', line: 'washer of sheets, asker of no questions', kind: 'tallowed' },
  { name: 'Ottilie Grange', line: 'the only one to beat the abbot at draughts', kind: 'tallowed' },
  { name: 'Enoch Wroe', line: 'who read the news to a man who could read', kind: 'tallowed' },
  { name: 'Maud Skerry', line: 'waving until the cart was out of sight', kind: 'tallowed' },
  { name: 'Lew Pottinger', line: 'who only came in to ask the time', kind: 'tallowed' },

  // The dogs. Nobody poured for them.
  { name: 'Biscuit', line: 'wanted for one shoe out of every pair', kind: 'hound' },
  { name: 'Captain', line: 'brave, except about geese', kind: 'hound' },
  { name: 'No', line: 'who thought that was his name', kind: 'hound' },
  { name: 'Thursday', line: 'found on a Tuesday', kind: 'hound' },
  { name: 'Nettle', line: 'who herded the monks in to supper', kind: 'hound' },
  { name: 'Damson', line: 'who sat on feet', kind: 'hound' },
  { name: 'Mister', line: 'who bit the tax collector and was given a chop', kind: 'hound' },
  { name: 'Dot', line: 'in charge of one stone', kind: 'hound' },
  { name: 'Barley', line: 'who leaned', kind: 'hound' },
  { name: 'Duchess', line: 'not a dog for rain', kind: 'hound' },
  { name: 'Tuppence', line: 'the runt, who outlived the litter', kind: 'hound' },
  { name: 'Moth', line: 'who woke the house for a hedgehog', kind: 'hound' },
  { name: 'Bramble', line: 'last seen outside the infirmary door', kind: 'hound' },
  { name: 'Spoon', line: 'who knew which pot', kind: 'hound' },

  // The brothers who poured.
  { name: 'Brother Osric', line: 'with the same burn on the same thumb', kind: 'chandler' },
  { name: 'Brother Mott', line: 'who tested wax with his elbow, like a bath', kind: 'chandler' },
  { name: 'Brother Pask', line: 'who asked to pour the small ones himself', kind: 'chandler' },
  { name: 'Brother Wendel', line: 'who learned each name before he poured it', kind: 'chandler' },
  { name: 'Brother Thrupp', line: 'who kept bees, and told them everything', kind: 'chandler' },
  { name: 'Brother Edric', line: 'who hid honey in the lectern', kind: 'chandler' },
  { name: 'Brother Simkin', line: 'here for the dinners', kind: 'chandler' },
  { name: 'Brother Garrow', line: 'not one straight wick in thirty years', kind: 'chandler' },
  { name: 'Brother Levin', line: 'who wrote home long after home had gone', kind: 'chandler' },
  { name: 'Brother Hollis', line: 'whose hands were always warm', kind: 'chandler' },
  { name: 'Brother Quince', line: 'who sang flat, at the front', kind: 'chandler' },

  // The ringers.
  { name: 'Dunmore Flagg', line: 'deaf by forty, who smiled in case', kind: 'tollman' },
  { name: 'Tully Sparrow', line: 'who rang one-handed, on account of the pie', kind: 'tollman' },
  { name: 'Ham Ostrey', line: 'who rang for fire, flood and his own birthday', kind: 'tollman' },
  { name: 'Jacob Stile', line: 'always sorry about three in the morning', kind: 'tollman' },
  { name: 'Rud Mallow', line: 'who lifted children up to touch the bell', kind: 'tollman' },
  { name: 'Ebb Thornley', line: 'who could not close his hands by the end', kind: 'tollman' },
  { name: 'Gaffer Noakes', line: 'never once thanked for midnight', kind: 'tollman' },
  { name: 'Edmer Sallis', line: 'who rang for his wife, and kept time', kind: 'tollman' },

  // The river's. Only at the Weir.
  ...FINISHED_WEIR,
  ...FINISHED_FIELD,
  ...FINISHED_MORE,
  ...FINISHED_SCHOOL,
  ...FINISHED_SNOW,
];

/** What is shown at the edge of the screen. FINISHED_SHOWN[i] belongs to FINISHED[i]. */
export const FINISHED_SHOWN: readonly string[] = FINISHED.map((f) => `${f.name}, ${f.line}. Finished.`);

/** Who belongs together, by index into FINISHED: the same family or the same tie. Two of these are never read out one after the other. */
export function related(a: number, b: number): boolean {
  const p = FINISHED[a], q = FINISHED[b];
  return p !== undefined && q !== undefined && ((p.tie !== undefined && p.tie === q.tie) || FAMILY[a] === FAMILY[b]);
}
/** The last word of a name, or nothing in common for dogs and brothers, who have no surname. */
const FAMILY: readonly string[] = FINISHED.map((f) => (f.kind === 'hound' || f.kind === 'chandler' || f.kind === 'goose' ? f.name : f.name.slice(f.name.lastIndexOf(' ') + 1)));

/** The end screen reads them back without the last word. It has been said once already. */
export const FINISHED_READ_BACK: readonly string[] = FINISHED.map((f) => `${f.name}, ${f.line}.`);

/** The last two names on the end screen, in this order, whatever else the player finished. */
export const LAST_NAMES: readonly string[] = [
  'Osmer, who sat up.',
  'Linnet, who would not stop singing.',
];

/**
 * Deals the night's names: for each kind, indices into FINISHED in the order to use them.
 * People with a tie are dealt near each other, so that when one of them turns up the others
 * probably will too, but not one straight after the other. `random` returns 0 to 1.
 * Call it once when a run starts; it allocates.
 */
export function dealFinished(random: () => number): Record<FinishedKind, number[]> {
  const byTie = new Map<string, number>();
  const score = FINISHED.map((f) => {
    if (f.tie === undefined) return random();
    let s = byTie.get(f.tie);
    if (s === undefined) {
      s = random() * 0.75;
      byTie.set(f.tie, s);
    }
    return s + random() * 0.25;
  });
  const decks: Record<FinishedKind, number[]> = { tallowed: [], hound: [], chandler: [], tollman: [], drowned: [], eelwife: [], lockman: [], gleaner: [], crowman: [], mower: [], monitor: [], slate: [], ferry_dog: [], neighbour: [], lamplighter: [], coalman: [], goose: [] };
  FINISHED.forEach((f, i) => decks[f.kind].push(i));
  for (const deck of Object.values(decks)) deck.sort((a, b) => score[a]! - score[b]!);
  return decks;
}

// ---------------------------------------------------------------------------------------------
// Inscriptions
// ---------------------------------------------------------------------------------------------

/**
 * How it got there, for styling.
 * carved: by the abbey, on purpose. chalk and scratched: by hand. noticed: nobody wrote it, it is
 * what the player sees, so set it in the caption style and not as writing.
 */
export type InscriptionHand = 'carved' | 'chalk' | 'scratched' | 'noticed';

export interface Inscription {
  readonly id: string;
  readonly hand: InscriptionHand;
  readonly on: 'wall' | 'lamp';
  readonly lines: readonly [string] | readonly [string, string];
}

export const INSCRIPTIONS: Readonly<Record<PlaceId, readonly Inscription[]>> = {
  stair: [
    { id: 'stair_feet', hand: 'carved', on: 'wall', lines: ['Wipe your feet.', 'The dead can wait. They are good at it.'] },
    { id: 'stair_paid', hand: 'carved', on: 'wall', lines: ['Mourners and ringers: paid at the door,', 'and fed. Diggers, wipe the spade.'] },
    { id: 'stair_carry', hand: 'carved', on: 'wall', lines: ['Bearers: mind the turn.', 'We have dropped a mayor here.'] },
    { id: 'stair_wanted', hand: 'chalk', on: 'wall', lines: ['Wanted, for one night, a whole funeral for', '(the rest has been rubbed out)'] },
    { id: 'stair_wait', hand: 'scratched', on: 'wall', lines: ['Told to wait here.', 'Did not ask how long.'] },
  ],
  well: [
    { id: 'well_drop', hand: 'carved', on: 'wall', lines: ['Water for the living.', 'Do not drop things in to hear how deep.'] },
    { id: 'well_days', hand: 'chalk', on: 'wall', lines: ['Days since the last burying: 4,018', 'It used to say 3.'] },
    { id: 'well_rope', hand: 'chalk', on: 'wall', lines: ['Rope wants mending.', 'Reported.  Reported.  Reported.'] },
    { id: 'well_week', hand: 'carved', on: 'wall', lines: ['Washing, Monday. Burying, Tuesday.', 'If wet, the other way about.'] },
    { id: 'well_supper', hand: 'noticed', on: 'wall', lines: ['Supper is laid.', 'It has been laid for some time.'] },
  ],
  pouring: [
    { id: 'pouring_lamp', hand: 'carved', on: 'lamp', lines: ['Light this one and stand a while.', 'It likes company.'] },
    { id: 'pouring_one', hand: 'carved', on: 'wall', lines: ['One candle, one person.', 'Thumbs out of the wax.'] },
    { id: 'pouring_rich', hand: 'carved', on: 'wall', lines: ["A miller's burns as long as a duke's.", 'Tell the duke before he pays.'] },
    { id: 'pouring_small', hand: 'carved', on: 'wall', lines: ['Small moulds are on the low shelf.', 'Take your time over those.'] },
    { id: 'pouring_short', hand: 'chalk', on: 'wall', lines: ['Two short again on the third row.', 'Whoever it is, please just ask.'] },
    { id: 'pouring_name', hand: 'chalk', on: 'wall', lines: ['Say the name while it sets', 'or it sets crooked.'] },
    { id: 'pouring_kept', hand: 'chalk', on: 'wall', lines: ['Maud, yours is under the plate.', 'We have said you are at chapel.'] },
  ],
  belfry: [
    { id: 'belfry_lamp', hand: 'carved', on: 'lamp', lines: ['Kept lit for the ringers,', 'who come down in the dark.'] },
    { id: 'belfry_order', hand: 'chalk', on: 'wall', lines: ['No bells until further notice.', 'She sleeps badly. By order, the abbot'] },
    { id: 'belfry_margit', hand: 'carved', on: 'wall', lines: ['Do not stand under Margit.', 'She was hung by a cousin.'] },
    { id: 'belfry_shout', hand: 'chalk', on: 'wall', lines: ['If you want us, shout up.', 'If we wave, we did not hear.'] },
    { id: 'belfry_hour', hand: 'scratched', on: 'wall', lines: ['What time is it?', '(the same hand, forty or fifty times)'] },
    { id: 'belfry_noon', hand: 'noticed', on: 'wall', lines: ['This one was Noon.', 'Nine men to lift it, and one to say stop.'] },
  ],
  names: [
    { id: 'names_lamp', hand: 'carved', on: 'lamp', lines: ['Hold a light up to the wall', 'and read them one before you go.'] },
    { id: 'names_here', hand: 'carved', on: 'wall', lines: ['HERE IS', '(the rest has been scraped away)'] },
    { id: 'names_mason', hand: 'scratched', on: 'wall', lines: ['I cut every name on this wall.', 'I cannot tell you one. The mason'] },
    { id: 'names_dog', hand: 'scratched', on: 'wall', lines: ['Good dog.', 'Put here at night, against the rules.'] },
    { id: 'names_room', hand: 'chalk', on: 'wall', lines: ['Leave me the one beside him.', 'I am in no rush, tell him.'] },
    { id: 'names_wrong', hand: 'noticed', on: 'wall', lines: ['One niche gets a fresh candle every night.', 'It was cut for a man of six foot.'] },
    { id: 'names_kit', hand: 'chalk', on: 'wall', lines: ['Kit Marrow, six and three quarters.', 'The three quarters is to go on.'] },
    { id: 'names_coats', hand: 'carved', on: 'wall', lines: ['Coats, lent to hired hands for the night.', 'Bring it back. That is, come back.'] },
  ],
  ninth: [
    { id: 'ninth_count', hand: 'chalk', on: 'wall', lines: ['1 2 3 4 5 6 7 8', '1 2 3 4'] },
    { id: 'ninth_step', hand: 'chalk', on: 'wall', lines: ['Mason: take the ninth step out,', 'so that she is right.'] },
    { id: 'ninth_tomorrow', hand: 'scratched', on: 'wall', lines: ['I will put it out tomorrow.', 'I will put it out tomorrow.'] },
    { id: 'ninth_shoes', hand: 'noticed', on: 'wall', lines: ['One pair of shoes, small.', 'Somebody still polishes them.'] },
    { id: 'ninth_turn', hand: 'scratched', on: 'wall', lines: ['We took turns sitting up with him.', 'I am the last turn.'] },
  ],
  keeping: [
    { id: 'keeping_rule', hand: 'carved', on: 'wall', lines: ['A candle is for sitting beside.', 'When it is low, be kind, and be quick.'] },
    { id: 'keeping_guess', hand: 'scratched', on: 'wall', lines: ['Not Ruth. Not Annis. Not Wren.', 'Nearly Wren.'] },
    { id: 'keeping_fed', hand: 'scratched', on: 'wall', lines: ['Fed her two from the east row.', 'Fed her the east row.'] },
    { id: 'keeping_blanket', hand: 'noticed', on: 'wall', lines: ['There is a blanket round the candle.', 'It has caught fire twice, and been darned.'] },
  ],
  house: [
    { id: 'house_slate', hand: 'chalk', on: 'wall', lines: ['Owed: one loaf, one loaf, one loaf.', 'Never collected.'] },
    { id: 'house_marks', hand: 'noticed', on: 'wall', lines: ['Pencil marks up the door frame, a year by each.', 'The top one comes to your chin.'] },
    { id: 'house_bearers', hand: 'carved', on: 'wall', lines: ['Bearers may put it down here', 'and have something hot.'] },
  ],
  landing: [
    { id: 'landing_ferry', hand: 'carved', on: 'wall', lines: ['Ferry: ring once and wait.', 'Ringing twice does not make him row.'] },
    { id: 'landing_fares', hand: 'chalk', on: 'wall', lines: ['One person, a penny. One pig, twopence.', 'Say which.'] },
    { id: 'landing_sam', hand: 'scratched', on: 'wall', lines: ['Gone to look for the river.', 'Back when it is.'] },
    { id: 'landing_boots', hand: 'noticed', on: 'wall', lines: ['Boots, set out on a rack to dry.', 'The tide mark is above the rack.'] },
  ],
  towpath: [
    { id: 'towpath_horse', hand: 'carved', on: 'wall', lines: ['Horses have the wall side.', 'They have been told.'] },
    { id: 'towpath_flood', hand: 'carved', on: 'wall', lines: ['Highest water ever known.', '(the mark is at your knee)'] },
    { id: 'towpath_marks', hand: 'chalk', on: 'wall', lines: ['Up a hand. Up a hand. Up a hand.', 'Has anybody told Hester?'] },
    { id: 'towpath_supper', hand: 'noticed', on: 'wall', lines: ['Supper for the bargemen, under a cloth.', 'Two of the plates have floated off.'] },
    { id: 'towpath_wash', hand: 'chalk', on: 'wall', lines: ['Whoever keeps taking in my washing:', 'thank you. It is still wet.'] },
  ],
  nets: [
    { id: 'nets_lamp', hand: 'carved', on: 'lamp', lines: ['Left burning for the late boats.', 'If it is out, somebody is home.'] },
    { id: 'nets_mend', hand: 'carved', on: 'wall', lines: ['Mend it the same day.', 'A hole does not get smaller for waiting.'] },
    { id: 'nets_floats', hand: 'chalk', on: 'wall', lines: ['Glass ones to Peg, she likes the green.', 'Cork ones to anybody.'] },
    { id: 'nets_long', hand: 'scratched', on: 'wall', lines: ['This one is for the whole river.', 'She says make it finer. A boy is small.'] },
    { id: 'nets_catch', hand: 'noticed', on: 'wall', lines: ['One cap out of the river, dried and brushed.', 'It is not his. They kept it in case.'] },
    { id: 'nets_count', hand: 'chalk', on: 'wall', lines: ['Boats out: 9. Boats in: 8.', 'Leave the lamp.'] },
  ],
  lane: [
    { id: 'lane_lamp', hand: 'carved', on: 'lamp', lines: ['Walk on the crown of the road.', 'The rest of it is somebody\'s step.'] },
    { id: 'lane_sill', hand: 'chalk', on: 'wall', lines: ['Moved upstairs.', 'Moved up to the hill. Key is where it was.'] },
    { id: 'lane_milk', hand: 'noticed', on: 'wall', lines: ['The milk has been put out on the sill,', 'a little higher than last time.'] },
    { id: 'lane_school', hand: 'chalk', on: 'wall', lines: ['No school while it is over the bench.', 'Wat Quill is not to swim to it.'] },
    { id: 'lane_door', hand: 'scratched', on: 'wall', lines: ['We are all right.', 'We are all right.  Is anybody'] },
    { id: 'lane_chair', hand: 'noticed', on: 'wall', lines: ['Chairs on the table, table on the bed.', 'They left it tidy for the river.'] },
    { id: 'lane_shop', hand: 'carved', on: 'wall', lines: ['Candles, string, and advice.', 'The advice is by the pound.'] },
    { id: 'lane_cap', hand: 'noticed', on: 'wall', lines: ['A cap on the last peg, marked Wat.', 'The boards under it are wet. He swam.'] },
  ],
  eels: [
    { id: 'eels_lamp', hand: 'carved', on: 'lamp', lines: ['Lamp for the night catch.', 'They come up to look at it. Do not wave.'] },
    { id: 'eels_lids', hand: 'carved', on: 'wall', lines: ['Lids on.', 'They can count, and they can climb.'] },
    { id: 'eels_fed', hand: 'chalk', on: 'wall', lines: ['Fed Monday. Fed Monday. Fed Monday.', 'What day is it?'] },
    { id: 'eels_hatch', hand: 'chalk', on: 'wall', lines: ['Stand off the hatch', 'when somebody shouts, or when nobody does.'] },
    { id: 'eels_big', hand: 'noticed', on: 'wall', lines: ['One tank has a name on it: Alderman.', 'He was only ever going to be looked at.'] },
    { id: 'eels_wind', hand: 'scratched', on: 'wall', lines: ['It turns easy when it is empty.', 'It has not turned easy since.'] },
    { id: 'eels_hut', hand: 'noticed', on: 'wall', lines: ['One bed, one blanket, and two stools.', 'One of the stools is a boy\'s height.'] },
  ],
  race: [
    { id: 'race_rule', hand: 'carved', on: 'wall', lines: ['No child on the wall.', 'Not for a ball. Not for a hat.'] },
    { id: 'race_shut', hand: 'chalk', on: 'wall', lines: ['Shut one. Shut two. Shut all nine.', 'He is not to go any further.'] },
    { id: 'race_hat', hand: 'noticed', on: 'wall', lines: ['A boy\'s cap on a nail, at a boy\'s height.', 'Dry. Somebody sees to that.'] },
    { id: 'race_past', hand: 'scratched', on: 'wall', lines: ['Asked her to let us past.', 'She said soon.'] },
  ],
  wheelhouse: [
    { id: 'wheel_flour', hand: 'carved', on: 'wall', lines: ['Fair weight, and a handful over', 'for the walk home.'] },
    { id: 'wheel_face', hand: 'scratched', on: 'wall', lines: ['Brown eyes. Grey eyes.', 'They were eyes like his.'] },
    { id: 'wheel_height', hand: 'noticed', on: 'wall', lines: ['Notches on the door post, up to nine years old.', 'A tenth, cut every year since, by guess.'] },
  ],
  ...FIELD_INSCRIPTIONS,
  ...SCHOOL_INSCRIPTIONS,
  ...SNOW_INSCRIPTIONS,
};

/**
 * What the vigil lamps give back, in the order they are lit, whichever hall comes first: the name has to be
 * the last thing learned. LAMP_MEMORIES[level.lampsLit - 1]. Word for word from docs/LORE.md.
 */
export const LAMP_MEMORIES: readonly string[] = [
  'She was afraid of the bells, so he had them stopped.',
  'She counted the stairs aloud, and always lost her place at nine.',
  'She would not stop singing, so they called her Linnet.',
];

/** What hovering over one of the dead says, by kind. */
export const DEAD_NAMES: Readonly<Record<FinishedKind, string>> = {
  tallowed: 'Tallowed', hound: 'Wickhound', chandler: 'Chandler', tollman: 'Tollman',
  ...DEAD_NAMES_WEIR,
  ...DEAD_NAMES_FIELD,
  ...DEAD_NAMES_SCHOOL,
  ...DEAD_NAMES_SNOW,
};

// ---------------------------------------------------------------------------------------------
// Osmer
// ---------------------------------------------------------------------------------------------

export type OsmerMoment =
  | 'enter' | 'phase1' | 'sweep' | 'phase2' | 'lampsOut' | 'lampRelit' | 'summon'
  | 'phase3' | 'ask' | 'playerLow' | 'playerDead' | 'named' | 'end';

/** Moments in OSMER_IN_ORDER are said from first to last. In the others, pick any one. */
export const OSMER: Readonly<Record<OsmerMoment, readonly string[]>> = {
  enter: [
    'You are a draught. That is all. Shut the door.',
    'Are you the doctor? We sent for a doctor.',
    'Wipe your feet. She has only just gone off.',
    'No visitors. Come back when she is well.',
  ],
  phase1: [
    'Keep your voice down.',
    'Eleven winters, and she has not been cold once.',
    'I am only keeping her until morning.',
    'You do this for money. For money and a loaf.',
    'I have sat with her. You have only walked in.',
    'Nobody else remembers her. I do it for everyone.',
  ],
  sweep: [
    'Back from the candle.',
    'You are letting the cold in.',
    'Mind your sleeve.',
    'Not so near.',
    'Out. Out.',
  ],
  phase2: [
    'Take them. Take all of them. She is cold.',
    'One more. One more and she will settle.',
    'Whose are they? Nobody has come for them.',
    'I meant to put them back.',
  ],
  lampsOut: [
    'Those are wanted here.',
    'Lamps out. She cannot sleep with them.',
    'Borrowed. Only borrowed.',
    'Hush now. Dark now.',
  ],
  lampRelit: [
    "Don't. She will see what I look like.",
    'Who lit that? Who said you could?',
    'It is too bright. I can see the shoes.',
    'I had that put out.',
  ],
  summon: [
    'You on the stairs. You at the sink. Come up.',
    'Somebody hold that door.',
    'Up, brothers. There is pouring to do.',
    'Bring what you have left. Bring it here.',
  ],
  phase3: [
    'My hands. Look, those are my hands.',
    'I had it this morning. I had it.',
    'I was going to put it out tomorrow.',
    'She had a way of. She used to. Every evening.',
    'It was a small name. It took no time to say.',
  ],
  ask: [
    'What was she called?',
    'You have been down the stairs. What was she called?',
    'I have tried them all. I have tried all of them.',
    'You lit the lamps. You heard. Say it.',
    'I called her in for supper by it. I must have.',
  ],
  playerLow: [
    'Sit down. You look tired.',
    'You are burning low. I know the look.',
    'Who lit that lantern for you?',
    'It would be no trouble to pour you one.',
  ],
  playerDead: [
    'There. Quiet. She likes it quiet.',
    'What were they called? Did they say?',
    'Somebody ought to sit with that one.',
    'And shut the door after you.',
  ],
  named: [
    'Linnet.',
    'She sang on the stairs. I used to tell her off for it.',
    'I used to tell her off.',
  ],
  end: [
    'It is very late. She should have been in bed years ago.',
    'I sent for you. I remember now.',
    'It was only to be one night.',
    'Here. You do it. I never could.',
    'Thank you for coming out.',
  ],
};

export const OSMER_IN_ORDER: readonly OsmerMoment[] = ['named', 'end'];

/** Under his name, one for each phase. */
export const BOSS_PHASES: readonly string[] = ['the Keeper', 'the Pourer', 'the Father'];

/** The only word anybody who goes in says in the abbey, whichever of the six it is. It goes before OSMER.named. The other one is in IDA_EVENINGS. */
export const PLAYER_SAYS = 'Linnet.';

// ---------------------------------------------------------------------------------------------
// Keepsakes
// ---------------------------------------------------------------------------------------------

export interface ItemBase {
  readonly id: string;
  readonly slot: SlotId;
  readonly name: string;
  readonly flavour: string;
  /** Only one class can use it: its weapons, and what changes its own skills. Everybody's when it is not there. */
  readonly for?: ClassKey;
  /** Whose it was, for the belongings (data/finds.ts). They are kept things, with a name of their own. */
  readonly of?: SetId;
  /** The id of the thing whose picture it shares, while it has none. */
  readonly pic?: string;
}

export const ITEMS: readonly ItemBase[] = [
  { id: 'kitchen_snuffer', slot: 'snuffer', name: 'Kitchen Snuffer', flavour: 'Has taken the tops off candles, eggs and one thumb.', for: 'mourner' },
  { id: 'daisy_hook', slot: 'snuffer', name: "Apprentice's Hook", flavour: 'Worn down by somebody who practised on daisies.', for: 'mourner' },
  { id: 'left_snuffer', slot: 'snuffer', name: 'Left-Handed Snuffer', flavour: 'Made for Edie Croom, who was told there was no such thing.', for: 'mourner' },
  { id: 'verger_pole', slot: 'snuffer', name: "Verger's Pole", flavour: 'For high candles, cobwebs and, one evening, a bat.', for: 'mourner' },
  { id: 'borrowed_snuffer', slot: 'snuffer', name: 'Borrowed Snuffer', flavour: '"Return to M. Tarn," it says. Nobody liked to ask who.', for: 'mourner' },
  { id: 'ash_snuffer', slot: 'snuffer', name: 'Ash-Handled Snuffer', flavour: 'The handle has outlasted two wives and a roof.', for: 'mourner' },
  { id: 'quiet_snuffer', slot: 'snuffer', name: 'Felted Snuffer', flavour: 'Padded, so as not to wake whoever had dozed off.', for: 'mourner' },

  { id: 'sitting_shawl', slot: 'shroud', name: 'Sitting-Up Shawl', flavour: 'Worn thin at one shoulder, where a baby went.' },
  { id: 'funeral_best', slot: 'shroud', name: 'Funeral Best', flavour: 'Let out three times. He enjoyed the ham.' },
  { id: 'patched_shroud', slot: 'shroud', name: 'Patched Shroud', flavour: 'Nineteen patches. Only the first is badly sewn.' },
  { id: 'sale_linen', slot: 'shroud', name: 'Undyed Linen', flavour: 'She bought it for herself at a sale, forty years early.' },
  { id: 'toast_habit', slot: 'shroud', name: 'Winter Habit', flavour: 'Has a pocket sewn inside the pocket. There are crumbs in it.' },
  { id: 'ferry_oilskin', slot: 'shroud', name: "Ferryman's Oilskin", flavour: 'He never learned to swim. He said it would look like doubt.' },
  { id: 'sheep_cloak', slot: 'shroud', name: 'Hill Cloak', flavour: 'Smells of sheep. So did Lorrie Tamsin, and no complaints.' },

  { id: 'byre_lantern', slot: 'lantern', name: 'Byre Lantern', flavour: 'Hung over thirty calvings. It is not easily shocked.' },
  { id: 'mended_lantern', slot: 'lantern', name: 'Mended Lantern', flavour: 'Dropped on their wedding night. They kept all the pieces.' },
  { id: 'window_lamp', slot: 'lantern', name: 'Window Lamp', flavour: 'Lit for a son at sea. He came home and nobody told the lamp.' },
  { id: 'shaded_lamp', slot: 'lantern', name: 'Half-Shaded Lamp', flavour: 'Dark on one side, so that one of them could sleep.' },
  { id: 'poacher_lantern', slot: 'lantern', name: "Poacher's Lantern", flavour: "It has the gamekeeper's initials on it." },
  { id: 'horse_lantern', slot: 'lantern', name: 'Tin Lantern', flavour: 'A child punched the holes. One is meant to be a horse.' },
  { id: 'ninepenny_lamp', slot: 'lantern', name: 'Ninepenny Lamp', flavour: 'He got it for fourpence, and told you so by its light.' },

  { id: 'curtain_ring', slot: 'ring', name: 'Curtain Ring', flavour: 'He said he would get her a real one. She said, what for.' },
  { id: 'thimble_ring', slot: 'ring', name: 'Cut Thimble', flavour: 'Made on the last day of her eyesight, and quite straight.' },
  { id: 'soap_ring', slot: 'ring', name: 'Plain Band', flavour: 'It took soap to get off. Then she wanted it back on.' },
  { id: 'cards_ring', slot: 'ring', name: "Card Player's Ring", flavour: 'Two brothers won it from each other every winter.' },
  { id: 'bell_ring', slot: 'ring', name: 'Bell-Metal Ring', flavour: 'Hold it in your teeth and it still hums.' },
  { id: 'string_ring', slot: 'ring', name: 'Bit of String', flavour: 'Tied on to remember something. It is a very good knot.' },
  { id: 'thread_ring', slot: 'ring', name: 'Threaded Ring', flavour: 'Wound with wool on the inside. He had got thin by then.' },

  { id: 'haymaking_hood', slot: 'hood', name: 'Haymaking Hood', flavour: 'One hood between three sisters. They freckled in turns.' },
  { id: 'bee_veil', slot: 'hood', name: "Beekeeper's Veil", flavour: 'The bees got in once. He stood still and finished his pipe.' },
  { id: 'choir_hood', slot: 'hood', name: 'Choir Hood', flavour: 'Deep enough to sleep in. The abbot only looked at the front row.' },
  { id: 'rain_hood', slot: 'hood', name: 'Rain Hood', flavour: 'It has kept the wet off four people and a cake.' },
  { id: 'knitted_cap', slot: 'hood', name: 'Knitted Cap', flavour: 'Her first. The ears are for some other kind of head.' },
  { id: 'widow_hood', slot: 'hood', name: "Widow's Hood", flavour: 'Black for a year. Then she put the red ribbon back.' },

  { id: 'odd_gloves', slot: 'gloves', name: 'Odd Gloves', flavour: 'Two people lost one each, and it was cold.' },
  { id: 'hedger_gloves', slot: 'gloves', name: "Hedger's Gloves", flavour: 'He always told the hedge what he was about to do to it.' },
  { id: 'church_gloves', slot: 'gloves', name: 'Church Gloves', flavour: 'She took one off to shake his hand. He told people.' },
  { id: 'market_mitts', slot: 'gloves', name: 'Market Mitts', flavour: 'No fingers, for counting change. No change, most weeks.' },
  { id: 'farrier_gloves', slot: 'gloves', name: "Farrier's Gloves", flavour: 'The horse stood on this one. He had just taken his hand out.' },
  { id: 'string_mittens', slot: 'gloves', name: 'Mittens on a String', flavour: 'Threaded through both sleeves, so he lost the coat instead.' },

  { id: 'second_boots', slot: 'boots', name: 'Second-Best Boots', flavour: 'He went in the best pair. These stayed on the mat.' },
  { id: 'dancing_shoes', slot: 'boots', name: 'Dancing Shoes', flavour: 'Worn through at the wedding. Resoled for the christening.' },
  { id: 'carrier_boots', slot: 'boots', name: "Letter Carrier's Boots", flavour: 'They know every gate in the valley, and which dog.' },
  { id: 'yard_clogs', slot: 'boots', name: 'Yard Clogs', flavour: 'You could hear her coming. She meant it as a courtesy.' },
  { id: 'leaking_boots', slot: 'boots', name: 'Wading Boots', flavour: 'The left one leaks. He always put the right one in first.' },
  { id: 'handed_boots', slot: 'boots', name: 'Handed-Down Boots', flavour: 'Five brothers were careful with them. Then came Alice.' },

  { id: 'coat_button', slot: 'brooch', name: 'Coat Button on a Pin', flavour: 'She cut it off while he slept, the night before he sailed.' },
  { id: 'pewter_hen', slot: 'brooch', name: 'Pewter Hen', flavour: 'From somebody who had been told she liked hens.' },
  { id: 'thistle_pin', slot: 'brooch', name: 'Thistle Pin', flavour: 'The third time he gave it to her, she did not give it back.' },
  { id: 'glass_curl', slot: 'brooch', name: 'Curl Under Glass', flavour: 'Everyone knew whose it was, so nobody wrote it down.' },
  { id: 'plough_medal', slot: 'brooch', name: 'Ploughing Medal', flavour: 'First prize. There was the one plough.' },
  { id: 'jam_pin', slot: 'brooch', name: 'Bent Shawl Pin', flavour: 'Bent opening a jar. She said the jam was worth it.' },
  ...RINGER.weapons, ...SEXTON.weapons, ...TELLER.weapons, ...BIDDER.weapons, ...EATER.weapons,
];

export type EffectId =
  | 'lanceFork' | 'danceFire' | 'reapWave' | 'vigilTwin' | 'snuffChain' | 'censerPull'
  | 'dawnEcho' | 'flameOnHurt' | 'lampwalk' | 'houndsAfraid' | 'slowWax' | 'lastBreath'
  | 'softTread' | 'openHood' | 'warmHands' | 'coinTrail' | 'sureFoot' | 'lateGuest' | 'secondCup' | 'borrowedTime'
  | 'longHum' | 'walkingBell' | 'lastToll' | 'deepGrave' | 'secondStone' | 'sharedPlot'
  | 'moreBees' | 'newHive' | 'winterHoney' | 'oneMore' | 'warmWelcome' | 'longFarewell';

export interface CherishedItem extends ItemBase {
  readonly effect: EffectId | FindId | TwoId;
  /** Plain language, no numbers: the numbers live in src/game/data and may be tuned. */
  readonly effectText: string;
}

/** Most of these belonged to somebody in FINISHED. That is the joke, or the other thing. */
export const CHERISHED: readonly CherishedItem[] = [
  { id: 'hobley_fork', slot: 'snuffer', name: "The Hobleys' Toasting Fork", flavour: 'Two prongs, after the arguments.', effect: 'lanceFork', effectText: 'Cinder Lance splits in two at the first enemy it finishes.', for: 'mourner' },
  { id: 'slate_hook', slot: 'snuffer', name: "Una Slate's Bean Hook", flavour: 'She was out with it again on the Tuesday.', effect: 'reapWave', effectText: "Reap's third swing throws a wave of fire.", for: 'mourner' },
  { id: 'last_orders', slot: 'snuffer', name: 'Last Orders', flavour: 'It cleared the taproom. One look, then the next man.', effect: 'snuffChain', effectText: 'When Snuff finishes one, it falls on the next weak one nearby.', for: 'mourner' },
  { id: 'arrowby_shawl', slot: 'shroud', name: "Cass Arrowby's Dancing Shawl", flavour: 'One dance left in it.', effect: 'danceFire', effectText: "Wickstep's line of fire burns twice as long.", for: 'mourner' },
  { id: 'shale_coat', slot: 'shroud', name: "Godwin Shale's Spare Coat", flavour: 'Kept by the door for whoever needed it. That is you.', effect: 'lampwalk', effectText: 'You walk faster while your Flame is over half.' },
  { id: 'goose_cloak', slot: 'shroud', name: 'The Goose Cloak', flavour: 'Captain never found out it was only feathers.', effect: 'houndsAfraid', effectText: 'Wickhounds hang back longer, and will not leap from in front.' },
  { id: 'oake_lamp', slot: 'lantern', name: "The Oakes' Bedside Lamp", flavour: 'Two wicks. Whoever was up last put out the second.', effect: 'vigilTwin', effectText: 'Vigil plants two candles.', for: 'mourner' },
  { id: 'quince_censer', slot: 'lantern', name: "Brother Quince's Censer", flavour: 'Smelled of oranges. The back row moved up.', effect: 'censerPull', effectText: 'Censer drags the dead in towards you.', for: 'mourner' },
  { id: 'marsh_lamp', slot: 'lantern', name: "Ede Marsh's Kitchen Lamp", flavour: 'You sat down for a minute, and it was dark out.', effect: 'slowWax', effectText: 'The dead walk slower inside your light.' },
  { id: 'orr_ring', slot: 'ring', name: "Milicent Orr's Sea Ring", flavour: 'She went once. You heard about it twice.', effect: 'dawnEcho', effectText: 'Dawnfall breaks a second time, smaller.', for: 'mourner' },
  { id: 'osric_ring', slot: 'ring', name: "Brother Osric's Thumb Ring", flavour: 'He said the burn kept his mind on the work.', effect: 'flameOnHurt', effectText: 'Being hurt gives you Flame.' },
  { id: 'berrit_ring', slot: 'ring', name: "Berrit Oake's Ring", flavour: 'In a minute, she said. She was finishing a row.', effect: 'lastBreath', effectText: 'Once for each lamp you light, a killing blow leaves you standing.' },
  { id: 'rudge_hood', slot: 'hood', name: "Thea Rudge's Night Hood", flavour: 'She knew which boards. The baby never woke.', effect: 'softTread', effectText: 'The dead take longer to notice you.' },
  { id: 'tunny_hood', slot: 'hood', name: "Rafe Tunny's Well Hood", flavour: 'It was dark down there, so he hit it. It was the bucket.', effect: 'openHood', effectText: 'The lower your lantern burns, the harder you hit.' },
  { id: 'hollis_gloves', slot: 'gloves', name: "Brother Hollis's Gloves", flavour: 'Mostly he carried them. People wanted the hands.', effect: 'warmHands', effectText: "Your third blow in a row mends you a little for each one it hits." },
  { id: 'bram_gloves', slot: 'gloves', name: "Lettice Bram's Counter Gloves", flavour: 'Thumbs worn through. Nobody went home a penny short.', effect: 'coinTrail', effectText: 'Each time you pick up pennies you get a little Flame.' },
  { id: 'carter_boots', slot: 'boots', name: "Elm Carter's Muddy Boots", flavour: 'The clean side was yours. It was never mentioned.', effect: 'sureFoot', effectText: 'After your step, nothing can hurt you for a moment longer.' },
  { id: 'crewe_boots', slot: 'boots', name: "Barnaby Crewe's Boots", flavour: 'He had stopped to do them up. He had always stopped.', effect: 'lateGuest', effectText: 'Stand still for a second, and your next blow lands twice.' },
  { id: 'ward_spoon', slot: 'brooch', name: "Clemence Ward's Spoon Brooch", flavour: 'Made out of the other spoon, when she was ready to.', effect: 'secondCup', effectText: 'Chrism fills some of your Flame as well.' },
  { id: 'pottinger_pin', slot: 'brooch', name: "Lew Pottinger's Watch Pin", flavour: 'There is no watch on it. He liked to come in and ask.', effect: 'borrowedTime', effectText: 'Skills are ready sooner while one of the dead burns near you.' },
  ...RINGER.cherished, ...SEXTON.cherished, ...TELLER.cherished, ...BIDDER.cherished, ...EATER.cherished, ...FOUND,
];
export { BELONGINGS };

/**
 * Words for kept items. The first affix goes in front and the second one after a comma, the way a
 * shopkeeper would say it: "Whetted Kitchen Snuffer, lucky". `stat` is a tooltip; # is the number.
 */
export type AffixId =
  | 'damage' | 'fire' | 'health' | 'armour' | 'speed' | 'flameMax' | 'flameGain' | 'light'
  | 'critical' | 'cooldown' | 'chrism';

export interface AffixWords {
  readonly before: string;
  readonly after: string;
  readonly stat: string;
}

export const AFFIXES: Readonly<Record<AffixId, AffixWords>> = {
  damage: { before: 'Whetted', after: 'kept sharp', stat: '+#% damage' },
  fire: { before: 'Scorched', after: 'still warm', stat: '+#% fire damage' },
  health: { before: 'Well-Fed', after: 'smelling of soup', stat: '+# health' },
  armour: { before: 'Double-Stitched', after: 'made to last', stat: '#% less damage taken' },
  speed: { before: 'Brisk', after: 'light to carry', stat: '+#% walking speed' },
  flameMax: { before: 'Deep', after: 'filled to the top', stat: '+# Flame' },
  flameGain: { before: 'Thrifty', after: 'nothing wasted', stat: '+#% Flame gained' },
  light: { before: 'Polished', after: 'good to read by', stat: '+#% light' },
  critical: { before: 'Lucky', after: 'found on a good day', stat: '+#% chance of a telling blow' },
  cooldown: { before: 'Punctual', after: 'never late', stat: 'Skills are ready #% sooner' },
  chrism: { before: 'Soothing', after: 'smelling of cloves', stat: '+#% healing from Chrism' },
};

/** Builds a kept item's name. Call it when the item drops, not every frame. */
export function keptName(base: string, first: AffixId, second?: AffixId): string {
  const name = `${AFFIXES[first].before} ${base}`; // alloc-ok: about 15 keepsakes in a run
  return second === undefined ? name : `${name}, ${AFFIXES[second].after}`; // alloc-ok: about 15 keepsakes in a run
}

// ---------------------------------------------------------------------------------------------
// The Late House
// ---------------------------------------------------------------------------------------------

export type NpcKey = 'ida' | 'bess' | 'tobit' | 'maud';
/** By NpcId - 1 (game/ids.ts). */
export const NPC_KEYS: readonly NpcKey[] = ['ida', 'bess', 'tobit', 'maud'];

export interface NpcText {
  readonly name: string;
  readonly under: string;
  /** What stands over their page. */
  readonly page: string;
}
export const NPCS: Readonly<Record<NpcKey, NpcText>> = {
  ida: { name: 'Ida', under: 'who sits up', page: 'The cupboard' },
  bess: { name: 'Bess Harrow', under: 'burying clothes, and others', page: 'What Bess has cut' },
  tobit: { name: 'Tobit Fenn', under: 'small things, bought and sold', page: "What's in the case" },
  maud: { name: 'Sister Maud', under: 'the dipping pot', page: 'The dipping pot' },
};
/** You do not know her until the last of IDA_EVENINGS has been told. Use npcName(), never NPCS.ida.name. */
export const IDA_BEFORE = 'Somebody, sitting up';

export type NpcMoment =
  /** One for each night, in order: the first thing said that night. */
  | 'greet'
  /** Coming back to them the same night, and nights past the end of `greet`. */
  | 'again'
  | 'idle' | 'bought' | 'sold' | 'strengthened' | 'changed' | 'stashed' | 'taken'
  | 'tooPoor' | 'bagFull' | 'full' | 'bye';

/** In every moment but `greet`, pick any one. An empty list means that it never comes up with them. */
export const NPC_LINES: Readonly<Record<NpcKey, Readonly<Record<NpcMoment, readonly string[]>>>> = {
  // She knows you. She never says so. Her first words each night are IDA_EVENINGS until those run out.
  ida: {
    greet: [
      "Come in, you're letting the weather in.",
      'Sit down before you fall down.',
      'I heard you on the path. I know the step.',
      'You look done in. Good done in, or the other?',
      "It's hot. Give it a minute.",
      'Late again. Good. So am I.',
      'Home, then. Good.',
      'I had just that minute put the kettle on.',
    ],
    again: [
      'Forget something?',
      "Your cup's where you left it.",
      'In or out. There is a draught.',
      'Sit down a minute. They will keep.',
    ],
    idle: [
      "It's only rain. It says the same thing every time.",
      'I was never any good at sleeping.',
      "There's bread. There's always bread.",
      'That chair is too low for anybody else.',
      "I don't mind waiting. It's sitting down.",
      'Your sleeve is singed. Leave it out, I will see to it.',
    ],
    bought: [], sold: [], strengthened: [], changed: [],
    stashed: [
      "It'll be there. I don't dust in there, mind.",
      'Behind the good plates. Nobody looks there.',
      "Somebody's, was it? Then it goes at the back.",
      'That will keep. Most things do, in there.',
    ],
    taken: [
      "I wondered when you'd want that.",
      "Take it. That's what it was being kept for.",
      'I gave it a wipe.',
    ],
    tooPoor: [],
    bagFull: [
      "You've no hands left, look.",
      'Put something down before you pick that up.',
    ],
    full: [
      "That's the cupboard done. I'm not starting on the stairs.",
      'It will not shut as it is.',
    ],
    bye: [
      'Take the lantern.',
      "Don't hurry. I'll be up.",
      'Mind the road.',
      'I will leave the light in the window.',
    ],
  },

  // She measures you by eye, whether you like it or not.
  bess: {
    greet: [
      'Stand still. No, I have you. Narrow, and tired across the back.',
      'You have lost an inch since last night. Eat something.',
      'One shoulder lower than the other. That will be the lantern.',
      'Long in the arm. I never write it down. I just know.',
      'I could cut you one in the dark. I have, for others.',
      'You are standing straighter. Did somebody say something?',
      'Same as last night. That is the best size there is.',
      'Nothing to take in, nothing to let out. Good.',
    ],
    again: [
      'Back already? Nothing has grown.',
      'Mind the pins. They are not all in the cushion.',
      "Go on, feel it. It won't feel you.",
      'I do hems while you wait.',
    ],
    idle: [
      'They fit anybody who stands still.',
      'People say black. I say, which black?',
      'Pockets are extra. Nobody has ever come back for one.',
      'A good seam is one that nobody mentions.',
      'I do a line for the living. It has legs in it.',
      'They ask for linen. Then they feel the wool.',
    ],
    bought: [
      'That will see you out. It is only a saying.',
      'Wear it hard. I can always make another.',
      'The last one had no complaints.',
      'I took it in while you were talking.',
    ],
    sold: [
      "I can get two children's and a cuff out of that.",
      'Somebody loved this. They did not love washing it.',
      'I will unpick it. The thread is worth having.',
      'I have buried people in worse.',
    ],
    strengthened: [], changed: [], stashed: [], taken: [],
    tooPoor: [
      'You are short. So are the sleeves, if that helps.',
      'It will still be here. My customers are patient.',
      'I let one go on trust once. He was buried in it.',
    ],
    bagFull: [
      'And carry it in what?',
      'No room. I can see that from here.',
    ],
    full: [],
    bye: [
      'Shoulders back.',
      'I would know you by the back.',
      'Mind how you sit in that.',
    ],
  },

  // He has never seen you before. He never will have. He knows the boots.
  tobit: {
    greet: [
      'Evening. New here? I never forget a customer.',
      "Evening. New here? That's a lantern I'd know anywhere.",
      "First time in? Somebody's told you about the rings.",
      "Have we met? No. I've met the boots.",
      "You're late. Or you're somebody else. Come in.",
      "Good evening, stranger. The lantern's looking well.",
      'A new face! We do get them. What have you brought?',
      'You want to meet our regular. Same coat. Never says a word.',
    ],
    again: [
      'Yes? Sorry. First time in?',
      "You've just missed somebody with that very walk.",
      'Are you being seen to?',
      "Don't tell me. No, do tell me.",
    ],
    idle: [
      'That clock stopped at ten past. So did he.',
      'I could tell you the day that came in. Not who with.',
      'My wife wears the same hat every day. She does it for me.',
      "A drawer of wedding rings. You'd be surprised who comes back.",
      'Three balls over the door. One fell on a mayor.',
      "Every scratch on that is somebody's Tuesday.",
    ],
    bought: [
      'Sold, to whoever you are.',
      'It has had good homes. Four of them.',
      'Look after that. It was looked after.',
      'I had that off a man in a wet March. Take it.',
    ],
    sold: [
      'Ah. This. I sold this in the snow.',
      'Dented here, kissed there. Fair.',
      "That has been under a bed. Nineteen years, I'd say.",
      "I'll put it in the window. It likes a window.",
    ],
    strengthened: [], changed: [], stashed: [], taken: [],
    tooPoor: [
      "Not quite. I don't know you, or I'd be embarrassed.",
      'The ticket says what the ticket says.',
      "Come back when you've more. I won't remember this.",
    ],
    bagFull: [
      'No room. Sell me something. That. What is that?',
      'You want a bigger bag, or a smaller life.',
    ],
    full: [],
    bye: [
      'Nice to have met you.',
      'Do come again, whoever you are.',
      'Mind how you go, stranger.',
    ],
  },

  // She answers something that nobody asked. It is always nearly the same thing.
  maud: {
    greet: [
      'No, I was not there. I had left by then. The week before.',
      "My wrists. That's why I left. That is what I say.",
      'Yes, I still count them. Every pour.',
      'Aldous had the voice. No, I never wrote to him.',
      'He asked what I thought. I said I only did the wax.',
      'There was a gap on the shelf. One candle. I did see it.',
      'If I had stayed? One more pair of hands, holding the ladle.',
      "Somebody who left. That's what it makes me. It'll do.",
    ],
    again: [
      "Yes, it's hot. It is meant to be hot.",
      'No, it does not come off.',
      'Twice. Once for the wax and once for luck.',
      'Very well, thank you. Nobody asks the pot.',
    ],
    idle: [
      "The bees, mostly. That's what the smell is.",
      'Thirty-one years. You stop feeling the splashes.',
      "No, I don't sing. I keep time, though.",
      'Tallow spits. Beeswax waits.',
      'It was never the wax that went wrong.',
      'Nine dips for a good one. Eight, if somebody is waiting.',
    ],
    bought: [], sold: [],
    strengthened: [
      "There. Another skin on it. That's all strength is.",
      "Don't touch it. Now touch it.",
      "It took. They don't always look as if they will.",
      'One more coat. I know how that sounds.',
    ],
    changed: [
      'It was one thing. Now it is another. It happens.',
      "I took out what you didn't want. I don't ask.",
      "Slow in, slow out. It won't miss it.",
    ],
    stashed: [], taken: [],
    tooPoor: [
      "Not with that. I'll be here. I have done my leaving.",
      "Wax costs. The bees don't know that.",
      'No, I cannot do it for less. I have tried.',
    ],
    bagFull: [
      'Put something down first. Not in the pot.',
    ],
    full: [
      'That is all it will hold. The same goes for people.',
      'Any more and it would be a candle.',
    ],
    bye: [
      'Keep it from the fire. As far as you can.',
      'No, I never went back.',
      'Off you go. I have a pot to mind.',
    ],
  },
};

export interface EveningLine {
  /** noticed: nobody says it, set it like a noticed inscription. you: the player, set like PLAYER_SAYS. */
  readonly by: 'ida' | 'noticed' | 'you';
  readonly line: string;
}
/**
 * One a night, the first time you come home that night: IDA_EVENINGS[home.told]. Said once, one line at a
 * time, over whatever else is going on in the room. The last one is why the house is there. Until it has
 * been told she has no name on screen (IDA_BEFORE), and nobody says what she is to you, then or after.
 * She goes on with IDA_LATER (words/house.ts).
 */
export const IDA_EVENINGS: readonly (readonly EveningLine[])[] = [
  [
    { by: 'ida', line: 'There you are. The door sticks. Lift it a bit.' },
    { by: 'ida', line: 'I poured two. I generally do.' },
    { by: 'noticed', line: 'She did not ask how you take it. It is how you take it.' },
    { by: 'ida', line: 'I had a small one who only slept if somebody sat up.' },
    { by: 'ida', line: 'So I sat up. You get into the way of it.' },
  ],
  [
    // Said of whoever is listening: idaEvening() puts ClassSays.trade in its place.
    { by: 'ida', line: 'That small one got a trade. Sitting up with people.' },
    { by: 'ida', line: "I can't think where that came from." },
    { by: 'ida', line: 'Off to a job over the hill. One night. Back for breakfast.' },
    { by: 'ida', line: 'That was eleven years ago. Drink it while it is hot.' },
  ],
  [
    { by: 'noticed', line: 'You hang the lantern up without looking for the hook.' },
    { by: 'ida', line: 'I lit that off this hearth, the night you went.' },
    { by: 'ida', line: 'It has not been out since. I have let bread burn. Not that.' },
    { by: 'ida', line: 'It is all the one fire, so I could see how you were doing.' },
    { by: 'ida', line: 'There were some low nights. I put a log on.' },
  ],
  [
    { by: 'ida', line: 'They come by from Sallow, now and then. Nice people.' },
    { by: 'ida', line: 'One had two shawls with her, and could not think why.' },
    { by: 'ida', line: 'I said, leave one here, love. It will come to you.' },
    { by: 'ida', line: 'It was not unkindness. It was taken out of her.' },
    { by: 'ida', line: 'I would not want anybody to feel bad about that.' },
  ],
  [
    { by: 'noticed', line: 'She has her back to you. She is cutting bread.' },
    { by: 'ida', line: 'Go on, then. What was my name?' },
    { by: 'noticed', line: 'You have heard that asked before. Not so lightly.' },
    { by: 'ida', line: "No, don't fret. It is late. It was only to see." },
    { by: 'ida', line: 'Here. I cut you the crust.' },
  ],
  [
    { by: 'noticed', line: 'She has gone to sleep in the chair. Both cups are full.' },
    { by: 'noticed', line: 'You put a log on. You put the shawl round her. You sit up.' },
    { by: 'you', line: 'Ida.' },
    { by: 'ida', line: 'There. I was only resting my eyes.' },
    { by: 'ida', line: 'I said it would come to you.' },
    { by: 'ida', line: 'Go on up. The bed is aired. I did it Mondays, in case.' },
  ],
];

/** Labels in the house, and on every page to do with money, gear and nights. A # is a number. */
export const HOUSE_UI = {
  // Places on the body, by Slot. The first is named after what whoever is out carries there: slotName().
  slots: ['Snuffer', 'Shroud', 'Lantern', 'Ring', 'Hood', 'Gloves', 'Boots', 'Brooch'],
  worn: 'Wearing',
  bag: 'In the bag',
  bagCount: '# of 20',
  bagFull: 'The bag is full',
  wear: 'Wear it',
  takeOff: 'Take it off',
  leave: 'Leave it here',
  steps: 'Dipped # times',
  stepOne: 'Dipped once',
  changedOnce: 'One line changed',
  compare: 'Against what you wear',

  penny: 'penny',
  pennies: 'pennies',
  price: 'Price',
  tooPoor: 'Not enough pennies',
  shortBy: '# short',

  trade: 'Trade',
  buy: 'Buy',
  sell: 'Sell',
  buyBack: 'Buy back',
  soldBack: 'Sold tonight',
  soldBackEmpty: 'Nothing sold yet',
  sellPlain: 'Sell everything plain',
  sellPlainNone: 'Nothing plain in the bag',
  sellPlainSure: 'Sell # plain things? Press once more.',
  sellPlainMany: 'Sell #? Only 12 can be bought back. Press again.',
  sellPlainOthers: 'Sell #? Some are for somebody else. Press again.',
  sureCherished: 'That one is cherished. Press once more to sell it.',
  shelfEmpty: 'Sold out until the next lamp',
  shelfNew: 'New on the shelf',

  dip: 'Dip',
  strengthen: 'Strengthen',
  strengthenWhat: 'Everything it started with, a little more.',
  strengthenFull: 'It will not take another coat',
  change: 'Change a line',
  changeWhat: 'Choose a line. You get another. She does not say which.',
  changeNone: 'This has no line to change',
  choose: 'Choose something to dip',
  now: 'Now',
  after: 'After',

  cupboard: 'The cupboard',
  cupboardCount: '# of 32',
  cupboardWhat: 'What is in here is never lost.',
  cupboardEmpty: 'Clean paper on the shelves, and nothing on it yet',
  cupboardFull: 'The cupboard is full',
  put: 'Put away',
  take: 'Take out',
  sort: 'Tidy',

  map: 'Map',
  mapHint: 'M: the whole map',
  mapHere: 'You',
  mapLampLit: 'Lit lamp',
  mapLampOut: 'Lamp',
  mapDoor: 'Door home',
  mapStair: 'The last stair',
  mapBundle: 'Your bundle',
  minimap: 'Map in the corner',

  doorHome: 'The Late House',
  doorBack: 'Back to work',
  doorUse: 'Go through',
  doorAwake: 'Not with one of them awake behind you',
  doorShut: 'Shut until the lamp is lit',
  talk: 'Talk',
  stopTalking: 'That is all, thanks',

  bundle: 'Your bundle',
  bundleCount: '# things in it',
  bundleGot: 'All there',
  bundleLost: 'The first bundle is gone. You had left it a while.',

  night: 'Night #',
  another: 'Another night',
  nightsDone: 'Nights sat',
  best: 'Shortest night',
  carries: 'Yours to keep',
  carriesList: 'What you wear, the bag, the cupboard, your pennies.',
  starts: 'Starts over',
  startsList: 'Your level, your Flame, and all of them.',
  billPennies: 'Pennies left out for you',

  forget: 'Begin again from nothing',
  forgetSure: 'Every night, every keepsake, every penny. Press again.',
  forgetDone: 'Gone. She will still know you.',
  saved: 'Kept',
  saveFailed: 'This browser will not keep anything for next time.',
} as const;

/** Over the first seconds of a night after the first: NIGHT_OPENINGS[min(night, 8) - 2]. */
export const NIGHT_OPENINGS: readonly (readonly [string, string])[] = [
  ['It comes back. It does, the first few times.', 'Somebody in Sallow woke up and could not think of a name.'],
  ['He is sitting up again. He does not remember you.', 'They get heavier. You get used to it, or you get stronger.'],
  ['It was a good week. People said the names at breakfast.', 'Then one of them said, whose?'],
  ['You know the stairs by now. Eight, and mind the gap.', 'So do they.'],
  ['It is shorter each time. So are the days between.', 'You have a loaf in your pocket. It is still warm.'],
  ['There are more lights in the valley than there were.', 'He has seen them too.'],
  ['Same job, same night, same candle.', 'It is a trade. You go in again.'],
];

// ---------------------------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------------------------

export interface SkillText {
  readonly name: string;
  readonly line: string;
  /** Shown once when the skill is unlocked. */
  readonly learned?: string;
}

export const SKILLS: Readonly<Record<SkillId, SkillText>> = {
  reap: { name: 'Reap', line: 'Two wide swings and a heavy one. Each hit feeds your Flame.' },
  lance: { name: 'Cinder Lance', line: 'A bolt of fire that goes through whoever is in the way.' },
  wickstep: { name: 'Wickstep', line: 'Step through them and leave the floor alight behind you.' },
  censer: { name: 'Censer', line: 'Hold to swing the lantern round on its chain.', learned: 'You let some chain out.' },
  snuff: { name: 'Snuff', line: 'One blow from above. Finishes anyone already burning low.', learned: 'You remember the kind way to do it.' },
  vigil: { name: 'Vigil', line: 'Plant a candle. It burns the near ones and calls the weak ones.', learned: 'You have a candle to spare.' },
  dawnfall: { name: 'Dawnfall', line: 'All your Flame at once. Then you are in the dark a while.', learned: 'You stop saving it.' },
  chrism: { name: 'Chrism', line: 'Oil for the hands. Heals you.' },
};

/** What each class is called, what it says of itself on the page where one is picked, and what is its own. */
export interface ClassWords {
  readonly name: string; readonly under: string;
  /** What it carries in the first place, over that place on the keepsakes page. */
  readonly weapon: string;
  /** How it plays, then what it has to do with Sallow. */
  readonly about: readonly [string, string];
  readonly skills: readonly SkillText[];
  readonly weapons: readonly ItemBase[]; readonly cherished: readonly CherishedItem[];
}
const OPENING_SENT = 'You were sent for, for one night, to sit with one candle.';
/** What the house, Osmer and the hints say to one class and to no other. */
export interface ClassSays {
  /** The first line of the first night. */
  readonly sent: string;
  /** Ida's second evening, first line: what the small one grew up to do. She says it of somebody, never of whom. */
  readonly trade: string;
  /** The first greeting on this one's first night, by each of the four. Null: the first of NPC_LINES[who].greet, which was written for the Mourner. */
  readonly greet: Readonly<Record<NpcKey, string>> | null;
  /** Osmer, when the wax has gone from his face, once, before OSMER.phase3. At most 56 characters. */
  readonly osmer: string;
  /** The first line over the dark, in place of ENDING.dark[0]. */
  readonly end: string;
  /** main: the left button. second: the right. q: after a key cap with a Q on it. low: when the lantern is nearly empty. */
  readonly hints: { readonly main: string; readonly second: string; readonly q: string; readonly low: string };
}
const MOURNER_SAYS: ClassSays = {
  sent: OPENING_SENT, trade: 'That small one got a trade. Sitting up with people.', greet: null,
  osmer: 'You came to sit with her. Sit, then. Do not touch it.',
  end: 'That is the job. You sit a minute longer than you have to.',
  hints: { main: 'Click one of them to Reap.', second: 'Right click for Cinder Lance. It burns Flame.', q: 'held down, swings the lantern round.', low: 'You are burning low. Get in close and Reap.' },
};
const MOURNER: ClassWords = {
  name: 'The Mourner', under: 'who sits with them', weapon: 'Snuffer',
  about: [
    'Quick with the snuffer, and burns what the finished leave. Every blow feeds the lantern, and the lantern feeds everything else.',
    'You came to sit with one candle for one night. You have been going back in ever since.',
  ],
  skills: [SKILLS.reap, SKILLS.lance, SKILLS.censer, SKILLS.snuff, SKILLS.vigil, SKILLS.dawnfall, SKILLS.wickstep],
  weapons: ITEMS.filter((i) => i.for === 'mourner'), cherished: CHERISHED.filter((i) => i.for === 'mourner'),
};
/** By ClassId (game/ids.ts). */
export const CLASSES: readonly ClassWords[] = [MOURNER, RINGER, SEXTON, TELLER, BIDDER, EATER];
/** By ClassId. */
export const CLASS_SAYS: readonly ClassSays[] = [MOURNER_SAYS, RINGER_SAYS, SEXTON_SAYS, TELLER_SAYS, BIDDER_SAYS, EATER_SAYS];
/** Name of a skill's picture in the atlas, by class and place on the bar. */
export const SKILL_PICTURES: readonly (readonly string[])[] = [
  ['reap', 'lance', 'censer', 'snuff', 'vigil', 'dawnfall', 'wickstep', 'chrism'],
  ...['ringer', 'sexton', 'teller', 'bidder', 'eater'].map((c) => [0, 1, 2, 3, 4, 5, 6].map((n) => `${c}_${n}`).concat('chrism')),
];

// ---------------------------------------------------------------------------------------------
// Places, opening, deaths, ending
// ---------------------------------------------------------------------------------------------

export interface PlaceText {
  readonly title: string;
  readonly under: string;
}

export const PLACES: Readonly<Record<PlaceId, PlaceText>> = {
  stair: { title: 'The Lychgate Stair', under: 'where they were carried in' },
  well: { title: 'The Cloister Well', under: 'where everyone met, on the way to something' },
  pouring: { title: 'The Pouring Hall', under: 'one candle each' },
  belfry: { title: 'The Dumb Belfry', under: 'no bells until further notice' },
  names: { title: 'The Row of Names', under: 'every one of them, scraped off' },
  ninth: { title: 'The Ninth Stair', under: 'eight steps' },
  keeping: { title: 'The Keeping', under: 'somebody is sitting up' },
  house: { title: 'The Late House', under: 'open late, for the late' },
  landing: { title: 'The Landing', under: 'mind the last step, it is the river' },
  towpath: { title: 'The Towpath', under: 'where everything was carried round the mill' },
  nets: { title: 'The Net Loft', under: 'hung up to dry, and never fetched' },
  lane: { title: 'The Drowned Lane', under: 'water at every door' },
  eels: { title: 'The Eel House', under: 'they still want feeding' },
  race: { title: 'The Race', under: 'after a hat' },
  wheelhouse: { title: 'The Wheelhouse', under: 'nothing goes past her' },
  ...FIELD_PLACES,
  ...SCHOOL_PLACES,
  ...SNOW_PLACES,
};

/** Fades through over the first seconds, one line at a time. The player can already walk. */
export const OPENING: readonly string[] = [
  // The first line is each one's own: openingFor().
  'You were sent for, for one night, to sit with one candle.',
  'Nobody in the valley can think who sent for you.',
  'The door was open, so you went in.',
];

export const DEATH_TITLE = 'You went out';

/** The very first time. */
export const DEATH_FIRST = 'It happens to everybody, the first time. The finished stay finished.';
/** One of these under the title. "Get up" is the button. */
const LAMP_LINE = 'The lamp you lit is still lit. Start from there.';
export const DEATH_LINES: readonly string[] = [
  'Your lantern did not. Somebody lit it to last.',
  'There is no candle for you here. Up you get.',
  'You sat down for a moment. It happens in this trade.',
  'You are paid until morning.',
  'They stood round you a while, and could not think why.',
  'One of the dogs lay down next to you.',
  LAMP_LINE,
  'Nobody here would have known what to say over you. Up.',
];

export interface EndingText {
  /** The button that puts the Great Candle out. Nothing else is on screen. */
  readonly prompt: string;
  /** Over the dark, slowly, one at a time. */
  readonly dark: readonly string[];
  readonly listTitle: string;
  /** After LAST_NAMES. */
  readonly after: readonly string[];
  readonly again: string;
  /** Beside the button, on what the next night is. The last two are HOUSE_UI.carriesList and startsList in short. */
  readonly next: readonly string[];
}

export const ENDING: EndingText = {
  prompt: 'Put it out',
  dark: [
    'That is the job.',
    'All through the abbey, they sit down.',
    'In the valley a light comes on, and then the one next door.',
    'People are up, and crying, and putting the kettle on.',
  ],
  listTitle: 'Finished tonight',
  after: [
    'Your lantern is still lit. You did not light it.',
    'Go home and eat.',
  ],
  again: 'Take another night',
  next: [
    'It comes back. It does, the first few times.',
    'You keep your things and your pennies.',
    'They will be heavier, and so will he.',
  ],
};

// ---------------------------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------------------------

export const UI = {
  title: 'Candlemourn',
  meaning: "candlemourn (noun): the time one person's candle takes to burn",
  start: 'Go in',
  resume: 'Go on',
  restart: 'Start the night again',
  quit: 'Leave',
  settings: 'Settings',
  back: 'Back',

  loading: 'Trimming wicks',
  measuring: 'Seeing what your graphics card can do',
  ready: 'Ready',
  noGraphics: 'This browser cannot draw the game. Try a recent Chrome.',

  health: 'Health',
  flame: 'Flame',
  level: 'Level',
  levelUp: 'You are getting the hang of it',
  chrismCount: 'Chrism',
  locked: 'Level',

  paused: 'Paused. Nobody here is going anywhere.',
  getUp: 'Get up',

  keepsakes: 'Keepsakes',
  slotEmpty: 'Nothing yet',
  rarityPlain: 'plain',
  rarityKept: 'kept',
  rarityCherished: 'cherished',
  rarityBeloved: 'beloved',
  wearing: 'Wearing',
  wear: 'Wear it',
  leave: 'Leave it',
  better: 'Better',
  worse: 'Worse',
  same: 'Much the same',

  lampStand: 'Stand by the lamp',
  lampLit: 'Lit',
  lampsLeft3: 'Three lamps to light',
  lampsLeft2: 'Two lamps to light',
  lampsLeft1: 'One lamp to light',
  lampsLeft0: 'The last stair is open',
  gateShut: 'Shut. Three seals, three lamps.',
  chestOpen: 'Open',
  chrismFound: 'Somebody left this out for you',

  bossName: 'Osmer',
  bossUnder: 'Who Keeps Her',

  quality: 'Picture',
  qualityAuto: 'Choose for me',
  qualityLow: 'Low',
  qualityMedium: 'Medium',
  qualityHigh: 'High',
  sound: 'Sound',
  music: 'Music',
  voices: 'Speech',
  shake: 'Screen shake',
  damageNumbers: 'Damage numbers',
  frameGraph: 'Frame time graph',
  textSize: 'Text size',
  on: 'On',
  off: 'Off',

  controls: 'Controls',

  /** The end screen is made out like a bill. */
  billTitle: "The night's work",
  billTime: 'Time sat',
  billFinished: 'Finished',
  billNamed: 'Of those, by name',
  billOut: 'Times you went out',
  billLamps: 'Lamps lit',
  billCandles: 'Candles put out',
  billOwed: 'Owed to you',
  billOwedValue: 'one loaf',
  newKeepsake: 'Cherished',

  volume: 'Everything',
  effects: 'Blows and steps',
  room: 'The rooms',
  scaling: 'Draw smaller when busy',
  scalingNote: 'Keeps it smooth, a little softer.',
  qualityNote: 'Takes hold next time you start.',
  lessFlash: 'Fewer flashes',
  bag: 'In the bag',
  bagEmpty: 'The dead leave things behind. Walk over them.',
  bagFull: 'The bag is full',
  nothingWorn: 'Nothing worn here yet',
  panelKeys: 'Arrows choose. Enter wears. X leaves it. Tab shuts.',
  sureRestart: 'Start again? Press once more.',
  hurry: 'Click to hurry them along',
  more: 'more',
} as const;

/** The page where one of the six is picked (ui/who.ts). */
export const WHO = {
  title: 'Who goes in tonight?',
  /** On the title page, for those who come back. */
  other: 'Somebody else tonight',
  /** Over the coats by the fire, and what they are for. */
  coats: 'Six coats, six pegs', coatsWhat: 'somebody else could go in',
  goIn: 'Go in', take: 'Take this coat', stay: 'Stay as you are',
  /** Under the picture: tonight's night, or that nobody has worn this coat yet. */
  night: 'Night #', never: 'Not been in yet', now: 'Out now', best: 'Best thing worn', bare: 'Nothing on worth a name',
  /** What it costs to change in the middle of a night, and what it does not. */
  leaves: 'The rooms you leave start over. What lay about goes in your bag.',
  keeps: 'Nights and things are each their own. Cupboard and pennies are shared.',
  first: 'You can change your mind by the fire, any night. The others will wait.',
  keys: 'Arrows choose. Enter goes in.',
} as const;
/** Beside something that belongs to another class: "For the Ringer". */
export const FOR_CLASS: readonly string[] = CLASSES.map((c) => `For ${c.name.replace('The', 'the')}`);

/** Shown once each, small, at the moment it is useful. Never blocks play. */
export const HINTS = {
  walk: 'Click the floor to walk. Hold to keep walking.',
  // What names a skill is in ClassSays.hints, one for each class.
  flame: 'Your Flame is your light. Finishing them gives it back.',
  hounds: 'They keep outside the light. Listen for claws.',
  lamp: 'Stand by the lamp until it takes.',
  arenaLamps: 'Stand by the lamps to light them. He is weaker lit.',
  keepsake: 'Walk over it to pick it up.',
  door: 'A door came open by the lamp. Something smells of bread.',
  house: 'Click them to talk. The door on the mat takes you back.',
  pennies: 'They leave their pennies. You are meant to have them.',
  fullBag: 'The bag is full. Somebody at home would buy some of that.',
  strengthen: 'Maud can dip it again. Each coat makes all of it better.',
  cupboard: 'What goes in the cupboard is safe, whatever happens to you.',
  loose: 'What is in the bag falls if you go out. What you wear stays on.',
  bundle: 'What was in your bag is lying down there. The map shows where.',
  bundleOnce: 'It only waits once. Go out again and it is gone.',
  secondNight: 'They are heavier tonight. The things they leave are better.',
  coats: 'Six coats by the fire. Another of them could go in.',
  board: 'There is a board by the door. People ask for things, and pay.',
  remembered: 'That one is well remembered. Harder to put out, and worth it.',
} as const;

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

/** Any whole number, any list: picks one line without allocating. */
export function pickLine(lines: readonly string[], n: number): string {
  const count = lines.length;
  return count === 0 ? '' : lines[((n % count) + count) % count]!;
}

/** The line of the nth death. One of them speaks of a lamp, so it waits until one has been lit. */
export function deathLine(n: number, lampsLit: number): string {
  const line = pickLine(DEATH_LINES, n);
  return line === LAMP_LINE && lampsLit <= 0 ? pickLine(DEATH_LINES, n + 1) : line;
}

/** A keepsake, cherished or not, by id. */
export function findItem(id: string): ItemBase | undefined {
  return ITEMS.find((i) => i.id === id) ?? CHERISHED.find((i) => i.id === id) ?? BELONGINGS.find((i) => i.id === id);
}

/** One of the people of the house, by NpcId. `told` is home.told: Ida has no name until her last evening. */
export function npcName(npc: number, told: number): string {
  const key = NPC_KEYS[npc - 1];
  if (key === undefined) return '';
  return key === 'ida' && told < IDA_EVENINGS.length ? IDA_BEFORE : NPCS[key].name;
}

/** What one of them says. `n` is any number that changes, home.night or a count: it picks the line. */
export function npcLine(npc: number, moment: NpcMoment, n: number): string {
  const key = NPC_KEYS[npc - 1];
  return key === undefined ? '' : pickLine(NPC_LINES[key][moment], n);
}

/** The greeting: the night's own line the first time, any of the others after that and on later nights. */
export function npcGreeting(npc: number, night: number, first: boolean, n: number, cls = 0): string {
  const key = NPC_KEYS[npc - 1];
  if (key === undefined) return '';
  const lines = NPC_LINES[key], own = CLASS_SAYS[cls]?.greet;
  if (first && night === 1 && own) return own[key];
  return first && night >= 1 && night <= lines.greet.length ? lines.greet[night - 1]! : pickLine(lines.again, n);
}

/** What Ida tells on one of her evenings, to whoever is out. Null when there is nothing more to tell. */
export function idaEvening(told: number, cls: number): readonly EveningLine[] | null {
  const lines = IDA_EVENINGS[told] ?? IDA_LATER[told - IDA_EVENINGS.length];
  return !lines ? null : told === 1 ? [{ by: 'ida', line: CLASS_SAYS[cls]!.trade }, ...lines.slice(1)] : lines; // alloc-ok: once a night, by the fire
}
/** The first lines of a first night. */
export const openingFor = (cls: number): readonly string[] => [CLASS_SAYS[cls]!.sent, ...OPENING.slice(1)]; // alloc-ok: once

// ---------------------------------------------------------------------------------------------
// Whoever keeps a candle
// ---------------------------------------------------------------------------------------------

/** All the words of the one who is met at the end of a place. The moments are the same for each of them (OsmerMoment); what makes them is in game/enemies. */
export interface KeeperWords {
  readonly name: string; readonly under: string;
  /** Under the name, one for each part of the fight. */
  readonly phases: readonly string[];
  /** In the fight at most 56 characters. `named` and `end` are said from first to last, of the others any one. */
  readonly says: Readonly<Record<OsmerMoment, readonly string[]>>;
  /** Said once, as the third part begins, by ClassId of whoever has come. At most 56 characters. */
  readonly first: readonly string[];
  /** What the lamps give back, in the order they are lit. */
  readonly memories: readonly string[];
  /** What is told at the end, one after the other: `word` is offered, `says` is how it stands on the screen when it is not the same, `answer` comes before the next is offered. */
  readonly tells: readonly { readonly word: string; readonly says?: string; readonly answer?: string }[];
  /** The button that puts the candle out. */
  readonly prompt: string;
  /** Over the dark, after the line of each class's own (ClassSays.end). */
  readonly dark: readonly string[];
  /** The last names of the night: whoever kept the candle, and whoever it was for. */
  readonly last: readonly string[];
  readonly after: readonly string[];
  /** For the ledger, once the candle has been put out. */
  readonly ledger: string;
}
/** By AreaId. */
export const KEEPERS: readonly KeeperWords[] = [
  {
    name: UI.bossName, under: UI.bossUnder, phases: BOSS_PHASES, says: OSMER, first: CLASS_SAYS.map((c) => c.osmer), memories: LAMP_MEMORIES,
    tells: [{ word: PLAYER_SAYS.slice(0, -1), says: PLAYER_SAYS }], prompt: ENDING.prompt, dark: ENDING.dark.slice(1), last: LAST_NAMES, after: ENDING.after,
    ledger: 'He sent for you himself, and had forgotten it.',
  },
  HESTER, HARVEY, ALLBRIGHT, PERRIN,
];
/** A place without a keeper of its own borrows the abbey's. */
export const keeperOf = (area: number): KeeperWords => KEEPERS[area] ?? KEEPERS[0]!;
/** Over the dark, one at a time. */
export const darkFor = (cls: number, area = 0): readonly string[] => [CLASS_SAYS[cls]!.end, ...keeperOf(area).dark]; // alloc-ok: once
/** What a place on the body is called: the first is named after the weapon of a class (-1: nobody's in particular). */
export const slotName = (slot: number, cls: number): string => (slot === 0 && cls >= 0 ? CLASSES[cls]!.weapon : HOUSE_UI.slots[slot] ?? '');

/** Puts a number into a label: withNumber(HOUSE_UI.night, 3). Builds a string, so not every frame. */
export function withNumber(label: string, n: number): string { return label.replace('#', String(n)); }
