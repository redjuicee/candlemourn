/** What is written in the Ferry School, and what its places are called (docs/PLACES-4.md). House rules are in docs/LORE.md; no imports but types. */
import type { Inscription, PlaceText } from '../text.ts';

export type SchoolPlace = 'stage' | 'yard' | 'infants' | 'cloaks' | 'longroom' | 'causeway' | 'lamphead';

export const SCHOOL_PLACES: Readonly<Record<SchoolPlace, PlaceText>> = {
  stage: { title: 'The Far Landing', under: 'ring for the ferry' },
  yard: { title: 'The Yard', under: 'nobody runs in the yard' },
  infants: { title: 'The Little Room', under: 'mittens, drying' },
  cloaks: { title: 'The Coat Room', under: 'ten pegs' },
  longroom: { title: 'The Long Room', under: 'it is still that afternoon' },
  causeway: { title: 'The Boards', under: 'one at a time' },
  lamphead: { title: 'The Lamp', under: 'we wait until everybody is in' },
};

export const SCHOOL_INSCRIPTIONS: Readonly<Record<SchoolPlace, readonly Inscription[]>> = {
  stage: [
    { id: 'stage_bell', hand: 'carved', on: 'wall', lines: ['Ring for the ferry.', 'Ring again for manners.'] },
    { id: 'stage_hours', hand: 'carved', on: 'wall', lines: ['Mornings, nine. Afternoons, half past three.', 'If the river is over this board, stay at home.'] },
    { id: 'stage_dinners', hand: 'noticed', on: 'wall', lines: ['Four forgotten dinners, in a row by the boat.', 'Each has been put next to the right name.'] },
    { id: 'stage_boots', hand: 'chalk', on: 'wall', lines: ['Boots off here. In pairs, please.', 'Your own pair, please.'] },
  ],
  yard: [
    { id: 'yard_pump', hand: 'carved', on: 'wall', lines: ['One pumps, one drinks.', 'Then say thank you and change round.'] },
    { id: 'yard_score', hand: 'chalk', on: 'wall', lines: ['Hopscotch, one to nine, and home.', 'Somebody has drawn a ten beside it, very neatly.'] },
    { id: 'yard_rope', hand: 'chalk', on: 'wall', lines: ['Nine gone home. One to go.', '(the one has been gone over and over)'] },
    { id: 'yard_dinner', hand: 'noticed', on: 'wall', lines: ['Dinner out of doors, because it was fine.', 'It has not been fine since.'] },
    { id: 'yard_towels', hand: 'chalk', on: 'wall', lines: ['Towels. It is a school on a river.', 'Do not ask how. Dry yourself.'] },
  ],
  infants: [
    { id: 'infants_lamp', hand: 'carved', on: 'lamp', lines: ['Lit at four, so that nobody', 'has to be the one who says it is dark.'] },
    { id: 'infants_stove', hand: 'chalk', on: 'wall', lines: ['The stove is hot.', 'It was hot yesterday as well, Edwin.'] },
    { id: 'infants_pegs', hand: 'scratched', on: 'wall', lines: ['A B C D E F G', 'then a duck'] },
    { id: 'infants_rule', hand: 'carved', on: 'wall', lines: ['Hands up before you speak.', 'One hand will do.'] },
    { id: 'infants_rest', hand: 'noticed', on: 'wall', lines: ['Straw, for a rest after dinner.', 'It was mostly the teacher who rested.'] },
    { id: 'infants_mittens', hand: 'noticed', on: 'wall', lines: ['Nine pairs of mittens, drying.', 'And a red one, by itself.'] },
    { id: 'infants_store', hand: 'chalk', on: 'wall', lines: ['Slates 12. Chalk, enough.', 'Handkerchiefs: never enough.'] },
  ],
  cloaks: [
    { id: 'cloaks_lamp', hand: 'carved', on: 'lamp', lines: ['Every coat has somebody.', 'Leave this on until they are all fetched.'] },
    { id: 'cloaks_pegs', hand: 'noticed', on: 'wall', lines: ['Ten pegs with ten names. Nine are worn smooth.', 'The tenth has hardly been used since the summer.'] },
    { id: 'cloaks_lost', hand: 'chalk', on: 'wall', lines: ['Found: two caps, a tooth, half a kite.', 'Ask, and say what colour.'] },
    { id: 'cloaks_dogs', hand: 'carved', on: 'wall', lines: ['No dogs.', '(under it, a dish of water, quite fresh)'] },
    { id: 'cloaks_boots', hand: 'scratched', on: 'wall', lines: ['These were my brother\'s.', 'They were his brother\'s too.'] },
    { id: 'cloaks_rule', hand: 'carved', on: 'wall', lines: ['Button from the bottom.', 'Then it comes out right at the top.'] },
    { id: 'cloaks_names', hand: 'chalk', on: 'wall', lines: ['Who has a coat with nobody in it?', 'Who has somebody with no coat?'] },
  ],
  longroom: [
    { id: 'longroom_desk', hand: 'carved', on: 'lamp', lines: ['We wait until everybody is in.', 'Then we begin.'] },
    { id: 'longroom_window', hand: 'noticed', on: 'wall', lines: ['A ring on the sill, where a lamp stood.', 'You could see it from the boat, all the way over.'] },
    { id: 'longroom_board', hand: 'chalk', on: 'wall', lines: ['The ferry goes to and fro.', 'The ferry goes to and fro. The ferry goes'] },
    { id: 'longroom_dog', hand: 'noticed', on: 'wall', lines: ['A dog\'s place, worn into the boards.', 'He was not here for the sums.'] },
    { id: 'longroom_apart', hand: 'scratched', on: 'wall', lines: ['Dora sits here now.', 'So does Edwin.'] },
    { id: 'longroom_sum', hand: 'chalk', on: 'wall', lines: ['Ten in the book. Nine in the boat.', 'Show your working.'] },
    { id: 'longroom_line', hand: 'carved', on: 'wall', lines: ['Sit up. Write small.', 'Paper comes by boat.'] },
  ],
  causeway: [
    { id: 'causeway_chrism', hand: 'noticed', on: 'wall', lines: ['A little box, handed in at the school.', 'The label says: Found. Not ours. Keep dry.'] },
    { id: 'causeway_oil', hand: 'chalk', on: 'wall', lines: ['Oil, wicks, matches in the tin.', 'She has asked for more. She never says how long for.'] },
    { id: 'causeway_cap', hand: 'chalk', on: 'wall', lines: ['Spare cap. Take it.', 'It does not matter whose.'] },
    { id: 'causeway_count', hand: 'scratched', on: 'wall', lines: ['One plank is new.', 'S. Tallis did that, for her feet.'] },
  ],
  lamphead: [
    { id: 'lamp_post', hand: 'carved', on: 'lamp', lines: ['The landing lamp.', 'Out when the last one is over.'] },
    { id: 'lamp_register', hand: 'noticed', on: 'wall', lines: ['The register, open. Nine ticks and a space.', 'The pen has been left ready.'] },
    { id: 'lamp_dry', hand: 'noticed', on: 'wall', lines: ['Dry things, folded, with a cap on top.', 'They are for whoever is last.'] },
    { id: 'lamp_line', hand: 'chalk', on: 'wall', lines: ['Two and two, and hold hands.', 'The one left over holds mine.'] },
  ],
};
