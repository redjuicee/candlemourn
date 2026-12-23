/** The dead of the Round (docs/PLACES-5.md): the lane, and who went up and down it. text.ts puts them at the very end of FINISHED. House rules are in docs/LORE.md. */
import type { Finished } from '../text.ts';

export const DEAD_NAMES_SNOW = { neighbour: 'Neighbour', lamplighter: 'Lamplighter', coalman: 'Coalman', goose: 'Goose' } as const;

export const FINISHED_SNOW: readonly Finished[] = [
  // Who walked whom.
  { name: 'Hetty Marlow', line: 'who saw them home, then went back for her glove', kind: 'neighbour', tie: 'glove' },
  { name: 'Percy Sollis', line: 'who had the glove, and said so in the spring', kind: 'neighbour', tie: 'glove' },
  { name: 'Nora Pinfold', line: 'who walked on the outside, for the puddles', kind: 'neighbour', tie: 'outside' },
  { name: 'Walter Pinfold', line: 'who thought that he was on the outside', kind: 'neighbour', tie: 'outside' },
  { name: 'Edie Thirkell', line: 'who lent a ladder, and never brought it up', kind: 'neighbour', tie: 'ladder' },
  { name: 'Bernard Coyle', line: 'who had the ladder, and brought it up daily', kind: 'neighbour', tie: 'ladder' },

  // Everybody else on the lane.
  { name: 'Maisie Unwin', line: 'who knocked twice, so you knew that it was her', kind: 'neighbour' },
  { name: 'Ralph Dewsnap', line: 'who swept your step when he had swept his', kind: 'neighbour' },
  { name: 'Phyllis Garside', line: 'who had only come to give the dish back', kind: 'neighbour' },
  { name: 'Ernest Tolley', line: 'who said he would not stop, and took his coat off', kind: 'neighbour' },
  { name: 'Vera Stannard', line: 'who fed the cat when you were away, and when not', kind: 'neighbour' },
  { name: 'Cuthbert Ambrey', line: 'who shouted up when the snow had started', kind: 'neighbour' },
  { name: 'Ivy Ruddle', line: 'who heard it through the wall, and put a pie on', kind: 'neighbour' },
  { name: 'Hubert Lacey', line: 'who held the gate for people still a field off', kind: 'neighbour' },
  { name: 'Dulcie Fenner', line: 'who kept a key for the whole lane, on one nail', kind: 'neighbour' },
  { name: 'Reuben Oddie', line: 'who waved until you were round the corner', kind: 'neighbour' },

  // Out by six, lit by dusk.
  { name: 'Amos Treece', line: 'who lit the lane and walked it in the dark', kind: 'lamplighter' },
  { name: 'Seth Barlow', line: 'who knew who was up late, and never said', kind: 'lamplighter' },
  { name: 'Tilda Crossley', line: 'who left one burning, for a boy who was late', kind: 'lamplighter' },
  { name: 'Gilbert Nesbit', line: 'who counted them out loud, eleven, every night', kind: 'lamplighter' },
  { name: 'Orla Fitch', line: 'who had a good word for each, but the ninth', kind: 'lamplighter' },
  { name: 'Lionel Speck', line: 'who whistled, so that nobody should be startled', kind: 'lamplighter' },

  // Always asked in.
  { name: 'Barnaby Cole', line: 'who was called that before he took up the trade', kind: 'coalman' },
  { name: 'George Halliwell', line: 'who never once sat down in a clean kitchen', kind: 'coalman' },
  { name: 'Isaac Trudgill', line: 'who miscounted the sacks, always one too many', kind: 'coalman' },
  { name: 'Mabel Stoke', line: 'who carried two up the hill, and a bun', kind: 'coalman' },
  { name: 'Rufus Clegg', line: 'who wiped his feet, and it made no difference', kind: 'coalman' },
  { name: 'Jonah Bickerstaff', line: 'who left the last sack, and forgot to write it down', kind: 'coalman' },

  // Nobody ever told them.
  { name: 'Baroness', line: 'who chased the post for eleven years', kind: 'goose' },
  { name: 'Gerald', line: 'who turned out to be laying', kind: 'goose' },
  { name: 'Mrs Pym', line: 'who was named after somebody, and it was noticed', kind: 'goose' },
  { name: 'Stuffing', line: 'who was meant for a feast, and came to it', kind: 'goose' },
  { name: 'The Reverend', line: 'who hissed at bells', kind: 'goose' },
  { name: 'Little Annie', line: 'who was the largest by some way', kind: 'goose' },
];

/** Over a door of the Round as she comes near (systems/knock.ts), and what is said when somebody opens. */
export const DOOR_UI = {
  name: 'A Door',
  /** Not knocked at yet; knocked at once, before the lamp; and again. */
  ready: 'Knock, and somebody opens.', waits: 'They have only just sat down. Again, when the lamp burns.', done: 'Twice is neighbourly. Three times is a nuisance.',
  /** Said as the light falls out: before the lamp, after it. With somebody there to take a hat off, and with nobody. */
  opened: ['Somebody opens. Hats off, all of them.', 'Somebody opens, and says nothing about the hour.'],
  brick: 'Somebody opens. There is a hot brick in your hands.',
} as const;
export const SNOW_HINTS = {
  neighbours: 'They hold on to each other. Hit the middle one hard.',
  coalman: 'Three swings, and the sack is empty. Then he is cold.',
  geese: 'They only go straight. Step to the side.',
  knock: 'knocks. In the light from a door they take their hats off.',
} as const;
