/** The dead of the Ferry School (docs/PLACES-4.md). Everybody who ever sat in it. They all died old, in bed, a mile off; what is left of them here is what whoever sat behind them would say. text.ts puts them at the very end of FINISHED. */
import type { Finished } from '../text.ts';

export const DEAD_NAMES_SCHOOL = { monitor: 'Monitor', slate: 'Slate', ferry_dog: 'Farthing' } as const;

export const FINISHED_SCHOOL: readonly Finished[] = [
  // The ones who knew each other.
  { name: 'Molly Ferrer', line: 'who dipped his hair in the ink', kind: 'slate', tie: 'ink' },
  { name: 'Jack Ferrer', line: 'who married her, ink and all', kind: 'slate', tie: 'ink' },
  { name: 'Winifred Orme', line: 'who counted the pencils out, and in', kind: 'monitor', tie: 'pencil' },
  { name: 'Freddy Nunn', line: 'who owned up about the pencil at eighty', kind: 'slate', tie: 'pencil' },
  { name: 'Clem Snape', line: 'who had the seat by the stove, and swapped', kind: 'slate', tie: 'stove' },
  { name: 'Hatty Moffat', line: 'who had been cold, and never forgot it', kind: 'slate', tie: 'stove' },
  { name: 'Bertie Wickens', line: 'who lost one mitten a winter, the left', kind: 'slate', tie: 'mitten' },
  { name: 'Elsie Pridmore', line: 'who found them, and had cold right hands', kind: 'slate', tie: 'mitten' },
  { name: 'Kate Tansley', line: 'who carried her sister over the puddles', kind: 'slate', tie: 'puddle' },
  { name: 'Flo Tansley', line: 'who could have walked, and never said', kind: 'slate', tie: 'puddle' },

  // Trusted with the bell, for one term.
  { name: 'Edwin Catchpole', line: 'who kept the bell in his sock drawer', kind: 'monitor' },
  { name: 'Cyril Oakshott', line: 'who lined his grandchildren up by height', kind: 'monitor' },
  { name: 'Hector Blaize', line: 'who shushed a whole wedding, from habit', kind: 'monitor' },
  { name: 'Mavis Trinder', line: 'who told on herself, to be fair', kind: 'monitor' },
  { name: 'Norman Thrale', line: 'who saw you over the road, and back', kind: 'monitor' },
  { name: 'Augusta Peel', line: 'who rang for dinner, for a cat', kind: 'monitor' },
  { name: 'Wallace Imber', line: 'who said walk, and ran when it snowed', kind: 'monitor' },

  // The rest of the register.
  { name: 'Dora Lamb', line: 'who was never once caught moving', kind: 'slate' },
  { name: 'Hetty Vance', line: 'who died at ninety, a mile off, in bed', kind: 'slate' },
  { name: 'Stanley Mudge', line: 'who could spell anything but Wednesday', kind: 'slate' },
  { name: 'Olive Rushton', line: 'who learned to read at seventy, for spite', kind: 'slate' },
  { name: 'Archie Limb', line: 'who had his dinner eaten before the bell', kind: 'slate' },
  { name: 'Peggy Tranmer', line: 'who sang her sevens, and did at the till', kind: 'slate' },
  { name: 'Horace Fay', line: 'who wore the sea off the globe with a thumb', kind: 'slate' },
  { name: 'Ada Winch', line: 'who used her left hand when nobody looked', kind: 'slate' },
  { name: 'Leonard Tye', line: 'who asked why, was told, and asked again', kind: 'slate' },
  { name: 'Nell Garrity', line: 'who drew the teacher as a heron, well', kind: 'slate' },
  { name: 'Joseph Amble', line: 'who had a note, and it was always that note', kind: 'slate' },
  { name: 'Lily Speake', line: 'who knew the answer, and looked at the floor', kind: 'slate' },

  // One dog. He was not on the register; he came anyway.
  { name: 'Farthing', line: 'who had been told to wait there', kind: 'ferry_dog' },
];
