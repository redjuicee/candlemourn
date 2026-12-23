/** Every word that belongs to the Sin-Eater alone. House rules are in docs/LORE.md; no imports but types. */
import type { ClassSays, ClassWords } from '../text.ts';

export const EATER: ClassWords = {
  name: 'The Sin-Eater', under: 'who comes to the back door', weapon: 'Stick',
  about: [
    'Eats what the dead have done, and carries it. The more you carry the harder you hit, and the harder you are hit. For the brave.',
    'Bread, beer and sixpence, handed over the body. Nobody wrote you on the notice. Nobody ever does. There was a knock at the back.',
  ],
  /** By place on the bar; the Chrism is everybody's. */
  skills: [
    { name: 'Say Grace', line: 'Two taps of the stick, and a heavy one that eats a sin from each.' },
    { name: 'Crust', line: 'It breaks and goes round. Whoever had some and is finished feeds you.' },
    { name: 'Second Helping', line: 'You hold the bowl out, and they all come. A sin from each.', learned: 'You were brought up to ask.' },
    { name: 'Let It Lie', line: 'Put half of it down where you point. They can carry it a while.', learned: 'You are allowed to put it down.' },
    { name: 'On My Head', line: 'What is meant for you goes in the bowl. Press again to give it back.', learned: 'You stand still for it. You always could.' },
    { name: 'The Whole Table', line: 'They sit down, and you eat all of it at once. All your Flame.', learned: 'Somebody has laid a place for everybody.' },
    { name: 'Leave the Table', line: 'Up and away. They go for the chair.' },
  ],
  weapons: [
    { id: 'blackthorn', slot: 'snuffer', name: 'Blackthorn Stick', flavour: 'For the dogs, on the way home. They never do bark.', for: 'eater' },
    { id: 'bread_peel', slot: 'snuffer', name: 'Bread Peel', flavour: 'The baker leaves it out for you. He has not said why.', for: 'eater' },
    { id: 'porridge_stick', slot: 'snuffer', name: 'Porridge Stick', flavour: 'Stirred one way only, for sixty years.', for: 'eater' },
    { id: 'gate_stave', slot: 'snuffer', name: 'Stave from the Back Gate', flavour: 'They always meant to mend that gate.', for: 'eater' },
  ],
  cherished: [
    { id: 'bodkin_sixpence', slot: 'brooch', name: "Ned Bodkin's Sixpence", flavour: 'He paid you before, in case. Then he would not go.', for: 'eater', effect: 'sixpence', effectText: 'Every twelfth sin is a penny, and it goes off with a bang.' },
    { id: 'larder_gloves', slot: 'gloves', name: 'The Larder Gloves', flavour: 'So that nobody would say you had touched the butter.', for: 'eater', effect: 'owesToo', effectText: 'Finish one who had your Crust, and the next one owes it.' },
    { id: 'clean_plate', slot: 'shroud', name: 'The Clean Plate Coat', flavour: 'You were told you could get down when it was finished.', for: 'eater', effect: 'fullBowl', effectText: 'With the bowl nearly full, every blow mends you.' },
    { id: 'long_ladle', slot: 'snuffer', name: 'The Long Ladle', flavour: 'Whoever holds it decides who has had enough.', for: 'eater', effect: 'thirdHelping', effectText: 'The heavy blow eats two from each, and hits harder.' },
    { id: 'shut_eye_ring', slot: 'ring', name: 'Ring in a Heel of Bread', flavour: 'She left it in on purpose. You brought it back.', for: 'eater', effect: 'noWaste', effectText: 'You keep half of what you put down with Let It Lie.' },
  ],
};

/** For the note over a skill. */
export const EATER_FACTS = { sin: 'a sin from each', sins: 'sins', now: 'carried now', each: 'for each sin', harder: 'harder for each', worse: 'worse for each', owes: 'owed for', pieces: 'pieces', carried: 'carried for', less: 'less taken', back: 'of it goes back', sit: 'they sit', chair: 'a chair for', second: 'a second',
  stops: 'they stop for', after: 'goes off after', onto: 'of it on the nearest', eaten: 'for each one eaten', round: 'round the table' } as const;
/** What is said to this one, and of its skills. Checked by test/story.test.mjs; what each line is for stands at ClassSays in text.ts. */
export const EATER_SAYS: ClassSays = {
  sent: 'You were sent for, for one night, round the back, to eat one supper.',
  trade: 'That small one got a trade. Eating what nobody else would.',
  greet: {
    ida: 'You can use the front. There is a chair. It has a cushion.',
    bess: 'That lining is a good plum. You are allowed to show it.',
    tobit: 'Everybody pays you in sixpences. I would have noticed. Would I?',
    maud: 'No, nobody told me you had been. There was a washed plate.',
  },
  osmer: 'I put bread out for you. I took it in again. Forgive me.',
  end: 'That is the job. You carry it out by the back, and burn the bowl.',
  hints: {
    main: 'Click one of them to Say Grace. The third blow eats a sin.',
    second: 'Right click for Crust. Finish them after, and it feeds you.',
    q: 'holds out the bowl. They come, and you eat.',
    low: 'You are burning low. Get in close and Say Grace.',
  },
};
