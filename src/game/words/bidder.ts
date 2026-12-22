/** Every word that belongs to the Bidder alone. House rules are in docs/LORE.md; no imports but types. */
import type { ClassWords } from '../text.ts';

export const BIDDER: ClassWords = {
  name: 'The Bidder', under: 'who asks people to come', weapon: 'Staff',
  about: [
    'Not much alone. Knocks, asks, and people come: big quiet ones who walk with you and stand in the way.',
    'You had a list for Sallow once, of who to ask. It has nothing on it now.',
  ],
  /** By place on the bar; the Chrism is everybody's. */
  skills: [
    { name: 'Knock', line: 'A rap with the staff. Your guests go for whoever you knock.' },
    { name: 'Ask', line: 'Somebody comes, and stays. Four at most.' },
    { name: 'Lift Together', line: 'Your guests put their shoulders under it where you point, and heave.', learned: 'They have done this before. You only have to nod.' },
    { name: 'Close Ranks', line: 'They come in round you and take what is meant for you.', learned: 'Nobody should stand by themselves today.' },
    { name: 'Black Horse', line: 'The hearse horse, at a run, straight through.', learned: 'He is outside. He has been outside the whole time.' },
    { name: 'The Whole Village', line: 'Everybody you ever knocked for, all at once. All your Flame.', learned: 'You ask at every door.' },
    { name: 'Excuse Me', line: 'Through them and out the other side.' },
  ],
  weapons: [
    { id: 'ribbon_staff', slot: 'snuffer', name: 'Ribboned Staff', flavour: 'Black one side, white the other. It depends who died.', for: 'bidder' },
    { id: 'hall_stand', slot: 'snuffer', name: 'Leg of a Hall Stand', flavour: 'It had held a lot of hats.', for: 'bidder' },
    { id: 'curtain_pole', slot: 'snuffer', name: 'Curtain Pole', flavour: 'She drew them herself, when she heard you on the path.', for: 'bidder' },
    { id: 'walking_stick', slot: 'snuffer', name: 'Borrowed Walking Stick', flavour: 'He said he could manage without it, and sat down.', for: 'bidder' },
  ],
  cherished: [
    { id: 'moss_staff', slot: 'snuffer', name: "Crispin Moss's Door Staff", flavour: 'Three knocks. You knew it was him, and what about.', for: 'bidder', effect: 'oneMore', effectText: 'One more guest can come.' },
    { id: 'best_coat', slot: 'shroud', name: "Everybody's Best Coat", flavour: 'Kept for weddings. Worn to these.', for: 'bidder', effect: 'warmWelcome', effectText: 'When your guests hit somebody, you get a little Flame.' },
    { id: 'wake_ring', slot: 'ring', name: "Nan Orchard's Wake Ring", flavour: 'Nobody left hers hungry, or before four.', for: 'bidder', effect: 'longFarewell', effectText: 'A guest who falls takes the nearest ones along.' },
  ],
};

/** For the note over a skill. */
export const BIDDER_FACTS = { here: 'here now', most: 'at most', guest: 'for each guest', from: 'from each of them', all: 'whole again when all are here', taken: 'of what is meant for you', goes: 'away', come: 'come', stay: 'stay', places: 'or trade places', steps: 'steps', harder: 'harder from your guests' } as const;
