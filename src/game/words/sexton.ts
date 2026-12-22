/** Every word that belongs to the Sexton alone. House rules are in docs/LORE.md; no imports but types. */
import type { ClassSays, ClassWords } from '../text.ts';

export const SEXTON: ClassWords = {
  name: 'The Sexton', under: 'who digs them, and fills them in', weapon: 'Spade',
  about: [
    'Fights with the ground. Open a grave and they walk into it, raise a stone and they go for that instead.',
    'There is one plot in Sallow dug, squared off and never used. You were not told whose.',
  ],
  /** By place on the bar; the Chrism is everybody's. */
  skills: [
    { name: 'Dig', line: 'Two cuts with the spade and a stamp. Each hit feeds your Flame.' },
    { name: 'Spadeful', line: 'A shovel of hot ash in their faces. It slows them.' },
    { name: 'Open Grave', line: 'Open the ground where you point. Whoever walks in sinks.', learned: 'You have your measuring stick with you.' },
    { name: 'Headstone', line: 'Stand up a stone. They cannot leave it alone. It goes with a bang.', learned: 'There is always one that was ordered and not fetched.' },
    { name: 'Lych Way', line: 'The old road opens in front of you, and throws whoever is on it.', learned: 'You know where they used to carry them.' },
    { name: 'Fill Them In', line: 'Every open grave shuts, with whoever is in it. All your Flame.', learned: 'You spit on your hands.' },
    { name: 'Go Under', line: 'Down here and up over there. Nothing can touch you in between.' },
  ],
  weapons: [
    { id: 'allotment_spade', slot: 'snuffer', name: 'Allotment Spade', flavour: 'Second prize for leeks. She still talks about the judge.', for: 'sexton' },
    { id: 'peat_spade', slot: 'snuffer', name: 'Peat Spade', flavour: 'Long and thin, like the man who had it.', for: 'sexton' },
    { id: 'coal_shovel', slot: 'snuffer', name: 'Coal Shovel', flavour: 'Lent for one winter, four winters ago.', for: 'sexton' },
    { id: 'beach_spade', slot: 'snuffer', name: 'Very Small Spade', flavour: 'For the beach. They went twice.', for: 'sexton' },
  ],
  cherished: [
    { id: 'tolley_spade', slot: 'snuffer', name: "Ansel Tolley's Good Spade", flavour: 'He dug a pond with it, by mistake.', for: 'sexton', effect: 'deepGrave', effectText: 'Open Grave pulls them in from further off.' },
    { id: 'mason_chisel', slot: 'brooch', name: "The Mason's Chisel Pin", flavour: 'He spelled it wrong and charged for the extra letter.', for: 'sexton', effect: 'secondStone', effectText: 'Headstone stands up once more after it breaks.' },
    { id: 'quiet_boots', slot: 'boots', name: "Pell Dunnock's Quiet Boots", flavour: 'He liked it down there. Nobody asked him things.', for: 'sexton', effect: 'sharedPlot', effectText: 'Each one you fill in mends you a little.' },
  ],
};

/** What is said to this one, and of its skills. Checked by test/story.test.mjs; what each line is for stands at ClassSays in text.ts. */
export const SEXTON_SAYS: ClassSays = {
  sent: 'You were sent for, for one night, to dig for one person.',
  trade: 'That small one got a trade. Digging. Always out in the garden.',
  greet: {
    ida: 'Boots off. I know where they have been.',
    bess: 'Stand up straight. No? Then I will cut it with the bend in.',
    tobit: 'Have we met? I would know that hat anywhere. Not what is under it.',
    maud: 'No, you need not measure it. It is a pot.',
  },
  osmer: 'Is that a spade? Not in here. Nobody has died in here.',
  end: 'That is the job. There is a plot dug. You know whose it is now.',
  hints: {
    main: 'Click one of them to Dig. The third one is a stamp.',
    second: 'Right click for a Spadeful of hot ash. It slows them.',
    q: 'opens a grave where you point. Let them walk in.',
    low: 'You are burning low. Get in close and Dig.',
  },
};
