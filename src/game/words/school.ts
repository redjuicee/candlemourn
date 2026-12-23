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
  stage: [], yard: [], infants: [], cloaks: [], longroom: [], causeway: [], lamphead: [],
};
