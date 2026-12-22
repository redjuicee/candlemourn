/**
 * Every word the game shows. Plain data and a few pure helpers, no imports.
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

export type PlaceId = 'stair' | 'well' | 'pouring' | 'belfry' | 'names' | 'ninth' | 'keeping' | 'house';
export type FinishedKind = 'tallowed' | 'hound' | 'chandler' | 'tollman';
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

  { name: 'Wat Hobley', line: 'the younger twin, by an hour', kind: 'tallowed', tie: 'twins' },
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
  { name: 'Brother Tobit', line: 'who asked the abbot if he was sure', kind: 'chandler', tie: 'child' },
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
];

/** What is shown at the edge of the screen. FINISHED_SHOWN[i] belongs to FINISHED[i]. */
export const FINISHED_SHOWN: readonly string[] = FINISHED.map((f) => `${f.name}, ${f.line}. Finished.`);

/** Who belongs together, by index into FINISHED: the same family or the same tie. Two of these are never read out one after the other. */
export function related(a: number, b: number): boolean {
  const p = FINISHED[a], q = FINISHED[b];
  return p !== undefined && q !== undefined && ((p.tie !== undefined && p.tie === q.tie) || FAMILY[a] === FAMILY[b]);
}
/** The last word of a name, or nothing in common for dogs and brothers, who have no surname. */
const FAMILY: readonly string[] = FINISHED.map((f) => (f.kind === 'hound' || f.kind === 'chandler' ? f.name : f.name.slice(f.name.lastIndexOf(' ') + 1)));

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
  const decks: Record<FinishedKind, number[]> = { tallowed: [], hound: [], chandler: [], tollman: [] };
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
 * what the Mourner sees, so set it in the caption style and not as writing.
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
    { id: 'stair_paid', hand: 'carved', on: 'wall', lines: ['Mourners are paid at the door,', 'and fed.'] },
    { id: 'stair_carry', hand: 'carved', on: 'wall', lines: ['Bearers: mind the turn.', 'We have dropped a mayor here.'] },
    { id: 'stair_wanted', hand: 'chalk', on: 'wall', lines: ['Mourner wanted, one night, to sit with', '(the rest has been rubbed out)'] },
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
  house: [],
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

/** The only word the Mourner says in the whole game. It goes before OSMER.named. */
export const MOURNER_SAYS = 'Linnet.';

// ---------------------------------------------------------------------------------------------
// Keepsakes
// ---------------------------------------------------------------------------------------------

export interface ItemBase {
  readonly id: string;
  readonly slot: SlotId;
  readonly name: string;
  readonly flavour: string;
}

export const ITEMS: readonly ItemBase[] = [
  { id: 'kitchen_snuffer', slot: 'snuffer', name: 'Kitchen Snuffer', flavour: 'Has taken the tops off candles, eggs and one thumb.' },
  { id: 'daisy_hook', slot: 'snuffer', name: "Apprentice's Hook", flavour: 'Worn down by somebody who practised on daisies.' },
  { id: 'left_snuffer', slot: 'snuffer', name: 'Left-Handed Snuffer', flavour: 'Made for Ida Croom, who was told there was no such thing.' },
  { id: 'verger_pole', slot: 'snuffer', name: "Verger's Pole", flavour: 'For high candles, cobwebs and, one evening, a bat.' },
  { id: 'borrowed_snuffer', slot: 'snuffer', name: 'Borrowed Snuffer', flavour: '"Return to M. Tarn," it says. Nobody liked to ask who.' },
  { id: 'ash_snuffer', slot: 'snuffer', name: 'Ash-Handled Snuffer', flavour: 'The handle has outlasted two wives and a roof.' },
  { id: 'quiet_snuffer', slot: 'snuffer', name: 'Felted Snuffer', flavour: 'Padded, so as not to wake whoever had dozed off.' },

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
];

export type EffectId =
  | 'lanceFork' | 'danceFire' | 'reapWave' | 'vigilTwin' | 'snuffChain' | 'censerPull'
  | 'dawnEcho' | 'flameOnHurt' | 'lampwalk' | 'houndsAfraid' | 'slowWax' | 'lastBreath';

export interface CherishedItem extends ItemBase {
  readonly effect: EffectId;
  /** Plain language, no numbers: the numbers live in src/game/data and may be tuned. */
  readonly effectText: string;
}

