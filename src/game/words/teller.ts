/** Every word that belongs to the Teller alone. House rules are in docs/LORE.md; no imports but types. */
import type { ClassSays, ClassWords } from '../text.ts';

export const TELLER: ClassWords = {
  name: 'The Teller', under: 'who tells the bees', weapon: 'House Key',
  about: [
    'Keeps away and lets the bees do it. Set down a hive, smoke the ones you mean, and the swarm knows where to go.',
    'When somebody dies the bees have to be told, or they leave. In Sallow nobody told them anything.',
  ],
  /** By place on the bar; the Chrism is everybody's. */
  skills: [
    { name: 'Tell', line: 'Knock with the key and say who. Bees go and see to it.' },
    { name: 'Smoke', line: 'Smoke where you point. It slows them, and the bees go there first.' },
    { name: 'Skep', line: 'Set down a hive. It minds the place by itself for a while.', learned: 'There is a hive that has taken to following you.' },
    { name: 'Honey', line: 'Throw a comb. Whoever walks in it is not walking far.', learned: 'Last summer was a good one.' },
    { name: 'Black Ribbon', line: 'Tie one on. The swarm settles there, and moves house when it is done.', learned: 'You always carry ribbon.' },
    { name: 'The Queen', line: 'She comes down where you point, and so does everybody. All your Flame.', learned: 'You ask, politely, for her.' },
    { name: 'Drift', line: 'Gone in a cloud of them, and back over there.' },
  ],
  weapons: [
    { id: 'back_door_key', slot: 'snuffer', name: 'Back Door Key', flavour: 'Everybody knew which flowerpot.', for: 'teller' },
    { id: 'larder_key', slot: 'snuffer', name: 'Larder Key', flavour: 'The jam was counted. She let it be known.', for: 'teller' },
    { id: 'church_key', slot: 'snuffer', name: 'Church Key', flavour: 'Weighs what a church weighs.', for: 'teller' },
    { id: 'spare_key', slot: 'snuffer', name: 'Spare Key', flavour: 'Nobody remembers what it is spare to.', for: 'teller' },
  ],
  cherished: [
    { id: 'fenn_key', slot: 'snuffer', name: "Polly Reeve's Front Door Key", flavour: 'Knock three times, she said, and wipe your feet.', for: 'teller', effect: 'moreBees', effectText: 'Tell sends one more bee each time.' },
    { id: 'straw_bonnet', slot: 'hood', name: "Old Marrable's Bee Bonnet", flavour: 'Stung once in sixty years, and he apologised.', for: 'teller', effect: 'newHive', effectText: 'Whoever dies under a Black Ribbon leaves a hive.' },
    { id: 'honey_spoon', slot: 'ring', name: "Sib Lark's Honey Ring", flavour: 'She said it was for her chest. It was not for her chest.', for: 'teller', effect: 'winterHoney', effectText: 'Standing in your own Honey mends you.' },
  ],
};

/** What is said to this one, and of its skills. Checked by test/story.test.mjs; what each line is for stands at ClassSays in text.ts. */
export const TELLER_SAYS: ClassSays = {
  sent: 'You were sent for, for one night, to tell the bees one name.',
  trade: 'That small one got a trade. Bees. Spoke to them like people.',
  greet: {
    ida: 'Leave the hive on the step. They know the way in.',
    bess: 'Who pleated that veil? It is holding, though. Leave it.',
    tobit: "First time in? That's a front door key. The door was blue.",
    maud: 'Their wax, yes. I never thanked them. You might mention it.',
  },
  osmer: 'What is that humming? She used to hum. Make it stop.',
  end: 'That is the job. You knock on the hives, and tell them who.',
  hints: {
    main: 'Click one of them, from a way off. The bees see to it.',
    second: 'Right click for Smoke. The bees go there first.',
    q: 'sets down a hive. It minds the place by itself.',
    low: 'You are burning low. Go on telling. Each knock feeds it.',
  },
};
