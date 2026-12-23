/** The first pages of all: how it began, in five pictures (ui/story). At most fourteen words to a picture; docs/LORE.md is the long way round. No imports. */
export const OPENING_PAGES = [
  { plate: 'custom', line: 'In Sallow a grief is as long as its candle. Then everybody goes home.', seen: 'A hall of lit candles, one for each of the dead, and somebody sitting up with one of them.' },
  { plate: 'fed', line: "The abbot could not let his daughter's go out. He fed it the rest.", seen: 'The abbot holds a small candle to a very great one. The shelves behind him have gone dark.' },
  { plate: 'notice', line: 'By morning nobody could think who they had lost. Then a notice went up.', seen: 'A notice nailed to a gate: Wanted, a whole funeral, for one night. Somebody carries one like it over the hill.' },
  { plate: 'house', line: 'At the end of the road is a house. Somebody keeps the fire in.', seen: 'A low house at the end of a road, at night, with somebody at the lit window.' },
  { plate: 'stair', line: 'Go down. They have been waiting to be finished.', seen: 'Somebody with a lantern at the top of a stair. On both sides the dead stand in their niches, in wax.' },
] as const;
/** What is written on the notice, line by line. The same words are chalked up by the stair (INSCRIPTIONS in text.ts), and there too the rest has been rubbed out. It is not signed: that he wrote it he remembers himself, at the end of the abbey. */
export const OPENING_NOTICE = ['Wanted,', 'for one night,', 'a whole', 'funeral', 'for', 'Ask at the Long Vigil.'] as const;
export const OPENING_UI = { title: 'The notice', again: 'The notice, again', go: 'Go down', skip: 'skips this', on: 'Click for the next page' } as const;