/** Most of these belonged to somebody in FINISHED. That is the joke, or the other thing. */
export const CHERISHED: readonly CherishedItem[] = [
  { id: 'hobley_fork', slot: 'snuffer', name: "The Hobleys' Toasting Fork", flavour: 'Two prongs, after the arguments.', effect: 'lanceFork', effectText: 'Cinder Lance splits in two at the first enemy it finishes.' },
  { id: 'slate_hook', slot: 'snuffer', name: "Una Slate's Bean Hook", flavour: 'She was out with it again on the Tuesday.', effect: 'reapWave', effectText: "Reap's third swing throws a wave of fire." },
  { id: 'last_orders', slot: 'snuffer', name: 'Last Orders', flavour: 'It cleared the taproom. One look, then the next man.', effect: 'snuffChain', effectText: 'When Snuff finishes one, it falls on the next weak one nearby.' },
  { id: 'arrowby_shawl', slot: 'shroud', name: "Cass Arrowby's Dancing Shawl", flavour: 'One dance left in it.', effect: 'danceFire', effectText: "Wickstep's line of fire burns twice as long." },
  { id: 'shale_coat', slot: 'shroud', name: "Godwin Shale's Spare Coat", flavour: 'Kept by the door for whoever needed it. That is you.', effect: 'lampwalk', effectText: 'You walk faster while your Flame is over half.' },
  { id: 'goose_cloak', slot: 'shroud', name: 'The Goose Cloak', flavour: 'Captain never found out it was only feathers.', effect: 'houndsAfraid', effectText: 'Wickhounds hang back longer, and will not leap from in front.' },
  { id: 'oake_lamp', slot: 'lantern', name: "The Oakes' Bedside Lamp", flavour: 'Two wicks. Whoever was up last put out the second.', effect: 'vigilTwin', effectText: 'Vigil plants two candles.' },
  { id: 'quince_censer', slot: 'lantern', name: "Brother Quince's Censer", flavour: 'Smelled of oranges. The back row moved up.', effect: 'censerPull', effectText: 'Censer drags the dead in towards you.' },
  { id: 'marsh_lamp', slot: 'lantern', name: "Ede Marsh's Kitchen Lamp", flavour: 'You sat down for a minute, and it was dark out.', effect: 'slowWax', effectText: 'The dead walk slower inside your light.' },
  { id: 'orr_ring', slot: 'ring', name: "Milicent Orr's Sea Ring", flavour: 'She went once. You heard about it twice.', effect: 'dawnEcho', effectText: 'Dawnfall breaks a second time, smaller.' },
  { id: 'osric_ring', slot: 'ring', name: "Brother Osric's Thumb Ring", flavour: 'He said the burn kept his mind on the work.', effect: 'flameOnHurt', effectText: 'Being hurt gives you Flame.' },
  { id: 'berrit_ring', slot: 'ring', name: "Berrit Oake's Ring", flavour: 'In a minute, she said. She was finishing a row.', effect: 'lastBreath', effectText: 'Once for each lamp you light, a killing blow leaves you standing.' },
];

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
};

/** Fades through over the first seconds, one line at a time. The player can already walk. */
export const OPENING: readonly string[] = [
  'You were hired for one night, to sit with one candle.',
  'Nobody in the valley can think who sent for you.',
  'The door was open, so you went in.',
];

export const DEATH_TITLE = 'You went out';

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
  slotSnuffer: 'Snuffer',
  slotShroud: 'Shroud',
  slotLantern: 'Lantern',
  slotRing: 'Ring',
  slotEmpty: 'Nothing yet',
  rarityPlain: 'plain',
  rarityKept: 'kept',
  rarityCherished: 'cherished',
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
  keyWalk: 'Left click: walk, or Reap an enemy',
  keyStand: 'Shift: stand still and swing',
  keySkills: 'Right click, Q, W, E, R: skills',
  keyDodge: 'Space: Wickstep',
  keyHeal: '1: Chrism',
  keyLoot: 'Alt: show what is on the floor',
  keyKeepsakes: 'Tab or C: keepsakes',
  keyPause: 'Esc: pause',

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

/** Shown once each, small, at the moment it is useful. Never blocks play. */
export const HINTS = {
  walk: 'Click the floor to walk. Hold to keep walking.',
  reap: 'Click one of them to Reap.',
  lance: 'Right click for Cinder Lance. It burns Flame.',
  flame: 'Your Flame is your light. Finishing them gives it back.',
  wickstep: 'Space steps through them.',
  chrism: '1 heals you.',
  lowFlame: 'You are burning low. Get in close and Reap.',
  hounds: 'They keep outside the light. Listen for claws.',
  lamp: 'Stand by the lamp until it takes.',
  arenaLamps: 'Stand by the lamps to light them. He is weaker lit.',
  keepsake: 'Walk over it to pick it up.',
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
  return ITEMS.find((i) => i.id === id) ?? CHERISHED.find((i) => i.id === id);
}
