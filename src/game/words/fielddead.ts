/** The words for the dead of the Long Field (docs/PLACES.md). Everybody who ever came to help with it. text.ts takes them into FINISHED and DEAD_NAMES. */
import type { Finished } from '../text.ts';

export const DEAD_NAMES_FIELD = { gleaner: 'Gleaner', crowman: 'Crowman', mower: 'Mower' } as const;

/** Who they were at harvest time. */
export const FINISHED_FIELD: readonly Finished[] = [
  // The ones who knew each other.
  { name: 'Hob Garland', line: 'who carried the jug out, and lost some', kind: 'gleaner', tie: 'jug' },
  { name: 'Martin Sayle', line: 'who never said a word about the jug', kind: 'mower', tie: 'jug' },
  { name: 'Letty Coombe', line: 'who tied her sheaves with a bow', kind: 'gleaner', tie: 'bow' },
  { name: 'Alder Finch', line: 'who could tell which ones she had tied', kind: 'mower', tie: 'bow' },
  { name: 'Prue Hadley', line: 'who gave the scarecrow her brother\'s good coat', kind: 'gleaner', tie: 'coat' },
  { name: 'Jonah Hadley', line: 'who saw it in the field, and let him keep it', kind: 'crowman', tie: 'coat' },
  { name: 'Tilda Rowe', line: 'who sang the first line, for others to join in', kind: 'gleaner', tie: 'song' },
  { name: 'Granny Rowe', line: 'who knew all the verses, and which to skip', kind: 'gleaner', tie: 'song' },
  { name: 'Dan Whitlock', line: 'who went round the lark\'s nest', kind: 'mower', tie: 'lark' },
  { name: 'Rose Whitlock', line: 'who had asked him to, in April', kind: 'gleaner', tie: 'lark' },

  // Those who picked up after the others.
  { name: 'Mag Thistleton', line: 'who left a handful for whoever came next', kind: 'gleaner' },
  { name: 'Biddy Furlong', line: 'who fed five on what nobody missed', kind: 'gleaner' },
  { name: 'Old Joan Pettit', line: 'who was bent double, and danced', kind: 'gleaner' },
  { name: 'Ellen Vane', line: 'who found three rings, and gave them back', kind: 'gleaner' },
  { name: 'Kezzy Bright', line: 'who put the baby down in the shade of a stook', kind: 'gleaner' },
  { name: 'Ruth Applegarth', line: 'who had pockets sewn inside her pockets', kind: 'gleaner' },
  { name: 'Wilf Sorley', line: 'who was sent to help, and found a hedgehog', kind: 'gleaner' },
  { name: 'Etta Mossop', line: 'who wore her mother\'s apron, twice round', kind: 'gleaner' },
  { name: 'Clary Benbow', line: 'who picked the poppies out, and kept them', kind: 'gleaner' },
  { name: 'Tamsin Yeo', line: 'who shook the mice out of the last sheaf first', kind: 'gleaner' },

  // Those who were put out there to keep the birds off.
  { name: 'Lonnie Speight', line: 'who was given a rattle, and fed a crow', kind: 'crowman' },
  { name: 'Peter Alley', line: 'who stood so still they hung hats on him', kind: 'crowman' },
  { name: 'Silent Bob Carey', line: 'who talked all day out there', kind: 'crowman' },
  { name: 'Gideon Frost', line: 'who waved the birds off, then back', kind: 'crowman' },
  { name: 'Amy Lovelock', line: 'who said her lessons to the rooks', kind: 'crowman' },
  { name: 'Tom Stander', line: 'who said it was a job with a view', kind: 'crowman' },

  // Those who went in front.
  { name: 'Saul Meakin', line: 'who hummed to keep time, always the same tune', kind: 'mower' },
  { name: 'Big Arthur Lyle', line: 'who let the boys think they had kept up', kind: 'mower' },
  { name: 'Isaac Toller', line: 'who sharpened everybody\'s before his own', kind: 'mower' },
  { name: 'Ned Hallam', line: 'who stopped for a hare, every time', kind: 'mower' },
  { name: 'George Aske', line: 'who took his hat off to a finished field', kind: 'mower' },
  { name: 'Owen Tranter', line: 'who mowed round where they had kissed', kind: 'mower' },
];
