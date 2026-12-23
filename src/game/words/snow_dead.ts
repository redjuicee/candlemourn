/** The dead of the Round (docs/PLACES-5.md): one lane of Sallow, on a night when it snowed. They died at home, of ordinary things, and were seen off by the people next door. The geese are geese. text.ts puts them at the very end of FINISHED. */
import type { Finished } from '../text.ts';

export const DEAD_NAMES_SNOW = { neighbour: 'Neighbour', lamplighter: 'Lamplighter', coalman: 'Coalman', goose: 'Goose' } as const;

export const FINISHED_SNOW: readonly Finished[] = [
  // Who saw whom home.
  { name: 'Hetty Maddern', line: 'who saw them home, and went back for a glove', kind: 'neighbour', tie: 'lane glove' },
  { name: 'Joan Selwood', line: 'who had the glove, and waited up with it', kind: 'neighbour', tie: 'lane glove' },
  { name: 'Walter Hazlitt', line: 'who saw her to her door, then she him', kind: 'neighbour', tie: 'lane door' },
  { name: 'Lettice Hazlitt', line: 'who married him, to get some sleep', kind: 'neighbour', tie: 'lane door' },
  { name: 'Roger Whin', line: 'who borrowed a ladder, and died owing it', kind: 'neighbour', tie: 'lane ladder' },
  { name: 'Sidney Furze', line: 'who never once mentioned the ladder', kind: 'neighbour', tie: 'lane ladder' },
  { name: 'Maisie Copp', line: 'who knocked on the wall, twice, for good night', kind: 'neighbour', tie: 'lane wall' },
  { name: 'Ellen Ruddock', line: 'who knocked back, and still does', kind: 'neighbour', tie: 'lane wall' },
  { name: 'Percy Lamming', line: 'who swept his step, and the next, and on', kind: 'neighbour' },
  { name: 'Dorcas Heald', line: 'who took soup in, and stayed to wash up', kind: 'neighbour' },
  { name: 'Cuthbert Nutley', line: 'who fed your cat, and then it was his cat', kind: 'neighbour' },
  { name: 'Ivy Treadgold', line: 'who only looked in, for thirty years', kind: 'neighbour' },
  { name: 'Alfred Budgen', line: 'who held the gate for us all, and got cold', kind: 'neighbour' },
  { name: 'Susan Gaskin', line: 'who had a key to every house, and used none', kind: 'neighbour' },
  { name: 'Reuben Stokoe', line: 'who sang going home, so you knew it was him', kind: 'neighbour' },
  { name: 'Phoebe Larter', line: 'who saw your curtains shut, and came over', kind: 'neighbour' },

  // Out by six, and nobody said thank you.
  { name: 'Amos Kettle', line: 'who lit the lane, and walked it in the dark', kind: 'lamplighter' },
  { name: 'Jabez Thirkell', line: 'who said good evening to each of them', kind: 'lamplighter' },
  { name: 'Lionel Craddock', line: 'who left one lit longer, by the doctor\'s', kind: 'lamplighter' },
  { name: 'Barnaby Sill', line: 'who was tall for it, and stooped after', kind: 'lamplighter' },
  { name: 'Matthew Gammon', line: 'who could do forty on one match', kind: 'lamplighter' },
  { name: 'Ruth Pennifold', line: 'who took his pole up the week he died', kind: 'lamplighter' },
  { name: 'Clement Yelland', line: 'who read by the last one, till daylight', kind: 'lamplighter' },
  { name: 'Ezra Mould', line: 'who went round again, in case', kind: 'lamplighter' },
  { name: 'Arthur Minchin', line: 'who was thanked once, and told it for years', kind: 'lamplighter' },
  { name: 'Isaac Bellamy', line: 'who feared the dark, and did it for that', kind: 'lamplighter' },
  { name: 'Felix Hartnoll', line: 'who had no lamp by his own door', kind: 'lamplighter' },
  { name: 'Gideon Pell', line: 'who came by at dusk, and was how we knew', kind: 'lamplighter' },
  { name: 'Seth Barlow', line: 'who knew who was up late, and never said', kind: 'lamplighter' },
  { name: 'Orla Fitch', line: 'who had a good word for each, but the ninth', kind: 'lamplighter' },

  // Always asked in.
  { name: 'Bartholomew Cotter', line: 'who was asked in, and never sat down', kind: 'coalman' },
  { name: 'Seth Grimwade', line: 'who dropped a lump at the poor end, always', kind: 'coalman' },
  { name: 'Tom Hessle', line: 'who wiped his feet, and then the mat', kind: 'coalman' },
  { name: 'Enoch Slater', line: 'who sat down once, on newspaper, on request', kind: 'coalman' },
  { name: 'Bram Ollerton', line: 'who had a white cat, and couldn\'t explain it', kind: 'coalman' },
  { name: 'Hosea Lunt', line: 'who kept the good coal for the midwife', kind: 'coalman' },
  { name: 'Job Trevitt', line: 'who carried an old man up under the other arm', kind: 'coalman' },
  { name: 'Moses Garside', line: 'who went to church clean, and wasn\'t known', kind: 'coalman' },
  { name: 'Ephraim Dack', line: 'who counted sacks aloud, for the blind lady', kind: 'coalman' },
  { name: 'Magnus Rigby', line: 'who was owed by all the Row, and never said', kind: 'coalman' },
  { name: 'Nathan Cleave', line: 'who had cold hands all his life', kind: 'coalman' },
  { name: 'Obed Farrant', line: 'who left two sacks where one was paid for', kind: 'coalman' },
  { name: 'Barnaby Cole', line: 'who was called that before he took it up', kind: 'coalman' },
  { name: 'Mabel Stoke', line: 'who carried two up the hill, and a bun', kind: 'coalman' },

  // Nobody ever told the geese.
  { name: 'The Bailiff', line: 'who had the vicar up a wall until noon', kind: 'goose' },
  { name: 'Her Ladyship', line: 'who walked to market, and walked back', kind: 'goose' },
  { name: 'Mind Your Fingers', line: 'who ate a letter, and was sorry after', kind: 'goose' },
  { name: 'Old Contrary', line: 'who went south once, and did not care for it', kind: 'goose' },
  { name: 'Mrs Bunting\'s Second Best', line: 'who was let off, three years on', kind: 'goose' },
  { name: 'Dumpling', line: 'who thought that she was a hen, and was kind', kind: 'goose' },
  { name: 'The Loud One', line: 'who was right about the fire', kind: 'goose' },
  { name: 'Admiral', line: 'who took the pond, and held it', kind: 'goose' },
  { name: 'Baroness', line: 'who chased the post for eleven years', kind: 'goose' },
  { name: 'Gerald', line: 'who turned out to be laying', kind: 'goose' },
  { name: 'Mrs Pym', line: 'who was named after somebody, and it was noticed', kind: 'goose' },
  { name: 'Stuffing', line: 'who was meant for a feast, and came to it', kind: 'goose' },
  { name: 'The Reverend', line: 'who hissed at bells', kind: 'goose' },
  { name: 'Little Annie', line: 'who was the largest by some way', kind: 'goose' },
];
